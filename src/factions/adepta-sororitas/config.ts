import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import adeptaSororitasBaselineRaw from './adepta_sororitas_11e.json' with { type: 'json' };
import { DEFAULT_AS_ROSTER, STARTER_1000_AS_ROSTER } from './default-roster.ts';
import { ADEPTA_SORORITAS_GLOSSARY_TIPS } from './glossary-tips.ts';
import { ADEPTA_SORORITAS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { ADEPTA_SORORITAS_ROSTER_VALIDATORS } from './validators.ts';

const ADEPTA_SORORITAS_BASELINE = adeptaSororitasBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Adepta Sororitas (11th Edition Faction Pack · GW MFM v1.6).
 * Browser UI widget (MiracleDiceWidget) is attached at boot via factions/adepta-sororitas/index.ts.
 */
export const ADEPTA_SORORITAS_FACTION_CONFIG: FactionConfig = {
  id: 'adepta-sororitas',
  rulesetVersion: ADEPTA_SORORITAS_BASELINE.ruleset_version ?? '11e',
  nameZh: ADEPTA_SORORITAS_BASELINE.nameZh ?? '戰鬥修女',
  nameEn: ADEPTA_SORORITAS_BASELINE.nameEn,
  shortLabel: 'AS',
  themeAccent: {
    primary: '#E11D48',
    secondary: '#F59E0B',
  },
  hqSummaryZh: '國教修女會總部（信仰奇蹟骰池 · Leader + Support 雙領袖 · 8 分遣隊含尊崇互斥）',
  coverageSummaryZh:
    '已上線：33 完整非傳奇單位＋8 分遣隊＋信仰奇蹟骰池互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_AS_ROSTER,
  starter1000Roster: STARTER_1000_AS_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 莫文瓦爾、聖潔萊斯汀、戰鬥修女、典範戰甲、懲戒者、獻祭戰車、SUPPORT)...',
  baseline: ADEPTA_SORORITAS_BASELINE,
  units: ADEPTA_SORORITAS_BASELINE.units,
  detachments: ADEPTA_SORORITAS_BASELINE.detachments,
  enhancements: ADEPTA_SORORITAS_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: ADEPTA_SORORITAS_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: ADEPTA_SORORITAS_GLOSSARY_TIPS,
  validators: ADEPTA_SORORITAS_ROSTER_VALIDATORS,
  plugin: ADEPTA_SORORITAS_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '修女連隊與典範戰甲就位（獻祭／犀牛搶點，別忘記聖像 4+ 領奇蹟骰！）→ 進入射擊階段',
    shootingChecklistStep1Zh:
      '先讓「獻祭戰車 (Immolator)」命中剝除目標掩體，再讓「懲戒者坦克 (Castigator)」先打上全軍 AP +1！',
    shootingChecklistStep2Zh:
      '高點數奇蹟骰（5/6）優先留給「莫文瓦爾＋典範戰甲」的多管熱熔傷害或關鍵 4+ 無敵豁免；每單位每階段限發動 1 次信仰奇蹟（信仰軍團可 2 次）！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！可用奇蹟骰替換衝鋒 2D6 中的 1 顆骰子，穩定送入聖潔衛隊、典範戰甲與悔罪修女！',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（以帝皇之名！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasSacresants = false;
      let hasCelestine = false;
      let hasVahl = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'as-celestian-sacresants') hasSacresants = true;
        if (ds.id === 'as-saint-celestine') hasCelestine = true;
        if (ds.id === 'as-morvenn-vahl') hasVahl = true;
      }
      reminders.push({
        unitName: '奇蹟骰救命豁免 ＋ 陣亡換骰',
        note: '敵方射擊／近戰階段每支修女單位每階段可用 1 顆奇蹟骰直接鎖定 4+ 無敵或關鍵裝甲豁免；且每次有修女單位被殲滅立刻 +1 顆奇蹟骰入池！',
      });
      if (hasSacresants) {
        reminders.push({
          unitName: '聖潔衛隊（盾牆 -1 致傷）',
          note: '有領袖附掛時敵方對其致傷 -1（且自帶 4+ 無敵盾）；搭配救護修女更能提供 5+ 無懼傷痛並每輪復活倒下修女！',
        });
      }
      if (hasCelestine) {
        reminders.push({
          unitName: '活聖人・聖潔萊斯汀（奇蹟干預復活）',
          note: '每場首次陣亡時 2+ 於階段結束原地滿血復活（距敵 >1"），且先由 2 名雙子護衛吸收傷害！',
        });
      }
      if (hasVahl) {
        reminders.push({
          unitName: '莫文瓦爾＋典範戰甲（1 CP 英雄干預／反打）',
          note: '全重擲命中與致傷的王牌核心！注意預留高點奇蹟骰給 4+ 無敵豁免保住戰甲。',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      return (
        ds.id === 'as-celestian-sacresants' ||
        ds.id === 'as-repentia-squad' ||
        ds.id === 'as-arco-flagellants' ||
        ds.id === 'as-zephyrim-squad' ||
        ds.id === 'as-saint-celestine' ||
        ds.id === 'as-morvenn-vahl' ||
        ds.id === 'as-paragon-warsuits' ||
        ds.id === 'as-penitent-engines' ||
        ds.id === 'as-mortifiers' ||
        ds.id === 'as-celestian-insidiants'
      );
    },
    calculatorBonusLabelZh: '信仰奇蹟替換骰 / 神聖殉道者受損 +1 命中致傷',
    calculatorBonusSubZh: '懲戒者 AP+1、莫文瓦爾全重擲或殉道者半血 +1 致傷',
  },
};
