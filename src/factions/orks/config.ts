import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import orksBaselineRaw from './orks_11e.json' with { type: 'json' };
import {
  DEFAULT_ORKS_ROSTER,
  STARTER_1000_ORKS_ROSTER,
  VALIDATION_DEMO_ORKS_ROSTER,
} from './default-roster.ts';
import { ORKS_GLOSSARY_TIPS } from './glossary-tips.ts';
import { ORKS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { ORKS_ROSTER_VALIDATORS } from './validators.ts';

const ORKS_BASELINE = orksBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Orks (11th Edition Codex · GW MFM v1.7 (2026-12-09) / App v2.9.0).
 * Browser UI widget (WaaaghWidget) is attached at boot via factions/orks/index.ts.
 */
export const ORKS_FACTION_CONFIG: FactionConfig = {
  id: 'orks',
  rulesetVersion: ORKS_BASELINE.ruleset_version ?? '11e',
  nameZh: ORKS_BASELINE.nameZh ?? '歐克蠻人',
  nameEn: ORKS_BASELINE.nameEn,
  shortLabel: 'ORKS',
  themeAccent: {
    primary: '#22C55E',
    secondary: '#15803D',
  },
  hqSummaryZh: '指揮總部（Waaagh! 狂潮 · 老大威權 · 15 個分遣隊與計謀）',
  coverageSummaryZh:
    '已上線：55 完整非傳奇單位＋15 分遣隊＋Waaagh! 互動面板＋2,000/1,000 分範本（賽事軍表整理中）',
  defaultRoster: DEFAULT_ORKS_ROSTER,
  starter1000Roster: STARTER_1000_ORKS_ROSTER,
  validationDemoRoster: VALIDATION_DEMO_ORKS_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 歐克小子、加茲庫爾、卡車、WARBOSS)...',
  baseline: ORKS_BASELINE,
  units: ORKS_BASELINE.units,
  detachments: ORKS_BASELINE.detachments,
  enhancements: ORKS_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: ORKS_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: ORKS_GLOSSARY_TIPS,
  validators: ORKS_ROSTER_VALIDATORS,
  plugin: ORKS_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '移動完成 → 進入射擊階段（記住突進可重擲）',
    shootingChecklistStep1Zh: '激昂 (Riled Up) 期間全軍遠程獲 [突擊]；運輸車別忘「射擊甲板」乘客射擊',
    shootingChecklistStep2Zh: '結算噠咔射擊與炸彈史奎格，點擊單位膠囊標記已射擊',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒；若本回合已開啟 Waaagh!（激昂），突進過的單位依然能宣告衝鋒！',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（砍翻他們！）',
    getBattlelineUnitIds: (selectedDetachmentIds) => {
      const extra: string[] = [];
      if (selectedDetachmentIds.includes('orks-runt-swarm')) {
        extra.push('ork-gretchin');
      }
      if (selectedDetachmentIds.includes('orks-taktikal-brigade')) {
        extra.push('ork-stormboyz');
      }
      if (selectedDetachmentIds.includes('orks-kult-of-speed')) {
        extra.push('ork-warbikers');
      }
      return extra;
    },
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasWaaaghUnit = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.abilities.some((a) => a.nameEn === 'Waaagh!')) {
          hasWaaaghUnit = true;
        }
      }
      if (hasWaaaghUnit) {
        reminders.push({
          unitName: '歐克蠻人全軍',
          note: '若 Waaagh!（激昂）啟動中，全軍享 5+ 無敵豁免；近戰可留 1 CP 備用「歐克永不言敗 (4+/3+ 臨終反擊)」',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      const kws = ds.keywords.map((k) => k.toUpperCase());
      return (
        kws.includes('WARBOSS') ||
        kws.includes('MEGA ARMOUR') ||
        kws.includes('BEAST SNAGGA') ||
        kws.includes('MOB') ||
        ds.id === 'ork-nobz' ||
        ds.id === 'ork-breaka-boyz' ||
        ds.id === 'ork-stormboyz' ||
        ds.id === 'ork-deff-dread' ||
        ds.id === 'ork-gorkanaut' ||
        ds.id === 'ork-stompa'
      );
    },
    calculatorBonusLabelZh: '歐克分遣隊／激昂增益',
    calculatorBonusSubZh: '命中改善 1',
  },
};
