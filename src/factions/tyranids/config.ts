import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import { DEFAULT_TYR_ROSTER, STARTER_1000_TYR_ROSTER } from './default-roster.ts';
import { TYRANIDS_GLOSSARY_TIPS } from './glossary-tips.ts';
import { TYRANIDS_LOGIC_PLUGIN } from './plugin-logic.ts';
import tyranidsBaselineRaw from './tyranids_11e.json' with { type: 'json' };
import { TYRANIDS_ROSTER_VALIDATORS } from './validators.ts';

const TYRANIDS_BASELINE = tyranidsBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Tyranids (11th Edition Faction Pack · GW MFM v1.7 (2026-12-09) / App v2.9.0).
 * Browser UI widget (SynapseShadowWidget) is attached at boot via factions/tyranids/index.ts.
 */
export const TYRANIDS_FACTION_CONFIG: FactionConfig = {
  id: 'tyranids',
  rulesetVersion: TYRANIDS_BASELINE.ruleset_version ?? '11e',
  nameZh: TYRANIDS_BASELINE.nameZh ?? '泰倫蟲族',
  nameEn: TYRANIDS_BASELINE.nameEn,
  shortLabel: 'TYR',
  themeAccent: {
    primary: '#C026D3',
    secondary: '#F5F0E6',
  },
  hqSummaryZh: '蟲巢艦隊中樞（突觸 6" 3D6 震懾＆近戰 +1S · 亞空間陰影全場震撼 · 10 分遣隊）',
  coverageSummaryZh:
    '已上線：52 完整非傳奇單位＋10 分遣隊＋突觸／亞空間陰影互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_TYR_ROSTER,
  starter1000Roster: STARTER_1000_TYR_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 蟲巢暴君、諾恩使者、外分泌、腦蟲、利克特、SYNAPSE)...',
  baseline: TYRANIDS_BASELINE,
  units: TYRANIDS_BASELINE.units,
  detachments: TYRANIDS_BASELINE.detachments,
  enhancements: TYRANIDS_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: TYRANIDS_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: TYRANIDS_GLOSSARY_TIPS,
  validators: TYRANIDS_ROSTER_VALIDATORS,
  plugin: TYRANIDS_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '蟲群推進與深打就位 → 進入射擊階段',
    shootingChecklistStep1Zh:
      '外分泌重砲蟲先開火標記目標 → 全軍本階段射擊該目標重擲命中 1；暴君 6" 光環賦予遠程 [突擊]＋[致命命中]！',
    shootingChecklistStep2Zh:
      '生體迫擊砲蟲記得免費播種 1 顆孢子雷卡位／做次要任務；石像鬼射完別忘再飛 6" 搶點！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！確認目標是否在突觸 6" 內（近戰力量 S +1）！',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（吞噬生物質！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasMaleceptor = false;
      let hasTfex = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'tyr-maleceptor') hasMaleceptor = true;
        if (ds.id === 'tyr-tyrannofex') hasTfex = true;
      }
      reminders.push({
        unitName: '突觸網路防禦與亞空間陰影',
        note: '對手指揮階段計分前是釋放「亞空間陰影」搶分的最佳時機！突觸內 1 CP「急速再生」直接給 5+ 無懼傷痛。',
      });
      if (hasMaleceptor) {
        reminders.push({
          unitName: '惡念腦獸 6" 腦波擴散光環',
          note: '6" 內敵軍攻擊命中 -1（半血以下敵軍連致傷也 -1）！',
        });
      }
      if (hasTfex) {
        reminders.push({
          unitName: '暴君重砲巨獸（堅韌生物）',
          note: '每場限 1 次可將 1 發命中的重武器傷害直接歸 0！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      return (
        ds.id === 'tyr-genestealers' ||
        ds.id === 'tyr-broodlord' ||
        ds.id === 'tyr-hormagaunts' ||
        ds.id === 'tyr-haruspex' ||
        ds.id === 'tyr-trygon' ||
        ds.id === 'tyr-mawloc' ||
        ds.id === 'tyr-screamer-killer' ||
        ds.id === 'tyr-norn-assimilator' ||
        ds.id === 'tyr-norn-emissary' ||
        ds.id === 'tyr-the-swarmlord' ||
        ds.id === 'tyr-old-one-eye'
      );
    },
    calculatorBonusLabelZh: '突觸網路 / 入侵艦隊超級適應',
    calculatorBonusSubZh: '突觸 6" 近戰 S+1 或 [致命命中 / 連擊 1]',
  },
};
