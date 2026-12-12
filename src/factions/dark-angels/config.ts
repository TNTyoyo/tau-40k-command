import type { FactionConfig, UnitDatasheetOverride } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import { SM_FIRST_FOUNDING_CHAPTER_UNIT_IDS } from '../space-marines/chapter-shared.ts';
import darkAngelsBaselineRaw from './dark_angels_11e.json' with { type: 'json' };
import { DEFAULT_DA_ROSTER, STARTER_1000_DA_ROSTER } from './default-roster.ts';
import { DARK_ANGELS_GLOSSARY_TIPS } from './glossary-tips.ts';
import { DARK_ANGELS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { DARK_ANGELS_ROSTER_VALIDATORS } from './validators.ts';

const DARK_ANGELS_BASELINE = darkAngelsBaselineRaw as unknown as FactionBaselineData;

/**
 * Official 11E Dark Angels Army Rules (`The Deathwing` + `The Ravenwing`)
 * AND GW MFM v1.6 cross-datasheet LEADER/SUPPORT additions applied cleanly onto inherited Space Marines units.
 */
const DARK_ANGELS_UNIT_OVERRIDES: UnitDatasheetOverride[] = [
  // The Deathwing + Terminator Leader targets (Deathwing Knights & Deathwing Terminator Squad)
  {
    id: 'sm-captain-terminator',
    addKeywords: ['DEATHWING'],
    addLeaderTargets: ['da-deathwing-knights', 'da-deathwing-terminator-squad'],
  },
  {
    id: 'sm-chaplain-terminator',
    addKeywords: ['DEATHWING'],
    addLeaderTargets: ['da-deathwing-knights', 'da-deathwing-terminator-squad'],
  },
  {
    id: 'sm-librarian-terminator',
    addKeywords: ['DEATHWING'],
    addLeaderTargets: ['da-deathwing-knights', 'da-deathwing-terminator-squad'],
  },
  {
    id: 'sm-ancient-terminator',
    addKeywords: ['DEATHWING'],
    addLeaderTargets: ['da-deathwing-knights', 'da-deathwing-terminator-squad'],
  },
  // The Deathwing on inherited veterans, terminators, dreadnoughts, Land Raiders & Repulsors
  { id: 'sm-bladeguard-ancient', addKeywords: ['DEATHWING'] },
  { id: 'sm-bladeguard-veteran-squad', addKeywords: ['DEATHWING'] },
  { id: 'sm-sternguard-veteran-squad', addKeywords: ['DEATHWING'] },
  { id: 'sm-terminator-assault-squad', addKeywords: ['DEATHWING'] },
  { id: 'sm-terminator-squad', addKeywords: ['DEATHWING'] },
  { id: 'sm-vanguard-veteran-squad-jump-packs', addKeywords: ['DEATHWING'] },
  { id: 'sm-ballistus-dreadnought', addKeywords: ['DEATHWING'] },
  { id: 'sm-brutalis-dreadnought', addKeywords: ['DEATHWING'] },
  { id: 'sm-redemptor-dreadnought', addKeywords: ['DEATHWING'] },
  { id: 'sm-land-raider', addKeywords: ['DEATHWING'] },
  { id: 'sm-land-raider-crusader', addKeywords: ['DEATHWING'] },
  { id: 'sm-land-raider-redeemer', addKeywords: ['DEATHWING'] },
  { id: 'sm-repulsor', addKeywords: ['DEATHWING'] },
  { id: 'sm-repulsor-executioner', addKeywords: ['DEATHWING'] },
  // The Ravenwing + Mounted Leader targets (Ravenwing Black Knights)
  {
    id: 'sm-captain-on-bike',
    addKeywords: ['RAVENWING'],
    addLeaderTargets: ['da-ravenwing-black-knights'],
  },
  {
    id: 'sm-chaplain-on-bike',
    addKeywords: ['RAVENWING'],
    addLeaderTargets: ['da-ravenwing-black-knights'],
  },
  { id: 'sm-invader-atvs', addKeywords: ['RAVENWING'] },
  { id: 'sm-outrider-squad', addKeywords: ['RAVENWING'] },
  { id: 'sm-land-speeder', addKeywords: ['RAVENWING'] },
  { id: 'sm-storm-speeder-hailstrike', addKeywords: ['RAVENWING'] },
  { id: 'sm-storm-speeder-hammerstrike', addKeywords: ['RAVENWING'] },
  { id: 'sm-storm-speeder-thunderstrike', addKeywords: ['RAVENWING'] },
  { id: 'sm-thunderhawk-gunship', addKeywords: ['RAVENWING'] },
  // Inherited generic Space Marines Leaders/Supports that can attach to Inner Circle Companions (GW MFM v1.6)
  { id: 'sm-captain', addLeaderTargets: ['da-inner-circle-companions'] },
  { id: 'sm-chaplain', addLeaderTargets: ['da-inner-circle-companions'] },
  { id: 'sm-librarian', addLeaderTargets: ['da-inner-circle-companions'] },
  { id: 'sm-ancient', addLeaderTargets: ['da-inner-circle-companions'] },
  { id: 'sm-apothecary', addLeaderTargets: ['da-inner-circle-companions'] },
  { id: 'sm-judiciar', addLeaderTargets: ['da-inner-circle-companions'] },
  { id: 'sm-lieutenant', addLeaderTargets: ['da-inner-circle-companions'] },
];

/**
 * Node-safe Dark Angels 11th Edition FactionConfig.
 * Strictly uses `extends: 'space-marines'` to inherit all 69 generic Adeptus Astartes units,
 * 15 core detachments, Combat Doctrines widget, and transport rules — adding only 16 DA units & 3 DA detachments.
 */
export const DARK_ANGELS_FACTION_CONFIG: FactionConfig = {
  id: 'dark-angels',
  extends: 'space-marines',
  excludeUnitIds: SM_FIRST_FOUNDING_CHAPTER_UNIT_IDS,
  overrideUnits: DARK_ANGELS_UNIT_OVERRIDES,
  addUnits: DARK_ANGELS_BASELINE.units,
  addDetachments: DARK_ANGELS_BASELINE.detachments,
  chapterRules: DARK_ANGELS_BASELINE.armyRules,
  rulesetVersion: DARK_ANGELS_BASELINE.ruleset_version ?? '11e',
  nameZh: DARK_ANGELS_BASELINE.nameZh ?? '暗黑天使',
  nameEn: DARK_ANGELS_BASELINE.nameEn,
  shortLabel: 'DA',
  themeAccent: {
    primary: '#16A34A',
    secondary: '#15803D',
  },
  hqSummaryZh: '巨石要塞指揮部（戰術準則 · 死翼／鴉翼 · 雄獅原體 · 3 專屬＋15 核心分遣隊）',
  coverageSummaryZh:
    '已上線：16 專屬＋69 繼承通用星際戰士（共 85 單位）＋3 專屬／15 核心分遣隊＋死翼／鴉翼自動關鍵字注入',
  defaultRoster: DEFAULT_DA_ROSTER,
  starter1000Roster: STARTER_1000_DA_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 雄獅、阿茲瑞爾、死翼騎士、內環、DEATHWING、RAVENWING)...',
  baseline: DARK_ANGELS_BASELINE,
  units: [],
  detachments: [],
  enhancements: [],
  stratagems: [],
  metaLists: [],
  glossaryTips: DARK_ANGELS_GLOSSARY_TIPS,
  validators: DARK_ANGELS_ROSTER_VALIDATORS,
  plugin: DARK_ANGELS_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '移動完成 → 進入射擊階段（檢查暗幕高速艇 6" 掩體與死翼 T1 深打）',
    shootingChecklistStep1Zh:
      '暗翼追擊下鴉翼飛行單位遠程自帶 [無視掩體]；巨石之怒可用 1 CP「黑暗時代遺物」讓步兵／騎乘遠程 S +2！',
    shootingChecklistStep2Zh: '阿茲瑞爾附掛小隊全武器獲 [持續命中 1]，優先集火敵方精英或載具',
    chargeEmptyNoteZh:
      '點選下方單位標記成功衝鋒！若選用內環特遣隊，死翼步兵衝鋒可開 1 CP「雄獅之怒」直接打致命傷！',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（為了雄獅與卡利班！）',
    getBattlelineUnitIds: (selectedDetachmentIds) =>
      selectedDetachmentIds.includes('da-darkflight-pursuit') ? ['sm-outrider-squad'] : [],
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasDwKnights = false;
      let hasLion = false;
      let hasDarkshroud = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'da-deathwing-knights') hasDwKnights = true;
        if (ds.id === 'da-lion-eljonson') hasLion = true;
        if (ds.id === 'da-ravenwing-darkshroud') hasDarkshroud = true;
      }
      reminders.push({
        unitName: '巨石之怒防禦提示',
        note: '使用「巨石之怒」時，凡敵方攻擊步兵／騎乘且 S > T 一律致傷 -1！',
      });
      if (hasDwKnights) {
        reminders.push({
          unitName: '死翼騎士 (Deathwing Knights)',
          note: '常駐傷害 -1（最低 1）、2+/4++ 與黑暗看守者 4+ 抗致命傷！',
        });
      }
      if (hasLion) {
        reminders.push({
          unitName: '雄獅・萊恩艾爾莊森',
          note: '11 版 T10 W16 2+/4++、先攻 (Fights First)，「帝皇之盾」為 S > T 致傷 -1 與每場限一次 3++（v1.7 移除守望者 FNP）！',
        });
      }
      if (hasDarkshroud) {
        reminders.push({
          unitName: '鴉翼暗幕高速艇',
          note: '6" 內所有友軍星際戰士對遠程攻擊自動獲「隱蔽 (-1 命中)」與「掩體加成」！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      const kws = ds.keywords.map((k) => k.toUpperCase());
      return (
        kws.includes('DEATHWING') ||
        kws.includes('TERMINATOR') ||
        kws.includes('BLADEGUARD') ||
        kws.includes('JUMP PACK') ||
        ds.id === 'da-lion-eljonson' ||
        ds.id === 'da-inner-circle-companions' ||
        ds.id === 'da-sammael' ||
        ds.id === 'da-asmodai' ||
        ds.id === 'da-azrael' ||
        ds.id === 'sm-assault-intercessor-squad'
      );
    },
    calculatorBonusLabelZh: '暗黑天使誓言／準則增益',
    calculatorBonusSubZh: '命中或致傷強化（如內環同行者對角色 +1 命中）',
  },
};
