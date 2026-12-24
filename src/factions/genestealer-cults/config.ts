import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import gscBaselineRaw from './genestealer_cults_11e.json' with { type: 'json' };
import { DEFAULT_GSC_ROSTER, STARTER_1000_GSC_ROSTER } from './default-roster.ts';
import { GSC_GLOSSARY_TIPS } from './glossary-tips.ts';
import { GSC_LOGIC_PLUGIN } from './plugin-logic.ts';
import { GSC_ROSTER_VALIDATORS } from './validators.ts';

const GSC_BASELINE = gscBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Genestealer Cults (11th Edition Faction Pack · GW MFM v1.7 (2026-12-09) / App v2.9.0).
 * Browser UI widget (CultAmbushWidget) is attached at boot via factions/genestealer-cults/index.ts.
 */
export const GSC_FACTION_CONFIG: FactionConfig = {
  id: 'genestealer-cults',
  rulesetVersion: GSC_BASELINE.ruleset_version ?? '11e',
  nameZh: GSC_BASELINE.nameZh ?? '基因竊取者教派',
  nameEn: GSC_BASELINE.nameEn,
  shortLabel: 'GSC',
  themeAccent: {
    primary: '#EA580C',
    secondary: '#9333EA',
  },
  hqSummaryZh: '底巢起義總部（教派伏擊復甦點數池 · 9 分遣隊含 HOSTS 互斥與 SUPPORT 雙附掛）',
  coverageSummaryZh:
    '已上線：24 完整非傳奇單位＋9 分遣隊＋教派伏擊復甦互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_GSC_ROSTER,
  starter1000Roster: STARTER_1000_GSC_ROSTER,
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 族長、大長老、恩澤腦怪、新兵、侍僧、畸變、純種、阿基里斯、歌利亞、ABERRANTS)...',
  baseline: GSC_BASELINE,
  units: GSC_BASELINE.units,
  detachments: GSC_BASELINE.detachments,
  enhancements: GSC_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: GSC_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: GSC_GLOSSARY_TIPS,
  validators: GSC_ROSTER_VALIDATORS,
  plugin: GSC_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '深打與歌利亞運輸車到位（記得預留 6" 地道潛行或 9" 交叉火力射界！）→ 進入射擊階段',
    shootingChecklistStep1Zh:
      '【射擊優先順序】先由「阿基里斯越野車」命中敵軍觸發「交叉火力（全軍 AP +1）」，再由「歌利亞卡車」點名幫下車步兵全重擲致傷！',
    shootingChecklistStep2Zh:
      '【爆破與手榴彈】爆破專家每回合免費 0 CP 手榴彈；火槍侍僧打據點敵軍全重擲致傷！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！純種基因竊取者突進後可衝鋒，畸變巨力體配生物噬師／憎惡體可正面碾壓重甲！',
    chargeEmptyNextCtaZh: '衝鋒到位 → 進入近戰階段（起義之日已至！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [
        {
          unitName: '教派伏擊標記防禦（敵方 8" 移除警戒 ＋ 移動末進場）',
          note: '對手移動階段結束時，若敵軍未走到伏擊標記 8" 內，別忘記立刻從標記 3" 內（第 1 輪起即可！）進場增援並壓制據點！',
        },
      ];
      let hasAberrants = false;
      let hasLocus = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'gsc-aberrants' || ds.id === 'gsc-abominant') hasAberrants = true;
        if (ds.id === 'gsc-locus') hasLocus = true;
      }
      if (hasAberrants) {
        reminders.push({
          unitName: '畸變巨力體／憎惡體（T6 + FNP 5+ ＋ 受傷 -1 致傷）',
          note: '畸變巨力體帶 5+ 無懼傷痛，被力量高於韌性武器打中時對手致傷檢定 -1！',
        });
      }
      if (hasLocus) {
        reminders.push({
          unitName: '秘教衛士（先攻 Fights First 保鏢！）',
          note: '秘教衛士給予附掛小隊「先攻」，被衝鋒時可率先反斬敵軍突擊單位！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) =>
      Boolean(
        ds?.keywords.some((k) =>
          ['PATRIARCH', 'ABOMINANT', 'ABERRANTS', 'PURESTRAIN GENESTEALERS', 'HYBRID METAMORPHS', 'LOCUS'].includes(
            k.toUpperCase()
          )
        )
      ),
    calculatorBonusLabelZh: '交叉火力 AP+1 / 飛昇進場 [連擊 1] / 卡車下車全重擲致傷',
    calculatorBonusSubZh: '先套用阿基里斯越野車 AP+1、深打進場 [連擊 1] 或大長老重擲命中',
  },
};
