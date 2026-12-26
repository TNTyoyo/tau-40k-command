import type { BattleAnalytics, MatchReportRecord } from '../types/schema.ts';

export interface DebriefAdvice {
  id: string;
  severity: 'warning' | 'tip' | 'strength';
  category: 'cp' | 'ftgg' | 'observer' | 'scoring';
  titleZh: string;
  detailZh: string;
}

export const OBSERVER_KEY_UNIT_IDS = new Set([
  'tau-stealth',
  'tau-pathfinders',
  'tau-firesight',
  'tau-darkstrider',
  'tau-tetras',
]);

function deriveFallbackAnalytics(record: MatchReportRecord): BattleAnalytics {
  const cpSpentByRound: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const ftggSpotsByRound: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const observerCasualties: BattleAnalytics['observerCasualties'] = [];

  for (const log of record.keyLogs) {
    const rMatch = log.match(/\[R(\d)\]/);
    const round = rMatch ? parseInt(rMatch[1], 10) : 1;
    if (log.includes('FTGG 觀測')) {
      ftggSpotsByRound[round] = (ftggSpotsByRound[round] ?? 0) + 1;
    }
    const cpMatch = log.match(/\(-(\d+)\s*CP\)/);
    if (cpMatch) {
      cpSpentByRound[round] = (cpSpentByRound[round] ?? 0) + parseInt(cpMatch[1], 10);
    }
  }

  let maxActiveRound = 1;
  for (const rs of record.roundScores) {
    if (rs.myPrimary + rs.mySecondary + rs.oppPrimary + rs.oppSecondary > 0) {
      maxActiveRound = Math.max(maxActiveRound, rs.round);
    }
  }

  return {
    roundsPlayed: Math.max(1, maxActiveRound),
    cpSpentByRound,
    ftggSpotsByRound,
    observerCasualties,
    finalMyCp: 0,
  };
}

/**
 * Generates actionable post-match tactical advice from a MatchReportRecord.
 * Detects unused CP rounds, early observer casualties, missed FTGG spotting rounds,
 * and scoring rhythm issues.
 */
export function generatePostMatchDebrief(record: MatchReportRecord): DebriefAdvice[] {
  const analytics = record.analytics ?? deriveFallbackAnalytics(record);
  // A game saved half-way is judged only on the rounds both players finished
  const unfinished = record.completedRounds !== undefined && record.completedRounds < 5;
  const rounds = unfinished
    ? Math.max(0, record.completedRounds!)
    : Math.max(1, Math.min(5, analytics.roundsPlayed));
  const cpInPlay = record.stagesInPlay?.cp ?? true;
  const armyRulesInPlay = record.stagesInPlay?.armyRules ?? true;
  const advice: DebriefAdvice[] = [];

  if (unfinished) {
    advice.push({
      id: 'unfinished-game',
      severity: 'tip',
      category: 'scoring',
      titleZh: '這場還沒打完',
      detailZh:
        rounds === 0
          ? '第 1 回合還沒打完，先不給建議。打完再存一次，戰報會更新成最新的分數和建議。'
          : `下面只看已經打完的前 ${rounds} 回合。打完再存一次，戰報會更新成最新的分數和建議。`,
    });
    if (rounds === 0) return advice;
  }

  // 1. Unused CP rounds check
  const zeroCpRounds: number[] = [];
  for (let r = 1; cpInPlay && r <= rounds; r++) {
    if ((analytics.cpSpentByRound[r] ?? 0) === 0) {
      zeroCpRounds.push(r);
    }
  }
  if (zeroCpRounds.length > 0) {
    for (const r of zeroCpRounds.slice(0, 2)) {
      advice.push({
        id: `cp-zero-r${r}`,
        severity: 'warning',
        category: 'cp',
        titleZh: `第 ${r} 回合沒用 CP`,
        detailZh: `你在第 ${r} 回合完全沒有消耗任何 CP。建議至少預留 1 CP 在對手回合發動防禦／反制計謀（如煙幕、反擊或關鍵重擲），避免資源閒置。`,
      });
    }
    if (zeroCpRounds.length > 2) {
      advice.push({
        id: 'cp-zero-summary',
        severity: 'tip',
        category: 'cp',
        titleZh: `共 ${zeroCpRounds.length} 個回合零 CP 消耗（第 ${zeroCpRounds.join('、')} 回合）`,
        detailZh: '前期可多留意分遣隊核心計謀與 1 CP 重擲，讓每回合穩定的 CP 收入轉化為實戰優勢。',
      });
    }
  }

  if (cpInPlay && !unfinished && analytics.finalMyCp >= 3) {
    advice.push({
      id: 'cp-hoard',
      severity: 'tip',
      category: 'cp',
      titleZh: `終局仍殘留 ${analytics.finalMyCp} 點 CP 未使用`,
      detailZh: '遊戲結束時留下過多 CP，代表中後期計謀使用偏保守；第 4–5 回合可更積極投入爭奪決勝據點。',
    });
  }

  // 2. Early Observer casualties check
  const earlyObsLosses = analytics.observerCasualties.filter((c) => c.roundDestroyed <= 3);
  for (const loss of earlyObsLosses) {
    advice.push({
      id: `obs-loss-${loss.unitId}-r${loss.roundDestroyed}`,
      severity: 'warning',
      category: 'observer',
      titleZh: `觀測者在第 ${loss.roundDestroyed} 回合就被消滅（${loss.nameZh}）`,
      detailZh: `標記手「${loss.nameZh}」於第 ${loss.roundDestroyed} 回合即陣亡，會大幅削弱中後期全軍的 BS 改善與 [無視掩體]。建議利用 11 版隱藏距離（15"/12"）與建築掩體採斜角露頭觀測。`,
    });
  }

  // 3. Missed FTGG spotting rounds (T'au Empire)
  const isTau = !record.factionId || record.factionId === 'tau' || record.factionName.includes('鈦');
  if (isTau && armyRulesInPlay) {
    const missedSpotRounds: number[] = [];
    for (let r = 1; r <= rounds; r++) {
      if ((analytics.ftggSpotsByRound[r] ?? 0) === 0) {
        missedSpotRounds.push(r);
      }
    }
    if (missedSpotRounds.length > 0) {
      advice.push({
        id: 'ftgg-missed-rounds',
        severity: 'warning',
        category: 'ftgg',
        titleZh: `有 ${missedSpotRounds.length} 回合沒做標記（第 ${missedSpotRounds.join('、')} 回合）`,
        detailZh:
          '鈦帝國核心輸出極度依賴「為了上上善道」提供的 BS 改善 1 與 [無視掩體]。下次進入射擊階段時，先按「標記」選好觀測隊和目標，再讓其他隊開火。',
      });
    } else if (rounds >= 2) {
      advice.push({
        id: 'ftgg-consistent',
        severity: 'strength',
        category: 'ftgg',
        titleZh: `全場 ${rounds} 回合皆穩定執行 FTGG 標記`,
        detailZh: '你的射擊階段標記紀律非常出色，成功維持全軍命中率與無視掩體效益。',
      });
    }
  }

  // 4. Primary & Secondary scoring check
  const totalMyPrimary = record.roundScores.reduce((sum, rs) => sum + rs.myPrimary, 0);
  const totalOppPrimary = record.roundScores.reduce((sum, rs) => sum + rs.oppPrimary, 0);
  if (totalMyPrimary < 25 && rounds >= 3) {
    advice.push({
      id: 'score-low-primary',
      severity: 'tip',
      category: 'scoring',
      titleZh: `主要任務得分偏低（僅 ${totalMyPrimary} 分）`,
      detailZh: isTau
        ? `對手主要任務拿到 ${totalOppPrimary} 分。建議用魔鬼魚攻堅小隊、幽靈龍骨或克魯特提早佔點施壓，避免只顧遠程交火卻讓出中場控制權。`
        : `對手主要任務拿到 ${totalOppPrimary} 分。建議提早派出高機動前線單位、滲透／斥候部隊或高 OC 戰線搶佔中場目標，避免只顧交火卻讓出主要任務的分數。`,
    });
  }

  if (advice.every((a) => a.severity === 'strength' || a.id === 'unfinished-game')) {
    advice.push({
      id: 'overall-solid',
      severity: 'strength',
      category: 'scoring',
      titleZh: unfinished ? '目前沒有明顯失誤' : '本場整體節奏均衡',
      detailZh: isTau
        ? 'CP 運用、標記配合與據點得分皆未出現明顯破口，可持續保持並微調分遣隊連攜。'
        : 'CP 運用、陣營規則節奏與據點得分皆未出現明顯破口，可持續保持並微調分遣隊連攜。',
    });
  }

  return advice;
}

/**
 * The one thing to show first. A lost game with few primary points was lost on the objectives,
 * so that comes before unspent CP or a missed mark.
 */
export function pickLeadAdvice(record: MatchReportRecord, advice: DebriefAdvice[]): DebriefAdvice | undefined {
  const real = advice.filter((a) => a.id !== 'unfinished-game');
  return (
    (record.result === 'LOSS' ? real.find((a) => a.id === 'score-low-primary') : undefined) ??
    real.find((a) => a.severity === 'warning') ??
    real.find((a) => a.severity === 'tip') ??
    real[0] ??
    advice[0]
  );
}

/**
 * Generates a realistic 4-round demo battle report so users can immediately inspect
 * the P4 Post-Match Debrief UI even before finishing a full tabletop match.
 */
export function createSampleDebriefReport(): MatchReportRecord {
  return {
    id: `sample-${Date.now()}`,
    isSample: true,
    finishedAt: new Date().toISOString(),
    rosterName: '鈦帝國・考雍聯合特遣隊（復盤示範）',
    factionId: 'tau',
    factionName: '鈦帝國',
    opponentFaction: '星際戰士 (Space Marines)',
    missionPack: '第 11 版標準競技任務包',
    forceDisposition: '標準均衡態勢',
    myTotalVp: 64,
    oppTotalVp: 71,
    result: 'LOSS',
    roundScores: [
      { round: 1, myPrimary: 0, mySecondary: 8, oppPrimary: 0, oppSecondary: 10 },
      { round: 2, myPrimary: 5, mySecondary: 10, oppPrimary: 10, oppSecondary: 8 },
      { round: 3, myPrimary: 10, mySecondary: 8, oppPrimary: 15, oppSecondary: 10 },
      { round: 4, myPrimary: 5, mySecondary: 8, oppPrimary: 10, oppSecondary: 8 },
      { round: 5, myPrimary: 0, mySecondary: 0, oppPrimary: 0, oppSecondary: 0 },
    ],
    survivingUnitCount: 5,
    totalUnitCount: 10,
    keyLogs: [
      '[R1] FTGG 觀測：「隱形戰鬥服」標記「敵方仲裁者小隊」 [MARKERLIGHT 無視掩體] [前線觀測 重擲1]',
      '[R1] 發動「指揮重擲」 (-1 CP)',
      '[R2] 第 2 回合射擊階段未建立 FTGG 標記',
      '[R3] 觀測單位「隱形戰鬥服」於第 3 回合被消滅',
      '[R3] 發動「點防禦火力」 (-1 CP)',
      '[R4] 第 4 回合射擊階段未建立 FTGG 標記',
    ],
    analytics: {
      roundsPlayed: 4,
      cpSpentByRound: { 1: 1, 2: 0, 3: 1, 4: 1, 5: 0 },
      ftggSpotsByRound: { 1: 2, 2: 0, 3: 1, 4: 0, 5: 0 },
      observerCasualties: [
        { unitId: 'tau-stealth', nameZh: '隱形戰鬥服', roundDestroyed: 3 },
      ],
      finalMyCp: 3,
    },
  };
}
