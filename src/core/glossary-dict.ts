import glossaryRaw from '../data/glossary.json' with { type: 'json' };
import type { GlossaryEntry } from '../types/schema.ts';
import { getFactionCatalogEntry } from './faction-catalog.ts';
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
 * consulting FactionConfig.glossaryTips first and then entry.factionTips[factionId]
 * (falling back to parent faction tips when extending a parent such as 'space-marines').
 * Never leaks T'au tips when viewing another faction.
 */
export function getGlossaryTipForFaction(
  entry: GlossaryEntry,
  factionId: string
): string | undefined {
  const parentId = getFactionCatalogEntry(factionId)?.extends;
  return (
    getFactionGlossaryTip(entry.id, factionId) ??
    entry.factionTips?.[factionId] ??
    (parentId ? entry.factionTips?.[parentId] : undefined)
  );
}

/**
 * Filters glossary entries to universal 11e terms plus entries belonging to the active faction
 * (and its parent faction when extending e.g. 'space-marines').
 */
export function getGlossaryEntriesForFaction(factionId: string): GlossaryEntry[] {
  const parentId = getFactionCatalogEntry(factionId)?.extends;
  return GLOSSARY_ENTRIES.filter(
    (entry) =>
      !entry.factionId ||
      entry.factionId === factionId ||
      (Boolean(parentId) && entry.factionId === parentId)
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
  'ADEPTUS ASTARTES': '阿斯塔特修士（星際戰士）',
  TACTICUS: '戰術甲 (Tacticus)',
  GRAVIS: '重甲 (Gravis)',
  PHOBOS: '恐懼甲 (Phobos)',
  CAPTAIN: '連長',
  'CHAPTER MASTER': '戰團長',
  LIEUTENANT: '副官',
  CHAPLAIN: '牧師',
  LIBRARIAN: '智庫館長',
  APOTHECARY: '藥劑師',
  ANCIENT: '旗手',
  JUDICIAR: '審判官',
  TECHMARINE: '技術軍士',
  PRIMARCH: '基因原體',
  BLADEGUARD: '劍衛',
  STERNGUARD: '肅衛',
  VICTRIX: '勝利者衛隊',
  'COMPANY HEROES': '連隊英雄',
  AGGRESSOR: '侵略者',
  ERADICATOR: '根除者',
  SCOUT: '偵察兵',
  OUTRIDER: '先驅摩托',
  ATV: '全地形戰車',
  SPEEDER: '高速艇',
  FIRESTRIKE: '火力打擊砲塔',
  GLADIATOR: '角鬥士坦克',
  IMPULSOR: '脈衝星運輸車',
  RHINO: '犀牛運兵車',
  'DROP POD': '空降倉',
  REPULSOR: '斥力坦克',
  'LAND RAIDER': '蘭德爾襲擊者',
  ULTRAMARINES: '極限戰士',
  'IMPERIAL FISTS': '帝國之拳',
  'IRON HANDS': '鋼鐵之手',
  SALAMANDERS: '火蜥蜴',
  'RAVEN GUARD': '暗鴉守衛',
  'WHITE SCARS': '白色疤痕',
  'BLOOD ANGELS': '聖血天使',
  'DARK ANGELS': '暗黑天使',
  'SANGUINARY GUARD': '聖血衛隊',
  'DEATH COMPANY': '死亡連',
  'DEATH COMPANY DREADNOUGHT': '死亡連無畏機甲',
  'DEATH COMPANY MARINES': '死亡連陸戰隊',
  'DEATH COMPANY MARINES WITH JUMP PACKS': '噴射背包死亡連',
  'BAAL PREDATOR': '巴爾掠食者戰車',
  'SANGUINARY PRIEST': '聖血牧師',
  ASTORATH: '阿斯托拉斯',
  'CHIEF LIBRARIAN MEPHISTON': '首席智庫長墨菲斯頓',
  'COMMANDER DANTE': '戰團長但丁',
  LEMARTES: '勒馬特斯',
  'THE SANGUINOR': '聖吉諾化身',
  DEATHWING: '死翼',
  RAVENWING: '鴉翼',
  'DEATHWING KNIGHTS': '死翼騎士',
  'DEATHWING TERMINATOR SQUAD': '死翼終結者小隊',
  'INNER CIRCLE COMPANIONS': '內環同行者',
  'LAND SPEEDER VENGEANCE': '復仇陸地高速艇',
  'NEPHILIM JETFIGHTER': '拿非利噴射戰機',
  'RAVENWING BLACK KNIGHTS': '鴉翼黑騎士',
  'RAVENWING COMMAND SQUAD': '鴉翼指揮小隊',
  'RAVENWING DARKSHROUD': '鴉翼暗幕高速艇',
  'RAVENWING DARK TALON': '鴉翼暗爪戰機',
  ASMODAI: '阿斯莫代',
  AZRAEL: '阿茲瑞爾',
  BELIAL: '貝利亞爾',
  EZEKIEL: '以西結',
  LAZARUS: '拉撒路',
  "LION EL'JONSON": '雄獅萊恩艾爾莊森',
  SAMMAEL: '薩麥爾',
  'SPACE WOLVES': '太空野狼',
  'BLACK TEMPLARS': '黑色聖殿',
  'WOLF GUARD': '狼衛',
  'WOLF GUARD BATTLE LEADER': '狼衛戰鬥領袖',
  'WOLF PRIEST': '狼牧師',
  'BLOOD CLAWS': '血爪戰士',
  'GREY HUNTERS': '灰獵手小隊',
  'THUNDERWOLF CAVALRY': '雷狼騎兵',
  WULFEN: '狼化戰士',
  'CRUSADER SQUAD': '十字軍小隊',
  'SWORD BRETHREN SQUAD': '劍衛兄弟會小隊',
  DEATHWATCH: '死亡守望',
  'KILL TEAM': '殺戮小隊',
  'WATCH MASTER': '守望大師',
  'WATCH CAPTAIN ARTEMIS': '守望連長阿爾忒彌斯',
  'DEATHWATCH VETERANS': '死亡守望老兵',
  'DECIMUS KILL TEAM': '德西姆斯殺戮小隊',
  'DEATHWATCH TERMINATOR SQUAD': '死亡守望終結者小隊',
  'FORTIS KILL TEAM': '堅盾殺戮小隊',
  'INDOMITOR KILL TEAM': '不屈重甲殺戮小隊',
  'SPECTRUS KILL TEAM': '幽影偵察殺戮小隊',
  'TALONSTRIKE KILL TEAM': '利爪空襲殺戮小隊',
  'CORVUS BLACKSTAR': '渡鴉黑星戰機',
  'GREY KNIGHTS': '灰騎士',
  'CASTELLAN CROWE': '堡主克羅威',
  'GRAND MASTER VOLDUS': '大導師沃爾杜斯',
  'BROTHER-CAPTAIN': '兄弟會連長',
  'BROTHERHOOD CHAMPION': '兄弟會冠軍',
  'BROTHERHOOD CHAPLAIN': '兄弟會牧師',
  'BROTHERHOOD LIBRARIAN': '兄弟會智庫館長',
  'BROTHERHOOD TECHMARINE': '兄弟會技術軍士',
  'GRAND MASTER': '灰騎士大導師',
  'GRAND MASTER IN NEMESIS DREADKNIGHT': '無畏騎士大導師',
  'VENERABLE DREADNOUGHT': '榮耀無畏機甲',
  'BROTHERHOOD TERMINATOR SQUAD': '兄弟會終結者小隊',
  'STRIKE SQUAD': '突擊小隊',
  'INTERCEPTOR SQUAD': '攔截小隊',
  'PALADIN SQUAD': '聖騎士小隊',
  'PURGATION SQUAD': '清剿小隊',
  'PURIFIER SQUAD': '淨化者小隊',
  RAZORBACK: '剃刀背運輸車',
  'NEMESIS DREADKNIGHT': '復仇者無畏騎士',
  'STORMHAWK INTERCEPTOR': '風暴鷹截擊機',
  'STORMTALON GUNSHIP': '風暴爪砲艇',
  'STORMRAVEN GUNSHIP': '風暴鴉運輸砲艇',
  'THUNDERHAWK GUNSHIP': '雷鷹砲艇',
  // Chaos Space Marines & Death Guard (11E)
  CHAOS: '混沌',
  'CHAOS UNDIVIDED': '混沌無分',
  KHORNE: '恐虐',
  TZEENTCH: '奸奇',
  NURGLE: '納垢',
  SLAANESH: '色孽',
  DAEMON: '惡魔',
  DAMNED: '受詛者',
  'HERETIC ASTARTES': '叛變阿斯塔特',
  'DARK PACTS': '黑暗契約',
  'CHAOS ICON': '混沌聖徽',
  'ABADDON THE DESPOILER': '掠奪者阿巴頓',
  CYPHER: '賽佛',
  'FABIUS BILE': '法比烏斯・拜爾',
  'HAARKEN WORLDCLAIMER': '奪世者哈肯',
  'HURON BLACKHEART': '黑心休倫',
  'KRAVEK MORNE': '克拉維克・莫恩',
  'MASTERS OF THE MAELSTROM': '大漩渦主宰團',
  'VASHTORR THE ARKIFANE': '奧秘鑄主瓦什托爾',
  'CHAOS LORD': '混沌領主',
  'CULTIST FIREBRAND': '邪教徒火烙使',
  'DARK APOSTLE': '黑暗使徒',
  'DARK COMMUNE': '黑暗公社',
  'DAEMON PRINCE': '惡魔王親',
  'LORD DISCORDANT': '不和諧領主',
  'MASTER OF EXECUTIONS': '處決大師',
  'MASTER OF POSSESSION': '附魔大師',
  'RED CORSAIRS': '紅海盜',
  SORCERER: '混沌巫師',
  'TRAITOR ENFORCER': '叛徒督戰官',
  WARPSMITH: '亞空間鐵匠',
  'CULTIST MOB': '邪教徒暴民',
  LEGIONARIES: '混沌軍團戰士',
  'ACCURSED CULTISTS': '受詛邪教徒',
  'CHAOS BIKERS': '混沌摩托車手',
  SPAWN: '混沌魔卵',
  'CHAOS TERMINATOR SQUAD': '混沌終結者小隊',
  CHOSEN: '神選者',
  'FELLGOR BEASTMEN': '邪角獸人',
  HAVOCS: '浩劫重砲手',
  MUTILATORS: '殘虐者',
  'NEMESIS CLAW': '復仇之爪',
  OBLITERATORS: '毀滅者',
  POSSESSED: '附魔戰士',
  RAPTORS: '混沌猛禽',
  'TRAITOR GUARDSMEN SQUAD': '叛徒衛兵小隊',
  'WARP TALONS': '亞空間利爪',
  'PREDATOR ANNIHILATOR': '捕食者・殲滅型',
  'PREDATOR DESTRUCTOR': '捕食者・破壞型',
  VINDICATOR: '維護者攻城砲',
  DEFILER: '褻瀆者',
  FORGEFIEND: '鍛造魔獸',
  HELBRUTE: '地獄蠻獸',
  HELDRAKE: '地獄龍機',
  'LORD OF SKULLS': '恐虐顱骨之王',
  MAULERFIEND: '虐殺魔獸',
  VENOMCRAWLER: '劇毒爬行者',
  'NOCTILITH CROWN': '黑石王冠',
  'DEATH GUARD': '死亡守衛',
  "NURGLE'S GIFT": '納垢之賜',
  AFFLICTED: '受染',
  'CONTAGION RANGE': '瘟疫光環範圍',
  MORTARION: '莫塔里安',
  TYPHUS: '泰法斯',
  'BIOLOGUS PUTRIFIER': '生物腐化師',
  'FOUL BLIGHTSPAWN': '污穢瘟疫使',
  'ICON BEARER': '瘟疫旗手',
  'LORD OF CONTAGION': '瘟疫領主',
  'LORD OF POXES': '痘瘡領主',
  'LORD OF VIRULENCE': '劇毒領主',
  'MALIGNANT PLAGUECASTER': '惡毒瘟疫法師',
  'NOXIOUS BLIGHTBRINGER': '毒霧播疫使',
  'PLAGUE SURGEON': '瘟疫外科醫',
  TALLYMAN: '疫簿計數官',
  'PLAGUE MARINES': '瘟疫陸戰隊',
  'BLIGHTLORD TERMINATORS': '枯萎領主終結者',
  'DEATHSHROUD TERMINATORS': '死亡裹屍布終結者',
  POXWALKERS: '瘟疫行屍',
  'FOETID BLOAT-DRONE': '腐臭膨脹無人機',
  'MYPHITIC BLIGHT-HAULERS': '疫病拖車',
  'PLAGUEBURST CRAWLER': '瘟疫爆裂爬行車',
  'MIASMIC MALIGNIFIER': '瘴氣惡化爐',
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
  ['ANTI-CHARACTER ', '反角色 '],
  ['ANTI-CHAOS ', '反混沌 '],
  ['ANTI-TYRANIDS ', '反泰倫蟲族 '],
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
