import type { FactionConfig, UnitDatasheetOverride } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import { SM_FIRST_FOUNDING_CHAPTER_UNIT_IDS } from '../space-marines/chapter-shared.ts';
import bloodAngelsBaselineRaw from './blood_angels_11e.json' with { type: 'json' };
import { DEFAULT_BA_ROSTER, STARTER_1000_BA_ROSTER } from './default-roster.ts';
import { BLOOD_ANGELS_GLOSSARY_TIPS } from './glossary-tips.ts';
import { BLOOD_ANGELS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { BLOOD_ANGELS_ROSTER_VALIDATORS } from './validators.ts';

const BLOOD_ANGELS_BASELINE = bloodAngelsBaselineRaw as unknown as FactionBaselineData;

/**
 * Official GW MFM v1.6 cross-datasheet LEADER updates for Blood Angels:
 * Inherited generic Space Marines leaders gain Blood Angels bodyguard targets automatically.
 */
const BLOOD_ANGELS_UNIT_OVERRIDES: UnitDatasheetOverride[] = [
  {
    id: 'sm-captain-jump-pack',
    addLeaderTargets: ['ba-sanguinary-guard'],
  },
  {
    id: 'sm-chaplain',
    addLeaderTargets: ['ba-death-company-marines'],
  },
  {
    id: 'sm-chaplain-jump-pack',
    addLeaderTargets: ['ba-death-company-jump-packs'],
  },
];

/**
 * Node-safe Blood Angels 11th Edition FactionConfig.
 * Strictly uses `extends: 'space-marines'` to inherit all 69 generic Adeptus Astartes units,
 * 15 core detachments, Combat Doctrines widget, and transport rules — adding only 14 BA units & 3 BA detachments.
 */
export const BLOOD_ANGELS_FACTION_CONFIG: FactionConfig = {
  id: 'blood-angels',
  extends: 'space-marines',
  excludeUnitIds: SM_FIRST_FOUNDING_CHAPTER_UNIT_IDS,
  overrideUnits: BLOOD_ANGELS_UNIT_OVERRIDES,
  addUnits: BLOOD_ANGELS_BASELINE.units,
  addDetachments: BLOOD_ANGELS_BASELINE.detachments,
  chapterRules: BLOOD_ANGELS_BASELINE.armyRules,
  rulesetVersion: BLOOD_ANGELS_BASELINE.ruleset_version ?? '11e',
  nameZh: BLOOD_ANGELS_BASELINE.nameZh ?? '聖血天使',
  nameEn: BLOOD_ANGELS_BASELINE.nameEn,
  shortLabel: 'BA',
  themeAccent: {
    primary: '#EF4444',
    secondary: '#B91C1C',
  },
  hqSummaryZh: '巴爾指揮總部（戰術準則 · 聖血衛隊 · 死亡連 · 3 專屬＋15 核心分遣隊）',
  coverageSummaryZh:
    '已上線：14 專屬＋69 繼承通用星際戰士（共 83 單位）＋3 專屬／15 核心分遣隊＋戰術準則互動面板',
  defaultRoster: DEFAULT_BA_ROSTER,
  starter1000Roster: STARTER_1000_BA_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 但丁、聖血衛隊、死亡連、墨菲斯頓、JUMP PACK)...',
  baseline: BLOOD_ANGELS_BASELINE,
  units: [],
  detachments: [],
  enhancements: [],
  stratagems: [],
  metaLists: [],
  glossaryTips: BLOOD_ANGELS_GLOSSARY_TIPS,
  validators: BLOOD_ANGELS_ROSTER_VALIDATORS,
  plugin: BLOOD_ANGELS_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '移動完成 → 進入射擊階段（檢查噴射背包落點與死亡連牧師光環 12"）',
    shootingChecklistStep1Zh:
      '毀滅準則下全軍遠程獲 [突擊]；若使用天使繼承者，角色單位射擊亦可重骰命中 1 與致傷 1',
    shootingChecklistStep2Zh: '巴爾掠食者烈焰砲可先清掉敵軍炮灰，為聖血衛隊與死亡連打開衝鋒通道',
    chargeEmptyNoteZh:
      '點選下方單位標記成功衝鋒！記得啟動「突擊準則」讓突進單位直接衝鋒，但丁小隊則常駐享有突擊＋戰術準則！',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（為了聖吉列斯！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasDc = false;
      let hasSg = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        const kws = ds.keywords.map((k) => k.toUpperCase());
        if (kws.includes('DEATH COMPANY')) hasDc = true;
        if (kws.includes('SANGUINARY GUARD')) hasSg = true;
      }
      reminders.push({
        unitName: '聖血天使防禦反制',
        note: '天使繼承者可預留 1 CP 發動「巨翼之影」減偵測距離，或對手近戰結束用「飛向燃燒蒼穹」讓噴射背包單位回預備隊！',
      });
      if (hasSg) {
        reminders.push({
          unitName: '聖血衛隊 (Sanguinary Guard)',
          note: '有角色附掛時觸發「阿茲凱隆繼承人」近戰減傷，緋紅矛尖還可用 1 CP「復仇炫影」獲得 Stealth！',
        });
      }
      if (hasDc) {
        reminders.push({
          unitName: '死亡連 (Death Company)',
          note: '全隊常駐 6+ 無懼傷痛；死亡連無畏受射擊時可觸發「狂怒驅策」狂湧移動 D6+2" 逼近敵軍！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      const kws = ds.keywords.map((k) => k.toUpperCase());
      return (
        kws.includes('JUMP PACK') ||
        kws.includes('DEATH COMPANY') ||
        kws.includes('SANGUINARY GUARD') ||
        kws.includes('BLADEGUARD') ||
        kws.includes('TERMINATOR') ||
        kws.includes('CHAPLAIN') ||
        ds.id === 'ba-mephiston' ||
        ds.id === 'ba-the-sanguinor' ||
        ds.id === 'ba-captain' ||
        ds.id === 'sm-assault-intercessor-squad' ||
        ds.id === 'sm-brutalis-dreadnought'
      );
    },
    calculatorBonusLabelZh: '聖血天使角色／準則增益',
    calculatorBonusSubZh: '命中改善 1（或天使繼承者角色重骰 1）',
  },
};
