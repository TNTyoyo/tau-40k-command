import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import admechBaselineRaw from './adeptus_mechanicus_11e.json' with { type: 'json' };
import { DEFAULT_ADMECH_ROSTER, STARTER_1000_ADMECH_ROSTER } from './default-roster.ts';
import { ADMECH_GLOSSARY_TIPS } from './glossary-tips.ts';
import { ADMECH_LOGIC_PLUGIN } from './plugin-logic.ts';
import { ADMECH_ROSTER_VALIDATORS } from './validators.ts';

const ADMECH_BASELINE = admechBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Adeptus Mechanicus (11th Edition Faction Pack · GW MFM v1.6).
 * Browser UI widget (DoctrinaImperativesWidget) is attached at boot via factions/adeptus-mechanicus/index.ts.
 */
export const ADMECH_FACTION_CONFIG: FactionConfig = {
  id: 'adeptus-mechanicus',
  rulesetVersion: ADMECH_BASELINE.ruleset_version ?? '11e',
  nameZh: ADMECH_BASELINE.nameZh ?? '機械修會',
  nameEn: ADMECH_BASELINE.nameEn,
  shortLabel: 'AdMech',
  themeAccent: {
    primary: '#DC2626',
    secondary: '#D97706',
  },
  hqSummaryZh: '火星鑄造世界總部（教條指令雙開關 · 10 分遣隊含 DATA-PSALM 互斥與戰線 6" 光環）',
  coverageSummaryZh:
    '已上線：34 完整非傳奇單位（含圖莉亞與哈斯塔里槍兵）＋10 分遣隊＋教條指令互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_ADMECH_ROSTER,
  starter1000Roster: STARTER_1000_ADMECH_ROSTER,
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 考爾、圖莉亞、遊俠、先鋒、破陣機兵、卡斯特蘭、奧納格、天蠍、翼人、哈斯塔里、SKITARII)...',
  baseline: ADMECH_BASELINE,
  units: ADMECH_BASELINE.units,
  detachments: ADMECH_BASELINE.detachments,
  enhancements: ADMECH_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: ADMECH_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: ADMECH_GLOSSARY_TIPS,
  validators: ADMECH_ROSTER_VALIDATORS,
  plugin: ADMECH_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '護教軍戰線與載具站位完成（確保核心火力在戰線 6" 內吃光環，操弄者與元帥同步跟進！）→ 進入射擊階段',
    shootingChecklistStep1Zh:
      '【射擊優先順序】先由「天蠍沙丘突擊艇」射中目標幫下車小隊開全重擲致傷，並確認考爾「機械復仇」鎖定目標！',
    shootingChecklistStep2Zh:
      '【教條指令檢核】護衛指令全軍 BS+1 且獲 [重型]；征服指令突進照射且戰線 6" 內全部 AP 額外改善 1！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！征服指令全軍近戰 WS 改善 1，卡斯特蘭機器人（征服協議 +2A）與鏽蝕潛行者爆發力極強！',
    chargeEmptyNextCtaZh: '衝鋒到位 → 進入近戰階段（讚美歐姆彌賽亞！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [
        {
          unitName: '教條指令防禦（護衛指令 ＋ 戰線 6" 光環）',
          note: '若本輪開啟「護衛指令」，位於友軍 BATTLELINE 6" 內的機械修會單位被近戰攻擊時，對手命中檢定 -1！',
        },
      ];
      let hasOnager = false;
      let hasKastelan = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'admech-onager-dunecrawler') hasOnager = true;
        if (ds.id === 'admech-kastelan-robots') hasKastelan = true;
      }
      if (hasOnager) {
        reminders.push({
          unitName: '奧納格沙丘爬行者（輻散力場：6" 內戰線 4++！）',
          note: '完全位於奧納格 6" 內的護教軍遊俠／先鋒獲得遠程 4+ 無敵豁免！',
        });
      }
      if (hasKastelan) {
        reminders.push({
          unitName: '卡斯特蘭機器人（斥力護盾：遠程豁免 6 反彈致命傷！）',
          note: '每顆未修正 6 的遠程豁免骰皆會在敵軍射完後反彈 1 點致命傷！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) =>
      Boolean(
        ds?.keywords.some((k) =>
          [
            'KASTELAN ROBOTS',
            'RUSTSTALKERS',
            'FULGURITE',
            'DRAGOONS WITH TASER LANCES',
            'BELISARIUS CAWL',
            'THULIA GHULD',
          ].includes(k.toUpperCase())
        )
      ),
    calculatorBonusLabelZh: '教條指令 BS+1／AP+1 ＋ 破陣機兵全重擲命中 ＋ 沙丘艇下車全重擲致傷',
    calculatorBonusSubZh: '先套用護衛 BS+1／征服 AP+1、考爾重擲命中或操弄者 [致命命中]',
  },
};
