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
    labelZh: '星際戰士步兵 (T5 Sv3+ 2W×5)',
    defaultName: '星際戰士步兵小隊',
    profile: { toughness: 5, save: 3, wounds: 2, models: 5, hasCover: true },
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
  /** VP choices at the end of my own turn (Tactical); empty when the card cannot score then */
  myTurnVp: number[];
  /** VP choices at the end of the opponent's turn (Tactical); empty when the card cannot score then */
  oppTurnVp: number[];
  vpSummaryZh: string;
  /** Only cards with the Fixed symbol may be chosen in Fixed mode, and some score differently there */
  fixed?: { vpTiers: number[]; vpSummaryZh: string };
  /** What to do when the card is drawn */
  drawnZh?: string;
  /** "When drawn" condition that lets the player take another card for free */
  freeRedraw?: { when: 'round1' | 'pair' | 'always'; labelZh: string; toDeck: boolean };
  /** Cards that need a unit to perform an action (Core Rules 16.01) */
  actionZh?: string;
}

/**
 * Chapter Approved 2026-27 Secondary Mission deck: 18 cards, the same for Attacker and Defender.
 * Checked card by card against the 11th Edition Mission Deck text.
 */
export const SECONDARY_OBJECTIVE_CATALOG: SecondaryObjectiveMeta[] = [
  {
    name: '不留活口 (No Prisoners)',
    conditionZh: '本回合每消滅 1 支敵方單位。',
    myTurnVp: [2, 4, 5],
    oppTurnVp: [2, 4, 5],
    vpSummaryZh: '每支 2 VP（最多 5 VP）',
  },
  {
    name: '壓倒性武力 (Overwhelming Force)',
    conditionZh: '消滅回合開始時在據點範圍內的敵方單位。',
    myTurnVp: [3, 5],
    oppTurnVp: [3, 5],
    vpSummaryZh: '每支 3 VP（最多 5 VP）',
  },
  {
    name: '劫掠 (Plunder)',
    conditionZh: '本回合有 1 塊地形區被我方「劫掠」。',
    myTurnVp: [5],
    oppTurnVp: [],
    vpSummaryZh: '完成動作 5 VP',
    freeRedraw: { when: 'pair', labelZh: '手上已有「肅清目標」：免費換一張', toDeck: true },
    actionZh: '我方射擊階段，選 1 支位於地形區內的單位做「劫掠」動作，立刻完成。那塊地形不能在我方領地（自己那半邊），每回合限 1 次。',
  },
  {
    name: '展示武力 (Display of Might)',
    conditionZh: '完全位於無人地帶的我方單位比敵方多（飛行器和戰鬥震懾中的單位不算）。',
    myTurnVp: [2],
    oppTurnVp: [5],
    vpSummaryZh: '我方回合結束 2 VP ／ 對手回合結束 5 VP',
  },
  {
    name: '側翼包抄 (Outflank)',
    conditionZh: '我方單位在戰場邊緣 6" 內且不在我方領地；或有 2 支以上分別在相對的兩側邊緣 6" 內，其中至少 1 支不在我方領地（飛行器和戰鬥震懾中的單位不算）。',
    myTurnVp: [3, 5],
    oppTurnVp: [],
    vpSummaryZh: '1 支 3 VP ／ 相對兩側都有 5 VP',
  },
  {
    name: '信標 (Beacon)',
    conditionZh: '你選的信標單位還在戰場上，而且已離開我方部署區。',
    myTurnVp: [],
    oppTurnVp: [3, 5],
    vpSummaryZh: '不在我方部署區 3 VP ／ 不在我方領地 5 VP',
    drawnZh: '選 1 支在場上（或在場上運輸載具裡）的我方單位當信標，之後不能換。',
  },
  {
    name: '肅清目標 (Cleanse)',
    conditionZh: '本回合有據點被我方「肅清」。',
    myTurnVp: [2, 5],
    oppTurnVp: [],
    vpSummaryZh: '1 個據點 2 VP ／ 2 個以上 5 VP',
    freeRedraw: { when: 'pair', labelZh: '手上已有「劫掠」：免費換一張', toDeck: true },
    actionZh: '我方射擊階段，選在非本陣據點範圍內的單位做「肅清」動作，每支要在不同據點。回合結束時仍控制該據點就完成。',
  },
  {
    name: '沉重一擊 (A Grievous Blow)',
    conditionZh: '本回合消滅起始兵力 13 個模型以上的敵方單位。',
    myTurnVp: [5],
    oppTurnVp: [5],
    vpSummaryZh: '5 VP',
    fixed: { vpTiers: [4, 5], vpSummaryZh: '1 支 4 VP ／ 2 支以上 5 VP' },
    freeRedraw: { when: 'always', labelZh: '對手場上沒有 13 個模型以上的單位：免費換一張', toDeck: false },
  },
  {
    name: '固守要塞 (Defend Stronghold)',
    conditionZh: '第 2 回合起，我方控制自己的本陣據點。',
    myTurnVp: [],
    oppTurnVp: [3, 5],
    vpSummaryZh: '控制本陣據點 3 VP ／ 且我方部署區內沒有敵人 5 VP',
  },
  {
    name: '搶佔戰線 (Engage on All Fronts)',
    conditionZh: '把戰場分成 4 區，我方單位完全位於其中 3 區或 4 區，且離戰場中心超過 6"（飛行器和戰鬥震懾中的單位不算）。',
    myTurnVp: [3, 5],
    oppTurnVp: [],
    vpSummaryZh: '3 區 3 VP ／ 4 區 5 VP',
    fixed: { vpTiers: [2, 4], vpSummaryZh: '3 區 2 VP ／ 4 區 4 VP' },
  },
  {
    name: "無人地帶 (Secure No Man's Land)",
    conditionZh: '我方控制 2 個以上位於無人地帶的據點（本陣據點不算）。',
    myTurnVp: [5],
    oppTurnVp: [],
    vpSummaryZh: '5 VP',
  },
  {
    name: '前進陣地 (Forward Position)',
    conditionZh: '我方控制對手的本陣據點，或控制所有擴張據點。',
    myTurnVp: [5],
    oppTurnVp: [],
    vpSummaryZh: '5 VP',
    freeRedraw: { when: 'round1', labelZh: '第 1 回合抽到：免費換一張', toDeck: true },
  },
  {
    name: '中央地帶 (Centre Ground)',
    conditionZh: '我方單位在戰場中心 3" 內，且敵人離中心夠遠（我方飛行器和戰鬥震懾中的單位不算）。',
    myTurnVp: [3, 5],
    oppTurnVp: [],
    vpSummaryZh: '3" 內沒有敵人 3 VP ／ 6" 內沒有敵人 5 VP',
  },
  {
    name: '暗殺行動 (Assassination)',
    conditionZh: '本回合消滅敵方 [角色] (CHARACTER) 模型，或對手的角色模型已全部陣亡。',
    myTurnVp: [5],
    oppTurnVp: [5],
    vpSummaryZh: '5 VP',
    fixed: { vpTiers: [3, 4], vpSummaryZh: '本回合每消滅 1 個角色模型 3 VP（血量 4 以上改 4 VP）' },
  },
  {
    name: '誘人目標 (A Tempting Target)',
    conditionZh: '我方控制對手指定的那個據點。',
    myTurnVp: [5],
    oppTurnVp: [],
    vpSummaryZh: '5 VP',
    drawnZh: '請對手選 1 個位於無人地帶的據點（本陣據點除外）當作你的目標。',
  },
  {
    name: '後方陣線 (Behind Enemy Lines)',
    conditionZh: '我方單位完全位於敵方部署區內（飛行器和戰鬥震懾中的單位不算）。',
    myTurnVp: [3, 5],
    oppTurnVp: [],
    vpSummaryZh: '1 支 3 VP ／ 2 支以上 5 VP',
    freeRedraw: { when: 'round1', labelZh: '第 1 回合抽到：免費換一張', toDeck: true },
  },
  {
    name: '擊毀載具 (Bring It Down)',
    conditionZh: '本回合消滅血量 (W) 10 以上的敵方模型。',
    myTurnVp: [5],
    oppTurnVp: [5],
    vpSummaryZh: '5 VP',
    fixed: { vpTiers: [4, 5], vpSummaryZh: '1 個 4 VP ／ 2 個以上 5 VP' },
    freeRedraw: { when: 'always', labelZh: '對手場上沒有血量 10 以上的模型：免費換一張', toDeck: false },
  },
  {
    name: '守護重任 (Burden of Trust)',
    conditionZh: '守護單位還在據點範圍內，而且我方控制該據點。',
    myTurnVp: [],
    oppTurnVp: [2, 4, 5],
    vpSummaryZh: '每個據點 2 VP（最多 5 VP）',
    drawnZh: '抽到時和每次我方回合開始時，可為每個據點指定 1 支我方單位守護。',
  },
];

/** Only these cards may be picked in Fixed mode. */
export const FIXED_SECONDARY_CATALOG = SECONDARY_OBJECTIVE_CATALOG.filter((item) => item.fixed);

/** Null for card names from an older deck. */
export function getSecondaryObjectiveMeta(name: string): SecondaryObjectiveMeta | null {
  return SECONDARY_OBJECTIVE_CATALOG.find((item) => item.name === name) ?? null;
}
