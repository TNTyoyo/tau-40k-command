import type { FactionCatalogEntry } from './faction-catalog.ts';

/** Words people who never played use for each army; matched on top of its name and style. */
const PLAIN_WORDS: Record<string, string> = {
  'grey-knights': '法師 魔法 超能力 騎士 銀色 獵魔 人類',
  'adeptus-custodes': '黃金 金色 護衛 保鑣 少量 人類',
  'adepta-sororitas': '修女 女生 女性 火焰 噴火 信仰 教會 人類',
  'astra-militarum': '坦克 戰車 士兵 軍隊 軍人 普通人 人類 大砲',
  'imperial-knights': '機器人 機甲 巨大 大型 騎士 少量 人類',
  'adeptus-mechanicus': '機器人 機械 機器 科技 改造人 人類',
  'imperial-agents': '間諜 刺客 殺手 審判 人類',
  ultramarines: '太空戰士 藍色 羅馬 戰士 盔甲 人類',
  'blood-angels': '吸血鬼 紅色 天使 近戰 太空戰士',
  'dark-angels': '騎士 斗篷 神祕 秘密 天使 太空戰士 機車',
  'space-wolves': '狼 維京 北歐 野獸 太空戰士',
  'black-templars': '十字軍 騎士 劍 宗教 太空戰士',
  deathwatch: '獵人 特種部隊 黑色 太空戰士',
  'space-marines': '太空戰士 盔甲 主角 新手 簡單 藍色 英雄 人類',
  'chaos-space-marines': '反派 壞人 黑色 叛徒 邪惡 惡魔 太空戰士',
  'death-guard': '殭屍 喪屍 噁心 病毒 毒 綠色 反派',
  'thousand-sons': '法師 魔法 巫師 埃及 木乃伊 藍色 反派',
  'world-eaters': '狂戰士 血 斧頭 紅色 衝 反派',
  'emperors-children': '音樂 搖滾 華麗 粉紅 紫色 劍 反派',
  'chaos-daemons': '惡魔 怪物 魔鬼 地獄 反派',
  'chaos-knights': '機器人 機甲 巨大 大型 少量 反派',
  aeldari: '精靈 法師 魔法 快速 優雅 外星人',
  drukhari: '精靈 黑暗 海盜 快速 毒 外星人',
  tyranids: '蟲 蟲族 外星人 異形 怪獸 怪物 恐龍',
  orks: '獸人 綠皮 搞笑 好笑 綠色 外星人 改裝車',
  necrons: '骷髏 骨頭 機器人 埃及 不死 死靈 外星人',
  tau: '機器人 機甲 鋼彈 射擊 槍 科技 日系 動漫 外星人',
  'genestealer-cults': '異形 外星人 邪教 礦工 埋伏 混血',
  'leagues-of-votann': '矮人 侏儒 礦工 科技 外星人',
};

/** Offered when nothing matches, and as a first step for people who do not know any army yet. */
export const STARTER_WORDS = ['機器人', '法師', '怪物', '騎士', '精靈', '骷髏', '坦克', '反派'];

export function matchesFactionSearch(
  f: Pick<FactionCatalogEntry, 'id' | 'nameZh' | 'nameEn' | 'playstyleTagZh'>,
  query: string
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [f.nameZh, f.nameEn, f.playstyleTagZh, PLAIN_WORDS[f.id] ?? ''].some((s) => s.toLowerCase().includes(q));
}
