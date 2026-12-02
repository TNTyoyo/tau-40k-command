import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import { DEFAULT_GK_ROSTER, STARTER_1000_GK_ROSTER } from './default-roster.ts';
import { GREY_KNIGHTS_GLOSSARY_TIPS } from './glossary-tips.ts';
import greyKnightsBaselineRaw from './grey_knights_11e.json' with { type: 'json' };
import { GREY_KNIGHTS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { GREY_KNIGHTS_ROSTER_VALIDATORS } from './validators.ts';

const GREY_KNIGHTS_BASELINE = greyKnightsBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Grey Knights (11th Edition Faction Pack v1.0 · GW MFM v1.6).
 * Browser UI widget (GateOfInfinityWidget) is attached at boot via factions/grey-knights/index.ts.
 */
export const GREY_KNIGHTS_FACTION_CONFIG: FactionConfig = {
  id: 'grey-knights',
  rulesetVersion: GREY_KNIGHTS_BASELINE.ruleset_version ?? '11e',
  nameZh: GREY_KNIGHTS_BASELINE.nameZh ?? '灰騎士',
  nameEn: GREY_KNIGHTS_BASELINE.nameEn,
  shortLabel: 'GK',
  themeAccent: {
    primary: '#38BDF8',
    secondary: '#F59E0B',
  },
  hqSummaryZh: '泰坦星修道院指揮部（無限之門傳送 · 全軍靈能與 2+ 護甲 · 9 個無互斥分遣隊）',
  coverageSummaryZh:
    '已上線：26 完整非傳奇單位＋9 分遣隊（無互斥標籤）＋無限之門實戰互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_GK_ROSTER,
  starter1000Roster: STARTER_1000_GK_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 克羅威、沃爾杜斯、無畏騎士、聖騎士、淨化者、PSYKER)...',
  baseline: GREY_KNIGHTS_BASELINE,
  units: GREY_KNIGHTS_BASELINE.units,
  detachments: GREY_KNIGHTS_BASELINE.detachments,
  enhancements: GREY_KNIGHTS_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: GREY_KNIGHTS_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: GREY_KNIGHTS_GLOSSARY_TIPS,
  validators: GREY_KNIGHTS_ROSTER_VALIDATORS,
  plugin: GREY_KNIGHTS_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '移動與無限之門空降完成 → 進入射擊階段',
    shootingChecklistStep1Zh:
      '亞空間災厄特遣隊於「聖化之地」內全重擲命中；榮耀無畏先開火幫全軍標記 +1 命中！',
    shootingChecklistStep2Zh:
      '克羅威＋淨化者「淨化烈焰」反步兵 2+ 掃蕩；攔截小隊射完記得發動 6" 個人傳送器搶點！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！聖騎士 (Paladins) 衝鋒當回合復仇者武器傷害 +1（D3）！',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（淨化亞空間穢物！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasVoldus = false;
      let hasLib = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'gk-grand-master-voldus') hasVoldus = true;
        if (ds.id === 'gk-brotherhood-librarian') hasLib = true;
      }
      reminders.push({
        unitName: '無限之門 (Gate of Infinity)',
        note: '對手近戰階段結束前別忘在上方「無限之門面板」收起未接戰單位進戰略預備隊（1,000 分 2 隊／2,000 分 3 隊）！',
      });
      if (hasVoldus) {
        reminders.push({
          unitName: '大導師・沃爾杜斯小隊',
          note: '常駐「聖域庇護」：遠程獲 [隱匿] (-1 命中) 且敵方近戰命中 -1！',
        });
      }
      if (hasLib) {
        reminders.push({
          unitName: '兄弟會智庫館長小隊',
          note: '「魂火光環」敵軍必須 18" 內才能瞄準本隊，並具對靈能 4+ 無懼傷痛！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      const kws = ds.keywords.map((k) => k.toUpperCase());
      return (
        kws.includes('TERMINATOR') ||
        kws.includes('WALKER') ||
        ds.id === 'gk-castellan-crowe' ||
        ds.id === 'gk-brotherhood-champion' ||
        ds.id === 'gk-purifier-squad' ||
        ds.id === 'gk-interceptor-squad'
      );
    },
    calculatorBonusLabelZh: '聖化之地／榮耀無畏指引增益',
    calculatorBonusSubZh: '命中改善 1（或全重擲命中）',
  },
};
