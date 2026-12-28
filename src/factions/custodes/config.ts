import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import custodesBaselineRaw from './custodes_11e.json' with { type: 'json' };
import {
  DEFAULT_CUSTODES_ROSTER,
  STARTER_1000_CUSTODES_ROSTER,
  VALIDATION_DEMO_CUSTODES_ROSTER,
} from './default-roster.ts';
import { getKatahReactions, getSuperhumanFocusBlockZh } from './katah-reactions.ts';
import { CUSTODES_GLOSSARY_TIPS } from './glossary-tips.ts';
import { CUSTODES_LOGIC_PLUGIN } from './plugin-logic.ts';
import { CUSTODES_ROSTER_VALIDATORS } from './validators.ts';

const CUSTODES_BASELINE = custodesBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Adeptus Custodes (11th Edition Codex, App v2.9.0).
 * Browser UI widget (MartialKatahWidget) is attached at boot via factions/custodes/index.ts.
 */
export const CUSTODES_FACTION_CONFIG: FactionConfig = {
  id: 'adeptus-custodes',
  rulesetVersion: CUSTODES_BASELINE.ruleset_version ?? '11e',
  nameZh: CUSTODES_BASELINE.nameZh ?? '帝皇禁軍',
  nameEn: CUSTODES_BASELINE.nameEn,
  shortLabel: 'CUSTODES',
  themeAccent: {
    primary: '#D4AF37',
    secondary: '#B8860B',
  },
  hqSummaryZh: '指揮總部（5 條禁軍軍團規則 · 武藝型態 · 已選分遣隊與計謀）',
  coverageSummaryZh: '已上線：29 現行單位（＋7 傳奇）＋13 完整分遣隊＋Martial Ka\'tah 面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_CUSTODES_ROSTER,
  starter1000Roster: STARTER_1000_CUSTODES_ROSTER,
  validationDemoRoster: VALIDATION_DEMO_CUSTODES_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 禁軍衛隊、終結者、無畏、TERMINATOR)...',
  baseline: CUSTODES_BASELINE,
  units: CUSTODES_BASELINE.units,
  detachments: CUSTODES_BASELINE.detachments,
  enhancements: CUSTODES_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: CUSTODES_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: CUSTODES_GLOSSARY_TIPS,
  validators: CUSTODES_ROSTER_VALIDATORS,
  plugin: CUSTODES_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '移動完成 → 進入射擊階段（可開薩爾武斯）',
    shootingChecklistStep1Zh: '需要無視 BS／命中／致傷負修正時，在下方武藝面板發動【薩爾武斯】',
    shootingChecklistStep2Zh: '結算禁軍長矛／爆彈射擊並點擊單位膠囊標記已射擊',
    chargeEmptyNoteZh:
      '點擊下方單位標記本回合成功衝鋒；進入近戰階段後可透過下方「武藝型態」面板發動達卡塔萊／卡普塔里斯／倫達克斯。',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（開啟近戰武藝）',
    getBattlelineUnitIds: (selectedDetachmentIds) => {
      const ids: string[] = [];
      if (selectedDetachmentIds.includes('cust-null-maiden-vigil')) {
        ids.push('cust-prosecutors');
      }
      return ids;
    },
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasCustodes = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        const kws = [...ds.keywords, ...ds.factionKeywords].map((k) => k.toUpperCase());
        if (kws.includes('ADEPTUS CUSTODES') && !kws.includes('ANATHEMA PSYKANA')) {
          hasCustodes = true;
        }
      }
      if (hasCustodes) {
        reminders.push({
          unitName: '帝皇禁軍全軍',
          note: '帝皇之盾：對致命傷享 FNP 5+；對手近戰開始可發動【卡普塔里斯 (-1 命中)】或【達卡塔萊】',
        });
      }
      return reminders;
    },
    getReactions: (battle) => getKatahReactions(battle, CUSTODES_BASELINE),
    getStratagemBlockZh: (battle, strat) =>
      strat.nameEn === 'Superhuman Focus' ? getSuperhumanFocusBlockZh(battle, CUSTODES_BASELINE) : undefined,
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      const kws = [...ds.keywords, ...ds.factionKeywords].map((k) => k.toUpperCase());
      return kws.includes('ADEPTUS CUSTODES') && !kws.includes('ANATHEMA PSYKANA');
    },
    calculatorBonusLabelZh: '武藝／分遣隊增益',
    calculatorBonusSubZh: 'BS 改善 1',
  },
};
