import type { MatchReportRecord } from '../types/schema.ts';

export interface ReportRound {
  round: number;
  mine: number;
  opponent: number;
  /** false: nobody got that far, so the zeros mean "not played" rather than "scored nothing" */
  played: boolean;
  /** Saved in the middle of this round */
  partial: boolean;
}

export interface ReportScoreRow {
  labelZh: string;
  mine: number;
  opponent: number;
}

export interface ReportSummary {
  mineZh: string;
  opponentZh: string;
  verdictZh: string;
  storyZh: string;
  isSample: boolean;
  /** Set when the game was saved before the last turn of round 5 */
  stoppedZh: string | null;
  rounds: ReportRound[];
  /** Shown for rounds without points. Old reports do not say whether those were played */
  emptyRoundZh: string;
  scoreRows: ReportScoreRow[];
  /** Why the rounds do not add up to the final score */
  notesZh: string[];
  events: { round: number; messages: string[] }[];
}

const VERDICT_ZH: Record<MatchReportRecord['result'], string> = {
  WIN: '勝利',
  LOSS: '敗北',
  DRAW: '平手',
};

/** Turn changes only say that the clock moved on; they are not something that happened in the game */
const isClockEntry = (message: string) => /^(進入第|一鍵切|部署完成)/.test(message);

/** "星際戰士 · 1,000 分新手入門編制" and "星際戰士 (Space Marines)" are both just 星際戰士 */
export function shortSideName(label: string): string {
  return label.split(' · ')[0].replace(/\s*\([A-Za-z' -]+\)\s*$/, '').trim() || label;
}

function describeCourse(rounds: ReportRound[], mineZh: string, opponentZh: string, record: MatchReportRecord): string {
  const margin = Math.abs(record.myTotalVp - record.oppTotalVp);
  const scored = rounds.filter((r) => r.played);
  if (record.myTotalVp + record.oppTotalVp === 0) return '雙方都還沒拿到分數。';
  if (margin === 0) return `${mineZh}和${opponentZh}同分。`;

  const iWon = record.myTotalVp > record.oppTotalVp;
  const winnerZh = iWon ? mineZh : opponentZh;
  const opening = `${winnerZh}多 ${margin} 分。`;

  // From which round on the winner stayed ahead for good
  let lead = 0;
  let aheadSince: number | null = null;
  for (const r of scored) {
    lead += iWon ? r.mine - r.opponent : r.opponent - r.mine;
    if (lead <= 0) aheadSince = null;
    else aheadSince ??= r.round;
  }
  // Caps or the painting bonus decided it: the rounds alone do not explain the result
  if (aheadSince === null) return opening;
  const last = scored.at(-1)!.round;
  return aheadSince === last && last > 1
    ? `${opening}到第 ${last} 回合才超前。`
    : `${opening}從第 ${aheadSince} 回合起一路領先。`;
}

/** Everything the report page and the picture show, worked out once from the saved record. */
export function summarizeReport(record: MatchReportRecord): ReportSummary {
  const oppShort = shortSideName(record.opponentFaction);
  const mirror = oppShort === record.factionName;
  const mineZh = mirror ? `${record.factionName} A` : record.factionName;
  const opponentZh = mirror ? `${oppShort} B` : oppShort;

  const lastScored = record.roundScores.reduce(
    (n, r) => (r.myPrimary + r.mySecondary + r.oppPrimary + r.oppSecondary > 0 ? Math.max(n, r.round) : n),
    0
  );
  const done = record.completedRounds;
  const rounds = record.roundScores.map((r): ReportRound => ({
    round: r.round,
    mine: r.myPrimary + r.mySecondary,
    opponent: r.oppPrimary + r.oppSecondary,
    played: r.round <= Math.max(done ?? 0, lastScored),
    partial: done !== undefined && r.round > done && r.round <= lastScored,
  }));

  const sum = (pick: (r: MatchReportRecord['roundScores'][number]) => number) =>
    record.roundScores.reduce((n, r) => n + pick(r), 0);
  const raw = {
    myPrimary: sum((r) => r.myPrimary),
    mySecondary: sum((r) => r.mySecondary),
    oppPrimary: sum((r) => r.oppPrimary),
    oppSecondary: sum((r) => r.oppSecondary),
  };
  const caps = record.scoreCaps;
  const capped = (n: number, cap: number | undefined) => (cap === undefined ? n : Math.min(cap, n));
  const scoreRows: ReportScoreRow[] = [
    {
      labelZh: '主要任務',
      mine: capped(raw.myPrimary, caps?.primary),
      opponent: capped(raw.oppPrimary, caps?.primary),
    },
    {
      labelZh: '次要任務',
      mine: capped(raw.mySecondary, caps?.secondary),
      opponent: capped(raw.oppSecondary, caps?.secondary),
    },
  ];
  const notesZh: string[] = [];
  if (caps) {
    const painted = { mine: caps.myPainted ? 10 : 0, opponent: caps.oppPainted ? 10 : 0 };
    if (painted.mine + painted.opponent > 0) scoreRows.push({ labelZh: '塗裝加分', ...painted });
    const over = (sideZh: string, kindZh: string, n: number, cap: number) => {
      if (n > cap) notesZh.push(`${sideZh}的${kindZh}任務拿到 ${n} 分，上限 ${cap}，多的不計。`);
    };
    over(mineZh, '主要', raw.myPrimary, caps.primary);
    over(mineZh, '次要', raw.mySecondary, caps.secondary);
    over(opponentZh, '主要', raw.oppPrimary, caps.primary);
    over(opponentZh, '次要', raw.oppSecondary, caps.secondary);
  } else if (
    raw.myPrimary + raw.mySecondary !== record.myTotalVp ||
    raw.oppPrimary + raw.oppSecondary !== record.oppTotalVp
  ) {
    // Reports saved before the caps were kept: say that it differs without guessing the reason
    notesZh.push('總分有算進任務上限或塗裝分，所以和各回合加起來不同。');
  }

  const events = new Map<number, string[]>();
  for (const log of [...record.keyLogs].reverse()) {
    const m = log.match(/^\[R(\d+)\]\s*([\s\S]*)$/);
    const round = m ? Number(m[1]) : 1;
    const message = m ? m[2] : log;
    if (isClockEntry(message)) continue;
    events.set(round, [...(events.get(round) ?? []), message]);
  }

  return {
    mineZh,
    opponentZh,
    verdictZh: VERDICT_ZH[record.result],
    storyZh: describeCourse(rounds, mineZh, opponentZh, record),
    isSample: Boolean(
      record.isSample || record.id.startsWith('sample-') || record.rosterName.includes('示範')
    ),
    stoppedZh:
      done === undefined || done >= 5
        ? null
        : done === 0
          ? '第 1 回合還沒打完就存了'
          : `只打完 ${done} 回合`,
    rounds,
    emptyRoundZh: done === undefined ? '沒紀錄' : '沒打',
    scoreRows,
    notesZh,
    events: [...events].sort((a, b) => a[0] - b[0]).map(([round, messages]) => ({ round, messages })),
  };
}
