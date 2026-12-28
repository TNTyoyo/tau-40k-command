import type { FactionConfig } from '../../core/faction-config.ts';
import metaWeeklyRaw from '../../data/meta-weekly.json' with { type: 'json' };
import {
  formatDetachmentDisplay,
  formatDetachmentIds,
  getDetachmentTerm,
  TAU_ARMY_RULE_DISPLAY,
} from '../../data/tau-terminology.ts';
import type {
  FactionBaselineData,
  FactionZhOverlay,
  MetaWeeklyData,
} from '../../types/schema.ts';
import {
  DEFAULT_TAU_ROSTER,
  STARTER_1000_TAU_ROSTER,
  VALIDATION_DEMO_TAU_ROSTER,
} from './default-roster.ts';
import { TAU_GLOSSARY_TIPS } from './glossary-tips.ts';
import { TAU_LOGIC_PLUGIN } from './plugin-logic.ts';
import tauBaselineRaw from './tau_11e.json' with { type: 'json' };
import { TAU_ROSTER_VALIDATORS } from './validators.ts';
import tauOverlayRaw from './zh-tw-overlay.json' with { type: 'json' };

function buildTauBaseline(): FactionBaselineData {
  const baseline = tauBaselineRaw as unknown as FactionBaselineData;
  const overlay = tauOverlayRaw as unknown as FactionZhOverlay;

  return {
    ...baseline,
    ruleset_version: baseline.ruleset_version ?? '11e',
    nameZh: overlay.factionNameZh,
    armyRuleNameZh: TAU_ARMY_RULE_DISPLAY,
    armyRuleTextZh: overlay.armyRuleTextZh,
    armyRules: [
      {
        id: 'tau-ftgg-army-rule',
        nameEn: baseline.armyRuleNameEn,
        nameZh: TAU_ARMY_RULE_DISPLAY,
        textEn: baseline.armyRuleTextEn,
        textZh: overlay.armyRuleTextZh,
      },
      {
        id: 'tau-v1-7-commanders',
        nameEn: 'Strategic Commander & Tactical Commander (v1.7)',
        nameZh: '戰略指揮官 / 戰術指揮官（v1.7 通用新規）',
        textEn:
          'Strategic Commander: At the start of each battle round, if a model with this ability is your WARLORD and is not destroyed, gain 1CP. Tactical Commander: Once per battle round per army, an eligible Commander/Character can reduce the CP cost of a Core Stratagem targeting their unit by 1CP.',
        textZh:
          '【戰略指揮官】每戰輪開始時，僅當具備此能力之模型為你的戰帥 (WARLORD) 且未陣亡時，方額外獲得 +1 CP（非具此能力或已陣亡則無法領取）；【戰術指揮官】對應指揮官角色每軍每戰輪限一次，可令指定其單位的核心計謀消耗 -1 CP。',
      },
    ],
    droneGlobalNoteZh: overlay.droneGlobalNoteZh,
    detachments: baseline.detachments.map((det) => {
      const detOv = overlay.detachments[det.id];
      const canonical = getDetachmentTerm(det.id);
      return {
        ...det,
        nameZh: canonical?.nameZh ?? detOv?.nameZh ?? det.nameEn,
        ruleNameZh: detOv?.ruleNameZh ?? det.ruleName,
        ruleTextZh: detOv?.ruleTextZh ?? det.ruleText,
        helpZh: detOv?.helpZh ?? det.helpZh,
        enhancements: det.enhancements.map((enh) => {
          const enhOv = overlay.enhancements[enh.id];
          return {
            ...enh,
            nameZh: enhOv?.nameZh ?? enh.nameEn,
            textZh: enhOv?.textZh ?? enh.textEn,
          };
        }),
        stratagems: det.stratagems.map((st) => {
          const stOv = overlay.stratagems[st.id];
          return {
            ...st,
            nameZh: stOv?.nameZh ?? st.nameEn,
            categoryZh: stOv?.categoryZh ?? st.categoryEn,
            whenZh: stOv?.whenZh ?? st.whenEn,
            targetZh: stOv?.targetZh ?? st.targetEn,
            effectZh: stOv?.effectZh ?? st.effectEn,
          };
        }),
      };
    }),
    units: baseline.units.map((u) => {
      const uOv = overlay.units[u.id];
      return {
        ...u,
        nameZh: uOv?.nameZh ?? u.nameEn,
        rangedWeapons: u.rangedWeapons.map((w) => ({
          ...w,
          nameZh: uOv?.weaponsZh?.[w.id] ?? w.nameEn,
        })),
        meleeWeapons: u.meleeWeapons.map((w) => ({
          ...w,
          nameZh: uOv?.weaponsZh?.[w.id] ?? w.nameEn,
        })),
        abilities: u.abilities.map((ab) => ({
          ...ab,
          textZh: uOv?.abilitiesZh?.[ab.id] ?? ab.textZh ?? ab.textEn,
        })),
      };
    }),
  };
}

const TAU_BASELINE = buildTauBaseline();
const META_WEEKLY = metaWeeklyRaw as unknown as MetaWeeklyData;

/**
 * Node-safe unified FactionConfig for T'au Empire.
 * Browser UI widgets (FtggWidget) are registered onto this config at app boot via factions/tau/index.ts.
 */
export const TAU_FACTION_CONFIG: FactionConfig = {
  id: 'tau',
  rulesetVersion: TAU_BASELINE.ruleset_version ?? '11e',
  nameZh: TAU_BASELINE.nameZh ?? '鈦帝國',
  nameEn: TAU_BASELINE.nameEn,
  shortLabel: "T'AU",
  themeAccent: {
    primary: '#E5A93C',
    secondary: '#2DD4BF',
  },
  hqSummaryZh: '指揮總部（軍團規則 · 專屬配件規範 · 已選分遣隊與態勢）',
  coverageSummaryZh: '完整收錄：62 單位（含傳奇）＋7 分遣隊＋FTGG 實戰精靈＋2,000/1,000 分範本＋每週賽事軍表',
  defaultRoster: DEFAULT_TAU_ROSTER,
  starter1000Roster: STARTER_1000_TAU_ROSTER,
  validationDemoRoster: VALIDATION_DEMO_TAU_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 舷砲、鬼船、BATTLESUIT)...',
  baseline: TAU_BASELINE,
  units: TAU_BASELINE.units,
  detachments: TAU_BASELINE.detachments,
  enhancements: TAU_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: TAU_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: META_WEEKLY.lists,
  glossaryTips: TAU_GLOSSARY_TIPS,
  validators: TAU_ROSTER_VALIDATORS,
  plugin: TAU_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '移動完成 → 進入射擊階段（開啟至上善道引導）',
    shootingChecklistStep1Zh: '在下方 FTGG 精靈選 1 隊觀測單位開標記光',
    shootingChecklistStep2Zh: '點選被引導單位開火（自動標記已射擊）',
    chargeEmptyNoteZh:
      '目前場上沒有克魯特或指揮官遠見等近戰特化單位，本軍表此階段通常可直接跳過；若需衝鋒搶點或猛烈衝擊，可直接點擊下方單位標記成功衝鋒。',
    chargeEmptyNextCtaZh: '無近戰特化單位（通常跳過）→ 進入近戰階段',
    opponentDefenseReminders: (activeUnits) => {
      const reminders: { unitName: string; note: string }[] = [];
      for (const lu of activeUnits) {
        if (lu.unitId === 'tau-ghostkeel') {
          reminders.push({
            unitName: lu.nameZh,
            note: '孤狼 12"＋每場 2 次將單發傷害歸零（匿蹤無人機）',
          });
        }
      }
      return reminders;
    },
    isMeleeSpecialist: (lu, ds) => {
      if (lu.unitId === 'tau-farsight') return true;
      if (ds?.keywords.some((k) => k.toUpperCase() === 'KROOT')) return true;
      return false;
    },
    getBattlelineUnitIds: (selectedDetachmentIds) =>
      selectedDetachmentIds.includes('tau-kroot-hunting-pack') ? ['tau-kroot-carnivores'] : [],
    getHiddenSetupNoteZh: (selectedDetachmentIds) =>
      selectedDetachmentIds.includes('tau-advanced-acquisition')
        ? `（已啟用${formatDetachmentDisplay('tau-advanced-acquisition')}：探路者與隱形戰鬥服射擊不破隱！）`
        : undefined,
    formatDetachmentDisplay: (det) => formatDetachmentDisplay(det),
    formatDetachmentIds: (detachmentIds) => formatDetachmentIds(detachmentIds),
    calculatorBonusLabelZh: 'FTGG 引導',
    calculatorBonusSubZh: 'BS 改善 1',
  },
};
