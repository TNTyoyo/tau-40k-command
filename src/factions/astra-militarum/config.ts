import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import astraMilitarumBaselineRaw from './astra_militarum_11e.json' with { type: 'json' };
import { DEFAULT_AM_ROSTER, STARTER_1000_AM_ROSTER } from './default-roster.ts';
import { ASTRA_MILITARUM_GLOSSARY_TIPS } from './glossary-tips.ts';
import { ASTRA_MILITARUM_LOGIC_PLUGIN } from './plugin-logic.ts';
import { ASTRA_MILITARUM_ROSTER_VALIDATORS } from './validators.ts';

const ASTRA_MILITARUM_BASELINE = astraMilitarumBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Astra Militarum (11th Edition Faction Pack · GW MFM v1.6).
 * Browser UI widget (VoiceOfCommandWidget) is attached at boot via factions/astra-militarum/index.ts.
 */
export const ASTRA_MILITARUM_FACTION_CONFIG: FactionConfig = {
  id: 'astra-militarum',
  rulesetVersion: ASTRA_MILITARUM_BASELINE.ruleset_version ?? '11e',
  nameZh: ASTRA_MILITARUM_BASELINE.nameZh ?? '星界軍',
  nameEn: ASTRA_MILITARUM_BASELINE.nameEn,
  shortLabel: 'AM',
  themeAccent: {
    primary: '#65A30D',
    secondary: '#D6C08A',
  },
  hqSummaryZh: '帝國防衛軍總部（6 大指揮號令 · 戰線雙領袖 24" 通訊 · 11 分遣隊含亞人／偵察互斥）',
  coverageSummaryZh:
    '已上線：72 完整非傳奇單位＋11 分遣隊＋指揮號令互動指派面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_AM_ROSTER,
  starter1000Roster: STARTER_1000_AM_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 卡迪安、克里格、卡斯津、暴風兵、黎曼魯斯、羅格多恩、奇美拉、OFFICER)...',
  baseline: ASTRA_MILITARUM_BASELINE,
  units: ASTRA_MILITARUM_BASELINE.units,
  detachments: ASTRA_MILITARUM_BASELINE.detachments,
  enhancements: ASTRA_MILITARUM_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: ASTRA_MILITARUM_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: ASTRA_MILITARUM_GLOSSARY_TIPS,
  validators: ASTRA_MILITARUM_ROSTER_VALIDATORS,
  plugin: ASTRA_MILITARUM_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '步兵團與裝甲中隊推進就位（下車軍官可補令！）→ 進入射擊階段',
    shootingChecklistStep1Zh:
      '先讓「偵察哨兵」標記目標（全軍重擲命中 1），再讓「地獄犬」剝掩體＋「黎曼魯斯滅絕者」先打上全軍 AP +1！',
    shootingChecklistStep2Zh:
      '確認吃「瞄準射擊 (BS+1)」與「第一排開火！第二排開火！」的單位是否已套用加成；卡斯津每輪隨時可自給額外 1 道號令！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！粗獷騎兵熱熔騎槍與歐格林重錘可給對手沉重反擊。',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（上刺刀！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasDorn = false;
      let hasBullgryn = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'am-rogal-dorn-battle-tank') hasDorn = true;
        if (ds.id === 'am-bullgryn-squad') hasBullgryn = true;
      }
      reminders.push({
        unitName: '尋找掩護 (Take Cover!) 與 1 CP 煙幕／增援',
        note: '對手指揮階段可用 1 CP「激勵號令」緊急補上「尋找掩護」或「職責與榮譽」；步兵團全滅別忘每場 1 次 2 CP「增援部隊！」滿編重返！',
      });
      if (hasDorn) {
        reminders.push({
          unitName: '羅格多恩主戰坦克（厚重附加裝甲）',
          note: '每場限 1 次可將 1 發命中的敵方重砲傷害直接歸 0！引擎先知靠 3" 更可賦予 4+ 無敵豁免。',
        });
      }
      if (hasBullgryn) {
        reminders.push({
          unitName: '盾牌歐格林（肌肉高牆）',
          note: '全傷 -1（最低 1）＋4+ 無敵盾＋6+ 無懼傷痛，切記扣減單發傷害！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      return (
        ds.id === 'am-bullgryn-squad' ||
        ds.id === 'am-attilan-rough-riders' ||
        ds.id === 'am-death-riders' ||
        ds.id === 'am-lord-marshal-dreir' ||
        ds.id === 'am-nork-deddog' ||
        ds.id === 'am-ogryn-bodyguard'
      );
    },
    calculatorBonusLabelZh: '指揮號令 (BS+1 / 速射 +1 A) / 合成兵團致命命中',
    calculatorBonusSubZh: '瞄準射擊、滅絕者 AP+1 或偵察哨兵重擲命中 1',
  },
};
