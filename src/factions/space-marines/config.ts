import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import spaceMarinesBaselineRaw from './space_marines_11e.json' with { type: 'json' };
import {
  DEFAULT_SM_ROSTER,
  STARTER_1000_SM_ROSTER,
  VALIDATION_DEMO_SM_ROSTER,
} from './default-roster.ts';
import { SPACE_MARINES_GLOSSARY_TIPS } from './glossary-tips.ts';
import { SPACE_MARINES_LOGIC_PLUGIN } from './plugin-logic.ts';
import { SPACE_MARINES_ROSTER_VALIDATORS } from './validators.ts';

const SPACE_MARINES_BASELINE = spaceMarinesBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Space Marines (11th Edition Codex · GW MFM v1.6).
 * Also serves as the shared parent base for Space Marine Chapters via `extends: 'space-marines'`.
 * Browser UI widget (CombatDoctrinesWidget) is attached at boot via factions/space-marines/index.ts.
 */
export const SPACE_MARINES_FACTION_CONFIG: FactionConfig = {
  id: 'space-marines',
  rulesetVersion: SPACE_MARINES_BASELINE.ruleset_version ?? '11e',
  nameZh: SPACE_MARINES_BASELINE.nameZh ?? '星際戰士',
  nameEn: SPACE_MARINES_BASELINE.nameEn,
  shortLabel: 'SM',
  themeAccent: {
    primary: '#3B82F6',
    secondary: '#1D4ED8',
  },
  hqSummaryZh: '指揮總部（戰術準則 · 超人戰略家 · 15 核心分遣隊與計謀）',
  coverageSummaryZh:
    '已上線：87 現行非傳奇單位＋15 核心分遣隊＋戰術準則互動面板＋2,000/1,000 分範本（並為 6 大子戰團共用基底）',
  defaultRoster: DEFAULT_SM_ROSTER,
  starter1000Roster: STARTER_1000_SM_ROSTER,
  validationDemoRoster: VALIDATION_DEMO_SM_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 仲裁者、終結者、無畏、蘭德爾、GRAVIS)...',
  baseline: SPACE_MARINES_BASELINE,
  units: SPACE_MARINES_BASELINE.units,
  detachments: SPACE_MARINES_BASELINE.detachments,
  enhancements: SPACE_MARINES_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: SPACE_MARINES_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: SPACE_MARINES_GLOSSARY_TIPS,
  validators: SPACE_MARINES_ROSTER_VALIDATORS,
  plugin: SPACE_MARINES_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '移動完成 → 進入射擊階段（檢查毀滅／戰術準則效果）',
    shootingChecklistStep1Zh:
      '毀滅準則下全軍遠程獲 [突擊]；若選用戰術甲火網，[速射] 武器於最大射程即觸發額外射擊',
    shootingChecklistStep2Zh: '記得先以侵襲者／高速艇標記敵方目標，再由主力開火收割',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒；若本回合啟動「突擊準則」，突進過的單位依然能宣告衝鋒！',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（為了帝皇！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasMarines = false;
      let hasTerminators = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        hasMarines = true;
        if (ds.keywords.some((k) => k.toUpperCase() === 'TERMINATOR')) {
          hasTerminators = true;
        }
      }
      if (hasMarines) {
        reminders.push({
          unitName: '星際戰士核心防禦',
          note: '若使用短劍／兄弟會分遣隊，可預留 1 CP 發動「輕蔑護甲 (Armour of Contempt)」使敵方攻擊 AP 惡化 1！',
        });
      }
      if (hasTerminators) {
        reminders.push({
          unitName: '終結者單位',
          note: '終結者常駐 2+ 護甲與 4+ 無敵豁免；若使用終結者風暴打擊群可注意「戰術無畏堅韌 (-1 傷)」。',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      const kws = ds.keywords.map((k) => k.toUpperCase());
      return (
        kws.includes('BLADEGUARD') ||
        kws.includes('TERMINATOR') ||
        kws.includes('JUMP PACK') ||
        kws.includes('VICTRIX') ||
        kws.includes('JUDICIAR') ||
        kws.includes('CHAPLAIN') ||
        ds.id === 'sm-assault-intercessor-squad' ||
        ds.id === 'sm-brutalis-dreadnought' ||
        ds.id === 'sm-aggressor-squad' ||
        ds.id === 'sm-roboute-guilliman'
      );
    },
    calculatorBonusLabelZh: '星際戰士戰術／標記增益',
    calculatorBonusSubZh: '命中改善 1（如侵襲者標記／爆彈紀律）',
  },
};
