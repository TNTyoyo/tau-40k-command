import glossaryRaw from '../data/glossary.json' with { type: 'json' };
import type { GlossaryEntry } from '../types/schema.ts';
import { getFactionGlossaryTip } from './faction-registry.ts';

export const GLOSSARY_ENTRIES: GlossaryEntry[] = (
  glossaryRaw as unknown as GlossaryEntry[]
).map((entry) => ({
  ...entry,
  coreRule: entry.coreRule ?? entry.exactRule ?? '',
  exactRule: entry.exactRule ?? entry.coreRule ?? '',
}));

/**
 * Returns the faction-specific tactical tip for a glossary entry (if any),
 * consulting FactionConfig.glossaryTips first and then entry.factionTips[factionId].
 * Never leaks T'au tips when viewing another faction.
 */
export function getGlossaryTipForFaction(
  entry: GlossaryEntry,
  factionId: string
): string | undefined {
  return getFactionGlossaryTip(entry.id, factionId) ?? entry.factionTips?.[factionId];
}

/**
 * Filters glossary entries to universal 11e terms plus entries belonging to the active faction.
 */
export function getGlossaryEntriesForFaction(factionId: string): GlossaryEntry[] {
  return GLOSSARY_ENTRIES.filter(
    (entry) => !entry.factionId || entry.factionId === factionId
  );
}

const ROLE_ZH_MAP: Record<string, string> = {
  'Epic Hero': '史詩英雄',
  Character: '角色',
  Battleline: '戰線',
  'Dedicated Transport': '專屬運輸載具',
  Fortification: '防禦工事',
  Other: '其他',
};

const KEYWORD_EXACT_ZH: Record<string, string> = {
  ASSAULT: '突擊',
  HEAVY: '重型',
  'TWIN-LINKED': '雙聯',
  'LETHAL HITS': '致命命中',
  'DEVASTATING WOUNDS': '毀滅創傷',
  'IGNORES COVER': '無視掩體',
  'INDIRECT FIRE': '間接射擊',
  HAZARDOUS: '危險',
  PISTOL: '手槍',
  PRECISION: '精準',
  TORRENT: '洪流',
  'ONE SHOT': '單發',
  'EXTRA ATTACKS': '額外攻擊',
  LANCE: '長槍',
  BLAST: '爆炸',
  HOOKED: '鉤索',
  VEHICLE: '載具',
  WALKER: '步行機甲',
  FLY: '飛行',
  CHARACTER: '角色',
  'EPIC HERO': '史詩英雄',
  INFANTRY: '步兵',
  BATTLELINE: '戰線',
  'DEDICATED TRANSPORT': '專屬運輸載具',
  TRANSPORT: '運輸載具',
  GRENADES: '手榴彈',
  SMOKE: '煙霧',
  FORTIFICATION: '防禦工事',
  AIRCRAFT: '飛行器',
  TITANIC: '泰坦',
  TOWERING: '高聳',
  BEAST: '野獸',
  MOUNTED: '騎乘',
  MONSTER: '怪獸',
  FRAME: '框架',
  BATTLESUIT: '戰鬥服',
  COMMANDER: '指揮官',
  CRISIS: '危機',
  RIPTIDE: '激流',
  MARKERLIGHT: '標記光',
  'LONE OPERATIVE': '孤獨特工',
  STEALTH: '隱匿',
  INFILTRATORS: '滲透者',
  'DEEP STRIKE': '深打',
  AUXILIARY: '盟軍',
  KROOT: '克魯特',
  VESPID: '胡蜂',
  ETHEREAL: '以太',
  SHAPER: '塑形者',
  TIDEWALL: '潮牆',
  DRONE: '無人機',
  LEGENDS: '傳奇',
  'T\'AU EMPIRE': '鈦帝國',
  'ADEPTUS CUSTODES': '帝皇禁軍',
  'ANATHEMA PSYKANA': '靜默修女',
  'TRUSTED SENTINEL': '信賴衛士',
  'SHIELD-CAPTAIN': '盾牌連長',
  'SUPREME COMMANDER': '最高指揮官',
  'CLOSE-QUARTERS': '近距激戰',
  SUPPORT: '支援單位',
  'GRAV-ASSAULT': '反重力突擊',
  CALADIUS: '卡拉迪烏斯',
  DREADNOUGHT: '無畏機甲',
  TERMINATOR: '終結者',
  PSYKER: '靈能者',
  'FIGHTS FIRST': '先攻',
  'IMPERIUM': '帝國',
  ORKS: '歐克蠻人',
  WARBOSS: '戰爭老大',
  'BIG MEK': '大技霸',
  'MEGA ARMOUR': '兆甲',
  'BEAST SNAGGA': '野獸獵手',
  'SPEED FREEKS': '極速狂徒',
  GROTS: '屁精',
  WAGON: '戰車',
  MOB: '暴民群',
  MOBILE: '靈動',
  'JUMP PACK': '跳躍背包',
  RUNTHERD: '屁精牧人',
  EXPLOSIVES: '爆裂物',
  HUNTER: '巨獸獵殺',
  'SUPA-HAZARDOUS': '超級危險',
  PSYCHIC: '靈能',
  'WAAAGH!': 'Waaagh! 狂潮',
  'RILED UP': '激昂',
  'DA BOSS': '老大威權',
  'UNSTABLE ENERGIES': '不穩定靈能',
  'SUPER-HEAVY WALKER': '超重型步行機甲',
  'DEVASTATING WOUNDS: MONSTER/VEHICLE': '毀滅創傷：怪獸／載具',
  'DEVASTATING WOUNDS: INFANTRY': '毀滅創傷：步兵',
  'SUSTAINED HITS 2: MONSTER/VEHICLE': '連擊 2：怪獸／載具',
  'LETHAL HITS: NON-MONSTER/VEHICLE': '致命命中：非怪獸／載具',
};

const PARAMETERIZED_PREFIX_ZH: [string, string][] = [
  ['RAPID FIRE ', '速射 '],
  ['SUSTAINED HITS ', '連擊 '],
  ['MELTA ', '熱熔 '],
  ['BLAST ', '爆炸 '],
  ['CLEAVE ', '劈斬 '],
  ['LETHAL HITS: ', '致命命中：'],
  ['DEVASTATING WOUNDS: ', '毀滅創傷：'],
  ['ANTI-NON-MONSTER/VEHICLE ', '反非怪獸／載具 '],
  ['ANTI-MONSTER/VEHICLE ', '反怪獸／載具 '],
  ['ANTI-PSYKER ', '反靈能 '],
  ['ANTI-VEHICLE ', '反載具 '],
  ['ANTI-INFANTRY ', '反步兵 '],
  ['ANTI-MONSTER ', '反怪獸 '],
  ['ANTI-FLY ', '反飛行 '],
  ['ANTI-TITANIC ', '反泰坦 '],
  ['SCOUTS ', '斥候 '],
  ['FEEL NO PAIN ', '無懼傷痛 '],
];

export function formatRoleZh(role: string): string {
  return ROLE_ZH_MAP[role] ?? role;
}

export function findGlossaryEntry(rawTerm: string): GlossaryEntry | undefined {
  const lower = rawTerm.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const exact = GLOSSARY_ENTRIES.find((entry) =>
    entry.terms.some((t) => t.toLowerCase().replace(/^\[|\]$/g, '') === lower)
  );
  if (exact) return exact;

  return GLOSSARY_ENTRIES.find((entry) =>
    entry.terms.some((t) => {
      const tl = t.toLowerCase().replace(/^\[|\]$/g, '');
      return (
        lower.startsWith(tl + ' ') ||
        lower.startsWith(tl + ':') ||
        (tl.endsWith('-') && lower.startsWith(tl))
      );
    })
  );
}

export function formatKeywordZh(rawLabel: string): string {
  const clean = rawLabel.trim().replace(/^\[|\]$/g, '');
  const upper = clean.toUpperCase();
  if (KEYWORD_EXACT_ZH[upper]) return KEYWORD_EXACT_ZH[upper];

  for (const [enPrefix, zhPrefix] of PARAMETERIZED_PREFIX_ZH) {
    if (upper.startsWith(enPrefix)) {
      return `${zhPrefix}${clean.slice(enPrefix.length).trim()}`;
    }
  }

  const entry = findGlossaryEntry(clean);
  if (entry) return entry.terms[0];
  return clean;
}
