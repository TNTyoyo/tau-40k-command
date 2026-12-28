import type React from 'react';
import type {
  ActiveBattleState,
  ArmyRoster,
  ArmyRuleSection,
  Detachment,
  Enhancement,
  FactionBaselineData,
  LiveUnitState,
  PhaseId,
  ReferenceListEntry,
  Stratagem,
  UnitDatasheet,
  ValidationIssue,
} from '../types/schema.ts';
import type { FactionPlugin } from './faction-plugin.ts';

export interface FactionValidatorContext {
  roster: ArmyRoster;
  faction: FactionBaselineData;
  unitMap: Map<string, UnitDatasheet>;
  selectedDetachments: Detachment[];
}

export type FactionRosterValidator = (ctx: FactionValidatorContext) => ValidationIssue[];

export interface ArmyRuleWidgetRegistration {
  id: string;
  nameZh: string;
  nameEn: string;
  phases: PhaseId[];
  turn: 'mine' | 'opponent' | 'either';
  component: React.ComponentType;
  /** Short version guided mode shows inside the step itself, before the player acts */
  guidedComponent?: React.ComponentType;
  /** Must be decided before the battle starts, so guided mode already shows it, open, while deploying */
  chooseBeforeBattleZh?: string;
}

export interface FactionThemeAccent {
  primary: string;
  secondary: string;
}

export interface FactionReaction {
  id: string;
  nameZh: string;
  unitsZh?: string;
  whenZh?: string;
  checkZh: string;
  effectZh: string;
  goToZh?: string;
}

export interface FactionPhaseCoachHints {
  movementNextCtaZh?: string;
  shootingChecklistStep1Zh?: string;
  shootingChecklistStep2Zh?: string;
  chargeEmptyNoteZh?: string;
  chargeEmptyNextCtaZh?: string;
  opponentDefenseReminders?: (
    activeUnits: LiveUnitState[],
    unitMap: Map<string, UnitDatasheet>
  ) => { unitName: string; note: string }[];
  /** 對手回合用得到的陣營規則，而且要看戰況才知道能不能用（例如禁軍的武藝型態） */
  getReactions?: (battle: ActiveBattleState) => FactionReaction[];
  /** 這個陣營的計謀現在一定用不了的原因；看不出來就不回傳 */
  getStratagemBlockZh?: (battle: ActiveBattleState, strat: Stratagem) => string | undefined;
  isMeleeSpecialist?: (lu: LiveUnitState, ds?: UnitDatasheet) => boolean;
  getBattlelineUnitIds?: (selectedDetachmentIds: string[]) => string[];
  getHiddenSetupNoteZh?: (selectedDetachmentIds: string[]) => string | undefined;
  formatDetachmentDisplay?: (detachment: Detachment) => string;
  formatDetachmentIds?: (detachmentIds: string[], detachments: Detachment[]) => string;
  calculatorBonusLabelZh?: string;
  calculatorBonusSubZh?: string;
}

/**
 * Partial override entry applied onto an inherited parent datasheet by `id`
 * (e.g. a Space Marine Chapter adding a Chapter keyword or extra leaderTargets onto a shared datasheet).
 */
export type UnitDatasheetOverride = Partial<UnitDatasheet> & {
  id: string;
  addKeywords?: string[];
  addLeaderTargets?: string[];
  addAbilities?: UnitDatasheet['abilities'];
};

/**
 * Unified FactionConfig architecture for multi-faction 40K 11th Edition support.
 * Each faction lives under src/factions/<factionId>/ and exports a single FactionConfig
 * consumed by Builder, Battle HUD, Scoreboard, Meta, Glossary, and Tools.
 *
 * Sub-factions / Chapters (e.g. Blood Angels, Dark Angels, Black Templars) can declare
 * `extends: 'space-marines'` and only supply incremental diffs:
 * `addUnits`, `overrideUnits`, `excludeUnitIds` (or `excludedUnitIds`), `addDetachments`, and `chapterRules`.
 */
export interface FactionConfig {
  id: string;
  extends?: string; // Parent faction ID to inherit shared units/detachments/enhancements/stratagems/armyRules/widgets
  excludedUnitIds?: string[]; // Parent unit IDs prohibited for this sub-faction (e.g. Black Templars excluding Librarians)
  excludeUnitIds?: string[]; // Ergonomic alias for excludedUnitIds (merged together by resolveFactionConfig)
  excludedArmyRuleIds?: string[]; // Parent army rules this sub-faction cannot use (e.g. Librarius without Librarians)
  excludedDetachmentIds?: string[];
  excludedEnhancementIds?: string[];
  excludedStratagemIds?: string[];
  addUnits?: UnitDatasheet[]; // Incremental units appended on top of parent units (merged with `units`)
  overrideUnits?: UnitDatasheetOverride[]; // Partial overrides merged onto inherited parent units by id
  addDetachments?: Detachment[]; // Incremental detachments appended on top of parent detachments (merged with `detachments`)
  chapterRules?: ArmyRuleSection[]; // Sub-faction / Chapter army rules appended to inherited parent baseline.armyRules
  rulesetVersion: string;
  nameZh: string;
  nameEn: string;
  shortLabel: string;
  themeAccent?: FactionThemeAccent;
  hqSummaryZh?: string;
  coverageSummaryZh?: string;
  defaultRoster: ArmyRoster;
  /** Detachment of a blank list when the first cheap one would forbid common units */
  openingDetachmentId?: string;
  starter1000Roster?: ArmyRoster;
  validationDemoRoster?: ArmyRoster;
  searchPlaceholder: string;
  baseline: FactionBaselineData;
  units: UnitDatasheet[];
  detachments: Detachment[];
  enhancements: Enhancement[];
  stratagems: Stratagem[];
  metaLists: ReferenceListEntry[];
  glossaryTips: Record<string, string>;
  /** 繼承來、但本陣營用不到的詞典詞條（詞典頁不列出）。 */
  hiddenGlossaryEntryIds?: string[];
  validators: FactionRosterValidator[];
  plugin: FactionPlugin;
  armyRuleWidgets: ArmyRuleWidgetRegistration[];
  phaseCoach?: FactionPhaseCoachHints;
}
