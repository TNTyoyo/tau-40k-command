import type { ActiveBattleState, Stratagem, TeachingStageId, TeachingStages } from '../types/schema.ts';

export const TEACHING_STAGES: { id: TeachingStageId; labelZh: string; hintZh: string }[] = [
  { id: 'cp', labelZh: '加入 CP 與基礎重擲計謀', hintZh: '每次指揮階段拿 CP，花 1 CP 可以重擲一次骰子。' },
  { id: 'armyRules', labelZh: '加入陣營專屬規則與互動特效', hintZh: '各軍團的招牌規則，例如鈦帝國 FTGG、歐克蠻人 WAAAGH!。' },
  { id: 'secondaries', labelZh: '加入次要任務與戰鬥震懾', hintZh: '抽牌拿額外分數；打到剩不到一半的單位要測試士氣。' },
];

const ALL_ON: TeachingStages = { cp: true, armyRules: true, secondaries: true };
const ALL_OFF: TeachingStages = { cp: false, armyRules: false, secondaries: false };

/** Which rule groups are in play. Battles outside teaching mode always use the full rules. */
export function getTeachingStages(battle: Pick<ActiveBattleState, 'simplifiedGame' | 'teachingStages'>): TeachingStages {
  return battle.simplifiedGame ? { ...ALL_OFF, ...battle.teachingStages } : ALL_ON;
}

/** Turns one group on or off; the battle leaves teaching mode by itself once every group is on. */
export function withTeachingStage(battle: ActiveBattleState, stage: TeachingStageId, on: boolean): ActiveBattleState {
  const teachingStages = { ...getTeachingStages(battle), [stage]: on };
  return { ...battle, teachingStages, simplifiedGame: !Object.values(teachingStages).every(Boolean) };
}

export function withSimplifiedGame(battle: ActiveBattleState, on: boolean): ActiveBattleState {
  return { ...battle, simplifiedGame: on, teachingStages: on ? ALL_OFF : ALL_ON };
}

/** While only CP is being taught, show just the re-roll; faction stratagems arrive with the faction rules. */
export function filterTaughtStratagems(battle: ActiveBattleState, stratagems: Stratagem[]): Stratagem[] {
  const stages = getTeachingStages(battle);
  if (!stages.cp) return [];
  return stages.armyRules ? stratagems : stratagems.filter((s) => s.id === BASIC_REROLL_STRATAGEM_ID);
}

export const BASIC_REROLL_STRATAGEM_ID = 'core-command-reroll';
