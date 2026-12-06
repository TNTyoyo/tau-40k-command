import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import ckRaw from './chaos_knights_11e.json' with { type: 'json' };
import { DEFAULT_CK_ROSTER, STARTER_1000_CK_ROSTER } from './default-roster.ts';
import { CK_GLOSSARY_TIPS } from './glossary-tips.ts';
import { CK_LOGIC_PLUGIN } from './plugin-logic.ts';
import { CK_ROSTER_VALIDATORS } from './validators.ts';

export const CK_BASELINE_DATA: FactionBaselineData = ckRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Chaos Knights (11th Edition Faction Pack · GW MFM v1.6).
 * Browser UI widget (HarbingersOfDreadWidget) is attached at boot via factions/chaos-knights/index.ts.
 */
export const CK_FACTION_CONFIG: FactionConfig = {
  id: 'chaos-knights',
  rulesetVersion: CK_BASELINE_DATA.ruleset_version ?? '11e',
  nameZh: CK_BASELINE_DATA.nameZh ?? '混沌騎士',
  nameEn: CK_BASELINE_DATA.nameEn,
  shortLabel: 'CK',
  themeAccent: {
    primary: '#991B1B',
    secondary: '#9333EA',
  },
  hqSummaryZh: '混沌騎士作戰總部（恐懼使者 R1/R3/R5 疊加追蹤 · 8 分遣隊含 WAR DOGS 互斥）',
  coverageSummaryZh:
    '已上線：20 完整非傳奇單位＋8 分遣隊＋恐懼使者互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_CK_ROSTER,
  starter1000Roster: STARTER_1000_CK_ROSTER,
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 毀滅者、憎惡、狂暴者、蹂躪者、暴君、追蹤者、嗜肉者、劊子手、ABHORRENT、WAR DOG)...',
  baseline: CK_BASELINE_DATA,
  units: CK_BASELINE_DATA.units,
  detachments: CK_BASELINE_DATA.detachments,
  enhancements: CK_BASELINE_DATA.detachments.flatMap((d) => d.enhancements),
  stratagems: CK_BASELINE_DATA.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: CK_GLOSSARY_TIPS,
  validators: CK_ROSTER_VALIDATORS,
  plugin: CK_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh:
      'R1/R3/R5 戰輪開始記得點亮「恐懼使者」恐懼能力！大騎士具「超重型步行機甲」可跨過 ≤4" 地形 → 進入射擊階段',
    shootingChecklistStep1Zh:
      '【先逼震懾再集火】先由「憎惡騎士」漩渦恐懼 (24") 或「劊子手戰犬」逼敵戰鬥震懾，再觸發「厄運 (Doom)」致傷 +1！',
    shootingChecklistStep2Zh:
      '【煉獄矛陣提醒】發動「惡意湧動 (Malefic Surge)」獲得 [持續命中 1]／[致命命中] 或 +3" 移動，留意 5+ 自傷暗黑契約檢定！',
    chargeEmptyNoteZh:
      '點選下方騎士標記本回合成功衝鋒！狂暴者雙近戰衝鋒獲 [毀滅創傷]、毀滅者鑽頭反怪獸/載具 2+，嗜肉者戰犬免費重擲衝鋒！',
    chargeEmptyNextCtaZh: '衝鋒到位 → 進入近戰階段（讓恐懼籠罩戰場！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [
        {
          unitName: '死亡恐怖光環（全場 9" / 12" 敵軍戰鬥震懾檢定 -1！）',
          note: '敵方在混沌騎士光環內半血以下或被技能逼測時，領導力強制 -1；若已點亮「黑暗 (Darkness)」，全軍 18" 外更獲得 [隱匿] 敵方命中 -1！',
        },
      ];
      let hasTyrant = false;
      let hasAbominant = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'ck-knight-tyrant') hasTyrant = true;
        if (ds.id === 'ck-knight-abominant') hasAbominant = true;
      }
      if (hasTyrant) {
        reminders.push({
          unitName: '暴君騎士（12" 禁止敵軍深打增援防禦圈 ＋ 2+ 重甲）',
          note: '暴君騎士周圍 12" 內敵方無法從後備／深打空降，並為周圍 6" 戰犬提供掩護增益！',
        });
      }
      if (hasAbominant) {
        reminders.push({
          unitName: '憎惡騎士（移動結束 9" 內 3+ 靈能風暴 D3 致命傷）',
          note: '憎惡騎士具備靈能恐懼光環，記得於己方移動階段結束與射擊階段開始分別結算致命傷與 24" 逼震懾！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) =>
      Boolean(
        ds?.keywords.some((k) =>
          [
            'KNIGHT RAMPAGER',
            'KNIGHT RUINATOR',
            'CHAOS CERASTUS KNIGHT LANCER',
            'WAR DOG KARNIVORE',
          ].includes(k.toUpperCase())
        )
      ),
    calculatorBonusLabelZh: '厄運 (Doom) 致傷 +1 / 煉獄惡意湧動 / 狂暴者 [毀滅創傷]',
    calculatorBonusSubZh: '先套用對震懾敵軍致傷 +1、惡意湧動 [持續命中 1/致命命中] 或戰犬光環',
  },
};
