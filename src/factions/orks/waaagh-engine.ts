import type {
  ActiveBattleState,
  FactionBaselineData,
  WaaaghState,
} from '../../types/schema.ts';

/**
 * Creates the clean initial 11th Edition Orks Waaagh! (War Cry) state.
 * - War Cry is Once per battle, per army, triggered at the start of the Command phase.
 * - Grants Riled Up (5+ InSv, ranged [ASSAULT], Advance & Charge) until the end of the next turn (2 half-turns).
 */
export function createInitialWaaaghState(): WaaaghState {
  return {
    called: false,
    active: false,
    turnsRemaining: 0,
  };
}

/**
 * Returns whether the surviving Warlord carries the 11th Edition "Da Boss" army rule (+1 CP at start of battle round).
 */
export function hasDaBossWarlord(
  battle: ActiveBattleState,
  faction: FactionBaselineData
): boolean {
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  for (const lu of battle.liveUnits) {
    if (!lu.isWarlord || lu.deploymentStatus === 'destroyed') continue;
    const ds = unitMap.get(lu.unitId);
    if (!ds) continue;
    const hasAbility = ds.abilities.some((ab) => ab.nameEn.toLowerCase().includes('da boss'));
    if (hasAbility) return true;
  }
  return false;
}

/**
 * Declares the once-per-battle 11e Orks "War Cry" (Waaagh!).
 * Units with Waaagh! become Riled Up until the end of the next turn (2 half-turns: calling turn + following turn).
 */
export function callWaaaghWarCry(battle: ActiveBattleState): {
  ok: boolean;
  error?: string;
  nextBattle: ActiveBattleState;
} {
  const current = battle.waaagh ?? createInitialWaaaghState();
  if (current.called) {
    return {
      ok: false,
      error: '本場對戰已宣告過「Waaagh! (War Cry)」（全軍每場限 1 次）！',
      nextBattle: battle,
    };
  }

  const nextWaaagh: WaaaghState = {
    called: true,
    active: true,
    calledRound: battle.round,
    calledTurn: battle.activeTurn,
    turnsRemaining: 2,
  };

  const turnLabel = battle.activeTurn === 'mine' ? '我方回合' : '對手回合';
  const nextBattle: ActiveBattleState = {
    ...battle,
    waaagh: nextWaaagh,
    logs: [
      {
        id: `log-waaagh-call-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `宣告 WAAAGH! (War Cry) — R${battle.round} ${turnLabel}，全軍進入「激昂 (Riled Up)」至下回合結束（5+ 無敵豁免 · 射擊 [突擊] · 突進後可衝鋒）！`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };

  return { ok: true, nextBattle };
}

/**
 * Advances Waaagh! duration whenever a player turn switches (mine <-> opponent).
 * At calling turn start: turnsRemaining = 2 (current turn + next turn).
 * On first turn switch -> turnsRemaining = 1 (still active through next turn).
 * On second turn switch -> turnsRemaining = 0, active = false (expired at end of next turn).
 */
export function tickWaaaghOnTurnSwitch(battle: ActiveBattleState): ActiveBattleState {
  if (battle.factionId !== 'orks') return battle;
  const cur = battle.waaagh;
  if (!cur || !cur.active) return battle;

  const nextRem = Math.max(0, cur.turnsRemaining - 1);
  if (nextRem > 0) {
    return {
      ...battle,
      waaagh: {
        ...cur,
        turnsRemaining: nextRem,
        active: true,
      },
    };
  }

  return {
    ...battle,
    waaagh: {
      ...cur,
      turnsRemaining: 0,
      active: false,
    },
    logs: [
      {
        id: `log-waaagh-end-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: 'Waaagh! (War Cry) 激昂效果結束（已持續至下回合結束）。',
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/**
 * Resets Waaagh! state manually (for tabletop correction or misclick recovery).
 */
export function resetWaaaghState(battle: ActiveBattleState): ActiveBattleState {
  return {
    ...battle,
    waaagh: createInitialWaaaghState(),
    logs: [
      {
        id: `log-waaagh-reset-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: '已手動重設 Waaagh! (War Cry) 狀態為「尚未宣告」。',
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}
