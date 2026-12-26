import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import cdRaw from './chaos_daemons_11e.json' with { type: 'json' };
import { DEFAULT_CD_ROSTER, STARTER_1000_CD_ROSTER } from './default-roster.ts';
import { CD_GLOSSARY_TIPS } from './glossary-tips.ts';
import { CD_LOGIC_PLUGIN } from './plugin-logic.ts';
import { CD_ROSTER_VALIDATORS } from './validators.ts';

export const CD_BASELINE_DATA: FactionBaselineData = cdRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Chaos Daemons (11th Edition Faction Pack · GW MFM v1.7).
 * Browser UI widget (ShadowOfChaosWidget) is attached at boot via factions/chaos-daemons/index.ts.
 */
export const CD_FACTION_CONFIG: FactionConfig = {
  id: 'chaos-daemons',
  rulesetVersion: CD_BASELINE_DATA.ruleset_version ?? '11e',
  nameZh: CD_BASELINE_DATA.nameZh ?? '混沌惡魔',
  nameEn: CD_BASELINE_DATA.nameEn,
  shortLabel: 'CD',
  themeAccent: {
    primary: '#7C3AED',
    secondary: '#DC2626',
  },
  hqSummaryZh: '亞空間裂隙總部（混沌之影三區追蹤 · 9 分遣隊 · 四神大魔與貝拉科）',
  coverageSummaryZh:
    '已上線：53 完整非傳奇單位＋9 分遣隊＋混沌之影三區互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_CD_ROSTER,
  starter1000Roster: STARTER_1000_CD_ROSTER,
  openingDetachmentId: 'cd-daemonic-incursion',
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 貝拉科、嗜血狂魔、大不淨者、萬變魔君、守密者、斯卡布蘭德、納垢靈、KHORNE、NURGLE)...',
  baseline: CD_BASELINE_DATA,
  units: CD_BASELINE_DATA.units,
  detachments: CD_BASELINE_DATA.detachments,
  enhancements: CD_BASELINE_DATA.detachments.flatMap((d) => d.enhancements),
  stratagems: CD_BASELINE_DATA.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: CD_GLOSSARY_TIPS,
  validators: CD_ROSTER_VALIDATORS,
  plugin: CD_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh:
      '檢查混沌之影三區與大魔 6" 光環覆蓋範圍！惡魔入侵影內深打可距敵 >6" 降落 → 進入射擊階段',
    shootingChecklistStep1Zh:
      '【奸奇與納垢遠程】萬變魔君、烈焰惡魔與粉紅恐魔先清理掩護步兵，為恐虐／色孽衝鋒清出通道！',
    shootingChecklistStep2Zh:
      '【貝拉科光環提醒】確認 6" 內是否開啟「晦暗陰影 (18" 不可瞄準)」保護推進中的大魔免遭遠程集火！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！惡魔入侵可留 1 CP 備用「亞空間裂隙」讓關鍵近戰大魔 6" 深打貼臉衝鋒！',
    chargeEmptyNextCtaZh: '衝鋒到位 → 進入近戰階段（為了亞空間與四神！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [
        {
          unitName: '惡魔無敵豁免（多數惡魔具備全向 4++／5++，無視敵方高 AP！）',
          note: '混沌惡魔核心防禦為無敵豁免，記得提醒自己直接擲 4++／5++（不受 AP 影響）；但須警惕敵方 [毀滅傷害] 與致命傷！',
        },
        {
          unitName: '混沌之影 · 惡魔顯化與惡魔恐懼（每回合指揮階段檢查）',
          note: '影內友軍戰鬥震懾 +1 且過檢定可回 D3 傷／復活模型；影內敵軍震懾 -1 且失敗吃 D3 致命傷！',
        },
      ];
      let hasBelakor = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (ds?.id === 'cd-belakor') hasBelakor = true;
      }
      if (hasBelakor) {
        reminders.push({
          unitName: "貝拉科 (Be'lakor · 晦暗陰影 18\" 保護光環)",
          note: '若指揮階段啟動「晦暗陰影」，貝拉科 6" 內友軍惡魔無法成為 18" 外敵方遠程射擊的目標！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) =>
      Boolean(
        ds?.keywords.some((k) =>
          [
            'KHORNE',
            'SLAANESH',
            'BLOODTHIRSTER',
            'SKARBRAND',
            'KEEPER OF SECRETS',
            'SHALAXI HELBANE',
            "BE'LAKOR",
          ].includes(k.toUpperCase())
        )
      ),
    calculatorBonusLabelZh: '恐虐暴怒 / 貝拉科重擲命中 1 / 萬變魔君 +1 力量',
    calculatorBonusSubZh: '套用大魔光環、血王座增傷或混沌之影加成',
  },
};
