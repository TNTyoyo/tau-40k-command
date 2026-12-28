import type { ActiveBattleState, LiveUnitState } from '../types/schema.ts';

export interface QuickTargetTemplate {
  id: string;
  nameZh: string;
  toughness: number;
  save: string;
  invuln?: string;
  wounds: number;
  models: number;
  /** 給 [ANTI] 用；同一張牌可能是載具也可能是怪獸，擲骰卡上可以再改 */
  keywords: string[];
}

/** Stand-ins for an opponent who does not use this app: round numbers, not any faction's datasheet. */
export const QUICK_TARGET_TEMPLATES: QuickTargetTemplate[] = [
  { id: 'infantry', nameZh: '輕／標準步兵', toughness: 4, save: '3+', wounds: 2, models: 5, keywords: ['INFANTRY'] },
  { id: 'elite', nameZh: '重裝精銳／終結者', toughness: 5, save: '2+', invuln: '4+', wounds: 3, models: 5, keywords: ['INFANTRY'] },
  { id: 'medium-vehicle', nameZh: '中型載具／無畏', toughness: 10, save: '2+', wounds: 12, models: 1, keywords: ['VEHICLE'] },
  { id: 'heavy-vehicle', nameZh: '重型載具／大怪獸', toughness: 12, save: '3+', wounds: 16, models: 1, keywords: ['VEHICLE'] },
];

export const getQuickTargetKeywords = (unitId: string): string[] =>
  QUICK_TARGET_TEMPLATES.find((t) => `quick-target-${t.id}` === unitId)?.keywords ?? [];

export const QUICK_TARGET_NAME_MAX = 20;

export function quickTargetSpec(t: QuickTargetTemplate): string {
  return `T${t.toughness}・Sv ${t.save}${t.invuln ? `・InSv ${t.invuln}` : ''}・W${t.wounds}×${t.models}`;
}

/** Everything on the other side of the table: the opponent's list, or the stand-ins when there is none. */
export function getOpponentLiveUnits(battle: ActiveBattleState): LiveUnitState[] {
  return battle.players
    ? battle.players[(battle.viewingPlayer ?? 'A') === 'A' ? 'B' : 'A'].liveUnits
    : (battle.quickTargets ?? []);
}

export function addQuickTarget(battle: ActiveBattleState, templateId: string): ActiveBattleState {
  const tpl = QUICK_TARGET_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl || battle.players) return battle;
  const current = battle.quickTargets ?? [];
  const taken = new Set(current.map((u) => u.nameZh));
  let nameZh = tpl.nameZh;
  for (let n = 2; taken.has(nameZh); n++) nameZh = `${tpl.nameZh} #${n}`;
  const unit: LiveUnitState = {
    instanceId: `quick-${tpl.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    unitId: `quick-target-${tpl.id}`,
    nameZh,
    nameEn: '',
    role: 'Other',
    maxModels: tpl.models,
    currentModels: tpl.models,
    woundsPerModel: tpl.wounds,
    currentModelWounds: tpl.wounds,
    totalMaxWounds: tpl.wounds * tpl.models,
    isWarlord: false,
    deploymentStatus: 'board',
    isBattleShocked: false,
    hasMoved: false,
    hasShot: false,
    hasPerformedAction: false,
    stratagemLockedThisPhase: false,
    usedOncePerBattle: [],
    points: 0,
    quickTarget: { toughness: tpl.toughness, save: tpl.save, ...(tpl.invuln ? { invuln: tpl.invuln } : {}) },
  };
  return { ...battle, quickTargets: [...current, unit] };
}

export function renameQuickTarget(battle: ActiveBattleState, instanceId: string, name: string): ActiveBattleState {
  const nameZh = name.trim().slice(0, QUICK_TARGET_NAME_MAX);
  const old = battle.quickTargets?.find((u) => u.instanceId === instanceId);
  if (!nameZh || !old || old.nameZh === nameZh) return battle;
  return {
    ...battle,
    quickTargets: battle.quickTargets!.map((u) => (u.instanceId === instanceId ? { ...u, nameZh } : u)),
  };
}

export function removeQuickTarget(battle: ActiveBattleState, instanceId: string): ActiveBattleState {
  if (!battle.quickTargets?.some((u) => u.instanceId === instanceId)) return battle;
  return { ...battle, quickTargets: battle.quickTargets.filter((u) => u.instanceId !== instanceId) };
}
