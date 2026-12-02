import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import csmBaselineRaw from './chaos_space_marines_11e.json' with { type: 'json' };
import { DEFAULT_CSM_ROSTER, STARTER_1000_CSM_ROSTER } from './default-roster.ts';
import { CSM_GLOSSARY_TIPS } from './glossary-tips.ts';
import { CSM_LOGIC_PLUGIN } from './plugin-logic.ts';
import { CSM_ROSTER_VALIDATORS } from './validators.ts';

const CSM_BASELINE = csmBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Chaos Space Marines (11th Edition Faction Pack · GW MFM v1.6).
 * Browser UI widget (DarkPactsWidget) is attached at boot via factions/chaos-space-marines/index.ts.
 */
export const CSM_FACTION_CONFIG: FactionConfig = {
  id: 'chaos-space-marines',
  rulesetVersion: CSM_BASELINE.ruleset_version ?? '11e',
  nameZh: CSM_BASELINE.nameZh ?? '混沌星際戰士',
  nameEn: CSM_BASELINE.nameEn,
  shortLabel: 'CSM',
  themeAccent: {
    primary: '#DC2626',
    secondary: '#F59E0B',
  },
  hqSummaryZh: '恐懼之眼戰幫總部（黑暗契約 · 17 分遣隊與 NIGHTMARE 互斥 · 四神盟軍）',
  coverageSummaryZh:
    '已上線：54 完整非傳奇單位＋17 分遣隊（含 NIGHTMARE 互斥檢查）＋黑暗契約互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_CSM_ROSTER,
  starter1000Roster: STARTER_1000_CSM_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 阿巴頓、神選者、軍團戰士、終結者、鍛造魔獸、DAEMON)...',
  baseline: CSM_BASELINE,
  units: CSM_BASELINE.units,
  detachments: CSM_BASELINE.detachments,
  enhancements: CSM_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: CSM_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: CSM_GLOSSARY_TIPS,
  validators: CSM_ROSTER_VALIDATORS,
  plugin: CSM_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '移動、下車與深打完成 → 進入射擊階段（發動黑暗契約！）',
    shootingChecklistStep1Zh:
      '射擊前先在上方「黑暗契約面板」擇一 [致命命中]（打重甲）或 [持續命中 1]（掃步兵），帶混沌聖徽可重擲領導檢定！',
    shootingChecklistStep2Zh:
      '漫長戰爭老兵別忘對「仇恨焦點」全重擲命中；鍛造魔獸可開惡魔重砲拿 [毀滅傷口]！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！神選者 (Chosen) 推進與撤退後依然可直接衝鋒！',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（讓銀河燃燒！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasAbaddon = false;
      let hasNemesis = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'csm-abaddon-the-despoiler') hasAbaddon = true;
        if (ds.id === 'csm-nemesis-claw') hasNemesis = true;
      }
      reminders.push({
        unitName: '防禦減穿計謀提醒',
        note: '漫長戰爭老兵／叛變劫掠者／亞空間突擊冠軍皆有 1 CP 減敵 AP-1 計謀；混沌領主小隊每輪可減 1 CP！',
      });
      if (hasAbaddon) {
        reminders.push({
          unitName: '掠奪者阿巴頓 6" 光環',
          note: '若本輪開啟「4+ 無敵豁免光環」，6" 內友軍步兵與騎乘單位皆享 4++ 無敵！',
        });
      }
      if (hasNemesis) {
        reminders.push({
          unitName: '復仇之爪 (Nemesis Claw)',
          note: '常駐 [隱匿]（遠程命中 -1），且與其接戰的敵單位禁止被對手使用計謀！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      const kws = ds.keywords.map((k) => k.toUpperCase());
      return (
        kws.includes('TERMINATOR') ||
        ds.id === 'csm-chosen' ||
        ds.id === 'csm-possessed' ||
        ds.id === 'csm-warp-talons' ||
        ds.id === 'csm-mutilators' ||
        ds.id === 'csm-maulerfiend' ||
        ds.id === 'csm-abaddon-the-despoiler' ||
        ds.id === 'csm-chaos-lord'
      );
    },
    calculatorBonusLabelZh: '黑暗契約 / 仇恨焦點增益',
    calculatorBonusSubZh: '命中重擲或 [致命命中 / 持續命中 1]',
  },
};
