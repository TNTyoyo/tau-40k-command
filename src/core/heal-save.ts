import type {
  ActiveBattleState,
  ArmyRoster,
  FtggState,
  LiveUnitState,
  MatchReportRecord,
  RoundScore,
} from '../types/schema.ts';

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const list = <T>(v: unknown, keep: (item: unknown) => boolean = () => true): T[] =>
  (Array.isArray(v) ? v.filter(keep) : []) as T[];
const text = (v: unknown, fallback: string) => (typeof v === 'string' && v ? v : fallback);
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const isText = (v: unknown) => typeof v === 'string';

function healRounds(v: unknown): RoundScore[] {
  const saved = list<Loose>(v, isObject);
  return [1, 2, 3, 4, 5].map((round) => {
    const r = saved.find((s) => s.round === round) ?? {};
    return {
      round,
      myPrimary: num(r.myPrimary, 0),
      mySecondary: num(r.mySecondary, 0),
      oppPrimary: num(r.oppPrimary, 0),
      oppSecondary: num(r.oppSecondary, 0),
    };
  });
}

/** One damaged item is dropped (or patched) on its own, so it never takes the rest of the save with it. */
export function safely<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Fills whatever a saved report is missing, so the report page can always open it. */
export function healMatchReport(saved: unknown): MatchReportRecord | null {
  if (!isObject(saved)) return null;
  const roundScores = healRounds(saved.roundScores);
  const total = (keys: (keyof RoundScore)[]) =>
    roundScores.reduce((n, r) => n + keys.reduce((k, key) => k + r[key], 0), 0);
  const myTotalVp = num(saved.myTotalVp, total(['myPrimary', 'mySecondary']));
  const oppTotalVp = num(saved.oppTotalVp, total(['oppPrimary', 'oppSecondary']));
  const fallen = isObject(saved.fallen) ? saved.fallen : null;
  const caps = isObject(saved.scoreCaps) ? saved.scoreCaps : null;
  return {
    ...(saved as unknown as MatchReportRecord),
    id: text(saved.id, `report-${text(saved.finishedAt, 'old')}`),
    finishedAt: text(saved.finishedAt, '日期不明'),
    rosterName: text(saved.rosterName, '未命名軍表'),
    factionName: text(saved.factionName, '我方'),
    opponentFaction: text(saved.opponentFaction, '對手'),
    missionPack: text(saved.missionPack, ''),
    forceDisposition: text(saved.forceDisposition, ''),
    myTotalVp,
    oppTotalVp,
    result: ['WIN', 'LOSS', 'DRAW'].includes(saved.result as string)
      ? (saved.result as MatchReportRecord['result'])
      : myTotalVp > oppTotalVp
        ? 'WIN'
        : myTotalVp < oppTotalVp
          ? 'LOSS'
          : 'DRAW',
    roundScores,
    survivingUnitCount: num(saved.survivingUnitCount, 0),
    totalUnitCount: num(saved.totalUnitCount, 0),
    keyLogs: list<string>(saved.keyLogs, isText),
    fallen: fallen
      ? { mine: list<string>(fallen.mine, isText), opponent: list<string>(fallen.opponent, isText) }
      : undefined,
    scoreCaps:
      caps && Number.isFinite(caps.primary) && Number.isFinite(caps.secondary)
        ? (caps as unknown as MatchReportRecord['scoreCaps'])
        : undefined,
  };
}

export function healMatchHistory(saved: unknown): MatchReportRecord[] {
  return list<unknown>(saved)
    .map((r) => safely(() => healMatchReport(r), null))
    .filter((r): r is MatchReportRecord => r !== null);
}

const healFtgg = (v: unknown): FtggState =>
  isObject(v) && Array.isArray(v.spottedTargets) && Array.isArray(v.guidedUnitIds)
    ? (v as unknown as FtggState)
    : { spottedTargets: [], guidedUnitIds: [] };

const isUnit = (u: unknown) =>
  isObject(u) && isText(u.instanceId) && isText(u.unitId) && Number.isFinite(u.currentModels);

/**
 * Fills missing lists and counters of a saved battle. Returns null only when no army is left in it,
 * because then there is nothing to play on with.
 */
export function healBattle(saved: unknown): ActiveBattleState | null {
  if (!isObject(saved) || !isText(saved.factionId)) return null;
  const b = saved as unknown as ActiveBattleState;
  const slots = isObject(saved.players) ? (saved.players as Loose) : null;
  const slot = (key: 'A' | 'B') => {
    const s = slots?.[key];
    return isObject(s) && isObject(s.rosterSnapshot) && Array.isArray(s.liveUnits)
      ? ({
          ...s,
          rosterSnapshot: healRoster(s.rosterSnapshot) ?? s.rosterSnapshot,
          liveUnits: list<LiveUnitState>(s.liveUnits, isUnit),
          activeSecondaries: list<string>(s.activeSecondaries, isText),
          extraCpEarnedRounds: list<number>(s.extraCpEarnedRounds, Number.isFinite),
          ftgg: healFtgg(s.ftgg),
        } as unknown as NonNullable<
          ActiveBattleState['players']
        >['A'])
      : null;
  };
  const [a, bSlot] = [slot('A'), slot('B')];
  const viewing = saved.viewingPlayer === 'B' ? bSlot : a;
  const liveUnits = Array.isArray(saved.liveUnits)
    ? list<LiveUnitState>(saved.liveUnits, isUnit)
    : viewing?.liveUnits;
  if (!liveUnits) return null;
  const phases = ['command', 'movement', 'shooting', 'charge', 'fight'];
  return {
    ...b,
    id: text(saved.id, `battle-${text(saved.startedAt, 'old')}`),
    rosterId: text(saved.rosterId, ''),
    rosterName: text(saved.rosterName, '未命名軍表'),
    opponentFaction: text(saved.opponentFaction, '對手'),
    missionPack: text(saved.missionPack, ''),
    forceDisposition: text(saved.forceDisposition, ''),
    selectedDetachmentIds: list<string>(saved.selectedDetachmentIds, isText),
    preGameCheckedIds: list<string>(saved.preGameCheckedIds, isText),
    activeSecondaries: list<string>(saved.activeSecondaries, isText),
    ...(saved.spentStratagems ? { spentStratagems: list<string>(saved.spentStratagems, isText) } : {}),
    round: Math.min(5, Math.max(1, Math.round(num(saved.round, 1)))),
    phase: (phases.includes(saved.phase as string) ? saved.phase : 'command') as ActiveBattleState['phase'],
    activeTurn: saved.activeTurn === 'opponent' ? 'opponent' : 'mine',
    myCp: num(saved.myCp, 0),
    oppCp: num(saved.oppCp, 0),
    roundScores: healRounds(saved.roundScores),
    liveUnits,
    ftgg: healFtgg(saved.ftgg),
    cpLedger: list(saved.cpLedger, isObject),
    logs: list(saved.logs, isObject),
    startedAt: text(saved.startedAt, ''),
    players: a && bSlot ? { A: a, B: bSlot } : undefined,
  };
}

/** A roster without its unit list cannot be opened; everything else gets a harmless default. */
export function healRoster(saved: unknown): ArmyRoster | undefined {
  if (!isObject(saved) || !isText(saved.factionId) || !Array.isArray(saved.units)) return undefined;
  return {
    ...(saved as unknown as ArmyRoster),
    id: text(saved.id, `roster-${saved.factionId as string}`),
    name: text(saved.name, '未命名軍表'),
    selectedDetachmentIds: list<string>(saved.selectedDetachmentIds, isText),
    battleSize: text(saved.battleSize, 'strike-force') as ArmyRoster['battleSize'],
    units: list(saved.units, (u) => isObject(u) && isText(u.unitId) && isText(u.instanceId)),
  };
}
