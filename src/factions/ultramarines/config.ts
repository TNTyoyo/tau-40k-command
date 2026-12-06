import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import { SM_NON_ULTRAMARINES_CHAPTER_UNIT_IDS } from '../space-marines/chapter-shared.ts';
import { DEFAULT_UM_ROSTER, STARTER_1000_UM_ROSTER } from './default-roster.ts';
import { ULTRAMARINES_GLOSSARY_TIPS } from './glossary-tips.ts';
import { ULTRAMARINES_LOGIC_PLUGIN } from './plugin-logic.ts';
import ultramarinesBaselineRaw from './ultramarines_11e.json' with { type: 'json' };
import { ULTRAMARINES_ROSTER_VALIDATORS } from './validators.ts';

const ULTRAMARINES_BASELINE = ultramarinesBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe Ultramarines 11th Edition FactionConfig.
 * Strictly uses `extends: 'space-marines'` with `excludeUnitIds: SM_NON_ULTRAMARINES_CHAPTER_UNIT_IDS`:
 * inherits 69 generic Space Marines units + 8 Ultramarines Epic Heroes/Honour Guard (77 total units),
 * 15 SM core detachments + 1 exclusive Blade of Ultramar (3 DP) detachment (16 total detachments),
 * inherited CombatDoctrinesWidget + companion UltramarinesCodexWidget.
 */
export const ULTRAMARINES_FACTION_CONFIG: FactionConfig = {
  id: 'ultramarines',
  extends: 'space-marines',
  excludeUnitIds: SM_NON_ULTRAMARINES_CHAPTER_UNIT_IDS,
  addUnits: ULTRAMARINES_BASELINE.units,
  addDetachments: ULTRAMARINES_BASELINE.detachments,
  chapterRules: ULTRAMARINES_BASELINE.armyRules,
  rulesetVersion: ULTRAMARINES_BASELINE.ruleset_version ?? '11e',
  nameZh: ULTRAMARINES_BASELINE.nameZh ?? '極限戰士',
  nameEn: ULTRAMARINES_BASELINE.nameEn,
  shortLabel: 'UM',
  themeAccent: {
    primary: '#1D4ED8',
    secondary: '#F59E0B',
  },
  hqSummaryZh: '馬庫拉格指揮總部（奧特拉瑪之刃精通準則 · 基里曼與卡爾加 · 1 專屬＋15 核心分遣隊）',
  coverageSummaryZh:
    '已上線：8 極限戰士專屬＋69 繼承通用星際戰士（共 77 單位）＋奧特拉瑪之刃／15 核心分遣隊＋聖典準則雙面板',
  defaultRoster: DEFAULT_UM_ROSTER,
  starter1000Roster: STARTER_1000_UM_ROSTER,
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 基里曼、卡爾加、提圖斯、勝利榮耀衛隊、西卡琉斯、提古里斯、ULTRAMARINES)...',
  baseline: ULTRAMARINES_BASELINE,
  units: [],
  detachments: [],
  enhancements: [],
  stratagems: [],
  metaLists: [],
  glossaryTips: ULTRAMARINES_GLOSSARY_TIPS,
  validators: ULTRAMARINES_ROSTER_VALIDATORS,
  plugin: ULTRAMARINES_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh:
      '檢查基里曼 12" 聖典著者與卡爾加 9" 戰術大師額外準則覆蓋！奧特拉瑪之刃全軍三準則各 2 次 → 進入射擊階段',
    shootingChecklistStep1Zh:
      '【毀滅準則 & 原體光環】基里曼 6" 內友軍重擲命中 1＋致傷 1；地獄火槍手搭配中尉 [致命命中] 傾瀉火力！',
    shootingChecklistStep2Zh:
      '【卡爾加雷鷹空降】別忘了開戰前為 1 隊重甲/幽影/戰術小隊賦予深打，於第 2～3 輪精準落點奪取側翼！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！卡爾加率領勝利榮耀衛隊與提圖斯劍衛老兵搭配「突擊準則」可突進後直接衝鋒！',
    chargeEmptyNextCtaZh: '衝鋒到位 → 進入近戰階段（勇氣與榮耀！Courage and Honour!）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [
        {
          unitName: '蔑視護甲 (Armour of Contempt · 1 CP 減對方 AP 1)',
          note: '奧特拉瑪之刃與核心分遣隊皆可留 1 CP 應對高 AP 火力，搭配勝利榮耀衛隊 2+ 護甲極難被突破！',
        },
      ];
      let hasGuilliman = false;
      let hasCalgar = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (ds?.id === 'sm-roboute-guilliman') hasGuilliman = true;
        if (ds?.id === 'sm-marneus-calgar') hasCalgar = true;
      }
      if (hasGuilliman) {
        reminders.push({
          unitName: '羅伯特·基里曼（11 版：W16 / 2+ / 4++ / 5+ 無懼傷痛 ＋ 獨行護衛保護）',
          note: '基里曼在友軍步兵 3" 內享獨行特工保護，且首次陣亡時「命運鎧甲」擲 3+ 可於階段結束原地復活並帶回 6 點生命值！',
        });
      }
      if (hasCalgar) {
        reminders.push({
          unitName: '馬爾涅烏斯·卡爾加（11 版終結者裝甲 · 2+ / 4++ / 雷鷹空降深打）',
          note: '11 版卡爾加身穿安提洛克斯終結者護甲，自帶深打與極高近戰輸出，可附掛勝利榮耀衛隊或終結者小隊！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) =>
      Boolean(
        ds?.keywords.some((k) =>
          [
            'ROBOUTE GUILLIMAN',
            'MARNEUS CALGAR',
            'CAPTAIN TITUS',
            'VICTRIX HONOUR GUARD',
            'BLADEGUARD',
            'TERMINATOR',
          ].includes(k.toUpperCase())
        )
      ),
    calculatorBonusLabelZh: '基里曼 6" 重擲命中/致傷 1 ＋ 奧特拉瑪之刃計謀加成',
    calculatorBonusSubZh: '套用第十三軍團原體光環、勝利榮耀衛隊或中尉 [致命命中]',
  },
};
