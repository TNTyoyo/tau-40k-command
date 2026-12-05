import type {
  ActiveBattleState,
  PrioritisedEfficiencyState,
  VotannStanceId,
} from '../../types/schema.ts';

export const VOTANN_FORTIFY_YP_THRESHOLD = 7;

export interface VotannStanceDef {
  id: VotannStanceId;
  nameZh: string;
  nameEn: string;
  ypRangeZh: string;
  effectsZh: string[];
}

export const VOTANN_STANCES: Record<VotannStanceId, VotannStanceDef> = {
  'hostile-acquisition': {
    id: 'hostile-acquisition',
    nameZh: '敵意收購',
    nameEn: 'Hostile Acquisition',
    ypRangeZh: '0–6 YP',
    effectsZh: [
      '攻擊位於任一據點範圍內的敵軍單位時，命中骰 +1！',
      '全軍單位皆可重擲突進骰 (Advance) 與衝鋒骰 (Charge)！',
    ],
  },
  'fortify-takeover': {
    id: 'fortify-takeover',
    nameZh: '鞏固接管',
    nameEn: 'Fortify Takeover',
    ypRangeZh: '7+ YP',
    effectsZh: [
      '我方單位位於任一我方控制據點內發動攻擊時，命中骰 +1！',
      '非載具 (non-VEHICLE) 單位遭 S > T 武器攻擊時，敵方致傷骰 -1！',
    ],
  },
};

export function computeVotannStanceForYp(yieldPoints: number): VotannStanceId {
  return yieldPoints >= VOTANN_FORTIFY_YP_THRESHOLD
    ? 'fortify-takeover'
    : 'hostile-acquisition';
}

export function createInitialPrioritisedEfficiencyState(): PrioritisedEfficiencyState {
  return {
    yieldPoints: 0,
    activeStance: 'hostile-acquisition',
    totalGained: 0,
    totalSpent: 0,
  };
}

/**
 * Adjusts Yield Points (+1/-1 or skill spend) and automatically updates the highlighted army stance
 * (0–6 YP -> Hostile Acquisition; 7+ YP -> Fortify Takeover) unless `preserveStance` is true
 * (e.g. spending YP mid-turn after already locking Fortify Takeover in Command phase).
 */
export function adjustYieldPoints(
  battle: ActiveBattleState,
  delta: number,
  reasonZh?: string,
  preserveStance = false
): ActiveBattleState {
  const cur = battle.prioritisedEfficiency ?? createInitialPrioritisedEfficiencyState();
  const nextYp = Math.max(0, Math.min(30, cur.yieldPoints + delta));
  const actualDelta = nextYp - cur.yieldPoints;
  if (actualDelta === 0) return battle;

  const isMercenary = battle.selectedDetachmentIds.includes('lov-mercenary-oathband');
  const nextStance =
    preserveStance || isMercenary
      ? cur.activeStance
      : computeVotannStanceForYp(nextYp);

  const stanceChanged = nextStance !== cur.activeStance;
  const stanceLabel = VOTANN_STANCES[nextStance].nameZh;

  const msg =
    actualDelta > 0
      ? `⛏️ 效率優先（+${actualDelta} YP${reasonZh ? `：${reasonZh}` : ''}）→ 目前 ${nextYp} YP${
          stanceChanged ? `，切換為【${stanceLabel}】！` : ''
        }`
      : `⚡ 消耗產出點數（${actualDelta} YP${reasonZh ? `：${reasonZh}` : ''}）→ 剩餘 ${nextYp} YP${
          stanceChanged ? `（目前 ${stanceLabel}）` : ''
        }`;

  return {
    ...battle,
    prioritisedEfficiency: {
      ...cur,
      yieldPoints: nextYp,
      activeStance: nextStance,
      totalGained: cur.totalGained + (actualDelta > 0 ? actualDelta : 0),
      totalSpent: cur.totalSpent + (actualDelta < 0 ? Math.abs(actualDelta) : 0),
    },
    logs: [
      {
        id: `log-lov-yp-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: msg,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/**
 * Settles Command-phase YP gain (e.g. DZ obj +1; R2+: 1+ non-DZ +1, 2+ non-DZ +1, more objs than opp +1)
 * and updates activeStance based on the 7+ YP threshold (unless Mercenary Oathband).
 */
export function settleCommandPhaseYieldPoints(
  battle: ActiveBattleState,
  gainedYp: number,
  detailZh: string
): ActiveBattleState {
  const cur = battle.prioritisedEfficiency ?? createInitialPrioritisedEfficiencyState();
  const safeGain = Math.max(0, Math.min(8, Math.round(gainedYp)));
  const nextYp = Math.min(30, cur.yieldPoints + safeGain);
  const isMercenary = battle.selectedDetachmentIds.includes('lov-mercenary-oathband');
  const nextStance = isMercenary ? cur.activeStance : computeVotannStanceForYp(nextYp);
  const stanceDef = VOTANN_STANCES[nextStance];

  return {
    ...battle,
    prioritisedEfficiency: {
      ...cur,
      yieldPoints: nextYp,
      activeStance: nextStance,
      totalGained: cur.totalGained + safeGain,
      lastSettledRound: battle.round,
    },
    logs: [
      {
        id: `log-lov-settle-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `⛏️ R${battle.round} 指揮結算 +${safeGain} YP（${detailZh}）→ 共 ${nextYp} YP｜全軍姿態：【${stanceDef.nameZh} (${stanceDef.nameEn})】`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/**
 * Manually sets active stance (for Mercenary Oathband 3YP toggle, Adaptable Avarice, or mid-turn lock).
 */
export function setVotannActiveStance(
  battle: ActiveBattleState,
  stance: VotannStanceId,
  ypCost = 0
): { ok: boolean; reason?: string; nextBattle: ActiveBattleState } {
  const cur = battle.prioritisedEfficiency ?? createInitialPrioritisedEfficiencyState();
  if (ypCost > 0 && cur.yieldPoints < ypCost) {
    return {
      ok: false,
      reason: `產出點數不足（切換需要 ${ypCost} YP，目前僅有 ${cur.yieldPoints} YP）`,
      nextBattle: battle,
    };
  }
  const nextYp = cur.yieldPoints - ypCost;
  const def = VOTANN_STANCES[stance];

  return {
    ok: true,
    nextBattle: {
      ...battle,
      prioritisedEfficiency: {
        ...cur,
        yieldPoints: nextYp,
        activeStance: stance,
        totalSpent: cur.totalSpent + ypCost,
      },
      logs: [
        {
          id: `log-lov-stance-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: `🛡️ 沃坦全軍切換姿態：【${def.nameZh} (${def.nameEn})】${
            ypCost > 0 ? `（花費 ${ypCost} YP → 剩餘 ${nextYp} YP）` : ''
          }`,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}
