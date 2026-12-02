import type { FactionConfig, UnitDatasheetOverride } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import { SM_FIRST_FOUNDING_CHAPTER_UNIT_IDS } from '../space-marines/chapter-shared.ts';
import { DEFAULT_DW_ROSTER, STARTER_1000_DW_ROSTER } from './default-roster.ts';
import deathwatchBaselineRaw from './deathwatch_11e.json' with { type: 'json' };
import { DEATHWATCH_GLOSSARY_TIPS } from './glossary-tips.ts';
import { DEATHWATCH_LOGIC_PLUGIN } from './plugin-logic.ts';
import { DEATHWATCH_ROSTER_VALIDATORS } from './validators.ts';

const DEATHWATCH_BASELINE = deathwatchBaselineRaw as unknown as FactionBaselineData;

/**
 * Official GW MFM v1.6 Deathwatch exclusions:
 * - All 18 non-Deathwatch First Founding Chapter units
 * - Scout Squad, Terminator Squad, Terminator Assault Squad (replaced by Deathwatch Terminator Squad & Kill Teams)
 */
const DEATHWATCH_EXCLUDED_UNIT_IDS: string[] = [
  ...SM_FIRST_FOUNDING_CHAPTER_UNIT_IDS,
  'sm-scout-squad',
  'sm-terminator-squad',
  'sm-terminator-assault-squad',
];

/**
 * Official GW MFM v1.6 cross-datasheet LEADER/SUPPORT additions so inherited Space Marines
 * characters legally attach to Deathwatch Kill Teams in Step 4.
 */
const DEATHWATCH_UNIT_OVERRIDES: UnitDatasheetOverride[] = [
  // Tacticus / Standard Leaders & Support -> Deathwatch Veterans, Decimus Kill Team, Fortis Kill Team
  { id: 'sm-captain', addLeaderTargets: ['dw-deathwatch-veterans', 'dw-decimus-kill-team', 'dw-fortis-kill-team'] },
  { id: 'sm-chaplain', addLeaderTargets: ['dw-deathwatch-veterans', 'dw-decimus-kill-team', 'dw-fortis-kill-team'] },
  { id: 'sm-librarian', addLeaderTargets: ['dw-deathwatch-veterans', 'dw-decimus-kill-team', 'dw-fortis-kill-team'] },
  { id: 'sm-techmarine', addLeaderTargets: ['dw-decimus-kill-team', 'dw-fortis-kill-team'] },
  { id: 'sm-ancient', addLeaderTargets: ['dw-deathwatch-veterans', 'dw-decimus-kill-team', 'dw-fortis-kill-team'] },
  { id: 'sm-apothecary', addLeaderTargets: ['dw-deathwatch-veterans', 'dw-decimus-kill-team', 'dw-fortis-kill-team'] },
  { id: 'sm-judiciar', addLeaderTargets: ['dw-deathwatch-veterans', 'dw-decimus-kill-team', 'dw-fortis-kill-team'] },
  { id: 'sm-lieutenant', addLeaderTargets: ['dw-deathwatch-veterans', 'dw-decimus-kill-team', 'dw-fortis-kill-team'] },
  // Gravis Leaders & Support -> Indomitor Kill Team
  { id: 'sm-captain-gravis', addLeaderTargets: ['dw-indomitor-kill-team'] },
  { id: 'sm-apothecary-biologis', addLeaderTargets: ['dw-indomitor-kill-team'] },
  // Phobos Leaders & Support -> Spectrus Kill Team
  { id: 'sm-captain-phobos', addLeaderTargets: ['dw-spectrus-kill-team'] },
  { id: 'sm-librarian-phobos', addLeaderTargets: ['dw-spectrus-kill-team'] },
  { id: 'sm-lieutenant-phobos', addLeaderTargets: ['dw-spectrus-kill-team'] },
  // Terminator Leaders & Support -> Deathwatch Terminator Squad
  { id: 'sm-captain-terminator', addLeaderTargets: ['dw-terminator-squad'] },
  { id: 'sm-chaplain-terminator', addLeaderTargets: ['dw-terminator-squad'] },
  { id: 'sm-librarian-terminator', addLeaderTargets: ['dw-terminator-squad'] },
  { id: 'sm-ancient-terminator', addLeaderTargets: ['dw-terminator-squad'] },
  // Jump Pack Leaders -> Talonstrike Kill Team
  { id: 'sm-captain-jump-pack', addLeaderTargets: ['dw-talonstrike-kill-team'] },
  { id: 'sm-chaplain-jump-pack', addLeaderTargets: ['dw-talonstrike-kill-team'] },
];

/**
 * Node-safe Deathwatch 11th Edition FactionConfig.
 * Strictly uses `extends: 'space-marines'` to inherit 66 generic Adeptus Astartes units,
 * 15 core detachments, Combat Doctrines widget, and transport rules — adding 10 DW units & Black Spear Task Force (3 DP).
 */
export const DEATHWATCH_FACTION_CONFIG: FactionConfig = {
  id: 'deathwatch',
  extends: 'space-marines',
  excludeUnitIds: DEATHWATCH_EXCLUDED_UNIT_IDS,
  overrideUnits: DEATHWATCH_UNIT_OVERRIDES,
  addUnits: DEATHWATCH_BASELINE.units,
  addDetachments: DEATHWATCH_BASELINE.detachments,
  chapterRules: DEATHWATCH_BASELINE.armyRules,
  rulesetVersion: DEATHWATCH_BASELINE.ruleset_version ?? '11e',
  nameZh: DEATHWATCH_BASELINE.nameZh ?? '死亡守望',
  nameEn: DEATHWATCH_BASELINE.nameEn,
  shortLabel: 'DW',
  themeAccent: {
    primary: '#CBD5E1',
    secondary: '#DC2626',
  },
  hqSummaryZh: '守望要塞指揮部（黑矛特遣隊任務戰術聯動 · 殺戮小隊 · 1 專屬＋15 核心分遣隊）',
  coverageSummaryZh:
    '已上線：10 專屬＋66 繼承通用星際戰士（共 76 單位）＋黑矛特遣隊 (3 DP)／15 核心分遣隊＋任務戰術準則聯動',
  defaultRoster: DEFAULT_DW_ROSTER,
  starter1000Roster: STARTER_1000_DW_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 守望大師、阿爾忒彌斯、德西姆斯、不屈、黑星、KILL TEAM)...',
  baseline: DEATHWATCH_BASELINE,
  units: [],
  detachments: [],
  enhancements: [],
  stratagems: [],
  metaLists: [],
  glossaryTips: DEATHWATCH_GLOSSARY_TIPS,
  validators: DEATHWATCH_ROSTER_VALIDATORS,
  plugin: DEATHWATCH_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '移動完成 → 進入射擊階段（黑矛特種彈藥與任務戰術準備開火）',
    shootingChecklistStep1Zh:
      '黑矛殺戮小隊於「毀滅準則」獲 [持續命中 1]、「戰術準則」獲 [致命命中]，並可開 1 CP 地獄火／克拉肯／龍息彈藥！',
    shootingChecklistStep2Zh: '渡鴉黑星飛越敵軍別忘擲 6D6 集束炸彈 (4+ 致命傷)；老兵與德西姆斯打異星全重擲命中',
    chargeEmptyNoteZh:
      '點選下方單位標記成功衝鋒；若啟動「突擊準則（淨化戰術）」，殺戮小隊攻擊 9" 內敵軍全數獲得 [精準]！',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（消滅異星威脅！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasSpectrus = false;
      let hasArtemis = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'dw-spectrus-kill-team') hasSpectrus = true;
        if (ds.id === 'dw-watch-captain-artemis') hasArtemis = true;
      }
      reminders.push({
        unitName: '黑矛防禦與傳送反制',
        note: '可留 1 CP 備用「輕蔑護甲 (-1 AP)」或於對手近戰結束使用「點對點傳送」將殺戮小隊收回深打！',
      });
      if (hasSpectrus) {
        reminders.push({
          unitName: '幽影殺戮小隊 (Spectrus)',
          note: '對手近戰階段結束若未接戰，可免費收回戰略預備隊！',
        });
      }
      if (hasArtemis) {
        reminders.push({
          unitName: '守望連長・阿爾忒彌斯',
          note: '首次陣亡於該階段結束擲 2+ 可殘餘 3 血復活重返戰場！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      const kws = ds.keywords.map((k) => k.toUpperCase());
      return (
        kws.includes('TERMINATOR') ||
        kws.includes('BLADEGUARD') ||
        ds.id === 'dw-watch-master' ||
        ds.id === 'dw-watch-captain-artemis' ||
        ds.id === 'dw-deathwatch-veterans' ||
        ds.id === 'dw-decimus-kill-team' ||
        ds.id === 'dw-talonstrike-kill-team'
      );
    },
    calculatorBonusLabelZh: '黑矛任務戰術／特種彈藥增益',
    calculatorBonusSubZh: '命中改善 1（或連擊／致命／穿甲 +1）',
  },
};
