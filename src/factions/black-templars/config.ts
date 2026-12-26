import type { FactionConfig, UnitDatasheetOverride } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import { SM_FIRST_FOUNDING_CHAPTER_UNIT_IDS } from '../space-marines/chapter-shared.ts';
import blackTemplarsBaselineRaw from './black_templars_11e.json' with { type: 'json' };
import { DEFAULT_BT_ROSTER, STARTER_1000_BT_ROSTER } from './default-roster.ts';
import { BLACK_TEMPLARS_GLOSSARY_TIPS } from './glossary-tips.ts';
import { BLACK_TEMPLARS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { BLACK_TEMPLARS_ROSTER_VALIDATORS } from './validators.ts';

const BLACK_TEMPLARS_BASELINE = blackTemplarsBaselineRaw as unknown as FactionBaselineData;

/**
 * Official GW MFM v1.7 Black Templars exclusions:
 * - All 18 non-Black Templars First Founding Chapter units
 * - ALL 3 Space Marines PSYKER (Librarian) units (Abhor the Witch!)
 * - 6 generic Space Marines vehicles replaced by Black Templars Multi-melta variants
 */
const BLACK_TEMPLARS_EXCLUDED_UNIT_IDS: string[] = [
  ...SM_FIRST_FOUNDING_CHAPTER_UNIT_IDS,
  // Zero PSYKER units allowed in Black Templars
  'sm-librarian',
  'sm-librarian-phobos',
  'sm-librarian-terminator',
  // Replaced by Black Templars MFM v1.7 Multi-melta Chapter variants
  'sm-impulsor',
  'sm-gladiator-lancer',
  'sm-gladiator-reaper',
  'sm-gladiator-valiant',
  'sm-repulsor',
  'sm-repulsor-executioner',
];

/**
 * Official GW MFM v1.7 cross-datasheet LEADER/SUPPORT additions onto inherited Space Marines characters.
 */
const BLACK_TEMPLARS_UNIT_OVERRIDES: UnitDatasheetOverride[] = [
  { id: 'sm-captain', addLeaderTargets: ['bt-crusader-squad', 'bt-sword-brethren-squad'] },
  { id: 'sm-chaplain', addLeaderTargets: ['bt-crusader-squad', 'bt-sword-brethren-squad'] },
  { id: 'sm-techmarine', addLeaderTargets: ['bt-crusader-squad', 'bt-sword-brethren-squad'] },
  { id: 'sm-ancient', addLeaderTargets: ['bt-crusader-squad', 'bt-sword-brethren-squad'] },
  { id: 'sm-apothecary', addLeaderTargets: ['bt-crusader-squad', 'bt-sword-brethren-squad'] },
  { id: 'sm-judiciar', addLeaderTargets: ['bt-crusader-squad', 'bt-sword-brethren-squad'] },
  { id: 'sm-lieutenant', addLeaderTargets: ['bt-crusader-squad', 'bt-sword-brethren-squad'] },
];

/**
 * Node-safe Black Templars 11th Edition FactionConfig.
 * Strictly uses `extends: 'space-marines'` to inherit 60 generic non-PSYKER Adeptus Astartes units,
 * 15 core detachments, Combat Doctrines widget, and transport rules — adding 15 BT units & 3 BT detachments.
 */
export const BLACK_TEMPLARS_FACTION_CONFIG: FactionConfig = {
  id: 'black-templars',
  extends: 'space-marines',
  excludeUnitIds: BLACK_TEMPLARS_EXCLUDED_UNIT_IDS,
  excludedArmyRuleIds: ['sm-rule-librarius'],
  overrideUnits: BLACK_TEMPLARS_UNIT_OVERRIDES,
  addUnits: BLACK_TEMPLARS_BASELINE.units,
  addDetachments: BLACK_TEMPLARS_BASELINE.detachments,
  chapterRules: BLACK_TEMPLARS_BASELINE.armyRules,
  rulesetVersion: BLACK_TEMPLARS_BASELINE.ruleset_version ?? '11e',
  nameZh: BLACK_TEMPLARS_BASELINE.nameZh ?? '黑色聖殿',
  nameEn: BLACK_TEMPLARS_BASELINE.nameEn,
  shortLabel: 'BT',
  themeAccent: {
    primary: '#E2E8F0',
    secondary: '#DC2626',
  },
  hqSummaryZh: '永恆遠征指揮部（戰術準則 · 聖殿誓言 · 嚴禁智庫 · 3 專屬＋15 核心分遣隊）',
  coverageSummaryZh:
    '已上線：15 專屬＋60 繼承非靈能星際戰士（共 75 單位，零 PSYKER）＋3 專屬／15 核心分遣隊＋聖殿誓言追蹤',
  defaultRoster: DEFAULT_BT_ROSTER,
  starter1000Roster: STARTER_1000_BT_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 赫爾布雷希特、帝皇冠軍、十字軍、劍衛、CRUSADER)...',
  baseline: BLACK_TEMPLARS_BASELINE,
  units: [],
  detachments: [],
  enhancements: [],
  stratagems: [],
  metaLists: [],
  glossaryTips: BLACK_TEMPLARS_GLOSSARY_TIPS,
  // 聖殿嚴禁智庫：詞典不列母陣營的智庫靈能詞條。
  hiddenGlossaryEntryIds: ['sm-librarius'],
  validators: BLACK_TEMPLARS_ROSTER_VALIDATORS,
  plugin: BLACK_TEMPLARS_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '移動完成 → 進入射擊階段（檢查聖殿誓言鎖定據點與運輸車突擊位置）',
    shootingChecklistStep1Zh:
      '黑色聖殿所有角鬥士／脈衝星／斥力裝甲皆可掛載多管熱熔砲，中近距火力強勁',
    shootingChecklistStep2Zh: '若選用「捍衛帝皇榮耀」誓言，步兵突進後依然可執行任務動作 (Action)！',
    chargeEmptyNoteZh:
      '點選下方單位標記成功衝鋒！元帥親衛的劍衛在據點上近戰 +1 A，配合「迎接一切挑戰」打高韌單位致傷 +1！',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（絕不憐憫！絕不悔恨！絕不畏懼！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasCrusaders = false;
      let hasSwordBrethren = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'bt-crusader-squad') hasCrusaders = true;
        if (ds.id === 'bt-sword-brethren-squad') hasSwordBrethren = true;
      }
      reminders.push({
        unitName: '誓言十字軍防禦反制',
        note: '對手移動進入步兵 8" 內可開 1 CP「異端必遭懲戒」狂湧 D6"；被衝鋒可開「恐懼十字軍」逼對手震撼檢定 -1！',
      });
      if (hasCrusaders) {
        reminders.push({
          unitName: '十字軍小隊 (Crusader Squad)',
          note: '遭射擊出現戰損時記得發動「正義狂熱」狂湧 D6"（神皇之拳可撲向最近據點並開 1 CP「不屈天使」S > T 致傷 -1）！',
        });
      }
      if (hasSwordBrethren) {
        reminders.push({
          unitName: '劍衛兄弟會 (Sword Brethren)',
          note: '若裝有「西吉斯蒙德繼承者」升級則全隊常駐先攻 (Fights First)，對手衝鋒也會被我方先砍！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      const kws = ds.keywords.map((k) => k.toUpperCase());
      return (
        kws.includes('CRUSADER SQUAD') ||
        kws.includes('SWORD BRETHREN SQUAD') ||
        kws.includes('BLADEGUARD') ||
        kws.includes('TERMINATOR') ||
        kws.includes('CHAPLAIN') ||
        ds.id === 'bt-high-marshal-helbrecht' ||
        ds.id === 'bt-emperors-champion' ||
        ds.id === 'bt-marshal' ||
        ds.id === 'bt-castellan' ||
        ds.id === 'sm-assault-intercessor-squad'
      );
    },
    calculatorBonusLabelZh: '黑色聖殿誓言／準則增益',
    calculatorBonusSubZh: '命中改善 1（或迎接一切挑戰近戰 +1 致傷）',
  },
};
