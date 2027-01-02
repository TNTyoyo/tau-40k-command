import type { ActiveBattleState, FactionBaselineData, LiveUnitState, PhaseId, Stratagem, UnitDatasheet } from '../types/schema.ts';
import { CORE_RULES } from './builder-engine.ts';
import { findFactionConfig } from './faction-registry.ts';

export const RAPID_INGRESS_ID = 'core-rapid-ingress';

/**
 * Core Stratagems the defending player reaches for, by the phase the 11E core rules allow them in:
 * Rapid Ingress 15.07 and Fire Overwatch 15.08 (end of the opponent's Movement phase), Smokescreen
 * 15.10 (Shooting), Heroic Intervention 15.11 (Charge), Counteroffensive 15.12 (Fight).
 */
const REACTIONS_BY_PHASE: Partial<Record<PhaseId, string[]>> = {
  movement: ['core-overwatch', RAPID_INGRESS_ID],
  shooting: ['core-smokescreen', 'core-command-reroll'],
  charge: ['core-heroic-intervention', 'core-command-reroll'],
  fight: ['core-counter-offensive', 'core-command-reroll'],
};

/**
 * 核心計謀的「對誰」裡，程式看得出來的部分（15.02–15.12）。距離、視線、有沒有接戰看不出來，
 * 由畫面請玩家自行確認。
 */
const TARGET_RULES: Record<string, { fits: (unit: UnitDatasheet, keywords: string[]) => boolean; noneZh: string }> = {
  'core-command-reroll': { fits: () => true, noneZh: '戰場上沒有你的部隊' },
  'core-overwatch': {
    fits: (unit, kw) => !kw.includes('TITANIC') && unit.rangedWeapons.length > 0,
    noneZh: '你沒有能射擊的部隊',
  },
  'core-smokescreen': { fits: (_, kw) => kw.includes('SMOKE'), noneZh: '你沒有 SMOKE 單位' },
  'core-heroic-intervention': {
    fits: (_, kw) => !kw.includes('FORTIFICATION') && (!kw.includes('VEHICLE') || kw.includes('CHARACTER') || kw.includes('WALKER')),
    noneZh: '你沒有能衝鋒的部隊',
  },
  'core-counter-offensive': { fits: () => true, noneZh: '戰場上沒有你的部隊' },
  'core-epic-challenge': { fits: (_, kw) => kw.includes('CHARACTER'), noneZh: '你沒有角色在戰場上' },
};

export interface ReactionOption {
  strat: Stratagem;
  /** Why it cannot be used right now */
  blockedZh?: string;
}

/** This player's log lines about using the Stratagem; only the newest 50 lines of a battle are kept. */
function getUses(battle: ActiveBattleState, strat: Stratagem) {
  const name = `發動「${strat.nameZh ?? strat.nameEn}」`;
  const viewer = battle.viewingPlayer ?? 'A';
  // On a shared phone "opponent's turn" means a different player depending on who is on screen
  return battle.logs.filter((l) => (l.by === undefined || l.by === viewer) && l.message.startsWith(name));
}

/** Each player can use the same Stratagem only once per phase (15.01). */
export function usedThisPhase(battle: ActiveBattleState, strat: Stratagem): boolean {
  return getUses(battle, strat).some(
    (l) => l.round === battle.round && l.turn === battle.activeTurn && l.phase === battle.phase
  );
}

export const spentKey = (battle: ActiveBattleState, strat: Stratagem) => `${battle.viewingPlayer ?? 'A'}:${strat.id}`;

/** 整場限一次的用掉了沒。更新前開打的對戰沒有 spentStratagems，改看對戰紀錄。 */
const usedThisBattle = (battle: ActiveBattleState, strat: Stratagem): boolean =>
  Boolean(strat.oncePerBattle) &&
  (Boolean(battle.spentStratagems?.includes(spentKey(battle, strat))) || getUses(battle, strat).length > 0);

/**
 * Why a Stratagem cannot be used right now, in the player's words; undefined when it can.
 * Every list and button asks this, so no two places on screen can disagree.
 */
export function getStratagemBlockZh(
  battle: ActiveBattleState,
  faction: Pick<FactionBaselineData, 'units'>,
  strat: Stratagem
): string | undefined {
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const alive = battle.liveUnits.filter((u) => u.deploymentStatus !== 'destroyed' && u.currentModels > 0);
  const hasReserves = alive.some(
    (u) => u.deploymentStatus === 'strategic-reserves' || u.deploymentStatus === 'deep-strike'
  );
  const targets = alive.filter((u) => u.deploymentStatus === 'board' && !u.embarkedInInstanceId);
  const keywordsOf = (u: LiveUnitState) => unitMap.get(u.unitId)?.keywords.map((k) => k.toUpperCase()) ?? [];

  if (usedThisBattle(battle, strat)) return '已經用過，整場只能用一次';
  if (usedThisPhase(battle, strat)) return '這個階段已經用過';
  if (strat.id === RAPID_INGRESS_ID && battle.round === 1) return '第 1 輪不能用';
  if (strat.id === RAPID_INGRESS_ID && !hasReserves) return '你沒有預備隊';
  if (strat.id === 'core-smokescreen' && !targets.some((u) => keywordsOf(u).includes('SMOKE'))) return '你沒有 SMOKE 單位';
  const rule = TARGET_RULES[strat.id];
  if (rule && battle.liveUnits.length > 0) {
    // 查不到資料的單位不擋，讓玩家自己判斷
    const fits = targets.filter((u) => !unitMap.has(u.unitId) || rule.fits(unitMap.get(u.unitId)!, keywordsOf(u)));
    if (fits.length === 0) return rule.noneZh;
    if (fits.every((u) => u.isBattleShocked)) return '能用的部隊都在震懾中';
    if (fits.every((u) => u.isBattleShocked || u.stratagemLockedThisPhase)) return '能用的部隊這階段都用過別的計謀';
  }
  if (strat.targetKeywords && battle.liveUnits.length > 0) {
    const pool = strat.targetAnywhere ? battle.liveUnits : targets;
    const fits = pool.filter((u) => {
      const sheet = unitMap.get(u.unitId);
      const names = sheet && [...keywordsOf(u), ...sheet.factionKeywords.map((k) => k.toUpperCase()), sheet.nameEn.toUpperCase()];
      return !names || strat.targetKeywords!.some((k) => names.includes(k));
    });
    if (fits.length === 0) return '戰場上沒有它能指定的部隊';
  }
  const factionBlock = findFactionConfig(battle.factionId)?.phaseCoach?.getStratagemBlockZh?.(battle, strat);
  if (factionBlock) return factionBlock;
  if (battle.myCp < strat.cp) return `CP 不足，需要 ${strat.cp}，目前 ${battle.myCp}`;
  return undefined;
}

/** Every Stratagem of a list with its reason, the ones that can be used first. */
export function withStratagemBlocks(
  battle: ActiveBattleState,
  faction: Pick<FactionBaselineData, 'units'>,
  strats: Stratagem[]
): ReactionOption[] {
  const all = strats.map((strat) => ({ strat, blockedZh: getStratagemBlockZh(battle, faction, strat) }));
  return [...all.filter((o) => !o.blockedZh), ...all.filter((o) => o.blockedZh)];
}

export function getReactionOptions(battle: ActiveBattleState, faction: FactionBaselineData): ReactionOption[] {
  if (battle.activeTurn !== 'opponent') return [];
  return (REACTIONS_BY_PHASE[battle.phase] ?? []).flatMap((id) => {
    const strat = CORE_RULES.coreStratagems.find((s) => s.id === id);
    return strat ? [{ strat, blockedZh: getStratagemBlockZh(battle, faction, strat) }] : [];
  });
}
