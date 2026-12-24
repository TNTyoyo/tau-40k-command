import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import drukhariBaselineRaw from './drukhari_11e.json' with { type: 'json' };
import { DEFAULT_DRUKHARI_ROSTER, STARTER_1000_DRUKHARI_ROSTER } from './default-roster.ts';
import { DRUKHARI_GLOSSARY_TIPS } from './glossary-tips.ts';
import { DRUKHARI_LOGIC_PLUGIN } from './plugin-logic.ts';
import { DRUKHARI_ROSTER_VALIDATORS } from './validators.ts';

const DRUKHARI_BASELINE = drukhariBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Drukhari (11th Edition Faction Pack · GW MFM v1.7 (2026-12-09) / App v2.9.0).
 * Browser UI widget (PowerFromPainWidget) is attached at boot via factions/drukhari/index.ts.
 */
export const DRUKHARI_FACTION_CONFIG: FactionConfig = {
  id: 'drukhari',
  rulesetVersion: DRUKHARI_BASELINE.ruleset_version ?? '11e',
  nameZh: DRUKHARI_BASELINE.nameZh ?? '黑暗靈族',
  nameEn: DRUKHARI_BASELINE.nameEn,
  shortLabel: 'DR',
  themeAccent: {
    primary: '#9333EA',
    secondary: '#10B981',
  },
  hqSummaryZh: '科摩羅暗城總部（痛苦標記賦能 · 三大派系 9 分遣隊含 KABAL/WYCH/COVENS 互斥）',
  coverageSummaryZh:
    '已上線：23 完整非傳奇單位＋9 分遣隊＋痛苦之力互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_DRUKHARI_ROSTER,
  starter1000Roster: STARTER_1000_DRUKHARI_ROSTER,
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 莉莉絲、德拉札、瑪莉絲夫人、執政官、夢魘武士、天譴翼人、劫掠艇、劇毒艇、克羅諾斯)...',
  baseline: DRUKHARI_BASELINE,
  units: DRUKHARI_BASELINE.units,
  detachments: DRUKHARI_BASELINE.detachments,
  enhancements: DRUKHARI_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: DRUKHARI_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: DRUKHARI_GLOSSARY_TIPS,
  validators: DRUKHARI_ROSTER_VALIDATORS,
  plugin: DRUKHARI_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '劫掠艇／劇毒艇突擊就位（破空突擊下車 [無視掩體]＋[長矛]，記得克羅諾斯跟進 9" 光環！）→ 進入射擊階段',
    shootingChecklistStep1Zh:
      '【射擊優先順序】先讓「卡賓天譴翼人」射中目標幫全軍遠程 AP +1，再以「重火天譴翼人（賦能全重擲命中，射完飛 6" 躲牆後）」與「掠奪砲艇」狙殺敵方載具！',
    shootingChecklistStep2Zh:
      '別忘了幫要射擊的「執政官／瑪莉絲夫人＋陰謀團」消耗 1 枚痛苦標記賦能（克羅諾斯 9" 內 4+/5+ 抽免費返還！），敵方陣亡或震懾失敗立刻點上方「+1 獲得」！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！女巫於衝鋒開始花 1 痛苦賦能可突進／撤退照衝；執政官＋夢魘武士從移動劫掠艇下車記得用 1 CP「撲擊獵物」照常衝鋒！',
    chargeEmptyNextCtaZh: '衝鋒到位 → 進入近戰階段（收割痛苦與靈魂！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasLelith = false;
      let hasVenom = false;
      let hasTalos = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'dr-lelith-hesperax') hasLelith = true;
        if (ds.id === 'dr-venom') hasVenom = true;
        if (ds.id === 'dr-talos') hasTalos = true;
      }
      reminders.push({
        unitName: '暗夜力場 4++ / 影中格鬥 -1 命中 ＋ 敵震懾拿痛苦！',
        note: '黑暗靈族裝甲偏脆，善用 1 CP「暗夜力場 (載具 4++)」或「影中格鬥 (-1 命中)」保艇；對手任何單位戰鬥震懾失敗或陣亡都別忘記 +1 痛苦標記！',
      });
      if (hasLelith) {
        reminders.push({
          unitName: '莉莉絲＋女巫（帶隊先攻 Fights First＋近戰 4++！）',
          note: '莉莉絲帶領的女巫自帶先攻與近戰 4++ 無敵，讓敵方近戰單位不敢輕易衝鋒！',
        });
      }
      if (hasVenom) {
        reminders.push({
          unitName: '劇毒快艇（近戰階段結束免費跳回艇內！）',
          note: '空著的劇毒快艇可在近戰階段結束讓 6" 內 6 人以下未接戰步兵免費跳回車內躲過下輪射擊！',
        });
      }
      if (hasTalos) {
        reminders.push({
          unitName: '塔洛斯（近戰賦能 2+ 死前反擊＋5+ 無懼傷痛）',
          note: '塔洛斯 T7 3+/5+++ 極耐打，近戰開始賦能後陣亡 2+ 必反擊！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      return (
        ds.id === 'dr-drazhar' ||
        ds.id === 'dr-lelith-hesperax' ||
        ds.id === 'dr-succubus' ||
        ds.id === 'dr-incubi' ||
        ds.id === 'dr-wyches' ||
        ds.id === 'dr-hellions' ||
        ds.id === 'dr-talos' ||
        ds.id === 'dr-wracks'
      );
    },
    calculatorBonusLabelZh: '痛苦賦能（全重擲命中／致傷／毀滅創傷）＋ 破空下車 [長矛]',
    calculatorBonusSubZh: '先點上方痛苦之力賦能，或套用卡賓天譴 AP+1 與破空下車無視掩體',
  },
};
