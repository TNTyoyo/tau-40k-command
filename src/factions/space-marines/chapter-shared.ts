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
