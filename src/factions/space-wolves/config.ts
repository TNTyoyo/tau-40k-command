import type { FactionConfig, UnitDatasheetOverride } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import { SM_FIRST_FOUNDING_CHAPTER_UNIT_IDS } from '../space-marines/chapter-shared.ts';
import { DEFAULT_SW_ROSTER, STARTER_1000_SW_ROSTER } from './default-roster.ts';
import { SPACE_WOLVES_GLOSSARY_TIPS } from './glossary-tips.ts';
import { SPACE_WOLVES_LOGIC_PLUGIN } from './plugin-logic.ts';
import spaceWolvesBaselineRaw from './space_wolves_11e.json' with { type: 'json' };
import { SPACE_WOLVES_ROSTER_VALIDATORS } from './validators.ts';

const SPACE_WOLVES_BASELINE = spaceWolvesBaselineRaw as unknown as FactionBaselineData;

/**
 * Official GW MFM v1.6 Space Wolves exclusions:
 * - All 18 non-Space Wolves First Founding Chapter units
 * - Apothecary & Apothecary Biologis (not permitted in Space Wolves; Wolf Priests fill that role)
 */
const SPACE_WOLVES_EXCLUDED_UNIT_IDS: string[] = [
  ...SM_FIRST_FOUNDING_CHAPTER_UNIT_IDS,
  'sm-apothecary',
  'sm-apothecary-biologis',
];

const WULFEN_TWO_SLOT_RULES = [
  { keyword: 'TERMINATOR', slotsPerModel: 2, labelZh: '終結者（每模佔 2 格）' },
  { keyword: 'GRAVIS', slotsPerModel: 2, labelZh: '重甲 Gravis（每模佔 2 格）' },
  { keyword: 'JUMP PACK', slotsPerModel: 2, labelZh: '跳躍背包（每模佔 2 格）' },
  { keyword: 'WULFEN', slotsPerModel: 2, labelZh: '狼化戰士（每模佔 2 格）' },
];

/**
 * Official GW MFM v1.6 cross-datasheet LEADER/SUPPORT additions + WULFEN transport slot rules
 * applied cleanly onto inherited Space Marines datasheets.
 */
const SPACE_WOLVES_UNIT_OVERRIDES: UnitDatasheetOverride[] = [
  // Terminator Leaders/Support -> Wolf Guard Terminators
  { id: 'sm-captain-terminator', addLeaderTargets: ['sw-wolf-guard-terminators'] },
  { id: 'sm-chaplain-terminator', addLeaderTargets: ['sw-wolf-guard-terminators'] },
  { id: 'sm-librarian-terminator', addLeaderTargets: ['sw-wolf-guard-terminators'] },
  { id: 'sm-ancient-terminator', addLeaderTargets: ['sw-wolf-guard-terminators'] },
  // Phobos Leaders/Support -> Wolf Scouts
  { id: 'sm-captain-phobos', addLeaderTargets: ['sw-wolf-scouts'] },
  { id: 'sm-librarian-phobos', addLeaderTargets: ['sw-wolf-scouts'] },
  { id: 'sm-lieutenant-phobos', addLeaderTargets: ['sw-wolf-scouts'] },
  // Transport rules: WULFEN excluded from light transports, 2 slots in heavy transports
  {
    id: 'sm-drop-pod',
    transportRules: {
      capacity: 12,
      allowedKeywords: [['ADEPTUS ASTARTES', 'INFANTRY']],
      excludedKeywords: ['TERMINATOR', 'GRAVIS', 'JUMP PACK', 'WULFEN'],
      summaryZh: '容量 12 名星際戰士步兵（禁載終結者／重甲／跳躍背包／狼化戰士）',
    },
  },
  {
    id: 'sm-impulsor',
    transportRules: {
      capacity: 7,
      allowedKeywords: [
        ['ADEPTUS ASTARTES', 'TACTICUS', 'INFANTRY'],
        ['ADEPTUS ASTARTES', 'PHOBOS', 'INFANTRY'],
      ],
      excludedKeywords: ['TERMINATOR', 'GRAVIS', 'JUMP PACK', 'WULFEN'],
      summaryZh: '容量 7 名戰術甲／恐懼甲步兵（禁載終結者／重甲／跳躍背包／狼化戰士）',
    },
  },
  {
    id: 'sm-rhino',
    transportRules: {
      capacity: 12,
      allowedKeywords: [['ADEPTUS ASTARTES', 'INFANTRY']],
      excludedKeywords: ['TERMINATOR', 'GRAVIS', 'JUMP PACK', 'WULFEN'],
      summaryZh: '容量 12 名星際戰士步兵（禁載終結者／重甲／跳躍背包／狼化戰士）',
    },
  },
  {
    id: 'sm-land-raider',
    transportRules: {
      capacity: 12,
      allowedKeywords: [['ADEPTUS ASTARTES', 'INFANTRY']],
      multiSlotRules: WULFEN_TWO_SLOT_RULES,
      summaryZh: '容量 12 格步兵（終結者／重甲／跳躍背包／狼化戰士每模佔 2 格）',
    },
  },
  {
    id: 'sm-land-raider-crusader',
    transportRules: {
      capacity: 16,
      allowedKeywords: [['ADEPTUS ASTARTES', 'INFANTRY']],
      multiSlotRules: WULFEN_TWO_SLOT_RULES,
      summaryZh: '容量 16 格步兵（終結者／重甲／跳躍背包／狼化戰士每模佔 2 格）',
    },
  },
  {
    id: 'sm-land-raider-redeemer',
    transportRules: {
      capacity: 14,
      allowedKeywords: [['ADEPTUS ASTARTES', 'INFANTRY']],
      multiSlotRules: WULFEN_TWO_SLOT_RULES,
      summaryZh: '容量 14 格步兵（終結者／重甲／跳躍背包／狼化戰士每模佔 2 格）',
    },
  },
  {
    id: 'sm-repulsor',
    transportRules: {
      capacity: 14,
      allowedKeywords: [['ADEPTUS ASTARTES', 'INFANTRY']],
      multiSlotRules: WULFEN_TWO_SLOT_RULES,
      summaryZh: '容量 14 格步兵（終結者／重甲／跳躍背包／狼化戰士每模佔 2 格）',
    },
  },
  {
    id: 'sm-repulsor-executioner',
    transportRules: {
      capacity: 7,
      allowedKeywords: [['ADEPTUS ASTARTES', 'INFANTRY']],
      multiSlotRules: WULFEN_TWO_SLOT_RULES,
      summaryZh: '容量 7 格步兵（終結者／重甲／跳躍背包／狼化戰士每模佔 2 格）',
    },
  },
];

/**
 * Node-safe Space Wolves 11th Edition FactionConfig.
 * Strictly uses `extends: 'space-marines'` to inherit 67 generic Adeptus Astartes units,
 * 15 core detachments, Combat Doctrines widget, and transport rules — adding only 21 SW units & 3 SW detachments.
 */
export const SPACE_WOLVES_FACTION_CONFIG: FactionConfig = {
  id: 'space-wolves',
  extends: 'space-marines',
  excludeUnitIds: SPACE_WOLVES_EXCLUDED_UNIT_IDS,
  overrideUnits: SPACE_WOLVES_UNIT_OVERRIDES,
  addUnits: SPACE_WOLVES_BASELINE.units,
  addDetachments: SPACE_WOLVES_BASELINE.detachments,
  chapterRules: SPACE_WOLVES_BASELINE.armyRules,
  rulesetVersion: SPACE_WOLVES_BASELINE.ruleset_version ?? '11e',
  nameZh: SPACE_WOLVES_BASELINE.nameZh ?? '太空野狼',
  nameEn: SPACE_WOLVES_BASELINE.nameEn,
  shortLabel: 'SW',
  themeAccent: {
    primary: '#38BDF8',
    secondary: '#0284C7',
  },
  hqSummaryZh: '芬里斯狼牙堡指揮部（巨狼傳奇準則聯動 · 血爪／雷狼／狼衛 · 3 專屬＋15 核心分遣隊）',
  coverageSummaryZh:
    '已上線：21 專屬＋67 繼承通用星際戰士（共 88 單位）＋3 專屬／15 核心分遣隊＋巨狼傳奇準則聯動提示',
  defaultRoster: DEFAULT_SW_ROSTER,
  starter1000Roster: STARTER_1000_SW_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 羅根、拉格納、雷狼、血爪、獵頭者、WULFEN)...',
  baseline: SPACE_WOLVES_BASELINE,
  units: [],
  detachments: [],
  enhancements: [],
  stratagems: [],
  metaLists: [],
  glossaryTips: SPACE_WOLVES_GLOSSARY_TIPS,
  validators: SPACE_WOLVES_ROSTER_VALIDATORS,
  plugin: SPACE_WOLVES_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '移動完成 → 進入射擊階段（檢查巨狼傳奇毀滅準則重骰 1 與大狼 T1 深打）',
    shootingChecklistStep1Zh:
      '巨狼傳奇於「毀滅準則」下非載具遠程重骰命中 1，並可用 1 CP「狼群銳目」讓該隊致傷 +1！',
    shootingChecklistStep2Zh: '狼族斥候攻打孤立敵軍致傷 +1；灰獵手與比約恩霜火砲適合先清中場掩護',
    chargeEmptyNoteZh:
      '點選下方單位標記成功衝鋒！巨狼傳奇「突擊準則」賦予 +1 突進與衝鋒；雷狼／無畏可開 1 CP「芬里斯凶猛」直接穿牆衝鋒！',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（為了魯斯與全父！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasWgt = false;
      let hasLogan = false;
      let hasWulfen = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'sw-wolf-guard-terminators') hasWgt = true;
        if (ds.id === 'sw-logan-grimnar') hasLogan = true;
        if (ds.keywords.some((k) => k.toUpperCase() === 'WULFEN')) hasWulfen = true;
      }
      reminders.push({
        unitName: '巨狼傳奇防禦反制',
        note: '可預留 1 CP「先知禦敵 (-1 AP)」或對手射完發動「戰鬥本能」正常移動 D6" 躲回掩體！',
      });
      if (hasLogan) {
        reminders.push({
          unitName: '大狼・羅根格里姆納爾',
          note: '「巨狼狡智」靈氣：距羅根 12" 內敵方單位使用任何計謀一律 +1 CP！',
        });
      }
      if (hasWgt) {
        reminders.push({
          unitName: '狼衛終結者 (Wolf Guard Terminators)',
          note: '常駐「芬里斯衛士」：敵方攻擊 S > T 致傷 -1！',
        });
      }
      if (hasWulfen) {
        reminders.push({
          unitName: '狼化戰士 (Wulfen)',
          note: '近戰陣亡時別忘記擲 4+「死亡狂熱」臨死反擊！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      const kws = ds.keywords.map((k) => k.toUpperCase());
      return (
        kws.includes('WOLF GUARD') ||
        kws.includes('WULFEN') ||
        kws.includes('BLOOD CLAWS') ||
        kws.includes('THUNDERWOLF CAVALRY') ||
        kws.includes('TERMINATOR') ||
        kws.includes('BLADEGUARD') ||
        ds.id === 'sw-ragnar-blackmane' ||
        ds.id === 'sw-logan-grimnar' ||
        ds.id === 'sw-bjorn-the-fell-handed' ||
        ds.id === 'sw-murderfang'
      );
    },
    calculatorBonusLabelZh: '太空野狼準則／傳奇增益',
    calculatorBonusSubZh: '命中改善 1（或巨狼傳奇準則聯動）',
  },
};
