import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import worldEatersBaselineRaw from './world_eaters_11e.json' with { type: 'json' };
import { DEFAULT_WE_ROSTER, STARTER_1000_WE_ROSTER } from './default-roster.ts';
import { WORLD_EATERS_GLOSSARY_TIPS } from './glossary-tips.ts';
import { WORLD_EATERS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { WORLD_EATERS_ROSTER_VALIDATORS } from './validators.ts';

const WORLD_EATERS_BASELINE = worldEatersBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for World Eaters (11th Edition Faction Pack · GW MFM v1.6).
 * Browser UI widget (BlessingsOfKhorneWidget) is attached at boot via factions/world-eaters/index.ts.
 */
export const WORLD_EATERS_FACTION_CONFIG: FactionConfig = {
  id: 'world-eaters',
  rulesetVersion: WORLD_EATERS_BASELINE.ruleset_version ?? '11e',
  nameZh: WORLD_EATERS_BASELINE.nameZh ?? '吞世者',
  nameEn: WORLD_EATERS_BASELINE.nameEn,
  shortLabel: 'WE',
  themeAccent: {
    primary: '#DC2626',
    secondary: '#D97706',
  },
  hqSummaryZh: '血神狂戰總部（恐虐賜福 8D6 · 11 版流血點數 · 8 分遣隊含 ONSLAUGHT 互斥）',
  coverageSummaryZh:
    '已上線：25 完整非傳奇單位＋8 分遣隊＋恐虐賜福 8D6 互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_WE_ROSTER,
  starter1000Roster: STARTER_1000_WE_ROSTER,
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 安格朗、卡恩、狂戰士、八重魔、崇高八重魔、屠戮束縛者、血顱領主、POSSESSED)...',
  baseline: WORLD_EATERS_BASELINE,
  units: WORLD_EATERS_BASELINE.units,
  detachments: WORLD_EATERS_BASELINE.detachments,
  enhancements: WORLD_EATERS_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: WORLD_EATERS_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: WORLD_EATERS_GLOSSARY_TIPS,
  validators: WORLD_EATERS_ROSTER_VALIDATORS,
  plugin: WORLD_EATERS_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '狂戰士犀牛與八重魔推進就位（記住血湧 1D6"+2 與深打落地！）→ 進入射擊階段',
    shootingChecklistStep1Zh:
      '吞世者以近戰見長，但先用「鍛爐惡魔 (Forgefiend)」或「掠奪者坦克」壓制敵方護衛與輕載具，削弱反擊火力！',
    shootingChecklistStep2Zh:
      '狂戰士與八重魔手槍／短程射擊清出衝鋒路徑；注意別把想衝鋒的敵軍目標射死導致斷衝（尤其沒開怒火鼓舞 6" 聚攏時）！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！記得檢查本輪是否啟動「狂野嗜血（衝鋒 +1）」與狂戰士戰幫衝鋒 +2S / +1A！',
    chargeEmptyNextCtaZh: '衝鋒到位 → 進入近戰階段（血祭血神，顱獻顱座！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasBerzerkers = false;
      let hasAngron = false;
      let hasMoe = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'we-khorne-berzerkers') hasBerzerkers = true;
        if (ds.id === 'we-angron') hasAngron = true;
        if (ds.id === 'we-master-of-executions') hasMoe = true;
      }
      reminders.push({
        unitName: '恐虐賜福：徹底屠戮 (4+ 死前反擊) ＋ 流血點數',
        note: '若本輪啟動「徹底屠戮」，近戰階段被砍死尚未出手的吞世者模型 4+ 仍能死前反擊！且每次我方帶聖像單位殲滅敵軍立刻 +1 流血點！',
      });
      if (hasBerzerkers) {
        reminders.push({
          unitName: '恐虐狂戰士（血湧反應移動 Blood Surge）',
          note: '敵方射擊階段造成狂戰士傷亡後，狂戰士每階段可向最近敵軍衝刺 D6+2"（甚至直接撞進接戰圈！）',
        });
      }
      if (hasMoe) {
        reminders.push({
          unitName: '處決大師（先攻反打警告）',
          note: '處決大師附掛狂戰士小隊時全隊具備先攻（Fights First）或對人物強力精準斬首，逼迫對手不敢輕易衝鋒！',
        });
      }
      if (hasAngron) {
        reminders.push({
          unitName: '安格朗（血中重生 Triple 6）',
          note: '就算安格朗陣亡，下戰輪恐虐賜福若擲出三個 6（Triple 6）可放棄賜福直接 8W 深打復活！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      return (
        ds.id !== 'we-forgefiend' &&
        ds.id !== 'we-chaos-predator-annihilator' &&
        ds.id !== 'we-chaos-predator-destructor' &&
        ds.id !== 'we-chaos-rhino'
      );
    },
    calculatorBonusLabelZh: '恐虐賜福（致命命中 / 連擊 1）＋ 狂戰士戰幫衝鋒 +2S / +1A',
    calculatorBonusSubZh: '衝鋒回合套用狂戰士戰幫加成或亞空間之刃／武藝超群賜福',
  },
};
