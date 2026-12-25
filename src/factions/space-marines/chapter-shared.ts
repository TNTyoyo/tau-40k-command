/**
 * Shared Space Marines Chapter inheritance helpers.
 * Lists the 18 First Founding Codex-compliant Chapter-specific units in `space_marines_11e.json`
 * (Imperial Fists, Iron Hands, Salamanders, Raven Guard, Ultramarines, White Scars)
 * so divergent Chapters (`blood-angels`, `dark-angels`, `space-wolves`, `black-templars`, `deathwatch`)
 * automatically exclude them via `excludeUnitIds` and cleanly inherit the 69 generic Adeptus Astartes units.
 */
export const SM_FIRST_FOUNDING_CHAPTER_UNIT_IDS: string[] = [
  // Imperial Fists
  'sm-darnath-lysander',
  'sm-tor-garadon',
  // Iron Hands
  'sm-caanok-var',
  'sm-iron-father-feirros',
  // Salamanders
  'sm-adrax-agatone',
  'sm-vulkan-hestan',
  // Raven Guard
  'sm-aethon-shaan',
  'sm-kayvaan-shrike',
  // Ultramarines
  'sm-captain-titus',
  'sm-cato-sicarius',
  'sm-chief-librarian-tigurius',
  'sm-kaius-konorius',
  'sm-marneus-calgar',
  'sm-roboute-guilliman',
  'sm-victrix-honour-guard',
  'sm-wardens-of-ultramar',
  // White Scars
  'sm-korsarro-khan',
  'sm-suboden-khan',
];

/**
 * First Founding Chapter-specific units EXCLUDING Ultramarines (10 units).
 * Used by `ultramarines` (`extends: 'space-marines'`) so it inherits all 69 generic Adeptus Astartes units
 * plus all 8 official 11E Ultramarines Epic Heroes & Honour Guard units (77 units total), while preventing
 * cross-chapter mixing with Imperial Fists / Iron Hands / Salamanders / Raven Guard / White Scars heroes.
 */
export const SM_NON_ULTRAMARINES_CHAPTER_UNIT_IDS: string[] = [
  'sm-darnath-lysander',
  'sm-tor-garadon',
  'sm-caanok-var',
  'sm-iron-father-feirros',
  'sm-adrax-agatone',
  'sm-vulkan-hestan',
  'sm-aethon-shaan',
  'sm-kayvaan-shrike',
  'sm-korsarro-khan',
  'sm-suboden-khan',
];


/**
 * Parent tips that no chapter should inherit. An empty string hides the inherited tip
 * (暗鴉守衛的分遣隊沒有任何子戰團可以選用)。
 */
export const SM_CHAPTER_HIDDEN_TIPS: Record<string, string> = {
  stealth: '',
};
