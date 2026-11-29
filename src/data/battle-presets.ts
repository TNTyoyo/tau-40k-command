import type { SpottedTargetProfile } from '../types/schema.ts';

export interface OpponentFactionOption {
  id: string;
  labelZh: string;
  labelEn: string;
  value: string;
  presetId: string;
}

export interface OpponentFactionGroup {
  groupId: 'imperium' | 'chaos' | 'xenos';
  labelZh: string;
  options: OpponentFactionOption[];
}

export const CUSTOM_OPPONENT_VALUE = '__custom__';

export const OPPONENT_FACTION_GROUPS: OpponentFactionGroup[] = [
  {
    groupId: 'imperium',
    labelZh: '帝國 (Imperium)',
    options: [
      { id: 'sm', labelZh: '星際戰士', labelEn: 'Space Marines', value: '星際戰士 (Space Marines)', presetId: 'marine-infantry' },
      { id: 'am', labelZh: '星界軍', labelEn: 'Astra Militarum', value: '星界軍 (Astra Militarum)', presetId: 'guard-infantry' },
      { id: 'ac', labelZh: '帝國禁軍', labelEn: 'Adeptus Custodes', value: '帝國禁軍 (Adeptus Custodes)', presetId: 'custodes-guard' },
      { id: 'admech', labelZh: '機械教', labelEn: 'Adeptus Mechanicus', value: '機械教 (Adeptus Mechanicus)', presetId: 'horde-light' },
      { id: 'sob', labelZh: '戰鬥修女', labelEn: 'Adepta Sororitas', value: '戰鬥修女 (Adepta Sororitas)', presetId: 'sisters-infantry' },
      { id: 'gk', labelZh: '灰騎士', labelEn: 'Grey Knights', value: '灰騎士 (Grey Knights)', presetId: 'terminator-elite' },
      { id: 'ik', labelZh: '帝國騎士', labelEn: 'Imperial Knights', value: '帝國騎士 (Imperial Knights)', presetId: 'knight-titanic' },
    ],
  },
  {
    groupId: 'chaos',
    labelZh: '混沌 (Chaos)',
    options: [
      { id: 'csm', labelZh: '混沌星際戰士', labelEn: 'Chaos Space Marines', value: '混沌星際戰士 (Chaos Space Marines)', presetId: 'marine-infantry' },
      { id: 'dg', labelZh: '死亡守衛', labelEn: 'Death Guard', value: '死亡守衛 (Death Guard)', presetId: 'plague-marines' },
      { id: 'ts', labelZh: '千子', labelEn: 'Thousand Sons', value: '千子 (Thousand Sons)', presetId: 'marine-infantry' },
      { id: 'we', labelZh: '吞世者', labelEn: 'World Eaters', value: '吞世者 (World Eaters)', presetId: 'marine-infantry' },
      { id: 'cd', labelZh: '混沌惡魔', labelEn: 'Chaos Daemons', value: '混沌惡魔 (Chaos Daemons)', presetId: 'daemon-monster' },
      { id: 'ck', labelZh: '混沌騎士', labelEn: 'Chaos Knights', value: '混沌騎士 (Chaos Knights)', presetId: 'knight-titanic' },
    ],
  },
  {
    groupId: 'xenos',
    labelZh: '異形 (Xenos)',
    options: [
      { id: 'orks', labelZh: '歐克蠻人', labelEn: 'Orks', value: '歐克蠻人 (Orks)', presetId: 'ork-boyz' },
      { id: 'tyr', labelZh: '泰倫蟲族', labelEn: 'Tyranids', value: '泰倫蟲族 (Tyranids)', presetId: 'tyranid-monster' },
      { id: 'nec', labelZh: '太空死靈', labelEn: 'Necrons', value: '太空死靈 (Necrons)', presetId: 'necron-warriors' },
      { id: 'aeldari', labelZh: '艾達靈族', labelEn: 'Aeldari', value: '艾達靈族 (Aeldari)', presetId: 'aeldari-aspect' },
      { id: 'drukhari', labelZh: '暗黑靈族', labelEn: 'Drukhari', value: '暗黑靈族 (Drukhari)', presetId: 'aeldari-aspect' },
      { id: 'tau', labelZh: '鈦帝國', labelEn: "T'au Empire", value: "鈦帝國 (T'au Empire)", presetId: 'tau-crisis-target' },
      { id: 'lov', labelZh: '沃坦聯盟', labelEn: 'Leagues of Votann', value: '沃坦聯盟 (Leagues of Votann)', presetId: 'votann-hearthkyn' },
    ],
  },
];

export const ALL_OPPONENT_OPTIONS: OpponentFactionOption[] = OPPONENT_FACTION_GROUPS.flatMap(
  (g) => g.options
);

export interface EnemyTargetPreset {
  id: string;
  labelZh: string;
  defaultName: string;
  profile: SpottedTargetProfile;
}

export const BASE_TARGET_PRESETS: EnemyTargetPreset[] = [
  {
    id: 'marine-infantry',
    labelZh: '星際戰士步兵 (T4 Sv3+ 2W×5)',
    defaultName: '星際戰士步兵小隊',
    profile: { toughness: 4, save: 3, wounds: 2, models: 5, hasCover: true },
  },
  {
    id: 'terminator-elite',
    labelZh: '終結者菁英 (T5 Sv2+/4++ 3W×5)',
    defaultName: '終結者小隊',
    profile: { toughness: 5, save: 2, invuln: 4, wounds: 3, models: 5, hasCover: true },
  },
  {
    id: 'light-vehicle',
    labelZh: '輕裝甲載具 (T9 Sv3+ 10W)',
    defaultName: '敵方裝甲運輸車',
    profile: { toughness: 9, save: 3, wounds: 10, models: 1, hasCover: false },
  },
  {
    id: 'heavy-tank',
    labelZh: '重裝甲戰車/無畏 (T12 Sv2+/5++ 16W)',
    defaultName: '敵方重型戰車',
    profile: { toughness: 12, save: 2, invuln: 5, wounds: 16, models: 1, hasCover: false },
  },
];

export const FACTION_SIGNATURE_PRESETS: Record<string, EnemyTargetPreset> = {
  'guard-infantry': {
    id: 'guard-infantry',
    labelZh: '星界軍步兵 (T3 Sv5+ 1W×10)',
    defaultName: '星界軍步兵排',
    profile: { toughness: 3, save: 5, wounds: 1, models: 10, hasCover: true },
  },
  'custodes-guard': {
    id: 'custodes-guard',
    labelZh: '帝國禁軍衛士 (T6 Sv2+/4++ 3W×5)',
    defaultName: '帝國禁軍衛隊',
    profile: { toughness: 6, save: 2, invuln: 4, wounds: 3, models: 5, hasCover: true },
  },
  'horde-light': {
    id: 'horde-light',
    labelZh: '輕甲步兵 (T3 Sv4+/5++ 1W×10)',
    defaultName: '敵方輕甲步兵隊',
    profile: { toughness: 3, save: 4, invuln: 5, wounds: 1, models: 10, hasCover: true },
  },
  'sisters-infantry': {
    id: 'sisters-infantry',
    labelZh: '戰鬥修女小隊 (T3 Sv3+/6++ 1W×10)',
    defaultName: '戰鬥修女小隊',
    profile: { toughness: 3, save: 3, invuln: 6, wounds: 1, models: 10, hasCover: true },
  },
  'knight-titanic': {
    id: 'knight-titanic',
    labelZh: '騎士泰坦機甲 (T12 Sv3+/5++ 22W)',
    defaultName: '敵方騎士機甲',
    profile: { toughness: 12, save: 3, invuln: 5, wounds: 22, models: 1, hasCover: false },
  },
  'plague-marines': {
    id: 'plague-marines',
    labelZh: '瘟疫陸戰隊 (T5 Sv3+ 2W×5)',
    defaultName: '死亡守衛瘟疫小隊',
    profile: { toughness: 5, save: 3, wounds: 2, models: 5, hasCover: true },
  },
  'daemon-monster': {
    id: 'daemon-monster',
    labelZh: '高階惡魔怪獸 (T10 Sv4+/4++ 18W)',
    defaultName: '混沌大魔',
    profile: { toughness: 10, save: 4, invuln: 4, wounds: 18, models: 1, hasCover: false },
  },
  'ork-boyz': {
    id: 'ork-boyz',
    labelZh: '歐克小子 (T5 Sv5+ 1W×10)',
    defaultName: '歐克小子戰幫',
    profile: { toughness: 5, save: 5, wounds: 1, models: 10, hasCover: true },
  },
  'tyranid-monster': {
    id: 'tyranid-monster',
    labelZh: '泰倫巨獸 (T11 Sv2+ 14W)',
    defaultName: '泰倫巨獸',
    profile: { toughness: 11, save: 2, wounds: 14, models: 1, hasCover: false },
  },
  'necron-warriors': {
    id: 'necron-warriors',
    labelZh: '死靈戰士 (T4 Sv4+ 1W×10)',
    defaultName: '太空死靈戰士方陣',
    profile: { toughness: 4, save: 4, wounds: 1, models: 10, hasCover: true },
  },
  'aeldari-aspect': {
    id: 'aeldari-aspect',
    labelZh: '靈族支派戰士 (T3 Sv4+/5++ 1W×5)',
    defaultName: '靈族步兵小隊',
    profile: { toughness: 3, save: 4, invuln: 5, wounds: 1, models: 5, hasCover: true },
  },
  'tau-crisis-target': {
    id: 'tau-crisis-target',
    labelZh: '敵方危機戰鬥服 (T5 Sv3+/4++ 4W×3)',
    defaultName: '敵方危機戰鬥服小隊',
    profile: { toughness: 5, save: 3, invuln: 4, wounds: 4, models: 3, hasCover: true },
  },
  'votann-hearthkyn': {
    id: 'votann-hearthkyn',
    labelZh: '沃坦爐衛戰士 (T5 Sv4+ 1W×10)',
    defaultName: '沃坦爐衛戰士',
    profile: { toughness: 5, save: 4, wounds: 1, models: 10, hasCover: true },
  },
};

/**
 * Returns FTGG target presets ordered so the selected opponent faction's signature target comes first.
 */
export function getTargetPresetsForOpponent(opponentFaction: string): EnemyTargetPreset[] {
  const lower = opponentFaction.trim().toLowerCase();
  const matchedOpt = ALL_OPPONENT_OPTIONS.find(
    (opt) =>
      opt.value.toLowerCase() === lower ||
      lower.includes(opt.labelZh.toLowerCase()) ||
      lower.includes(opt.labelEn.toLowerCase())
  );
  if (!matchedOpt) return BASE_TARGET_PRESETS;

  const sig = FACTION_SIGNATURE_PRESETS[matchedOpt.presetId];
  if (sig) {
    return [sig, ...BASE_TARGET_PRESETS.filter((p) => p.id !== sig.id)];
  }
  const baseIdx = BASE_TARGET_PRESETS.findIndex((p) => p.id === matchedOpt.presetId);
  if (baseIdx > 0) {
    return [
      BASE_TARGET_PRESETS[baseIdx],
      ...BASE_TARGET_PRESETS.filter((_, i) => i !== baseIdx),
    ];
  }
  return BASE_TARGET_PRESETS;
}

export interface SecondaryObjectiveMeta {
  name: string;
  conditionZh: string;
  vpTiers: number[];
  vpSummaryZh: string;
  fixedFriendly?: boolean;
}

export const SECONDARY_OBJECTIVE_CATALOG: SecondaryObjectiveMeta[] = [
  {
    name: '後方陣線 (Behind Enemy Lines)',
    conditionZh: '回合結束時，1 支 / 2 支以上我方單位完全位於敵方部署區內。',
    vpTiers: [3, 4],
    vpSummaryZh: '1 隊 3 VP ／ 2 隊以上 4 VP',
    fixedFriendly: true,
  },
  {
    name: '區域封鎖 (Area Denial)',
    conditionZh: '回合結束時，我方單位位於戰場中心 3" 內且 3"/6" 內無敵方單位。',
    vpTiers: [2, 5],
    vpSummaryZh: '3" 無敵 2 VP ／ 6" 無敵 5 VP',
  },
  {
    name: '肅清目標 (Cleanse)',
    conditionZh: '射擊階段派單位對控制中的中立目標點執行「肅清」動作。',
    vpTiers: [2, 4],
    vpSummaryZh: '1 個目標 2 VP ／ 2 個目標 4 VP',
    fixedFriendly: true,
  },
  {
    name: '暗殺行動 (Assassination)',
    conditionZh: '本回合擊殺敵方具 [角色] (CHARACTER) 關鍵字的模型。',
    vpTiers: [4, 5],
    vpSummaryZh: '每擊殺 1 名角色 4 VP（上限 5 VP）',
    fixedFriendly: true,
  },
  {
    name: '擊毀載具 (Bring It Down)',
    conditionZh: '本回合擊毀敵方 [載具] 或 [怪獸] 單位（依原血量級距計分）。',
    vpTiers: [2, 4, 6],
    vpSummaryZh: '依目標血量 2 / 4 / 6 VP',
    fixedFriendly: true,
  },
  {
    name: '搶佔戰線 (Engage on All Fronts)',
    conditionZh: '回合結束時，於戰場 3 個 / 4 個象限（距中線 > 6"）均有我方單位。',
    vpTiers: [2, 4],
    vpSummaryZh: '3 象限 2 VP ／ 4 象限 4 VP',
    fixedFriendly: true,
  },
  {
    name: '回收資產 (Recover Assets)',
    conditionZh: '派 2 支 / 3 支單位於不同戰場區域執行「回收」動作並存活至回合結束。',
    vpTiers: [3, 6],
    vpSummaryZh: '2 區域 3 VP ／ 3 區域 6 VP',
  },
  {
    name: '無人地帶 (Secure No Man\'s Land)',
    conditionZh: '回合結束時，我方控制 1 個 / 2 個以上中場（無人地帶）目標點。',
    vpTiers: [2, 5],
    vpSummaryZh: '控制 1 點 2 VP ／ 2 點以上 5 VP',
  },
  {
    name: '破壞訊號 (Sabotage)',
    conditionZh: '派 1 支單位於非己方部署區之地形內執行「破壞」動作至下回合開始。',
    vpTiers: [3, 6],
    vpSummaryZh: '中場地形 3 VP ／ 敵區地形 6 VP',
  },
  {
    name: '正面壓制 (Storm Hostile Objective)',
    conditionZh: '本回合結束時，奪取 1 個回合開始前由敵方控制的目標點。',
    vpTiers: [4],
    vpSummaryZh: '成功奪點 4 VP',
  },
];

export function getSecondaryObjectiveMeta(name: string): SecondaryObjectiveMeta {
  return (
    SECONDARY_OBJECTIVE_CATALOG.find((item) => item.name === name) ?? {
      name,
      conditionZh: '達成該次要任務條件後，點擊右側按鈕將分數直接計入本回合次要得分。',
      vpTiers: [2, 4, 5],
      vpSummaryZh: '依任務條件計 2–5 VP',
    }
  );
}
