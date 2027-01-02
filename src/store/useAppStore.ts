import { applyStratagem, getCastBlockZh, type StratagemUser } from '../core/cast-stratagem.ts';
import { healBattle, healMatchHistory, healRoster, safely } from '../core/heal-save.ts';
import { clampRoundVp } from '../core/round-score.ts';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  advanceBattlePhase,
  applyAttacksToOpponentUnit,
  isRound1PrimaryLocked,
  applyOpponentUnitWoundDelta,
  updateOpponentUnit,
  endCurrentTurn,
  findPreviousTurnSnapshot,
  getActivePlayer,
  applyWoundDelta,
  attachOpponentRosterToBattle,
  calculateScoreTotals,
  changePhaseActionMarks,
  createBattleFromRoster,
  createDualPlayerBattle,
  switchBattleViewingPlayer,
  switchToMyTurn as switchBattleToMyTurn,
  switchToOpponentTurn as switchBattleToOpponentTurn,
  syncTopLevelToPlayerSlots,
  type CreateDualPlayerBattleInput,
} from '../core/battle-engine.ts';
import { CORE_RULES, createDefaultRosterUnit, evaluateRoster, pickWarlordAfterAdding } from '../core/builder-engine.ts';
import { createSampleDebriefReport, OBSERVER_KEY_UNIT_IDS } from '../core/debrief-engine.ts';
import {
  clampFxDuration,
  FX_DEFAULT_DURATION_MS,
  prefersReducedMotion,
  type FactionFxEvent,
} from '../core/faction-fx.ts';
import { getFactionById, getFactionConfig } from '../core/faction-registry.ts';
import { numberBattleUnits } from '../core/formation-engine.ts';
import { recordMatchTrend } from '../core/match-trend.ts';
import { addQuickTarget, removeQuickTarget, renameQuickTarget } from '../core/quick-targets.ts';
import { createRematchBattle, getRematchSource } from '../core/rematch.ts';
import { describeUndoableChange, getUndoneMessage } from '../core/undo-label.ts';
import {
  canDiscardForCp,
  discardSecondary,
  drawTurnSecondaries,
  dropRetiredSecondaries,
  replaceSecondary,
  setHeldSecondary,
  retireSecondary,
} from '../core/secondary-deck.ts';
import { getSecondaryObjectiveMeta } from '../data/battle-presets.ts';
import {
  createEmptyRoster,
  getDefaultPracticeOpponentId,
  getReadyRoster,
  getReadyRosterSize,
  isUntouchedAutoRoster,
  type ReadyRosterSize,
} from '../core/ready-rosters.ts';
import { describeRemovedUnit, putBackUnit, wasCustomised, type RemovedUnit } from '../core/removed-units.ts';
import {
  attachUnattachedSupports,
  pruneLeaderAttachments,
  setLeaderAttachment,
} from '../core/roster-attachments.ts';
import { getSideLabels, getTurnOwnerZh } from '../core/side-labels.ts';
import { getTeachingStages, withSimplifiedGame, withTeachingStage } from '../core/teaching-stages.ts';
import { sanitizeRosterIllegalWargear } from '../core/wargear-engine.ts';
import type {
  ActiveBattleState,
  ArmyRoster,
  BattleSizeId,
  DroneType,
  ForceDispositionId,
  LiveUnitState,
  MatchReportRecord,
  PhaseId,
  RosterUnit,
  SpottedTargetProfile,
  Stratagem,
  TeachingStageId,
  UnitDatasheet,
  WeaponProfile,
} from '../types/schema.ts';

export type ThemeMode = 'dark' | 'parchment';
export type FontSizeMode = 'normal' | 'large' | 'xlarge';
export type AppNavTab = 'tutorial' | 'builder' | 'battle' | 'meta' | 'score' | 'glossary' | 'tools' | 'report';
export type ToastKind = 'info' | 'success' | 'warn' | 'error';

export interface GlobalToastMessage {
  id: number;
  message: string;
  kind: ToastKind;
  /** One button inside the toast: take the last step back, switch the touch lock off, or put a removed unit back */
  action?: 'undo' | 'unlock' | 'restore-unit';
}

export interface CalcWeaponSeed {
  weapon: WeaponProfile;
  weaponCount: number;
  unitNameZh: string;
  isGuided?: boolean;
  observerHasMarkerlight?: boolean;
}

/** 朋友組軍時，原主人的軍表全部放在這裡 */
export interface FriendBuild {
  myFactionId: string;
  savedRosters: Record<string, ArmyRoster>;
}

/** Browsing several ready-made lists in a row keeps the player's own list as the one to restore. */
function rememberReplaced(
  s: Pick<AppStoreState, 'roster' | 'replacedRoster' | 'readyMadeStamp'>
): Partial<AppStoreState> {
  if (s.roster.units.length === 0) return {};
  const untouched = s.roster.updatedAt === s.readyMadeStamp;
  if (untouched && s.replacedRoster?.factionId === s.roster.factionId) return {};
  return { replacedRoster: s.roster };
}

function healFriendBuild(saved: unknown): FriendBuild | null {
  const s = saved as Partial<FriendBuild> | null | undefined;
  if (!s?.myFactionId || !s.savedRosters) return null;
  const savedRosters = Object.fromEntries(
    Object.entries(s.savedRosters).flatMap(([fid, r]) => {
      const healed = healRoster(r);
      return healed ? [[fid, healed]] : [];
    })
  );
  return { myFactionId: s.myFactionId, savedRosters };
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

const UNDO_TOAST_MS = 4000;
export const UNDONE_TOAST_MS = 3000;
const SAVED_UNDO_STEPS = 3;
const REMOVED_TOAST_MS = 6000;
const REMOVED_UNITS_LIMIT = 10;
/** True from a risky battle change until the current tap has been handled, so its toast offers undo. */
let undoOffered = false;
/** Set while one tap makes several battle changes that must be undone together. */
let oneStep: { saved: boolean } | null = null;

interface ParkedPractice {
  battle: ActiveBattleState;
  undo: ActiveBattleState[];
}

/** Each parked game holds a whole battle, so only the latest few are kept */
const PARKED_PRACTICE_LIMIT = 4;

/** Practice is kept apart from the real battles, so switching armies must park it instead of dropping it. */
function parkPractice(
  cur: Pick<AppStoreState, 'battle' | 'battleUndoStack' | 'parkedPractice' | 'activeFactionId'>,
  nextFactionId: string
): Record<string, ParkedPractice> {
  const host = cur.battle?.hostFactionId ?? cur.battle?.factionId;
  if (!cur.battle?.isPracticePresetBattle || !host || host === nextFactionId) return cur.parkedPractice;
  const others = Object.entries(cur.parkedPractice).filter(([id]) => id !== host);
  return Object.fromEntries([
    ...others.slice(-(PARKED_PRACTICE_LIMIT - 1)),
    [host, { battle: cur.battle, undo: cur.battleUndoStack.slice(0, SAVED_UNDO_STEPS) }],
  ]);
}

const without = <T,>(map: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(map).filter(([k]) => k !== key));

interface AppStoreState {
  theme: ThemeMode;
  fontSize: FontSizeMode;
  activeTab: AppNavTab;
  activeFactionId: string;
  rostersByFaction: Record<string, ArmyRoster>;
  battlesByFaction: Record<string, ActiveBattleState | null>;
  battleUndoStackByFaction: Record<string, ActiveBattleState[]>;
  /** Practice games left behind by switching armies, waiting for the player to come back */
  parkedPractice: Record<string, ParkedPractice>;
  noviceMode: boolean;
  completedTutorialIds: string[];
  roster: ArmyRoster;
  opponentRoster: ArmyRoster | null;
  battle: ActiveBattleState | null;
  battleUndoStack: ActiveBattleState[];
  touchLocked: boolean;
  matchHistory: MatchReportRecord[];
  calcSeed: CalcWeaponSeed | null;
  toast: GlobalToastMessage | null;
  glossarySearchQuery: string;
  /** Army the dictionary shows; null = follow the active army */
  glossaryFactionId: string | null;
  factionFxEnabled: boolean;
  activeFx: FactionFxEvent | null;
  hasCompletedOnboarding: boolean;
  onboardingOpen: boolean;
  /** Army building has two steps: tick the models, then configure each unit */
  builderStep: 'pick' | 'config';
  /** The one unit card that is open on the configure step */
  builderOpenUnitId: string | null;
  hudViewMode: 'guided' | 'classic';

  // Global Toast
  showToast: (message: string, kind?: ToastKind, durationMs?: number) => void;
  showTouchLockedToast: () => void;
  dismissToast: () => void;

  // Faction Ritual FX
  setFactionFxEnabled: (enabled: boolean) => void;
  toggleFactionFx: () => void;
  triggerFactionFx: (
    payload: Omit<FactionFxEvent, 'id' | 'durationMs'> & { durationMs?: number }
  ) => void;
  clearFactionFx: (id?: number) => void;

  // Glossary Quick Jump
  setGlossarySearchQuery: (q: string) => void;
  setGlossaryFactionId: (factionId: string | null) => void;
  openGlossaryTerm: (term: string) => void;

  // Onboarding & Guided UX
  completeOnboarding: () => void;
  openOnboardingHome: () => void;
  closeOnboardingHome: () => void;
  setBuilderStep: (step: 'pick' | 'config') => void;
  setBuilderOpenUnitId: (instanceId: string | null) => void;
  setHudViewMode: (mode: 'guided' | 'classic') => void;
  startOwnedModelsBuilder: (factionId: string) => void;
  startPracticeFromPreset: (factionId: string, opponentFactionId?: string) => void;
  exitPracticeBattle: () => void;

  // Faction Switching
  setActiveFactionId: (factionId: string) => void;

  // UI & Preferences
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setFontSize: (fs: FontSizeMode) => void;
  setActiveTab: (tab: AppNavTab) => void;
  setNoviceMode: (enabled: boolean) => void;
  /** The player switched modes: same as setNoviceMode, plus a message saying what changed */
  switchUiMode: (novice: boolean) => void;
  markTutorialStageDone: (stageId: string) => void;
  resetTutorialProgress: () => void;
  launchCoachMatch: () => void;
  setTouchLocked: (locked: boolean) => void;
  openCalculatorWithWeapon: (seed: CalcWeaponSeed) => void;

  // Roster actions
  /** The player's list that a clear, import or ready-made list last replaced */
  replacedRoster: ArmyRoster | null;
  /** Units taken out of the list on screen, latest first, so a wrong tap can be taken back */
  removedUnits: RemovedUnit[];
  /** updatedAt of the last ready-made list; still equal to the roster's while the player has not edited it */
  readyMadeStamp: string | null;
  setRoster: (roster: ArmyRoster) => void;
  loadReferenceRoster: (roster: ArmyRoster) => void;
  restoreReplacedRoster: () => void;
  setOpponentRoster: (roster: ArmyRoster | null) => void;
  friendBuild: FriendBuild | null;
  setRosterDisposition: (disposition: ForceDispositionId | undefined) => void;
  /** Replaces the current list with a ready-made one of the given size */
  loadReadyRoster: (size: ReadyRosterSize) => void;
  loadDefaultFactionRoster: () => void;
  loadStarter1000Roster: () => boolean;
  loadValidationDemoRoster: () => boolean;
  updateRosterMeta: (patch: Partial<Pick<ArmyRoster, 'name' | 'battleSize'>>) => void;
  toggleDetachment: (detachmentId: string) => void;
  setDetachments: (detachmentIds: string[]) => void;
  addUnitToRoster: (unit: UnitDatasheet) => void;
  /** offerUndo: the tap was meant as a removal, so always say so and offer the unit back */
  removeUnitFromRoster: (instanceId: string, offerUndo?: boolean) => void;
  restoreRemovedUnit: () => void;
  updateRosterUnit: (instanceId: string, updater: (ru: RosterUnit) => RosterUnit) => void;
  /** Which unit a character joins before the battle; undefined lets it act alone */
  setUnitAttachment: (leaderInstanceId: string, bodyguardInstanceId?: string) => void;
  setWarlord: (instanceId: string) => void;
  toggleUnitDrone: (instanceId: string, drone: DroneType, action: 'add' | 'remove') => void;
  fixIllegalWargear: (instanceId?: string) => { fixedCount: number; summaryNotes: string[] };
  clearRoster: () => void;

  // Battle & Setup actions
  startNewBattleWizard: () => void;
  /** 共用一支手機時，讓朋友在這裡組自己的軍隊；自己的軍表先收起來 */
  startFriendBuild: (factionId: string, resume?: boolean) => void;
  /** 收回自己的軍表。朋友有選單位就設成對手，keep=false 是取消 */
  finishFriendBuild: (keep?: boolean) => void;
  startQuickBattle: () => void;
  startDualPlayerBattle: (input: CreateDualPlayerBattleInput) => void;
  switchViewingPlayer: (target: 'A' | 'B') => void;
  setDualViewMode: (mode: 'own-phone' | 'single-phone') => void;
  adjustOpponentUnitWounds: (instanceId: string, delta: number) => void;
  updateOpponentUnit: (instanceId: string, patch: Partial<LiveUnitState>) => void;
  /** Counts mission actions and markers for the army on screen */
  adjustActionTally: (task: string, delta: number) => void;
  setPaintedBonus: (side: 'mine' | 'opponent', on: boolean) => void;
  applyAttacksToOpponent: (instanceId: string, damagePerAttack: number[]) => void;
  attachOpponentRosterMidBattle: (oppRoster: ArmyRoster) => void;
  addQuickTarget: (templateId: string) => void;
  renameQuickTarget: (instanceId: string, name: string) => void;
  removeQuickTarget: (instanceId: string) => void;
  resetCurrentBattle: (mode: 'empty' | 'wizard' | 'quick') => void;
  updateBattleWithUndo: (updater: (b: ActiveBattleState) => ActiveBattleState) => void;
  undoBattleStep: () => void;
  /** The undo buttons: respects the touch lock and says what happened */
  undoLastAction: () => void;
  /** Battle changes made inside `run` become a single undo step */
  asOneStep: (run: () => void) => void;
  /** Same army list and opening formations; "wizard" sets the mission and opponent up again */
  startRematch: (mode: 'quick' | 'wizard') => void;
  /** Undo back to the end of the previous player's turn; false when that turn is no longer remembered */
  returnToPreviousTurn: () => boolean;
  setSimplifiedGame: (on: boolean) => void;
  setTeachingStage: (stage: TeachingStageId, on: boolean) => void;
  /** Practice games only: swap in another faction's ready-made 1,000-point army as the opponent */
  setPracticeOpponent: (factionId: string) => void;
  completeSetupWizard: () => void;
  advancePhase: () => void;
  handoffDualTurn: () => void;
  switchToMyTurn: () => void;
  switchToOpponentTurn: () => void;
  setPhaseDirect: (phase: PhaseId) => void;
  adjustCp: (who: 'mine' | 'opponent', delta: number, reason: string) => void;
  /** by: whose CP pays; 'opponent' is the other player on a shared phone */
  castStratagem: (strat: Stratagem, targetInstanceId?: string, by?: StratagemUser) => { ok: boolean; error?: string };
  adjustUnitWounds: (instanceId: string, delta: number) => void;
  updateLiveUnit: (instanceId: string, patch: Partial<LiveUnitState>) => void;
  toggleOncePerBattle: (instanceId: string, abilityLabel: string) => void;

  // FTGG actions
  addFtggSpot: (
    observerInstanceId: string,
    enemyName: string,
    hasMarkerlight: boolean,
    opts?: {
      observerDisplayNameZh?: string;
      grantsRerollOnes?: boolean;
      isPathfinderSelfUpload?: boolean;
      targetVisible?: boolean;
      targetProfile?: SpottedTargetProfile;
      enemyInstanceId?: string;
    }
  ) => void;
  removeFtggSpot: (spotId: string) => void;
  toggleGuidedUnit: (instanceId: string) => void;
  recordGuidedShot: (
    instanceId: string,
    opts: {
      unitDisplayName: string;
      targetName: string;
      buffSummary?: string;
      fired: boolean;
    }
  ) => void;
  clearFtggState: () => void;
  disembarkUnit: (instanceId: string) => void;

  // Scoring & Report
  updateRoundScore: (
    round: number,
    field: 'myPrimary' | 'mySecondary' | 'oppPrimary' | 'oppSecondary',
    value: number
  ) => void;
  setSecondaryMode: (mode: 'tactical' | 'fixed') => void;
  toggleFixedSecondary: (secName: string) => { ok: boolean; error?: string };
  /** Draws this Command phase's two cards; does nothing when already drawn this turn */
  drawTurnSecondaries: () => void;
  /** Records or takes back a card drawn from the real deck */
  setHeldSecondary: (secName: string, held: boolean) => void;
  /** Swaps one card, by its own "when drawn" rule or with the once-per-battle 1CP option */
  replaceSecondary: (secName: string, pay: 'free' | 'cp') => void;
  discardSecondaryForCp: (secName: string) => { cpGranted: boolean; message: string };
  discardOppSecondaryForCp: () => { cpGranted: boolean; message: string };
  scoreSecondaryCard: (secName: string, vp: number, removeAfterScore?: boolean, player?: 'A' | 'B') => void;
  archiveCurrentBattle: () => MatchReportRecord | null;
  addSampleReport: () => MatchReportRecord;
  deleteHistoryRecord: (id: string) => void;
}

const INITIAL_FACTION = getFactionConfig('tau');

export const useAppStore = create<AppStoreState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      fontSize: 'normal',
      activeTab: 'builder',
      activeFactionId: INITIAL_FACTION.id,
      rostersByFaction: {},
      battlesByFaction: {},
      battleUndoStackByFaction: {},
      parkedPractice: {},
      noviceMode: true,
      completedTutorialIds: [],
      roster: createEmptyRoster(INITIAL_FACTION),
      opponentRoster: null,
      battle: null,
      battleUndoStack: [],
      touchLocked: false,
      matchHistory: [],
      calcSeed: null,
      toast: null,
      glossarySearchQuery: '',
      glossaryFactionId: null,
      factionFxEnabled: true,
      activeFx: null,
      hasCompletedOnboarding: false,
      onboardingOpen: false,
      builderStep: 'pick',
      builderOpenUnitId: null,
      hudViewMode: 'guided',
      replacedRoster: null,
      removedUnits: [],
      readyMadeStamp: null,

      setFactionFxEnabled: (enabled) =>
        set({ factionFxEnabled: enabled, ...(enabled ? {} : { activeFx: null }) }),

      toggleFactionFx: () =>
        set((s) => {
          const next = !s.factionFxEnabled;
          return { factionFxEnabled: next, ...(next ? {} : { activeFx: null }) };
        }),

      triggerFactionFx: (payload) => {
        if (!get().factionFxEnabled || prefersReducedMotion()) return;
        const durationMs = clampFxDuration(
          payload.durationMs ?? FX_DEFAULT_DURATION_MS[payload.primitive]
        );
        const id = Date.now() * 1000 + Math.floor(Math.random() * 1000);
        set({
          activeFx: {
            ...payload,
            id,
            durationMs,
          },
        });
      },

      clearFactionFx: (id) =>
        set((s) => {
          if (id === undefined || s.activeFx?.id === id) {
            return { activeFx: null };
          }
          return s;
        }),

      showToast: (message, kind = 'info', durationMs = 3200) => {
        if (toastTimer) {
          clearTimeout(toastTimer);
          toastTimer = null;
        }
        const id = Date.now() + Math.floor(Math.random() * 1000);
        const action = undoOffered ? ('undo' as const) : undefined;
        set({ toast: { id, message, kind, action } });
        toastTimer = setTimeout(() => {
          set((s) => (s.toast?.id === id ? { toast: null } : s));
          toastTimer = null;
        }, action ? Math.max(durationMs, UNDO_TOAST_MS) : durationMs);
      },

      showTouchLockedToast: () => {
        undoOffered = false;
        get().showToast('已開啟防誤觸鎖定', 'warn', UNDO_TOAST_MS);
        set((s) => (s.toast ? { toast: { ...s.toast, action: 'unlock' } } : s));
      },

      dismissToast: () => {
        if (toastTimer) {
          clearTimeout(toastTimer);
          toastTimer = null;
        }
        set({ toast: null });
      },

      setGlossarySearchQuery: (glossarySearchQuery) => set({ glossarySearchQuery }),
      setGlossaryFactionId: (glossaryFactionId) => set({ glossaryFactionId }),
      openGlossaryTerm: (term) => set({ glossarySearchQuery: term, activeTab: 'glossary' }),

      completeOnboarding: () => set({ hasCompletedOnboarding: true, onboardingOpen: false }),
      openOnboardingHome: () => {
        get().finishFriendBuild();
        set({ onboardingOpen: true });
      },
      closeOnboardingHome: () => set({ onboardingOpen: false }),
      setBuilderStep: (builderStep) => set({ builderStep, builderOpenUnitId: null }),
      setBuilderOpenUnitId: (builderOpenUnitId) => set({ builderOpenUnitId }),
      setHudViewMode: (hudViewMode) => set({ hudViewMode }),

      startOwnedModelsBuilder: (factionId) => {
        const cur = get();
        const targetConfig = getFactionConfig(factionId);
        const curBattleHost = cur.battle?.hostFactionId ?? cur.battle?.factionId;
        const savedRosters: Record<string, ArmyRoster> = {
          ...cur.rostersByFaction,
          ...(cur.battle?.isPracticePresetBattle || cur.roster.units.length === 0
            ? {}
            : { [cur.roster.factionId]: cur.roster }),
        };
        const savedBattles: Record<string, ActiveBattleState | null> = {
          ...cur.battlesByFaction,
          ...(cur.battle?.isPracticePresetBattle
            ? {}
            : cur.battle
              ? { [curBattleHost ?? cur.activeFactionId]: cur.battle }
              : { [cur.activeFactionId]: null }),
        };

        const saved = savedRosters[targetConfig.id];
        const existingRoster = saved && saved.units.length > 0 ? saved : undefined;
        const nextRoster = existingRoster ?? createEmptyRoster(targetConfig);
        const nextBattleCandidate = savedBattles[targetConfig.id] ?? null;
        const nextBattleHost = nextBattleCandidate?.hostFactionId ?? nextBattleCandidate?.factionId;
        const nextBattle =
          nextBattleCandidate && nextBattleHost === targetConfig.id ? nextBattleCandidate : null;

        set({
          activeFactionId: targetConfig.id,
          rostersByFaction: savedRosters,
          roster: nextRoster,
          battlesByFaction: savedBattles,
          battle: nextBattle,
          parkedPractice: without(parkPractice(cur, targetConfig.id), targetConfig.id),
          battleUndoStack: cur.battleUndoStackByFaction[targetConfig.id] ?? [],
          builderStep: 'pick',
          noviceMode: true,
          activeTab: 'builder',
          hasCompletedOnboarding: true,
          onboardingOpen: false,
        });
        if (existingRoster) {
          get().showToast('已保留您原本的自訂軍表，可直接在清單增減模型', 'info', 3500);
        }
      },

      startPracticeFromPreset: (factionId, opponentFactionId) => {
        const cur = get();
        const targetConfig = getFactionConfig(factionId);
        const curBattleHost = cur.battle?.hostFactionId ?? cur.battle?.factionId;
        const savedRosters: Record<string, ArmyRoster> = {
          ...cur.rostersByFaction,
        };
        const savedBattles: Record<string, ActiveBattleState | null> = {
          ...cur.battlesByFaction,
          ...(cur.battle && !cur.battle.isPracticePresetBattle
            ? { [curBattleHost ?? cur.activeFactionId]: cur.battle }
            : {}),
        };
        const preset = getReadyRoster(targetConfig, '1000');
        // Practise against a real army so targets and saves are filled in
        const oppConfig = getFactionConfig(opponentFactionId ?? getDefaultPracticeOpponentId(targetConfig.id));
        const oppPreset = getReadyRoster(oppConfig, '1000');
        const freshBattle = attachOpponentRosterToBattle(
          createBattleFromRoster(preset, targetConfig.baseline),
          oppPreset,
          preset
        );
        freshBattle.simplifiedGame = true;
        freshBattle.hostFactionId = targetConfig.id;
        freshBattle.setupCompleted = true;
        freshBattle.isSample = false;
        freshBattle.isPracticePresetBattle = true;

        const hasExistingCustom = Boolean(savedRosters[targetConfig.id]);
        const nextRoster =
          savedRosters[targetConfig.id] ??
          (cur.roster.factionId === targetConfig.id
            ? cur.roster
            : createEmptyRoster(targetConfig));
        set({
          activeFactionId: targetConfig.id,
          // NEVER write the practice preset into rostersByFaction or overwrite saved custom roster!
          rostersByFaction: savedRosters,
          roster: nextRoster,
          // NEVER write the temporary practice battle into battlesByFaction!
          battlesByFaction: savedBattles,
          battle: freshBattle,
          parkedPractice: without(parkPractice(cur, targetConfig.id), targetConfig.id),
          battleUndoStack: [],
          hudViewMode: 'guided',
          noviceMode: true,
          activeTab: 'battle',
          hasCompletedOnboarding: true,
          onboardingOpen: false,
        });
        get().showToast(
          hasExistingCustom ? '練習開始，不會動到你存的軍表' : '練習開始',
          'success',
          2000
        );
      },

      exitPracticeBattle: () => {
        const cur = get();
        const fid = cur.activeFactionId;
        const savedBattle = cur.battlesByFaction[fid] ?? null;
        const savedBattleHost = savedBattle?.hostFactionId ?? savedBattle?.factionId;
        const restoredBattle =
          savedBattle && savedBattleHost === fid ? savedBattle : null;
        const restoredRoster =
          cur.rostersByFaction[fid] ??
          (cur.roster.factionId === fid ? cur.roster : createEmptyRoster(getFactionConfig(fid)));
        set({
          battle: restoredBattle,
          roster: restoredRoster,
          battleUndoStack: cur.battleUndoStackByFaction[fid] ?? [],
          activeTab: 'builder',
        });
        get().showToast('已結束練習對戰，原本的自訂軍表完全保留', 'info');
      },

      setActiveFactionId: (factionId) => {
        const cur = get();
        const curBattleHost = cur.battle?.hostFactionId ?? cur.battle?.factionId;
        if (
          cur.activeFactionId === factionId &&
          cur.roster.factionId === factionId &&
          (!cur.battle || curBattleHost === factionId)
        ) {
          return;
        }
        const targetConfig = getFactionConfig(factionId);
        const savedRosters: Record<string, ArmyRoster> = {
          ...cur.rostersByFaction,
          [cur.roster.factionId]: cur.roster,
        };
        const savedBattles: Record<string, ActiveBattleState | null> = {
          ...cur.battlesByFaction,
          ...(cur.battle?.isPracticePresetBattle
            ? {}
            : cur.battle
              ? { [curBattleHost ?? cur.activeFactionId]: cur.battle }
              : { [cur.activeFactionId]: null }),
        };
        const savedUndoStacks: Record<string, ActiveBattleState[]> = {
          ...cur.battleUndoStackByFaction,
          ...(cur.battle?.isPracticePresetBattle
            ? {}
            : { [curBattleHost ?? cur.activeFactionId]: cur.battleUndoStack }),
        };

        const nextRoster =
          savedRosters[targetConfig.id] ?? createEmptyRoster(targetConfig);
        const candidateBattle = savedBattles[targetConfig.id] ?? null;
        const candidateHost = candidateBattle?.hostFactionId ?? candidateBattle?.factionId;
        const nextBattle =
          candidateBattle && candidateHost === targetConfig.id ? candidateBattle : null;
        const nextUndoStack = savedUndoStacks[targetConfig.id] ?? [];
        // A parked practice game was the one on screen when this army was left
        const parked = cur.parkedPractice[targetConfig.id];

        set({
          activeFactionId: targetConfig.id,
          rostersByFaction: savedRosters,
          roster: nextRoster,
          battlesByFaction: savedBattles,
          battle: parked?.battle ?? nextBattle,
          parkedPractice: without(parkPractice(cur, targetConfig.id), targetConfig.id),
          battleUndoStackByFaction: savedUndoStacks,
          battleUndoStack: parked?.undo ?? nextUndoStack,
          builderStep: 'pick',
        });
      },

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'parchment' : 'dark' })),
      setFontSize: (fontSize) => set({ fontSize }),
      setActiveTab: (activeTab) => {
        // 這兩頁看的是自己的對戰和戰報，先把軍表換回來
        if (activeTab === 'battle' || activeTab === 'report') get().finishFriendBuild();
        set({ activeTab });
      },
      setNoviceMode: (noviceMode) => set({ noviceMode }),
      switchUiMode: (novice) => {
        if (novice === get().noviceMode) return;
        set({ noviceMode: novice });
        get().showToast(
          novice
            ? '已改成「少看進階資料」：先收起版本差異、傳奇單位和比賽棋鐘'
            : '已改成「全部顯示」：多了版本差異、逐模型微調、完整計分表和比賽棋鐘',
          'info'
        );
      },
      markTutorialStageDone: (stageId) =>
        set((s) => ({
          completedTutorialIds: s.completedTutorialIds.includes(stageId)
            ? s.completedTutorialIds
            : [...s.completedTutorialIds, stageId],
        })),
      resetTutorialProgress: () => set({ completedTutorialIds: [] }),
      launchCoachMatch: () => {
        const cur = get();
        const faction = getFactionById(cur.roster.factionId);
        const fresh = createBattleFromRoster(cur.roster, faction);
        fresh.setupCompleted = true;
        fresh.isSample = true;
        set((s) => ({
          noviceMode: true,
          battle: fresh,
          battlesByFaction: { ...s.battlesByFaction, [fresh.factionId]: fresh },
          battleUndoStack: [],
          battleUndoStackByFaction: { ...s.battleUndoStackByFaction, [fresh.factionId]: [] },
          activeTab: 'battle',
        }));
      },
      setTouchLocked: (touchLocked) => {
        set({ touchLocked });
        if (!touchLocked && get().toast?.action === 'unlock') get().dismissToast();
      },
      openCalculatorWithWeapon: (calcSeed) => set({ calcSeed, activeTab: 'tools' }),

      setRoster: (roster) =>
        set((s) => {
          const updated = {
            ...pruneLeaderAttachments(roster, getFactionById(roster.factionId)),
            updatedAt: new Date().toISOString(),
          };
          const nextFactionId = updated.factionId || s.activeFactionId;
          const switchedFaction = nextFactionId !== s.activeFactionId;
          const savedBattles: Record<string, ActiveBattleState | null> = switchedFaction
            ? {
                ...s.battlesByFaction,
                ...(s.battle?.isPracticePresetBattle
                  ? {}
                  : s.battle
                    ? { [s.battle.factionId]: s.battle }
                    : { [s.activeFactionId]: null }),
              }
            : s.battlesByFaction;
          const savedUndoStacks: Record<string, ActiveBattleState[]> = switchedFaction
            ? {
                ...s.battleUndoStackByFaction,
                ...(s.battle?.isPracticePresetBattle
                  ? {}
                  : { [s.battle?.factionId ?? s.activeFactionId]: s.battleUndoStack }),
              }
            : s.battleUndoStackByFaction;
          const candidateBattle = switchedFaction ? (savedBattles[nextFactionId] ?? null) : s.battle;
          const nextBattle =
            candidateBattle && candidateBattle.factionId === nextFactionId ? candidateBattle : null;

          return {
            ...rememberReplaced(s),
            removedUnits: [],
            readyMadeStamp: null,
            builderStep: 'config',
            builderOpenUnitId: null,
            activeFactionId: nextFactionId,
            roster: updated,
            rostersByFaction: {
              ...s.rostersByFaction,
              [s.roster.factionId]: s.roster,
              [nextFactionId]: updated,
            },
            battlesByFaction: savedBattles,
            battle: nextBattle,
            parkedPractice: switchedFaction
              ? without(parkPractice(s, nextFactionId), nextFactionId)
              : s.parkedPractice,
            battleUndoStackByFaction: savedUndoStacks,
            battleUndoStack: switchedFaction ? (savedUndoStacks[nextFactionId] ?? []) : s.battleUndoStack,
          };
        }),
      loadReferenceRoster: (roster) => {
        get().setRoster(attachUnattachedSupports(roster, getFactionById(roster.factionId)));
        set((s) => ({ readyMadeStamp: s.roster.updatedAt }));
      },
      restoreReplacedRoster: () => {
        const { replacedRoster, roster, readyMadeStamp } = get();
        if (!replacedRoster) return;
        // Swap when the list on screen was edited, so restoring can itself be taken back
        const edited = roster.units.length > 0 && roster.updatedAt !== readyMadeStamp;
        get().setRoster(replacedRoster);
        set({ replacedRoster: edited ? roster : null });
      },
      loadReadyRoster: (size) => {
        const cfg = getFactionConfig(get().activeFactionId);
        const stamp = new Date().toISOString();
        const fresh = { ...getReadyRoster(cfg, size), updatedAt: stamp };
        set((s) => {
          // Keep a ready-made opponent at the same size; never replace a list the opponent sent
          const oppCfg = s.opponentRoster ? getFactionConfig(s.opponentRoster.factionId) : null;
          const resizeOpponent =
            !s.friendBuild &&
            s.opponentRoster &&
            oppCfg &&
            s.opponentRoster.battleSize !== fresh.battleSize &&
            getReadyRosterSize(oppCfg, s.opponentRoster) !== null;
          return {
            ...rememberReplaced(s),
            removedUnits: [],
            readyMadeStamp: stamp,
            builderStep: 'config',
            builderOpenUnitId: null,
            roster: fresh,
            opponentRoster: resizeOpponent
              ? { ...getReadyRoster(oppCfg, size), updatedAt: stamp }
              : s.opponentRoster,
            rostersByFaction: { ...s.rostersByFaction, [cfg.id]: fresh },
          };
        });
      },
      loadDefaultFactionRoster: () => get().loadReadyRoster('2000'),
      loadStarter1000Roster: () => {
        if (!getFactionConfig(get().activeFactionId).starter1000Roster) return false;
        get().loadReadyRoster('1000');
        return true;
      },
      loadValidationDemoRoster: () => {
        const cur = get();
        const cfg = getFactionConfig(cur.activeFactionId);
        if (!cfg.validationDemoRoster) return false;
        const fresh = {
          ...structuredClone(cfg.validationDemoRoster),
          updatedAt: new Date().toISOString(),
        };
        set((s) => ({
          ...rememberReplaced(s),
          readyMadeStamp: fresh.updatedAt,
          roster: fresh,
          rostersByFaction: {
            ...s.rostersByFaction,
            [cfg.id]: fresh,
          },
        }));
        return true;
      },
      updateRosterMeta: (patch) =>
        set((s) => ({
          roster: { ...s.roster, ...patch, updatedAt: new Date().toISOString() },
        })),
      toggleDetachment: (detachmentId) =>
        set((s) => {
          const exists = s.roster.selectedDetachmentIds.includes(detachmentId);
          const nextIds = exists
            ? s.roster.selectedDetachmentIds.filter((id) => id !== detachmentId)
            : [...s.roster.selectedDetachmentIds, detachmentId];
          return {
            roster: { ...s.roster, selectedDetachmentIds: nextIds, updatedAt: new Date().toISOString() },
          };
        }),
      setDetachments: (detachmentIds) =>
        set((s) => ({
          roster: { ...s.roster, selectedDetachmentIds: detachmentIds, updatedAt: new Date().toISOString() },
        })),
      addUnitToRoster: (unit) => {
        const before = get().roster;
        const faction = getFactionById(before.factionId);
        const added: ArmyRoster = {
          ...before,
          units: [...before.units, createDefaultRosterUnit(unit)],
          updatedAt: new Date().toISOString(),
        };
        if (unit.role !== 'Character' && unit.role !== 'Epic Hero') {
          set({ roster: added });
          return;
        }
        const warlordId = pickWarlordAfterAdding(added, faction);
        set({
          roster: { ...added, units: added.units.map((u) => ({ ...u, isWarlord: u.instanceId === warlordId })) },
        });
        const previous = before.units.find((u) => u.isWarlord);
        if (previous && previous.instanceId !== warlordId) {
          const sheet = faction.units.find((u) => u.id === added.units.find((x) => x.instanceId === warlordId)?.unitId);
          get().showToast(`戰帥改成「${sheet?.nameZh ?? sheet?.nameEn}」，這樣才符合規則`, 'info');
        }
      },
      removeUnitFromRoster: (instanceId, offerUndo = false) => {
        const before = get().roster;
        const removed = describeRemovedUnit(before, instanceId);
        if (!removed) return;
        const faction = getFactionById(before.factionId);
        set((s) => ({
          removedUnits: [removed, ...s.removedUnits].slice(0, REMOVED_UNITS_LIMIT),
          roster: pruneLeaderAttachments(
            {
              ...s.roster,
              units: s.roster.units.filter((u) => u.instanceId !== instanceId),
              updatedAt: new Date().toISOString(),
            },
            faction
          ),
        }));
        // Unticking an untouched unit is taken back by ticking it again; anything else would be lost
        if (!offerUndo && !wasCustomised(removed, faction)) return;
        const sheet = faction.units.find((u) => u.id === removed.unit.unitId);
        get().showToast(`已移除「${sheet?.nameZh ?? sheet?.nameEn ?? '這一隊'}」`, 'info', REMOVED_TOAST_MS);
        set((s) => (s.toast ? { toast: { ...s.toast, action: 'restore-unit' } } : s));
      },
      restoreRemovedUnit: () => {
        const [last, ...rest] = get().removedUnits;
        if (!last || last.factionId !== get().roster.factionId) return;
        set((s) => ({
          removedUnits: rest,
          roster: {
            ...putBackUnit(s.roster, getFactionById(s.roster.factionId), last),
            updatedAt: new Date().toISOString(),
          },
        }));
        if (get().toast?.action === 'restore-unit') get().dismissToast();
      },
      updateRosterUnit: (instanceId, updater) =>
        set((s) => ({
          roster: pruneLeaderAttachments(
            {
              ...s.roster,
              units: s.roster.units.map((u) => (u.instanceId === instanceId ? updater(u) : u)),
              updatedAt: new Date().toISOString(),
            },
            getFactionById(s.roster.factionId)
          ),
        })),
      setUnitAttachment: (leaderInstanceId, bodyguardInstanceId) =>
        set((s) => ({
          roster: {
            ...setLeaderAttachment(
              s.roster,
              getFactionById(s.roster.factionId),
              leaderInstanceId,
              bodyguardInstanceId
            ),
            updatedAt: new Date().toISOString(),
          },
        })),
      setWarlord: (instanceId) =>
        set((s) => ({
          roster: {
            ...s.roster,
            units: s.roster.units.map((u) => ({ ...u, isWarlord: u.instanceId === instanceId })),
            updatedAt: new Date().toISOString(),
          },
        })),
      toggleUnitDrone: (instanceId, drone, action) =>
        set((s) => ({
          roster: {
            ...s.roster,
            units: s.roster.units.map((u) => {
              if (u.instanceId !== instanceId) return u;
              if (action === 'add') {
                return { ...u, selectedDrones: [...u.selectedDrones, drone] };
              }
              const idx = u.selectedDrones.lastIndexOf(drone);
              if (idx === -1) return u;
              const copy = [...u.selectedDrones];
              copy.splice(idx, 1);
              return { ...u, selectedDrones: copy };
            }),
            updatedAt: new Date().toISOString(),
          },
        })),
      fixIllegalWargear: (instanceId) => {
        const cur = get();
        const faction = getFactionById(cur.roster.factionId);
        const result = sanitizeRosterIllegalWargear(cur.roster, faction, instanceId);
        if (result.fixedCount > 0) {
          set((s) => ({
            roster: result.roster,
            rostersByFaction: {
              ...s.rostersByFaction,
              [result.roster.factionId]: result.roster,
            },
          }));
        }
        return { fixedCount: result.fixedCount, summaryNotes: result.summaryNotes };
      },
      clearRoster: () =>
        set((s) => ({
          ...rememberReplaced(s),
          removedUnits: [],
          builderStep: 'pick',
          roster: { ...s.roster, units: [], leaderAttachments: {}, updatedAt: new Date().toISOString() },
        })),

      setOpponentRoster: (opponentRoster) => set({ opponentRoster }),
      setRosterDisposition: (selectedDisposition) =>
        set((s) => {
          const updated: ArmyRoster = {
            ...s.roster,
            selectedDisposition,
            updatedAt: new Date().toISOString(),
          };
          return {
            roster: updated,
            rostersByFaction: {
              ...s.rostersByFaction,
              [updated.factionId]: updated,
            },
          };
        }),

      startNewBattleWizard: () => {
        const { roster } = get();
        const faction = getFactionById(roster.factionId);
        const fresh = createBattleFromRoster(roster, faction);
        fresh.hostFactionId = roster.factionId;
        set((s) => ({
          battle: fresh,
          battlesByFaction: { ...s.battlesByFaction, [roster.factionId]: fresh },
          battleUndoStack: [],
          battleUndoStackByFaction: { ...s.battleUndoStackByFaction, [roster.factionId]: [] },
          activeTab: 'battle',
        }));
      },

      friendBuild: null,
      startFriendBuild: (factionId, resume = false) => {
        const cur = get();
        if (cur.friendBuild) return;
        const mine = cur.roster;
        // 組到一半回去過：接著組那一份，不從 0 開始
        const half = resume && cur.opponentRoster?.factionId === factionId ? cur.opponentRoster : null;
        const friendBuild = {
          myFactionId: cur.activeFactionId,
          savedRosters: { ...cur.rostersByFaction, [mine.factionId]: mine },
        };
        cur.setActiveFactionId(factionId);
        set({
          friendBuild,
          rostersByFaction: {},
          roster: half ?? { ...createEmptyRoster(getFactionConfig(factionId)), battleSize: mine.battleSize },
          replacedRoster: null,
          removedUnits: [],
          builderStep: half ? 'config' : 'pick',
          builderOpenUnitId: null,
          activeTab: 'builder',
        });
      },
      finishFriendBuild: (keep = true) => {
        const { friendBuild, roster: theirs, setActiveFactionId, opponentRoster } = get();
        if (!friendBuild) return;
        setActiveFactionId(friendBuild.myFactionId);
        const kept = keep && theirs.units.length > 0;
        set({
          friendBuild: null,
          rostersByFaction: friendBuild.savedRosters,
          roster: friendBuild.savedRosters[friendBuild.myFactionId] ?? createEmptyRoster(getFactionConfig(friendBuild.myFactionId)),
          opponentRoster: kept ? theirs : opponentRoster,
          replacedRoster: null,
          removedUnits: [],
          builderStep: 'config',
          builderOpenUnitId: null,
          activeTab: 'battle',
        });
        if (kept) get().showToast('朋友的軍隊設成對手了，你的軍表沒有變', 'success');
      },

      startQuickBattle: () => {
        const { roster, opponentRoster } = get();
        const faction = getFactionById(roster.factionId);
        let fresh = createBattleFromRoster(roster, faction);
        fresh.hostFactionId = roster.factionId;
        fresh.setupCompleted = true;
        if (opponentRoster) {
          fresh = attachOpponentRosterToBattle(fresh, opponentRoster, roster);
        }
        set((s) => ({
          battle: fresh,
          battlesByFaction: { ...s.battlesByFaction, [roster.factionId]: fresh },
          battleUndoStack: [],
          battleUndoStackByFaction: { ...s.battleUndoStackByFaction, [roster.factionId]: [] },
          activeTab: 'battle',
        }));
      },

      startDualPlayerBattle: (input) => {
        const fresh = createDualPlayerBattle(input);
        const hostKey = fresh.hostFactionId ?? fresh.factionId;
        set((s) => ({
          battle: fresh,
          battlesByFaction: { ...s.battlesByFaction, [hostKey]: fresh },
          battleUndoStack: [],
          battleUndoStackByFaction: { ...s.battleUndoStackByFaction, [hostKey]: [] },
          activeTab: 'battle',
        }));
      },

      switchViewingPlayer: (target) =>
        get().updateBattleWithUndo((b) => switchBattleViewingPlayer(b, target)),

      setDualViewMode: (mode) =>
        get().updateBattleWithUndo((b) => ({
          // On my own phone the view is always the phone owner's army (player A)
          // Sharing one phone: whoever is taking their turn holds it
          ...switchBattleViewingPlayer(b, mode === 'own-phone' ? 'A' : getActivePlayer(b)),
          dualViewMode: mode,
        })),

      adjustOpponentUnitWounds: (instanceId, delta) =>
        get().updateBattleWithUndo((b) => applyOpponentUnitWoundDelta(b, instanceId, delta)),

      updateOpponentUnit: (instanceId, patch) =>
        get().updateBattleWithUndo((b) => updateOpponentUnit(b, instanceId, (u) => ({ ...u, ...patch }))),

      adjustActionTally: (task, delta) =>
        get().updateBattleWithUndo((b) => {
          const key = `${b.viewingPlayer ?? 'A'}:${task}`;
          return {
            ...b,
            actionTally: { ...b.actionTally, [key]: Math.max(0, (b.actionTally?.[key] ?? 0) + delta) },
          };
        }),

      // 開關本身就能按回去，不佔「上一步」，結束畫面的「回上一步」才會直接回到對戰
      setPaintedBonus: (side, on) =>
        set((s) =>
          s.battle
            ? { battle: { ...s.battle, [side === 'mine' ? 'myPaintedBonus' : 'oppPaintedBonus']: on } }
            : {}
        ),

      applyAttacksToOpponent: (instanceId, damagePerAttack) =>
        get().updateBattleWithUndo((b) => applyAttacksToOpponentUnit(b, instanceId, damagePerAttack)),

      attachOpponentRosterMidBattle: (oppRoster) => {
        const { roster } = get();
        set({ opponentRoster: oppRoster });
        get().updateBattleWithUndo((b) => attachOpponentRosterToBattle(b, oppRoster, roster));
      },

      addQuickTarget: (templateId) => get().updateBattleWithUndo((b) => addQuickTarget(b, templateId)),

      renameQuickTarget: (instanceId, name) =>
        get().updateBattleWithUndo((b) => renameQuickTarget(b, instanceId, name)),

      removeQuickTarget: (instanceId) =>
        get().updateBattleWithUndo((b) => removeQuickTarget(b, instanceId)),

      resetCurrentBattle: (mode) => {
        const cur = get();
        const fid = cur.activeFactionId;
        if (mode === 'empty') {
          set((s) => ({
            battle: null,
            battlesByFaction: { ...s.battlesByFaction, [fid]: null },
            battleUndoStack: [],
            battleUndoStackByFaction: { ...s.battleUndoStackByFaction, [fid]: [] },
          }));
          return;
        }
        const faction = getFactionById(cur.roster.factionId);
        const fresh = createBattleFromRoster(cur.roster, faction);
        fresh.hostFactionId = cur.roster.factionId;
        fresh.setupCompleted = mode === 'quick';
        fresh.isSample = false;
        set((s) => ({
          battle: fresh,
          battlesByFaction: { ...s.battlesByFaction, [cur.roster.factionId]: fresh },
          battleUndoStack: [],
          battleUndoStackByFaction: { ...s.battleUndoStackByFaction, [cur.roster.factionId]: [] },
          activeTab: mode === 'wizard' ? 'battle' : s.activeTab,
        }));
      },

      updateBattleWithUndo: (updater) => {
        const before = get().battle;
        set((s) => {
          if (!s.battle) return s;
          const prevSnapshot = structuredClone(s.battle);
          const updated = updater(s.battle);
          // A refused action must not become an undo step that does nothing
          if (updated === s.battle) return s;
          const nextBattle = syncTopLevelToPlayerSlots(updated);
          const hostKey = nextBattle.hostFactionId ?? nextBattle.factionId;
          const nextStack = oneStep?.saved
            ? s.battleUndoStack
            : [prevSnapshot, ...s.battleUndoStack].slice(0, 10);
          if (oneStep) oneStep.saved = true;
          if (nextBattle.isPracticePresetBattle) {
            return {
              battle: nextBattle,
              battleUndoStack: nextStack,
            };
          }
          return {
            battle: nextBattle,
            battlesByFaction: { ...s.battlesByFaction, [hostKey]: nextBattle },
            battleUndoStack: nextStack,
            battleUndoStackByFaction: {
              ...s.battleUndoStackByFaction,
              [hostKey]: nextStack,
            },
          };
        });
        const after = get().battle;
        if (!before || !after || before === after) return;
        const label = describeUndoableChange(before, after);
        if (label) {
          undoOffered = true;
          queueMicrotask(() => {
            undoOffered = false;
          });
          // The step-by-step view already has "上一步" next to the button that moved on
          const isPlainStep =
            get().hudViewMode === 'guided' && (before.phase !== after.phase || before.round !== after.round);
          if (!isPlainStep) get().showToast(label, 'info', UNDO_TOAST_MS);
          // 換了步驟就收掉上一個提示，不然它的「復原」退掉的是換步驟
          else if (get().toast?.action === 'undo') get().dismissToast();
        } else if (!undoOffered && get().toast?.action === 'undo') {
          // Its button would now undo this newer change instead of the one it names
          get().dismissToast();
        }
      },

      asOneStep: (run) => {
        if (oneStep) {
          run();
          return;
        }
        oneStep = { saved: false };
        try {
          run();
        } finally {
          oneStep = null;
        }
      },

      undoLastAction: () => {
        if (get().touchLocked) {
          get().showTouchLockedToast();
          return;
        }
        const now = get().battle;
        const [back] = get().battleUndoStack;
        if (!back) return;
        undoOffered = false;
        get().undoBattleStep();
        get().showToast(now ? getUndoneMessage(back, now) : '已復原上一步操作', 'info', UNDONE_TOAST_MS);
      },

      startRematch: (mode) => {
        const cur = get();
        if (!cur.battle) return;
        const old = cur.battle;
        const hostKey = old.hostFactionId ?? old.factionId;
        const fallback =
          cur.roster.factionId === hostKey ? cur.roster : (cur.rostersByFaction[hostKey] ?? cur.roster);
        const keepSaved = Boolean(old.isPracticePresetBattle);
        const stackByFaction = { ...cur.battleUndoStackByFaction, [hostKey]: [] };

        if (mode === 'quick' || keepSaved) {
          const fresh = createRematchBattle(old, fallback);
          set((s) => ({
            battle: fresh,
            battleUndoStack: [],
            activeTab: 'battle',
            // A practice game never touches the saved battle
            ...(keepSaved
              ? {}
              : {
                  battlesByFaction: { ...s.battlesByFaction, [hostKey]: fresh },
                  battleUndoStackByFaction: stackByFaction,
                }),
          }));
          return;
        }

        const { rosterA, rosterB, formationA, formationB } = getRematchSource(old, fallback);
        const fresh = createBattleFromRoster(rosterA, getFactionById(rosterA.factionId));
        fresh.hostFactionId = hostKey;
        fresh.openingFormation = { A: formationA, ...(formationB ? { B: formationB } : {}) };
        const listOf = (r: ArmyRoster) =>
          JSON.stringify([r.units, r.selectedDetachmentIds, r.battleSize, r.leaderAttachments ?? {}]);
        const editedSince = listOf(fallback) !== listOf(rosterA);
        set((s) => ({
          battle: fresh,
          battlesByFaction: { ...s.battlesByFaction, [hostKey]: fresh },
          battleUndoStack: [],
          battleUndoStackByFaction: stackByFaction,
          opponentRoster: rosterB ?? s.opponentRoster,
          activeTab: 'battle',
          ...(editedSince
            ? {
                replacedRoster: fallback,
                roster: rosterA,
                rostersByFaction: { ...s.rostersByFaction, [rosterA.factionId]: rosterA },
              }
            : {}),
        }));
      },

      returnToPreviousTurn: () => {
        const { battle, battleUndoStack } = get();
        const idx = battle ? findPreviousTurnSnapshot(battle, battleUndoStack) : -1;
        if (idx < 0) return false;
        for (let i = 0; i <= idx; i++) get().undoBattleStep();
        return true;
      },

      setSimplifiedGame: (on) => get().updateBattleWithUndo((b) => withSimplifiedGame(b, on)),

      setTeachingStage: (stage, on) =>
        get().updateBattleWithUndo((b) => withTeachingStage(b, stage, on)),

      setPracticeOpponent: (factionId) => {
        const cur = get().battle;
        if (!cur?.isPracticePresetBattle || !cur.players) return;
        const cfg = getFactionConfig(factionId);
        const oppRoster = getReadyRoster(cfg, '1000');
        // The practice opponent is always player B, whoever is holding the phone right now
        get().updateBattleWithUndo((b) => {
          const view = b.viewingPlayer ?? 'A';
          const mode = b.dualViewMode;
          const swapped = attachOpponentRosterToBattle(
            switchBattleViewingPlayer(b, 'A'),
            oppRoster,
            b.players!.A.rosterSnapshot
          );
          return { ...switchBattleViewingPlayer(swapped, view), dualViewMode: mode };
        });
      },

      undoBattleStep: () =>
        set((s) => {
          if (s.battleUndoStack.length === 0) return s;
          const [latest, ...rest] = s.battleUndoStack;
          const hostKey = latest.hostFactionId ?? latest.factionId;
          if (latest.isPracticePresetBattle) {
            return {
              battle: latest,
              battleUndoStack: rest,
            };
          }
          return {
            battle: latest,
            battlesByFaction: { ...s.battlesByFaction, [hostKey]: latest },
            battleUndoStack: rest,
            battleUndoStackByFaction: {
              ...s.battleUndoStackByFaction,
              [hostKey]: rest,
            },
          };
        }),

      completeSetupWizard: () =>
        get().updateBattleWithUndo((b) => {
          const next: ActiveBattleState = {
            ...b,
            setupCompleted: true,
            logs: [
              {
                id: `log-start-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: 1,
                turn: b.goingFirst ? 'mine' : 'opponent',
                phase: 'command',
                message: `部署完成！${getTurnOwnerZh(b, b.goingFirst ? 'mine' : 'opponent')}先手，進入第 1 輪指揮階段。`,
              },
              ...b.logs,
            ],
          };
          if (
            next.players &&
            (next.dualViewMode ?? 'own-phone') === 'single-phone' &&
            !next.goingFirst &&
            (next.viewingPlayer ?? 'A') === 'A'
          ) {
            return switchBattleViewingPlayer(next, 'B');
          }
          return next;
        }),

      advancePhase: () => get().updateBattleWithUndo((b) => advanceBattlePhase(b)),

      handoffDualTurn: () =>
        get().updateBattleWithUndo((b) => {
          const ended = endCurrentTurn(b);
          // On two separate phones each player keeps their own view for the whole game
          if (ended.isFinished || !ended.players || ended.dualViewMode !== 'single-phone') return ended;
          return switchBattleViewingPlayer(ended, getActivePlayer(ended));
        }),

      switchToMyTurn: () => get().updateBattleWithUndo((b) => switchBattleToMyTurn(b)),

      switchToOpponentTurn: () =>
        get().updateBattleWithUndo((b) => switchBattleToOpponentTurn(b)),

      setPhaseDirect: (phase) =>
        get().updateBattleWithUndo((b) => {
          const moved = changePhaseActionMarks(b, phase);
          return {
            ...moved,
            phase,
            isFinished: false,
          };
        }),

      adjustCp: (who, delta, reason) =>
        get().updateBattleWithUndo((b) => {
          if (who === 'opponent') {
            return { ...b, oppCp: Math.max(0, b.oppCp + delta) };
          }
          const nextCp = Math.max(0, b.myCp + delta);
          const curAnalytics = b.analytics ?? {
            roundsPlayed: b.round,
            cpSpentByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
            ftggSpotsByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
            observerCasualties: [],
            finalMyCp: nextCp,
          };
          const spentInc = delta < 0 ? Math.abs(delta) : 0;
          return {
            ...b,
            myCp: nextCp,
            analytics: {
              ...curAnalytics,
              roundsPlayed: Math.max(curAnalytics.roundsPlayed, b.round),
              cpSpentByRound: {
                ...curAnalytics.cpSpentByRound,
                [b.round]: (curAnalytics.cpSpentByRound[b.round] ?? 0) + spentInc,
              },
              finalMyCp: nextCp,
            },
            cpLedger: [
              {
                id: `cp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: b.round,
                phase: b.phase,
                delta,
                reason,
                balanceAfter: nextCp,
              },
              ...b.cpLedger,
            ],
          };
        }),

      castStratagem: (strat, targetInstanceId, by = 'mine') => {
        const b = get().battle;
        if (!b) return { ok: false, error: '尚未開始對戰' };
        if (!Number.isFinite(strat.cp) || strat.cp < 0) {
          return { ok: false, error: '計謀 CP 資料異常，無法扣除' };
        }
        const cp = by === 'mine' ? b.myCp : b.oppCp;
        if (cp < strat.cp) {
          return { ok: false, error: `CP 不足（需要 ${strat.cp} CP，目前僅有 ${cp} CP）` };
        }
        const blockedZh = getCastBlockZh(b, strat, by, targetInstanceId);
        if (blockedZh) return { ok: false, error: blockedZh };
        get().updateBattleWithUndo((cur) => applyStratagem(cur, strat, by, targetInstanceId));
        return { ok: true };
      },

      adjustUnitWounds: (instanceId, delta) =>
        get().updateBattleWithUndo((b) => {
          const prevUnit = b.liveUnits.find((u) => u.instanceId === instanceId);
          const nextUnits = b.liveUnits.map((u) =>
            u.instanceId === instanceId ? applyWoundDelta(u, delta) : u
          );
          const nextUnit = nextUnits.find((u) => u.instanceId === instanceId);
          const justDestroyed =
            prevUnit &&
            nextUnit &&
            prevUnit.deploymentStatus !== 'destroyed' &&
            nextUnit.deploymentStatus === 'destroyed';

          if (!justDestroyed || !nextUnit) {
            return { ...b, liveUnits: nextUnits };
          }

          const isKeyObserver =
            OBSERVER_KEY_UNIT_IDS.has(nextUnit.unitId) ||
            b.ftgg.spottedTargets.some((s) => s.observerInstanceId === nextUnit.instanceId);

          const curAnalytics = b.analytics ?? {
            roundsPlayed: b.round,
            cpSpentByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
            ftggSpotsByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
            observerCasualties: [],
            finalMyCp: b.myCp,
          };

          const nextCasualties = isKeyObserver
            ? [
                ...curAnalytics.observerCasualties,
                {
                  unitId: nextUnit.unitId,
                  nameZh: nextUnit.nameZh,
                  roundDestroyed: b.round,
                },
              ]
            : curAnalytics.observerCasualties;

          return {
            ...b,
            liveUnits: nextUnits,
            analytics: {
              ...curAnalytics,
              roundsPlayed: Math.max(curAnalytics.roundsPlayed, b.round),
              observerCasualties: nextCasualties,
            },
            logs: [
              {
                id: `log-ko-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: b.round,
                turn: b.activeTurn,
                phase: b.phase,
                message: `${isKeyObserver ? '觀測單位' : '部隊'}「${nextUnit.nameZh}」於第 ${b.round} 輪被消滅`,
              },
              ...b.logs.slice(0, 49),
            ],
          };
        }),

      updateLiveUnit: (instanceId, patch) =>
        get().updateBattleWithUndo((b) => ({
          ...b,
          liveUnits: b.liveUnits.map((u) => {
            if (u.instanceId !== instanceId) return u;
            // Un-marking a unit means its weapons are to be rolled again
            const unmarked = patch.hasShot === false || patch.hasFought === false;
            return { ...u, ...patch, ...(unmarked ? { resolvedWeaponIds: undefined } : {}) };
          }),
        })),

      toggleOncePerBattle: (instanceId, abilityLabel) =>
        get().updateBattleWithUndo((b) => ({
          ...b,
          liveUnits: b.liveUnits.map((u) => {
            if (u.instanceId !== instanceId) return u;
            const used = u.usedOncePerBattle.includes(abilityLabel);
            return {
              ...u,
              usedOncePerBattle: used
                ? u.usedOncePerBattle.filter((x) => x !== abilityLabel)
                : [...u.usedOncePerBattle, abilityLabel],
            };
          }),
        })),

      addFtggSpot: (observerInstanceId, enemyName, hasMarkerlight, opts) =>
        get().updateBattleWithUndo((b) => {
          const obs = b.liveUnits.find((u) => u.instanceId === observerInstanceId);
          if (!obs) return b;
          const displayObsName = opts?.observerDisplayNameZh ?? obs.nameZh;
          const spot = {
            id: `spot-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            enemyName: enemyName.trim() || '敵方目標',
            enemyInstanceId: opts?.enemyInstanceId,
            observerInstanceId,
            observerNameZh: displayObsName,
            observerUnitId: obs.unitId,
            hasMarkerlight,
            grantsRerollOnes: opts?.grantsRerollOnes ?? obs.unitId === 'tau-stealth',
            isPathfinderSelfUpload: opts?.isPathfinderSelfUpload ?? obs.unitId === 'tau-pathfinders',
            targetVisible: opts?.targetVisible ?? true,
            targetProfile: opts?.targetProfile,
          };
          const tags = [
            hasMarkerlight ? '[MARKERLIGHT 無視掩體]' : '',
            spot.grantsRerollOnes ? '[前線觀測 重擲1]' : '',
            spot.isPathfinderSelfUpload ? '[目標已上傳]' : '',
          ]
            .filter(Boolean)
            .join(' ');
          const curAnalytics = b.analytics ?? {
            roundsPlayed: b.round,
            cpSpentByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
            ftggSpotsByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
            observerCasualties: [],
            finalMyCp: b.myCp,
          };
          return {
            ...b,
            analytics: {
              ...curAnalytics,
              roundsPlayed: Math.max(curAnalytics.roundsPlayed, b.round),
              ftggSpotsByRound: {
                ...curAnalytics.ftggSpotsByRound,
                [b.round]: (curAnalytics.ftggSpotsByRound[b.round] ?? 0) + 1,
              },
            },
            ftgg: {
              ...b.ftgg,
              spottedTargets: [...b.ftgg.spottedTargets, spot],
            },
            logs: [
              {
                id: `log-ftgg-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: b.round,
                turn: b.activeTurn,
                phase: b.phase,
                message: `FTGG 觀測：「${displayObsName}」標記「${spot.enemyName}」${tags ? ' ' + tags : ''}`,
              },
              ...b.logs.slice(0, 49),
            ],
          };
        }),

      removeFtggSpot: (spotId) =>
        get().updateBattleWithUndo((b) => ({
          ...b,
          ftgg: {
            ...b.ftgg,
            spottedTargets: b.ftgg.spottedTargets.filter((s) => s.id !== spotId),
          },
        })),

      toggleGuidedUnit: (instanceId) =>
        get().updateBattleWithUndo((b) => {
          const has = b.ftgg.guidedUnitIds.includes(instanceId);
          return {
            ...b,
            ftgg: {
              ...b.ftgg,
              guidedUnitIds: has
                ? b.ftgg.guidedUnitIds.filter((id) => id !== instanceId)
                : [...b.ftgg.guidedUnitIds, instanceId],
            },
          };
        }),

      recordGuidedShot: (instanceId, opts) =>
        get().updateBattleWithUndo((b) => {
          const has = b.ftgg.guidedUnitIds.includes(instanceId);
          const nextGuided = opts.fired
            ? has
              ? b.ftgg.guidedUnitIds
              : [...b.ftgg.guidedUnitIds, instanceId]
            : b.ftgg.guidedUnitIds.filter((id) => id !== instanceId);
          const logMsg = opts.fired
            ? `FTGG 引導射擊：「${opts.unitDisplayName}」→「${opts.targetName}」${
                opts.buffSummary ? `（${opts.buffSummary}）` : ''
              }`
            : `FTGG 取消已射擊：「${opts.unitDisplayName}」`;
          return {
            ...b,
            liveUnits: b.liveUnits.map((u) =>
              u.instanceId === instanceId
                ? { ...u, hasShot: opts.fired, ...(opts.fired ? {} : { resolvedWeaponIds: undefined }) }
                : u
            ),
            ftgg: {
              ...b.ftgg,
              guidedUnitIds: nextGuided,
            },
            logs: [
              {
                id: `log-guided-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: b.round,
                turn: b.activeTurn,
                phase: b.phase,
                message: logMsg,
              },
              ...b.logs.slice(0, 49),
            ],
          };
        }),

      clearFtggState: () =>
        get().updateBattleWithUndo((b) => ({
          ...b,
          ftgg: { spottedTargets: [], guidedUnitIds: [] },
        })),

      disembarkUnit: (instanceId) =>
        get().updateBattleWithUndo((b) => {
          const target = b.liveUnits.find((u) => u.instanceId === instanceId);
          if (!target || !target.embarkedInInstanceId) return b;
          const transport = b.liveUnits.find((u) => u.instanceId === target.embarkedInInstanceId);
          return {
            ...b,
            liveUnits: b.liveUnits.map((u) =>
              u.instanceId === instanceId || u.attachedToInstanceId === instanceId
                ? { ...u, embarkedInInstanceId: undefined }
                : u
            ),
            logs: [
              {
                id: `log-disembark-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: b.round,
                turn: b.activeTurn,
                phase: b.phase,
                message: `「${target.nameZh}」從「${transport?.nameZh ?? '運輸載具'}」下車部署`,
              },
              ...b.logs.slice(0, 49),
            ],
          };
        }),

      updateRoundScore: (round, field, value) =>
        get().updateBattleWithUndo((b) => {
          // Only decks without round 1 scoring keep Primary locked at 0
          if (round === 1 && isRound1PrimaryLocked(b) && (field === 'myPrimary' || field === 'oppPrimary')) {
            return {
              ...b,
              roundScores: b.roundScores.map((rs) =>
                rs.round === 1 ? { ...rs, [field]: 0 } : rs
              ),
            };
          }
          const clamped = clampRoundVp(round, field, value);
          return {
            ...b,
            roundScores: b.roundScores.map((rs) =>
              rs.round === round ? { ...rs, [field]: clamped } : rs
            ),
          };
        }),

      setSecondaryMode: (mode) =>
        get().updateBattleWithUndo((b) => ({
          ...b,
          secondaryMode: mode,
          activeSecondaries:
            mode === 'fixed'
              ? b.activeSecondaries.filter((s) => getSecondaryObjectiveMeta(s)?.fixed).slice(0, 2)
              : b.activeSecondaries,
        })),

      toggleFixedSecondary: (secName) => {
        const cur = get().battle;
        if (!cur) return { ok: false, error: '尚未開始對戰' };
        const has = cur.activeSecondaries.includes(secName);
        if (!has && cur.activeSecondaries.length >= 2) {
          return { ok: false, error: '固定次要任務上限為 2 張，請先取消其中 1 張。' };
        }
        get().updateBattleWithUndo((b) => ({
          ...b,
          secondaryMode: 'fixed',
          activeSecondaries: has
            ? b.activeSecondaries.filter((s) => s !== secName)
            : [...b.activeSecondaries, secName],
        }));
        return { ok: true };
      },

      drawTurnSecondaries: () =>
        get().updateBattleWithUndo((b) => drawTurnSecondaries(b, CORE_RULES.secondaryDeck)),

      setHeldSecondary: (secName, held) =>
        get().updateBattleWithUndo((b) => setHeldSecondary(b, secName, held)),

      replaceSecondary: (secName, pay) => {
        const cur = get().battle;
        if (!cur) return;
        get().updateBattleWithUndo((b) => {
          const next = replaceSecondary(b, secName, CORE_RULES.secondaryDeck, pay);
          if (next === b || pay === 'free') return next;
          return {
            ...next,
            cpLedger: [
              {
                id: `cp-sec-swap-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: b.round,
                phase: b.phase,
                delta: -1,
                reason: `花 1 CP 換掉次要任務「${secName}」（整場限 1 次）`,
                balanceAfter: next.myCp,
              },
              ...b.cpLedger,
            ],
          };
        });
      },

      discardSecondaryForCp: (secName) => {
        const cur = get().battle;
        if (!cur) return { cpGranted: false, message: '尚未開始對戰' };

        if (!canDiscardForCp(cur)) {
          get().updateBattleWithUndo((b) => ({
            ...discardSecondary(b, secName),
            logs: [
              {
                id: `log-sec-cap-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: b.round,
                turn: b.activeTurn,
                phase: b.phase,
                message: `棄掉次要任務「${secName}」（這回合棄牌的 1 CP 已經拿過）`,
              },
              ...b.logs.slice(0, 49),
            ],
          }));
          return {
            cpGranted: false,
            message: `已棄掉「${secName}」。這回合棄牌的 1 CP 已經拿過了`,
          };
        }

        get().updateBattleWithUndo((b) => {
          const next = discardSecondary(b, secName);
          return {
            ...next,
            cpLedger: [
              {
                id: `cp-sec-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: b.round,
                phase: b.phase,
                delta: 1,
                reason: `棄置次要任務「${secName}」換取 +1 CP`,
                balanceAfter: next.myCp,
              },
              ...b.cpLedger,
            ],
          };
        });
        return {
          cpGranted: true,
          message: `已棄掉「${secName}」，獲得 1 CP`,
        };
      },

      discardOppSecondaryForCp: () => {
        const cur = get().battle;
        if (!cur) return { cpGranted: false, message: '尚未開始對戰' };
        if (cur.oppCpDiscardRound === cur.round) {
          return {
            cpGranted: false,
            message: `${getSideLabels(cur).opponent}第 ${cur.round} 輪已經用棄牌換過 1 CP`,
          };
        }
        get().updateBattleWithUndo((b) => {
          const nextOppCp = b.oppCp + 1;
          const oppName = getTurnOwnerZh(b, 'opponent');
          return {
            ...b,
            oppCp: nextOppCp,
            oppCpDiscardRound: b.round,
            cpLedger: [
              {
                id: `cp-opp-sec-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: b.round,
                phase: b.phase,
                delta: 1,
                reason: `${oppName}棄置次要任務換取 +1 CP（餘 ${nextOppCp} CP）`,
                balanceAfter: b.myCp,
              },
              ...b.cpLedger,
            ],
            logs: [
              {
                id: `log-opp-sec-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: b.round,
                turn: b.activeTurn,
                phase: b.phase,
                message: `${oppName}棄置次要任務換取 +1 CP（目前 CP：${nextOppCp}）`,
              },
              ...b.logs.slice(0, 49),
            ],
          };
        });
        return {
          cpGranted: true,
          message: `已為${getSideLabels(cur).opponent}記錄棄牌換 1 CP`,
        };
      },

      scoreSecondaryCard: (secName, vp, removeAfterScore = false, player) =>
        get().updateBattleWithUndo((current) => {
          // A shared phone can score the other player's card without leaving this screen
          const view = current.viewingPlayer ?? 'A';
          const b = player ? switchBattleViewingPlayer(current, player) : current;
          const targetRound = b.round;
          const currentRow = b.roundScores.find((rs) => rs.round === targetRound);
          const nextVal = Math.min(15, (currentRow?.mySecondary ?? 0) + vp);
          const scored: ActiveBattleState = {
            ...(removeAfterScore ? retireSecondary(b, secName) : b),
            roundScores: b.roundScores.map((rs) =>
              rs.round === targetRound ? { ...rs, mySecondary: nextVal } : rs
            ),
            logs: [
              {
                id: `log-sec-score-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: b.round,
                turn: b.activeTurn,
                phase: b.phase,
                message: `完成次要任務「${secName}」計入 +${vp} VP（第 ${targetRound} 輪次要累計 ${nextVal} VP）`,
              },
              ...b.logs.slice(0, 49),
            ],
          };
          return player ? switchBattleViewingPlayer(scored, view) : scored;
        }),

      archiveCurrentBattle: () => {
        const current = get().battle;
        if (!current) return null;
        // The report always belongs to the phone owner, whichever army is on screen
        const b = switchBattleViewingPlayer(current, 'A');
        const totals = calculateScoreTotals(b);
        const faction = getFactionById(b.factionId);
        const analytics = b.analytics
          ? {
              ...structuredClone(b.analytics),
              roundsPlayed: Math.max(b.analytics.roundsPlayed, b.round),
              finalMyCp: b.myCp,
            }
          : undefined;
        const oppUnits = b.players?.B.liveUnits;
        const isAlive = (u: LiveUnitState) => u.deploymentStatus !== 'destroyed';
        const namesOfFallen = (units: LiveUnitState[]) => units.filter((u) => !isAlive(u)).map((u) => u.nameZh);
        const record: MatchReportRecord = {
          id: `rep-${b.id}`,
          isSample: b.isSample,
          finishedAt: new Date().toISOString(),
          rosterName: b.rosterName,
          factionId: b.factionId,
          factionName: faction.nameZh ?? faction.nameEn,
          opponentFaction: b.opponentFaction,
          missionPack: b.missionPack,
          forceDisposition: b.forceDisposition,
          myTotalVp: totals.myTotal,
          oppTotalVp: totals.oppTotal,
          result: totals.myTotal > totals.oppTotal ? 'WIN' : totals.myTotal < totals.oppTotal ? 'LOSS' : 'DRAW',
          roundScores: structuredClone(b.roundScores),
          survivingUnitCount: b.liveUnits.filter(isAlive).length,
          totalUnitCount: b.liveUnits.length,
          ...(oppUnits
            ? {
                oppSurvivingUnitCount: oppUnits.filter(isAlive).length,
                oppTotalUnitCount: oppUnits.length,
                fallen: { mine: namesOfFallen(b.liveUnits), opponent: namesOfFallen(oppUnits) },
              }
            : {}),
          scoreCaps: {
            primary: totals.primaryCap,
            secondary: totals.secondaryCap,
            myPainted: Boolean(b.myPaintedBonus),
            oppPainted: Boolean(b.oppPaintedBonus),
          },
          // The whole log (the battle keeps 50 entries), newest first
          keyLogs: b.logs.map((l) => `[R${l.round}] ${l.message}`),
          analytics,
          completedRounds: b.isFinished ? 5 : Math.max(0, b.round - 1),
          stagesInPlay: getTeachingStages(b),
        };
        // Demo battles would distort the win rate
        if (!b.isSample) {
          recordMatchTrend({
            id: record.id,
            playedAt: record.finishedAt,
            myFactionId: b.factionId,
            myFactionZh: record.factionName,
            oppName: b.opponentFaction,
            myPrimary: totals.myPrimary,
            mySecondary: totals.mySecondary,
            myTotal: totals.myTotal,
            oppTotal: totals.oppTotal,
            result: record.result === 'WIN' ? 'win' : record.result === 'LOSS' ? 'loss' : 'draw',
          });
        }
        const archived = { ...current, archivedAt: record.finishedAt };
        set((s) => ({
          // Saving the same battle twice updates its report instead of adding a duplicate
          matchHistory: [record, ...s.matchHistory.filter((r) => r.id !== record.id)].slice(0, 30),
          activeTab: 'report',
          battle: archived,
          ...(current.isPracticePresetBattle
            ? {}
            : {
                battlesByFaction: {
                  ...s.battlesByFaction,
                  [current.hostFactionId ?? current.factionId]: archived,
                },
              }),
        }));
        return record;
      },

      addSampleReport: () => {
        const sample = createSampleDebriefReport();
        set((s) => ({
          matchHistory: [sample, ...s.matchHistory].slice(0, 30),
        }));
        return sample;
      },

      deleteHistoryRecord: (id) =>
        set((s) => ({ matchHistory: s.matchHistory.filter((r) => r.id !== id) })),
    }),
    {
      name: 'tau-tactical-command-store-v4',
      partialize: (state) => ({
        theme: state.theme,
        fontSize: state.fontSize,
        activeFactionId: state.activeFactionId,
        rostersByFaction: state.rostersByFaction,
        battlesByFaction: state.battlesByFaction,
        noviceMode: state.noviceMode,
        factionFxEnabled: state.factionFxEnabled,
        completedTutorialIds: state.completedTutorialIds,
        hasCompletedOnboarding: state.hasCompletedOnboarding,
        hudViewMode: state.hudViewMode,
        roster: state.roster,
        replacedRoster: state.replacedRoster,
        readyMadeStamp: state.readyMadeStamp,
        opponentRoster: state.opponentRoster,
        friendBuild: state.friendBuild,
        battle: state.battle?.isPracticePresetBattle
          ? state.battlesByFaction[state.activeFactionId] ?? null
          : state.battle,
        // Kept apart from battlesByFaction so practice never replaces a real battle
        practiceBattle: state.battle?.isPracticePresetBattle ? state.battle : null,
        parkedPractice: state.parkedPractice,
        matchHistory: state.matchHistory,
        // A few undo steps survive a reload; every step holds a whole battle, so keep the count small
        savedUndo: state.battle ? state.battleUndoStack.slice(0, SAVED_UNDO_STEPS) : [],
        glossarySearchQuery: state.glossarySearchQuery,
        glossaryFactionId: state.glossaryFactionId,
        lastTab: state.activeTab,
      }),
      merge: (persistedState, currentState) => {
        const { practiceBattle, savedUndo, lastTab, ...saved } = (persistedState ?? {}) as Partial<AppStoreState> & {
          practiceBattle?: ActiveBattleState | null;
          savedUndo?: ActiveBattleState[];
          lastTab?: AppNavTab;
        };
        // A half-written save must not take the other rosters, battles and reports down with it
        const persisted: Partial<AppStoreState> = {
          ...saved,
          roster: healRoster(saved.roster),
          opponentRoster: healRoster(saved.opponentRoster) ?? null,
          friendBuild: healFriendBuild(saved.friendBuild),
          rostersByFaction: Object.fromEntries(
            Object.entries(saved.rostersByFaction ?? {}).flatMap(([fid, r]) => {
              const healed = healRoster(r);
              return healed ? [[fid, healed]] : [];
            })
          ),
          matchHistory: healMatchHistory(saved.matchHistory),
          completedTutorialIds: Array.isArray(saved.completedTutorialIds) ? saved.completedTutorialIds : [],
        };
        const activeFactionId =
          persisted.activeFactionId ?? persisted.roster?.factionId ?? currentState.activeFactionId;

        // Safely migrate outdated Stage-1 / Stage-2 or overflowed starter rosters without touching custom user rosters
        const healStarterRoster = (r?: ArmyRoster): ArmyRoster | undefined =>
          r && safely(() => refreshStarterRoster(r), r);
        const refreshStarterRoster = (r: ArmyRoster): ArmyRoster => {
          const savedBattleOf = persisted.battlesByFaction?.[r.factionId] ?? persisted.battle;
          const inUse =
            (savedBattleOf?.hostFactionId ?? savedBattleOf?.factionId) === r.factionId &&
            !savedBattleOf?.archivedAt;
          const cfg = getFactionConfig(r.factionId);
          if (!inUse && isUntouchedAutoRoster(cfg, r)) return createEmptyRoster(cfg);
          if (r.id === 'custodes-starter-2000') {
            const custodesCfg = getFactionConfig('adeptus-custodes');
            const custodesDefault = custodesCfg.defaultRoster;
            const hasStaleStage1Unit = r.units.some(
              (u) =>
                u.unitId === 'cust-knight-centura' ||
                (u.unitId === 'cust-custodian-guard' && u.modelCount > 3)
            );
            const hasStaleStage2Overflow =
              r.units.length === 13 &&
              r.units.every((u) => u.instanceId.startsWith('cust-'));
            const isDefaultNamedOverflow =
              r.name.includes('王座守護者 2,000 分範本') &&
              evaluateRoster(r, custodesCfg.baseline, custodesCfg.validators).totalPoints > 2000;
            if (hasStaleStage1Unit || hasStaleStage2Overflow || isDefaultNamedOverflow) {
              return structuredClone(custodesDefault);
            }
          }
          if (r.id === 'da-11e-starter-2000') {
            const daCfg = getFactionConfig('dark-angels');
            const isStaleDa2k =
              r.units.every((u) => u.instanceId.startsWith('da2k-')) &&
              evaluateRoster(r, daCfg.baseline, daCfg.validators).totalPoints > 2000;
            if (isStaleDa2k) {
              return structuredClone(daCfg.defaultRoster);
            }
          }
          return r;
        };

        // Heal stale Custodes battle snapshots created from outdated 13-unit starter rosters
        const healStaleBattle = (b: ActiveBattleState | null | undefined): ActiveBattleState | null => {
          const healed = safely(() => healBattle(b), null);
          return healed && safely(() => refreshSavedBattle(healed), healed);
        };
        const refreshSavedBattle = (b: ActiveBattleState): ActiveBattleState => {
          if (
            b.factionId === 'adeptus-custodes' &&
            b.liveUnits.length === 13 &&
            b.liveUnits.every((u) => u.instanceId.startsWith('cust-'))
          ) {
            const freshCfg = getFactionConfig('adeptus-custodes');
            const freshBattle = createBattleFromRoster(freshCfg.defaultRoster, freshCfg.baseline);
            freshBattle.setupCompleted = b.setupCompleted;
            freshBattle.isSample = b.isSample;
            return freshBattle;
          }
          return dropRetiredSecondaries(numberBattleUnits(b));
        };

        const healParked = (saved: unknown): Record<string, ParkedPractice> =>
          Object.fromEntries(
            Object.entries((saved ?? {}) as Record<string, Partial<ParkedPractice> | null>).flatMap(([fid, p]) => {
              const parkedBattle = healStaleBattle(p?.battle);
              if (!parkedBattle) return [];
              const undo = (Array.isArray(p?.undo) ? p.undo : []).flatMap((b) => healStaleBattle(b) ?? []);
              return [[fid, { battle: parkedBattle, undo }]];
            })
          );

        const healedRostersByFaction: Record<string, ArmyRoster> = {};
        for (const [fid, r] of Object.entries(persisted.rostersByFaction ?? {})) {
          const healed = healStarterRoster(r);
          if (healed) healedRostersByFaction[fid] = healed;
        }
        const healedActiveRoster =
          healStarterRoster(persisted.roster) ??
          healedRostersByFaction[activeFactionId] ??
          currentState.roster;

        const battlesByFaction: Record<string, ActiveBattleState | null> = {};
        for (const [fid, b] of Object.entries(persisted.battlesByFaction ?? {})) {
          battlesByFaction[fid] = healStaleBattle(b);
        }
        if (persisted.battle) {
          const pHost = persisted.battle.hostFactionId ?? persisted.battle.factionId;
          if (!battlesByFaction[pHost]) {
            battlesByFaction[pHost] = healStaleBattle(persisted.battle);
          }
        }
        const rawActiveBattle =
          battlesByFaction[activeFactionId] ?? healStaleBattle(persisted.battle) ?? null;
        const rawHost = rawActiveBattle?.hostFactionId ?? rawActiveBattle?.factionId;
        const savedBattle =
          rawActiveBattle && rawHost === activeFactionId ? rawActiveBattle : null;
        const activeBattle =
          practiceBattle && practiceBattle.hostFactionId === activeFactionId
            ? healStaleBattle(practiceBattle)
            : savedBattle;
        // Reopening the app mid-game (reload, phone call, screen off) goes straight back to the battle
        const isOngoing =
          activeBattle?.setupCompleted &&
          !activeBattle.isSample &&
          // 打完還沒存戰報的也要留在結算，不然看起來像紀錄不見了
          !(activeBattle.isFinished && activeBattle.isPracticePresetBattle) &&
          !activeBattle.archivedAt;

        const undoSteps = (Array.isArray(savedUndo) ? savedUndo : [])
          .filter((step) => activeBattle && step?.id === activeBattle.id)
          .map((step) => healStaleBattle(step))
          .filter((step): step is ActiveBattleState => step !== null);

        return {
          ...currentState,
          ...persisted,
          activeFactionId,
          rostersByFaction: healedRostersByFaction,
          roster: healedActiveRoster,
          opponentRoster: persisted.opponentRoster ?? null,
          battlesByFaction,
          battle: activeBattle,
          parkedPractice: healParked(persisted.parkedPractice),
          glossarySearchQuery: lastTab === 'glossary' ? (persisted.glossarySearchQuery ?? '') : '',
          battleUndoStack: undoSteps,
          battleUndoStackByFaction:
            activeBattle && !activeBattle.isPracticePresetBattle && undoSteps.length > 0
              ? { [activeBattle.hostFactionId ?? activeBattle.factionId]: undoSteps }
              : {},
          ...(lastTab === 'glossary' || persisted.friendBuild
            ? { activeTab: lastTab === 'glossary' ? lastTab : ('builder' as const) }
            : isOngoing
              ? { activeTab: 'battle' as const }
              : {}),
        };
      },
    }
  )
);
