import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import aeldariBaselineRaw from './aeldari_11e.json' with { type: 'json' };
import { DEFAULT_AELDARI_ROSTER, STARTER_1000_AELDARI_ROSTER } from './default-roster.ts';
import { AELDARI_GLOSSARY_TIPS } from './glossary-tips.ts';
import { AELDARI_LOGIC_PLUGIN } from './plugin-logic.ts';
import { AELDARI_ROSTER_VALIDATORS } from './validators.ts';

const AELDARI_BASELINE = aeldariBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Aeldari (11th Edition Faction Pack · GW MFM v1.7 (2026-12-09) / App v2.9.0).
 * Browser UI widget (BattleFocusWidget) is attached at boot via factions/aeldari/index.ts.
 */
export const AELDARI_FACTION_CONFIG: FactionConfig = {
  id: 'aeldari',
  rulesetVersion: AELDARI_BASELINE.ruleset_version ?? '11e',
  nameZh: AELDARI_BASELINE.nameZh ?? '艾達靈族',
  nameEn: AELDARI_BASELINE.nameEn,
  shortLabel: 'AE',
  themeAccent: {
    primary: '#0284C7',
    secondary: '#F59E0B',
  },
  hqSummaryZh: '方舟世界總部（戰鬥專注 6 大靈敏機動 · 15 分遣隊含 ACROBATIC 互斥）',
  coverageSummaryZh:
    '已上線：52 完整非傳奇單位（含小丑與星盜）＋15 分遣隊＋戰鬥專注互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_AELDARI_ROSTER,
  starter1000Roster: STARTER_1000_AELDARI_ROSTER,
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 凱恩化身、艾德拉德、富根、莉基絲、炎龍、次元蜘蛛、蛇浪、冥骨、小丑、ASPECT)...',
  baseline: AELDARI_BASELINE,
  units: AELDARI_BASELINE.units,
  detachments: AELDARI_BASELINE.detachments,
  enhancements: AELDARI_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: AELDARI_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: AELDARI_GLOSSARY_TIPS,
  validators: AELDARI_ROSTER_VALIDATORS,
  plugin: AELDARI_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '支派戰士與運輸艇到位（記得先用「疾風迅步」搶線與「閃影避擊」防警戒，移動末放先知指引／厄運！）→ 進入射擊階段',
    shootingChecklistStep1Zh:
      '【射擊優先順序】先由「戰爭步行者 (War Walkers)」命中幫全軍上 AP +1，再由「莉基絲 (Lhykhis)」射中幫全軍開 5+ 暴擊！',
    shootingChecklistStep2Zh:
      '炎龍戰士打怪獸／載具三全重擲，獵鷹下車小隊全重擲致傷！射擊完可留 1 CP 發動「射後隱遁 (Fire and Fade)」或留專注標記給敵回合「隱遁後撤」！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！嚎叫女妖突進撤退皆可衝且自帶先攻；衝鋒到位可用「突襲迅擊 (Sudden Strike)」拿 6" 集結與重整！',
    chargeEmptyNextCtaZh: '衝鋒到位 → 進入近戰階段（以阿蘇焉之名！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasAvatar = false;
      let hasGuardians = false;
      let hasBanshees = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'ae-avatar-of-khaine') hasAvatar = true;
        if (ds.id === 'ae-guardian-defenders') hasGuardians = true;
        if (ds.id === 'ae-howling-banshees' || ds.id === 'ae-jain-zar') hasBanshees = true;
      }
      reminders.push({
        unitName: '戰鬥專注防禦：隱遁後撤 (Fade Back) ＋ 閃電反應 (-1 命中)',
        note: '對手射擊階段若我方脆皮單位被命中存活，可花 1 枚專注標記立刻移動 D6+1" 躲回牆後！也別忘記預留 1 CP 發動「閃電反應 (-1 命中)」！',
      });
      if (hasGuardians) {
        reminders.push({
          unitName: '防衛者小隊（免費隱遁後撤！）',
          note: '防衛者小隊可「免費 0 標記」觸發隱遁後撤 D6+1"，且完全不佔用本階段次數！',
        });
      }
      if (hasBanshees) {
        reminders.push({
          unitName: '嚎叫女妖／珍・札爾（先攻 Fights First＋近戰 4++）',
          note: '女妖自帶先攻，在敵方衝鋒階段可率先出手反斬敵方近戰精銳！',
        });
      }
      if (hasAvatar) {
        reminders.push({
          unitName: '凱恩化身（熔鐵之軀：傷害減半！）',
          note: '所有打在凱恩化身身上的攻擊傷害減半（且內建 2+ / 4++），非常耐打！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      return (
        ds.id === 'ae-avatar-of-khaine' ||
        ds.id === 'ae-jain-zar' ||
        ds.id === 'ae-howling-banshees' ||
        ds.id === 'ae-striking-scorpions' ||
        ds.id === 'ae-wraithblades' ||
        ds.id === 'ae-wraithlord' ||
        ds.id === 'ae-shining-spears' ||
        ds.id === 'ae-troupe' ||
        ds.id === 'ae-troupe-master' ||
        ds.id === 'ae-solitaire'
      );
    },
    calculatorBonusLabelZh: '艾德拉德厄運 (+1 致傷) / 先知指引 (+1 命中) / 步行者 AP+1',
    calculatorBonusSubZh: '先套用先知指引、厄運詛咒、莉基絲 5+ 暴擊或支派戰幫重擲 1',
  },
};
