export type BattleSizeId = 'practice-500' | 'incursion' | 'strike-force' | 'onslaught';

export interface BattleSizeRules {
  id: BattleSizeId;
  nameZh: string;
  nameEn: string;
  pointsLimit: number;
  dpLimit: number;
  maxEnhancements: number;
  maxUnitCopies: number;
  maxBattlelineCopies: number;
  strategicReservesCapRatio: number; // 0.25 (25%)
  totalReservesCapRatio: number; // 0.50 (50%)
  isPracticeMode?: boolean;
}

export type UnitRole =
  | 'Epic Hero'
  | 'Character'
  | 'Battleline'
  | 'Dedicated Transport'
  | 'Other'
  | 'Fortification';

export interface WeaponProfile {
  id: string;
  nameEn: string;
  nameZh?: string;
  type: 'ranged' | 'melee';
  range: string;
  attacks: string;
  skill: string; // BS or WS
  strength: number;
  ap: number;
  damage: string;
  keywords: string[];
  oneShot?: boolean;
  sourceNote?: string;
  fixedCount?: number; // e.g., 1 for DS8 Support Turret or per-drone counts
  /** 官方預設裝備中，各單位規模下實際持有此武器的數量（隊長與隊員裝備不同時使用），鍵為模型數。 */
  countByModels?: Record<string, number>;
  /** 此武器屬於官方預設裝備，但同時也是某個換裝選項的內容；仍應列入預設火力。 */
  baseline?: boolean;
  /** 官方公開文件裡查不到這把武器的數值，畫面要提醒玩家自己核對 */
  statsPending?: boolean;
  /** 數值表寫不下的效果，用一句白話提醒玩家 */
  noteZh?: string;
}

export interface WargearChoice {
  id: string;
  labelEn: string;
  labelZh?: string;
  replacesWeaponIds?: string[];
  deductsWeaponIds?: string[]; // Deducts N copies of baseline squad weapons (e.g., Sergeant Power Fist deducts 1 Close Combat Weapon; 1 Assault Cannon deducts 1 Storm Bolter)
  addsWeaponIds?: string[];
  droneType?: DroneType;
  pointsDelta?: number;
  // Restriction fields
  maxInUnit?: number; // e.g., max 1 grenade launcher in unit
  maxPerNModels?: { max: number; per: number }; // e.g., 1 per 10 models (Kroot), 1 per 3 models (Stealth)
  minUnitModels?: number; // e.g., requires 10 models (Vespid special weapons)
  maxPerModel?: number; // e.g., max 1 Cyclic Ion Blaster / Shield Generator across a Commander's 4 hardpoints
  // Stat / Keyword modifiers granted by wargear
  grantsInvuln?: string; // e.g., '4+' from Shield Generator
  grantsMove?: string; // e.g., '10"' from Hover Drone
  grantsKeywords?: string[]; // e.g., ['FLY'] or ['MARKERLIGHT']
  grantsAbilityNoteZh?: string; // e.g., '武器支援系統：無視命中減益'
}

export type DroneType = 'shield' | 'marker' | 'gun' | 'missile' | 'guardian';

export interface WargearOption {
  id: string;
  nameEn: string;
  nameZh?: string;
  kind: 'weapon-swap' | 'drone-slot' | 'wargear-toggle';
  scope: 'per-model' | 'unit-wide' | 'shasui-only';
  applyToModelCount?: boolean; // When unit-wide weapon swap equips every model in the squad (e.g., Aquilon Talons, Gyrfalcon Jetbikes)
  excludeLeaderModel?: boolean; // When per-model trooper option skips model #1 because shasui-only controls the unit leader / Boss Nob
  maxPerUnit?: number;
  groupMaxNonDefault?: number; // e.g., up to 3 models in unit may pick a non-default special weapon
  ruleSummaryZh?: string; // Human-readable official restriction summary shown in UI
  defaultChoiceId: string;
  choices: WargearChoice[];
}

export interface UnitDroneRule {
  allowedTypes: DroneType[];
  maxPerModel?: number; // e.g., 2 per model for Crisis/Broadside/Commanders
  maxTotalInUnit?: number; // e.g., 2 total for Breacher/Strike/Pathfinder/Stealth
  maxPerType?: Partial<Record<DroneType, number>>; // e.g., { guardian: 1, shield: 1 }
  ruleSummaryZh: string;
}

/** 能在對手回合使用（或要提醒對手）的能力，畫面會在這些階段列出來 */
export interface ReactionTiming {
  phases: PhaseId[];
  /** 讓計謀變便宜或能多用一次：還沒教指揮點數時不列 */
  usesStratagem?: boolean;
  /** 部隊在預備隊時才用得到；沒寫就是要在戰場上 */
  fromReserves?: boolean;
}

export interface Ability {
  id: string;
  nameEn: string;
  nameZh?: string;
  type: 'core' | 'faction' | 'datasheet' | 'wargear';
  textEn: string;
  textZh?: string;
  oncePerBattle?: boolean;
  reaction?: ReactionTiming;
}

export interface PointsTier {
  models: number;
  basePoints: number;
  repetitionTax?: number[]; // 11th Edition progressive points tax for 2nd/3rd copy e.g. [0, 15, 30]
}

export interface UnitStats {
  m: string;
  t: number;
  sv: string;
  invuln?: string;
  /** 對近戰攻擊時的無敵豁免與 invuln 不同時填寫（'-' = 無） */
  invulnMelee?: string;
  /** 對遠程攻擊時的無敵豁免與 invuln 不同時填寫（'-' = 無） */
  invulnRanged?: string;
  w: number;
  ld: string;
  oc: number;
  baseSize?: string;
  damagedThreshold?: number; // e.g., 5 wounds remaining for vehicles/monsters
  damagedText?: string;
}

export interface TransportMultiSlotRule {
  keyword?: string; // keyword (in keywords or factionKeywords) that takes extra transport slots per model
  unitId?: string; // explicit unitId (e.g., ork-ghazghkull-thraka) that takes extra slots per model
  slotsPerModel: number; // e.g., 2 for MEGA ARMOUR / JUMP PACK, 4 for Ghazghkull, 6 for DREADNOUGHT
  maxUnits?: number; // optional max count of units matching this rule inside one transport (e.g., 1 DREADNOUGHT in Orion)
  labelZh?: string;
}

export interface TransportRules {
  capacity: number; // maximum transport slots
  capacityByModelCount?: Record<number, number>; // e.g., Tidewall Shieldline 2 models (with Defence Platform) => 22
  /** OR across groups, AND within each group (matched against keywords + factionKeywords) */
  allowedKeywords: string[][];
  /** Any matching keyword (in keywords or factionKeywords) excludes the unit */
  excludedKeywords?: string[];
  /** Explicit unitIds excluded even if keywords match (e.g., ork-ghazghkull-thraka in Trukk) */
  excludedUnitIds?: string[];
  multiSlotRules?: TransportMultiSlotRule[];
  summaryZh?: string;
}

export interface DualLeaderRule {
  minModels: number; // minimum starting models required to unlock a 2nd regular Leader (e.g. 20)
  maxRegularLeaders: number; // e.g., 2
  requiresDistinctUnitIds?: boolean; // e.g., Kroot Carnivores: two Leaders cannot share the same datasheet name
  requiredKeyword?: string; // e.g., KROOT
  requiresAtLeastOneKeyword?: string; // e.g., WARBOSS for 20-model Boyz
  noteZh?: string;
}

export interface UnitDatasheet {
  id: string;
  nameEn: string;
  nameZh?: string;
  role: UnitRole;
  maxCopies: number;
  pointsTiers: PointsTier[];
  stats: UnitStats;
  keywords: string[];
  factionKeywords: string[];
  rangedWeapons: WeaponProfile[];
  meleeWeapons: WeaponProfile[];
  wargearOptions: WargearOption[];
  droneRule?: UnitDroneRule;
  abilities: Ability[];
  leaderTargets?: string[];
  isSupportLeader?: boolean; // 11e Support character: can co-attach alongside 1 regular Leader
  dualLeaderRule?: DualLeaderRule; // Bodyguard rule allowing 2 regular Leaders (e.g., 20-model Kroot/Boyz)
  transportCapacity?: number;
  transportRules?: TransportRules;
  oncePerBattleAbilities?: string[];
  isFortification?: boolean;
  isLegends?: boolean;
  subRole?: string;
  preGameTags?: ('Infiltrators' | 'Scouts' | 'Deep Strike')[];
  pointsPendingNoteZh?: string;
  sourceLabel?: string;
  updatedAt?: string;
}

export interface Enhancement {
  id: string;
  detachmentId: string;
  nameEn: string;
  nameZh?: string;
  points: number;
  isUpgrade?: boolean; // 11e Upgrade enhancement: can apply to multiple units (up to 3), counts as 1 enhancement slot
  maxCopies?: number;
  eligibleUnitIds?: string[]; // explicit unit IDs allowed to take this [Upgrade] enhancement
  eligibleKeywords?: string[]; // keywords (e.g., ['BATTLESUIT']) allowed to take this [Upgrade] enhancement
  // The detachment itself lets the listed eligibleUnitIds take this Enhancement even though they are
  // not CHARACTER (e.g. Houndpack Lance War Dogs) or are EPIC HERO (e.g. named C'tan Shards).
  overridesCharacterRule?: boolean;
  restrictionEn?: string;
  restrictionZh?: string;
  textEn: string;
  textZh?: string;
  reaction?: ReactionTiming;
  triggersRedeploy?: boolean;
  earlyKauyonTurn?: number;
  /** 強化本身就是一把武器：帶著它的模型多這一把 */
  grantsWeapon?: WeaponProfile;
  grantsUnitDeepStrike?: boolean; // e.g., Tellyporta Boss / Lightning Descent
  grantsDeepStrikeToUnitIds?: string[]; // e.g., Student of Kauyon -> Kroot Carnivores / Farstalkers
}

export type PhaseId = 'command' | 'movement' | 'shooting' | 'charge' | 'fight';

export interface Stratagem {
  id: string;
  detachmentId?: string; // undefined = Core Stratagem
  nameEn: string;
  nameZh?: string;
  cp: number;
  turn: 'your' | 'opponent' | 'either';
  phases: PhaseId[];
  // Only set when `turn` is 'either' but some phases are limited to one player's turn
  // (e.g. "Your Shooting phase or the Fight phase" → { shooting: 'your' }).
  phaseTurns?: Partial<Record<PhaseId, 'your' | 'opponent'>>;
  categoryEn: string;
  categoryZh?: string;
  whenEn: string;
  whenZh?: string;
  targetEn: string;
  targetZh?: string;
  effectEn: string;
  effectZh?: string;
  isCounterPlay?: boolean;
  /** 「對誰」寫得很明確時才標：隊上沒有任何一種，就一定用不了。拿不準的不標，留給玩家判斷 */
  targetKeywords?: string[];
  /** 官方寫「once per battle」：每位玩家整場只能用一次 */
  oncePerBattle?: true;
  /** 對象可以是剛陣亡或還在預備隊的部隊 */
  targetAnywhere?: boolean;
}

export interface Detachment {
  /** 新手看的一句話：哪些部隊、得到什麼。只能照 ruleTextZh 改寫，同一陣營不可重複 */
  helpZh?: string;
  /** 規則寫明幫哪些部隊，照 ruleText 填：「A & B」都要有、「!A」不能有、「n:名字」英文名含有、「=名字」英文名一樣、「*」全軍。說不準就不填 */
  appliesTo?: string[];
  id: string;
  nameEn: string;
  nameZh?: string;
  dpCost: number; // 1~3 DP
  exclusiveTag?: 'Battlesuit' | 'AUXILIARY' | string;
  ruleName: string;
  ruleNameZh?: string;
  ruleText: string;
  ruleTextZh?: string;
  /** 分遣隊規則在對手回合用得到的階段 */
  ruleReaction?: ReactionTiming;
  unlockedDispositions: string[];
  grantsDeepStrikeToUnitIds?: string[]; // 分遣隊規則讓這些單位獲得深打
  enhancements: Enhancement[];
  stratagems: Stratagem[];
}

export interface ArmyRuleSection {
  /** 對手回合用得到的階段 */
  reaction?: ReactionTiming;
  id: string;
  nameEn: string;
  nameZh: string;
  textEn: string;
  textZh: string;
}

export interface FactionBaselineData {
  factionId: string;
  ruleset_version?: string;
  sourceLabel?: string;
  updatedAt?: string;
  nameEn: string;
  nameZh?: string;
  isMockSample: boolean;
  unitRosterPreviewNoteZh?: string;
  dataVersion: string;
  lastSyncedAt: string;
  armyRuleNameEn: string;
  armyRuleNameZh?: string;
  armyRuleTextEn: string;
  armyRuleTextZh?: string;
  armyRules?: ArmyRuleSection[];
  droneGlobalNoteEn?: string;
  droneGlobalNoteZh?: string;
  detachments: Detachment[];
  units: UnitDatasheet[];
}

export interface OverlayTextEntry {
  helpZh?: string;
  nameZh?: string;
  textZh?: string;
  ruleNameZh?: string;
  ruleTextZh?: string;
  plainTipZh?: string;
  sourceHash?: string;
}

export interface FactionZhOverlay {
  factionId: string;
  factionNameZh: string;
  armyRuleNameZh: string;
  armyRuleTextZh: string;
  droneGlobalNoteZh: string;
  detachments: Record<string, OverlayTextEntry>;
  enhancements: Record<string, OverlayTextEntry>;
  stratagems: Record<string, { nameZh: string; categoryZh?: string; whenZh?: string; targetZh?: string; effectZh?: string; sourceHash?: string }>;
  units: Record<string, { nameZh: string; abilitiesZh?: Record<string, string>; weaponsZh?: Record<string, string>; sourceHash?: string }>;
}

export interface GlossaryEntry {
  id: string;
  terms: string[];
  category: 'weapon' | 'core' | 'faction' | 'tau' | '11e-change';
  factionId?: string; // If set, this term is specific to a single faction (e.g. 'tau')
  plainZh: string;
  tableExampleZh?: string; // Concrete tabletop example for beginners
  coreRule: string; // Universal 11th Edition core rule text
  exactRule?: string; // Backwards-compatible alias of coreRule
  is11eChanged: boolean;
  changeNote11e?: string;
  factionTips?: Record<string, string>; // Per-faction practical tactical tips keyed by factionId
  tauTip?: string; // Deprecated backwards-compatible optional field
  sourceLabel?: string;
  updatedAt?: string;
  pendingConfirmation?: boolean;
  /** Common everyday words: findable in the glossary, never auto-linked inside rule text */
  searchOnly?: boolean;
}

export interface ModelWargearSelection {
  modelIndex: number; // 1-based
  label: string;
  choices: Record<string, string>; // optionId -> choiceId
}

export interface RosterUnit {
  instanceId: string;
  unitId: string;
  modelCount: number;
  isWarlord: boolean;
  enhancementId?: string;
  unitWideChoices: Record<string, string>; // unit-wide optionId -> choiceId
  modelSelections: ModelWargearSelection[];
  selectedDrones: DroneType[]; // explicit drones attached to this unit/models
  notes?: string;
}

export type ForceDispositionId =
  | 'take-and-hold'
  | 'purge-the-foe'
  | 'disruption'
  | 'reconnaissance'
  | 'priority-assets';

export type BattleLayoutId = 'A' | 'B' | 'C';

export interface ArmyRoster {
  id: string;
  name: string;
  factionId: string;
  battleSize: BattleSizeId;
  selectedDetachmentIds: string[];
  selectedDisposition?: ForceDispositionId;
  /** 11e: Leader attachments declared during list building (leaderInstanceId -> bodyguardInstanceId) */
  leaderAttachments?: Record<string, string>;
  units: RosterUnit[];
  updatedAt: string;
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  messageZh: string;
}

export type TeachingStageId = 'cp' | 'armyRules' | 'secondaries';
export type TeachingStages = Record<TeachingStageId, boolean>;

/** 移動階段選的走法；stay 是原地不動 */
export type MoveKind = 'normal' | 'advance' | 'fall-back' | 'stay';

export interface LiveUnitState {
  instanceId: string;
  unitId: string;
  nameZh: string;
  nameEn: string;
  role: UnitRole;
  maxModels: number;
  currentModels: number;
  woundsPerModel: number;
  currentModelWounds: number; // wounds remaining on active damaged model
  totalMaxWounds: number;
  isWarlord: boolean;
  enhancementId?: string;
  enhancementNameZh?: string;
  attachedToInstanceId?: string; // Leader attached to Bodyguard
  embarkedInInstanceId?: string; // Infantry inside Transport
  deploymentStatus: 'board' | 'strategic-reserves' | 'deep-strike' | 'destroyed';
  isBattleShocked: boolean; // 11e: does NOT auto-clear!
  hasMoved: boolean;
  /** 這回合怎麼走的（換回合時清掉）；舊存檔和熟手清單沒有這一欄，只看 hasMoved */
  moveKind?: MoveKind;
  hasShot: boolean;
  /** Already fought this Fight phase (cleared on every phase change, like hasShot) */
  hasFought?: boolean;
  /** Weapons already resolved on the dice card this phase */
  resolvedWeaponIds?: string[];
  hasCharged?: boolean; // 11e: charged this turn -> Fights First highlight in Fight phase
  /** 這回合擲過衝鋒但沒衝到（換回合時清掉） */
  chargeFailed?: boolean;
  hasPerformedAction: boolean;
  stratagemLockedThisPhase: boolean; // 11e: 1 stratagem per unit per phase!
  usedOncePerBattle: string[]; // ability/weapon IDs already spent
  points: number;
  isFortification?: boolean;
  /** Defensive stats of a stand-in target that has no datasheet */
  quickTarget?: { toughness: number; save: string; invuln?: string };
}

export interface SpottedTargetProfile {
  toughness: number;
  save: number;
  invuln?: number;
  wounds: number;
  models: number;
  hasCover: boolean;
}

export interface FtggSpottedTarget {
  id: string;
  enemyName: string;
  /** Set when the target was picked from the opponent's loaded army */
  enemyInstanceId?: string;
  observerInstanceId: string;
  observerNameZh: string;
  observerUnitId?: string;
  hasMarkerlight: boolean;
  grantsRerollOnes?: boolean; // Stealth Battlesuits: Forward Observers
  isPathfinderSelfUpload?: boolean; // Pathfinders: Target Uploaded
  targetVisible?: boolean;
  targetProfile?: SpottedTargetProfile;
}

export interface FtggState {
  spottedTargets: FtggSpottedTarget[];
  guidedUnitIds: string[]; // units toggled to preview/fire Guided
}

export type KatahStanceId =
  | 'conservai'
  | 'calistus'
  | 'salvus'
  | 'dacatarai'
  | 'kaptaris'
  | 'rendax';

export interface KatahUnitUsage {
  stanceId: KatahStanceId;
  stanceNameZh: string;
  phase: PhaseId;
  round: number;
  favouredActive?: boolean;
}

export interface MartialKatahState {
  readiedUnitIds: string[];
  usedByUnitId: Record<string, KatahUnitUsage>;
  superhumanFocusUsedRoundByUnitId: Record<string, number>;
  lastResetKey?: string;
}

export interface WaaaghState {
  called: boolean;
  active: boolean;
  calledRound?: number;
  calledTurn?: 'mine' | 'opponent';
  /** Number of half-turns remaining while Riled Up (starts at 2: calling turn + next turn). */
  turnsRemaining: number;
}

export type CombatDoctrineId = 'assault' | 'devastator' | 'tactical';

export interface CombatDoctrinesState {
  activeDoctrine: CombatDoctrineId | null;
  activatedRound?: number;
  usedCounts: Record<CombatDoctrineId, number>;
  gladiusBonusUsed: boolean;
  history: { round: number; doctrine: CombatDoctrineId }[];
}

export interface RoundScore {
  round: number;
  myPrimary: number;
  mySecondary: number;
  oppPrimary: number;
  oppSecondary: number;
}

export interface CpLedgerEntry {
  id: string;
  timestamp: string;
  round: number;
  phase: PhaseId;
  delta: number;
  reason: string;
  balanceAfter: number;
}

export interface BattleLogEntry {
  id: string;
  timestamp: string;
  round: number;
  turn: 'mine' | 'opponent';
  phase: PhaseId;
  message: string;
  /** Which army did it. "turn" is relative to whoever was on screen, so a shared phone needs this too */
  by?: 'A' | 'B';
}

export interface ObserverCasualtyRecord {
  unitId: string;
  nameZh: string;
  roundDestroyed: number;
}

export interface BattleAnalytics {
  roundsPlayed: number;
  cpSpentByRound: Record<number, number>;
  ftggSpotsByRound: Record<number, number>;
  observerCasualties: ObserverCasualtyRecord[];
  finalMyCp: number;
}

export interface GateOfInfinityState {
  /** Instance IDs currently lifted into Strategic Reserves via Gate of Infinity */
  inGateUnitIds: string[];
  /** Number of units picked up in the current battle round */
  pickedUpCountThisRound: number;
  /** Round number when pickedUpCountThisRound was last updated */
  lastPickupRound: number;
  /** History records for Battle Log / Undo traceability */
  history: {
    round: number;
    action: 'pickup' | 'deploy';
    unitNameZh: string;
    instanceId: string;
  }[];
}

export type NurglesGiftPlagueId =
  | 'rattlejoint-ague'
  | 'skullsquirm-blight'
  | 'scabrous-soulrot';

export interface NurglesGiftState {
  selectedPlague: NurglesGiftPlagueId;
  /** Battle round when +3" Plaguesurge bonus is toggled active (0 = inactive) */
  plaguesurgeBonusRound: number;
}

export interface TyranidsShadowState {
  /** Whether once-per-battle Shadow in the Warp has been unleashed */
  shadowUsed: boolean;
  /** Battle round when Shadow in the Warp was triggered (0 = unused) */
  shadowUsedRound: number;
  /** Which player's turn it was triggered on */
  shadowUsedTurn?: 'mine' | 'opponent';
}

export type GuardOrderId =
  | 'move-move-move'
  | 'fix-bayonets'
  | 'take-aim'
  | 'frfsrf'
  | 'take-cover'
  | 'duty-and-honour';

export interface VoiceOfCommandState {
  /** Map of unit instanceId -> currently active 11E Guard Order (auto-cleared at start of next my Command phase) */
  activeOrders: Record<string, GuardOrderId>;
  /** Round when Orders were last cleared */
  lastClearedRound: number;
}

export interface MiracleDieEntry {
  id: string;
  value: 1 | 2 | 3 | 4 | 5 | 6;
  addedRound: number;
}

export interface MiracleDiceState {
  pool: MiracleDieEntry[];
  totalGained: number;
  totalSpent: number;
}

export type KhorneBlessingId =
  | 'unbridled-bloodlust'
  | 'rage-fuelled-invigoration'
  | 'total-carnage'
  | 'martial-excellence'
  | 'warp-blades'
  | 'decapitating-strikes';

export interface BlessingsOfKhorneState {
  /** 11E Icon of Khorne Bloodshed points accumulated from unit kills (+1D6 per point on next Blessings roll, then reset to 0) */
  bloodshedPoints: number;
  /** Dice rolled for the current battle round (sorted or as rolled, 1..6) */
  rolledDice: number[];
  /** Indices inside rolledDice already consumed by activated Blessings */
  usedDiceIndices: number[];
  /** Currently active Blessings for this battle round (max 2) */
  activeBlessings: KhorneBlessingId[];
  /** Whether Angron's Reborn in Blood (Triple 6) was triggered this round */
  angronRebornTriggered: boolean;
  /** Battle round when the current roll/active blessings apply */
  rolledRound: number;
}

export type TsRitualId =
  | 'destinys-ruin'
  | 'temporal-surge'
  | 'doombolt'
  | 'twist-of-fate';

export interface PendingRitualRoll {
  ritualId: TsRitualId;
  /** Initial 2D6 (and optional 3rd die if Channel the Warp was triggered) */
  dice: number[];
  /** Modifier (+0, +1 Ahriman/Mutalith, +2 Magnus) */
  modifier: number;
  /** Whether the player chose to Channel the Warp (+1D6) */
  channeledWarp: boolean;
  /** True when Channel the Warp rolled any double or triple among its dice -> suffers D3 mortal wounds */
  mortalWoundsTriggered: boolean;
}

export interface CabalRitualsState {
  /** Rituals already attempted during the current player turn (11E: each Ritual max once per Shooting phase) */
  attemptedRituals: TsRitualId[];
  /** In-progress dice roll preview before marking a Ritual as resolved */
  pendingRoll: PendingRitualRoll | null;
  /** Current quick Psychic Test modifier selector (+0 / +1 / +2) */
  modifier: number;
  /** Battle round when attemptedRituals was last reset */
  lastResetRound: number;
}

export type AgileManoeuvreId =
  | 'swift-as-the-wind'
  | 'flitting-shadows'
  | 'star-engines'
  | 'sudden-strike'
  | 'opportunity-seized'
  | 'fade-back';

export interface BattleFocusState {
  /** Base + detachment bonus tokens granted at the start of each Battle Round (Incursion 2 / Strike Force 4 / Onslaught 6; +1 Warhost) */
  tokensPerRound: number;
  /** Remaining unspent Battle Focus tokens for this Battle Round (lost at end of round!) */
  remainingTokens: number;
  /** Agile Manoeuvres already triggered in the CURRENT phase (clears on phase advance; Swift as the Wind is repeatable!) */
  usedThisPhase: AgileManoeuvreId[];
  /** Battle round when tokens were last reset */
  lastResetRound: number;
}

export interface PowerFromPainState {
  /** Current Pain Token pool (gain: +1 start of your Command phase, +1 enemy destroyed, +1 enemy failed Battle-shock) */
  painTokens: number;
  /** LiveUnit instanceIds currently Empowered for this phase (auto-cleared on phase advance!) */
  empoweredUnitIds: string[];
  /** Cumulative stats */
  totalGained: number;
  totalSpent: number;
}

export interface CultAmbushState {
  /** Initial Resurgence Points pool by battle size (Incursion: 6, Strike Force: 10, Onslaught: 14; +2 with Deeds that Speak to the Masses) */
  initialPoints: number;
  /** Remaining Resurgence Points available to recycle destroyed Cult Ambush units */
  remainingPoints: number;
  /** Active Cult Ambush 32mm markers currently on the battlefield (>9" from enemies on placement, removed if enemy ends within 8"; R1 ingress allowed in 11E!) */
  activeMarkers: number;
  /** Units currently waiting in Cult Ambush reserves */
  unitsInAmbush: number;
  /** Total Resurgence Points spent across the battle */
  totalSpent: number;
}

export type VotannStanceId = 'hostile-acquisition' | 'fortify-takeover';

export interface PrioritisedEfficiencyState {
  /** Current Yield Points (YP) pool */
  yieldPoints: number;
  /**
   * Currently active army-wide Prioritised Efficiency stance:
   * - Battle starts in Hostile Acquisition (0–6 YP)
   * - Automatically updates at end of your Command phase (>=7 YP -> Fortify Takeover, <7 YP -> Hostile Acquisition)
   * - Can also reflect manual toggle (e.g. Mercenary Oathband spending 3 YP to flip stance, or Persecution Prospect Adaptable Avarice)
   */
  activeStance: VotannStanceId;
  /** Cumulative Yield Points gained/spent */
  totalGained: number;
  totalSpent: number;
  /** Battle round when Command-phase YP settlement was last triggered */
  lastSettledRound?: number;
}

export type AdmechDoctrinaId = 'protector' | 'conqueror';
export type AdmechHaloOverrideId = 'move' | 'toughness' | 'advance-charge' | 'stealth';

export interface DoctrinaImperativesState {
  /** Currently active army-wide Doctrina Imperative for the current Battle Round (free switch each round) */
  activeImperative: AdmechDoctrinaId;
  /** Battle round when the imperative was last confirmed */
  selectedRound: number;
  /** Optional Haloscreed Battle Clade active Override ability */
  activeHaloOverride?: AdmechHaloOverrideId;
}

export interface ThrillSeekersState {
  /** Enemy unit names already attacked or charged by another EC unit in the CURRENT phase (clears on phase advance) */
  targetedEnemiesThisPhase: string[];
  /** Coterie of the Conceited: pledged enemy units to destroy this Battle Round */
  coteriePledge: number;
  /** Coterie of the Conceited: enemy units destroyed so far this Battle Round */
  coterieDestroyedThisRound: number;
  /** Coterie of the Conceited: cumulative Pact Points (1+/3+/5+/7+ tiers) */
  coteriePactPoints: number;
  /** Last Battle Round when Coterie pledge was settled */
  lastSettledRound?: number;
}

export type IkDeedId = 'lay-low' | 'reclaim' | 'reap-tally';
export type IkQualityId = 'martial-valour' | 'eager-challenge' | 'unsullied-legacy';

export interface CodeChivalricState {
  /** Selected Deed for the current Oath; missing until the player chooses one */
  selectedDeed?: IkDeedId;
  /** Selected Quality (always active army-wide from battle start); missing until the player chooses one */
  selectedQuality?: IkQualityId;
  /** Whether Deed or Quality was rolled randomly (+2 CP instead of +1 CP upon fulfilling Oath!) */
  wasRandomized: boolean;
  /** Whether the Oath has been fulfilled (army is Honoured for rest of battle) */
  isHonoured: boolean;
  /** Round when Honoured was triggered */
  honouredRound?: number;
  /** Extra CP rewarded on fulfilling the Oath (+1 or +2, exempt from 1 CP/round cap) */
  bonusCpAwarded: number;
}

export type CkDreadId =
  | 'despair'
  | 'doom'
  | 'darkness'
  | 'dismay'
  | 'delirium'
  | 'dominion';

export interface HarbingersOfDreadState {
  /** Active Dread abilities (persist until end of battle; Deathly Terror is always active passively) */
  activeDreadIds: CkDreadId[];
  /** Battle Rounds (1, 2, 4) already resolved for Dread activation */
  resolvedRounds: number[];
  /** Optional last random 2D6 roll log */
  lastRandomRoll?: [number, number];
}

export interface ShadowOfChaosState {
  /** Your deployment zone is always within Shadow of Chaos passively; toggle No Man's Land & Opponent Deployment when controlling >= half objectives */
  noMansLandActive: boolean;
  opponentDeploymentActive: boolean;
  /** Optional Scintillating Legion Flux tokens (player / opponent) */
  myFluxTokens: number;
  oppFluxTokens: number;
}

export type IaAtAllCostsMode = 'eliminate' | 'acquire';
export type IaOrdoXenosTacticId = 'furor' | 'malleus' | 'purgatus';

export interface AssignedAgentsState {
  /** Pre-game Shadow Assignment assassin swap tracker */
  shadowAssignmentUsed: boolean;
  swappedAssassinNote?: string;
  /** Imperialis Fleet At All Costs mode + marked target or objective label */
  atAllCostsMode: IaAtAllCostsMode;
  markedTargetLabel: string;
  /** Ordo Xenos Alien Hunters Mission Tactics (1/battle each) */
  activeOrdoXenosTactic?: IaOrdoXenosTacticId | null;
  usedOrdoXenosTactics?: IaOrdoXenosTacticId[];
}

/** Tactical mode bookkeeping; the deck is not reshuffled during a battle. */
export interface SecondaryDeckState {
  /** Achieved or discarded cards, no longer in the deck */
  used: string[];
  /** Battle round of the last Command phase draw */
  drawnRound: number;
  /** Cards drawn in that Command phase, still open to their "when drawn" rule */
  fresh: string[];
  /** The once-per-battle 1CP swap */
  cpSwapUsed?: boolean;
  /** Round in which discarding at the end of my turn already gave its 1CP */
  cpDiscardRound?: number;
}

/** How one unit started the battle (setup wizard step 4) */
export interface UnitOpeningFormation {
  id: string;
  reserve?: 'strategic-reserves' | 'deep-strike';
  transportId?: string;
  leadsId?: string;
}

export interface BattlePlayerSlot {
  slotId: 'A' | 'B';
  label: string;
  factionId: string;
  factionNameZh: string;
  rosterId: string;
  rosterName: string;
  battleSize: BattleSizeId;
  selectedDetachmentIds: string[];
  rosterSnapshot: ArmyRoster;
  disposition?: ForceDispositionId;
  secondaryMode: 'tactical' | 'fixed';
  liveUnits: LiveUnitState[];
  cp: number;
  paintedBonus: boolean;
  activeSecondaries: string[];
  secondaryDeckState?: SecondaryDeckState;
  extraCpEarnedRounds: number[];
  ftgg: FtggState;
  katah?: MartialKatahState;
  waaagh?: WaaaghState;
  combatDoctrines?: CombatDoctrinesState;
  gateOfInfinity?: GateOfInfinityState;
  nurglesGift?: NurglesGiftState;
  tyranidsShadow?: TyranidsShadowState;
  voiceOfCommand?: VoiceOfCommandState;
  miracleDice?: MiracleDiceState;
  blessingsOfKhorne?: BlessingsOfKhorneState;
  cabalRituals?: CabalRitualsState;
  battleFocus?: BattleFocusState;
  powerFromPain?: PowerFromPainState;
  cultAmbush?: CultAmbushState;
  prioritisedEfficiency?: PrioritisedEfficiencyState;
  doctrinaImperatives?: DoctrinaImperativesState;
  thrillSeekers?: ThrillSeekersState;
  codeChivalric?: CodeChivalricState;
  harbingersOfDread?: HarbingersOfDreadState;
  shadowOfChaos?: ShadowOfChaosState;
  assignedAgents?: AssignedAgentsState;
}

export interface BattleMissionSetup {
  missionDeck: 'chapter-approved-2026-27';
  dispositionA: ForceDispositionId;
  dispositionB: ForceDispositionId;
  primaryMissionIdA: string;
  primaryMissionIdB: string;
  layout: BattleLayoutId;
  twistEnabled: boolean;
  twistId?: string;
  /** Effective primary mission override when Mirrored World twist is active */
  mirroredMissionId?: string;
  attacker: 'A' | 'B';
  defender: 'A' | 'B';
  firstTurn: 'A' | 'B';
  rollAttackerA?: number;
  rollAttackerB?: number;
  rollFirstTurnA?: number;
  rollFirstTurnB?: number;
  deploymentChecked?: boolean;
  redeployChecked?: boolean;
  scoutsChecked?: boolean;
}

export type PhaseActionMark = Pick<LiveUnitState, 'hasShot' | 'hasFought' | 'resolvedWeaponIds'> &
  Partial<Pick<LiveUnitState, 'stratagemLockedThisPhase'>>;

export interface ActiveBattleState {
  /** This turn's shot / fought marks of the phases not on screen, keyed by phase then "side:instanceId" */
  phaseMarks?: Partial<Record<PhaseId, Record<string, PhaseActionMark>>>;
  /** T'au guiding set up this turn, kept so stepping back into the Shooting phase finds it again */
  savedFtgg?: FtggState;
  id: string;
  /** Host faction key for faction-isolated storage (defaults to factionId when single-player) */
  hostFactionId?: string;
  rosterId: string;
  rosterName: string;
  factionId: string;
  selectedDetachmentIds: string[];
  opponentFaction: string;
  missionPack: string;
  forceDisposition: string;
  goingFirst: boolean;
  setupCompleted: boolean;
  preGameCheckedIds: string[];
  round: number; // 1..5
  activeTurn: 'mine' | 'opponent';
  phase: PhaseId;
  myCp: number;
  oppCp: number;
  myPaintedBonus: boolean;
  oppPaintedBonus: boolean;
  secondaryMode?: 'tactical' | 'fixed';
  extraCpEarnedRounds?: number[];
  oppExtraCpEarnedRounds?: number[];
  /** Round in which the opponent last got 1CP for discarding secondary missions */
  oppCpDiscardRound?: number;
  /** Turns ("round-player") whose core Command phase CP was already claimed */
  cpClaimedTurns?: string[];
  /** 整場限一次的計謀誰用掉了，寫成「A:計謀 id」；舊存檔沒有這一欄 */
  spentStratagems?: string[];
  /** Set once the last turn of battle round 5 ends */
  isFinished?: boolean;
  /** Set when this battle was saved as a report; saving again updates that report */
  archivedAt?: string;
  isSample?: boolean;
  isPracticePresetBattle?: boolean;
  /** Teaching mode: guided view hides CP, stratagems, secondaries, battle-shock and army rules */
  simplifiedGame?: boolean;
  /** Rule groups already added while teaching; only read while simplifiedGame is on */
  teachingStages?: TeachingStages;
  activeSecondaries: string[];
  secondaryDeckState?: SecondaryDeckState;
  /** Mission actions finished and markers placed, per army, keyed by "player:task" */
  actionTally?: Record<string, number>;
  roundScores: RoundScore[];
  liveUnits: LiveUnitState[];
  ftgg: FtggState;
  katah?: MartialKatahState;
  waaagh?: WaaaghState;
  combatDoctrines?: CombatDoctrinesState;
  gateOfInfinity?: GateOfInfinityState;
  nurglesGift?: NurglesGiftState;
  tyranidsShadow?: TyranidsShadowState;
  voiceOfCommand?: VoiceOfCommandState;
  miracleDice?: MiracleDiceState;
  blessingsOfKhorne?: BlessingsOfKhorneState;
  cabalRituals?: CabalRitualsState;
  battleFocus?: BattleFocusState;
  powerFromPain?: PowerFromPainState;
  cultAmbush?: CultAmbushState;
  prioritisedEfficiency?: PrioritisedEfficiencyState;
  doctrinaImperatives?: DoctrinaImperativesState;
  thrillSeekers?: ThrillSeekersState;
  codeChivalric?: CodeChivalricState;
  harbingersOfDread?: HarbingersOfDreadState;
  shadowOfChaos?: ShadowOfChaosState;
  assignedAgents?: AssignedAgentsState;
  cpLedger: CpLedgerEntry[];
  logs: BattleLogEntry[];
  analytics?: BattleAnalytics;
  startedAt: string;
  /** Symmetric dual-player state (supports Opponent Live Cards, Single-Device Dual View & future dual-device sync) */
  players?: {
    A: BattlePlayerSlot;
    B: BattlePlayerSlot;
  };
  /** Stand-in enemy units, only while no opponent list is loaded */
  quickTargets?: LiveUnitState[];
  viewingPlayer?: 'A' | 'B';
  dualViewMode?: 'own-phone' | 'single-phone';
  missionSetup?: BattleMissionSetup;
  /** Kept so a rematch can start from the same formations */
  openingFormation?: { A?: UnitOpeningFormation[]; B?: UnitOpeningFormation[] };
}

export interface MatchReportRecord {
  id: string;
  finishedAt: string;
  rosterName: string;
  factionId?: string;
  factionName: string;
  opponentFaction: string;
  missionPack: string;
  forceDisposition: string;
  myTotalVp: number;
  oppTotalVp: number;
  result: 'WIN' | 'LOSS' | 'DRAW';
  roundScores: RoundScore[];
  survivingUnitCount: number;
  totalUnitCount: number;
  keyLogs: string[];
  analytics?: BattleAnalytics;
  isSample?: boolean;
  /** Rounds both players finished; 5 once the game is over. Missing on reports saved before 0.9 */
  completedRounds?: number;
  /** Rule groups that were in play, so nobody is judged on rules they had not learned yet */
  stagesInPlay?: TeachingStages;
  /** Limits of the mission deck that was played, and who got the painting bonus. Missing before 0.10 */
  scoreCaps?: { primary: number; secondary: number; myPainted: boolean; oppPainted: boolean };
  /** Units left and lost on the other side, and the names of everything that fell. Missing before 0.10 */
  oppSurvivingUnitCount?: number;
  oppTotalUnitCount?: number;
  fallen?: { mine: string[]; opponent: string[] };
}

export interface CoreRulesData {
  battleSizes: Record<BattleSizeId, BattleSizeRules>;
  phases: {
    id: PhaseId;
    nameZh: string;
    nameEn: string;
    myChecklist: string[];
    oppChecklist: string[];
  }[];
  secondaryDeck: string[];
  coreStratagems: Stratagem[];
}

export interface ReferenceListEntry {
  id: string;
  title?: string;
  event: string;
  record: string;
  points: number;
  detachment: string;
  pointsVersion: string;
  note: string;
  shareCode: string;
  sourceName?: string;
  sourceUrl: string;
}

export interface MetaWeeklyData {
  updated: string;
  latestPointsVersion: string;
  lists: ReferenceListEntry[];
}

export type TacticalRoleId = 'spotter' | 'guided-fire' | 'objective' | 'mobility';

