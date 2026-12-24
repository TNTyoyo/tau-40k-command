import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import { DEFAULT_NEC_ROSTER, STARTER_1000_NEC_ROSTER } from './default-roster.ts';
import { NECRONS_GLOSSARY_TIPS } from './glossary-tips.ts';
import necronsBaselineRaw from './necrons_11e.json' with { type: 'json' };
import { NECRONS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { NECRONS_ROSTER_VALIDATORS } from './validators.ts';

const NECRONS_BASELINE = necronsBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Necrons (11th Edition Faction Pack · GW MFM v1.7 (2026-12-09) / App v2.9.0).
 * Browser UI widget (ReanimationProtocolsWidget) is attached at boot via factions/necrons/index.ts.
 */
export const NECRONS_FACTION_CONFIG: FactionConfig = {
  id: 'necrons',
  rulesetVersion: NECRONS_BASELINE.ruleset_version ?? '11e',
  nameZh: NECRONS_BASELINE.nameZh ?? '太空死靈',
  nameEn: NECRONS_BASELINE.nameEn,
  shortLabel: 'NEC',
  themeAccent: {
    primary: '#10B981',
    secondary: '#34D399',
  },
  hqSummaryZh: '古墓世界王朝（指揮階段結束自動復生 D3 · 6 術士輔助雙附掛 · 12 分遣隊含王朝／超空間互斥）',
  coverageSummaryZh:
    '已上線：52 完整非傳奇單位＋12 分遣隊＋指揮階段復生協議一鍵回血互動卡＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_NEC_ROSTER,
  starter1000Roster: STARTER_1000_NEC_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 死靈戰士、不朽者、冥工幽靈、末日方舟、星神、CRYPTEK)...',
  baseline: NECRONS_BASELINE,
  units: NECRONS_BASELINE.units,
  detachments: NECRONS_BASELINE.detachments,
  enhancements: NECRONS_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: NECRONS_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: NECRONS_GLOSSARY_TIPS,
  validators: NECRONS_ROSTER_VALIDATORS,
  plugin: NECRONS_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '活體金屬大陣推進就位 → 進入射擊階段',
    shootingChecklistStep1Zh:
      '確認「末日方舟」本回合靜止（獲得 [重型]＋[毀滅傷害]），「不朽者＋電漿術士」5+ 爆擊火力先清步兵！',
    shootingChecklistStep2Zh:
      '別忘「相位傳送霸主」推進自動 +6" 穿牆，「霸主」每輪可讓 1 次計謀 -1 CP！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！蠍尾毀滅者、冥工幽靈與星神碎片近戰極具威脅。',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（收割血肉生靈！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasGhostArk = false;
      let hasHexmark = false;
      let hasCtan = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'nec-ghost-ark') hasGhostArk = true;
        if (ds.id === 'nec-hexmark-destroyer') hasHexmark = true;
        if (ds.keywords.some((k) => k.toUpperCase() === "C'TAN")) hasCtan = true;
      }
      reminders.push({
        unitName: '不死軍團協議 / 復生球體防禦',
        note: '覺醒王朝 1 CP「不死軍團協議」可在對手射擊/近戰結束後立刻觸發復生；攜帶復生球體的霸主每場 1 次可讓該單位復生直接回復 D6！',
      });
      if (hasGhostArk) {
        reminders.push({
          unitName: '幽魂方舟（修復駁船）',
          note: '敵方射擊完 3" 內死靈戰士後，每回合 1 次可免費立即觸發一次復生協議！',
        });
      }
      if (hasHexmark) {
        reminders.push({
          unitName: '六臂神槍毀滅者（免費警戒射擊 2+）',
          note: '3" 內友軍被射擊時可立刻免費反擊，警戒射擊更是無視距離固定 2+ 命中！',
        });
      }
      if (hasCtan) {
        reminders.push({
          unitName: '星神碎片（活體死靈金屬）',
          note: '所有命中傷害減半＋4+ 無敵豁免＋5+ 無懼傷痛，切記確認對手武器單發傷害折半！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      return (
        ds.id === 'nec-skorpekh-destroyers' ||
        ds.id === 'nec-skorpekh-lord' ||
        ds.id === 'nec-canoptek-wraiths' ||
        ds.id === 'nec-lychguard' ||
        ds.id === 'nec-triarch-praetorians' ||
        ds.id === 'nec-flayed-ones' ||
        ds.id === 'nec-ophydian-destroyers' ||
        ds.keywords.some((k) => k.toUpperCase() === "C'TAN")
      );
    },
    calculatorBonusLabelZh: '覺醒王朝領袖 +1 命中 / 電漿術士 5+ 爆擊',
    calculatorBonusSubZh: '領袖帶隊 +1 命中、不朽者連擊 2 或重擲致傷',
  },
};
