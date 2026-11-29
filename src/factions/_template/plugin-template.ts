import type { FactionPlugin } from '../../core/faction-plugin.ts';
import { createNeutralUnitSynthesis } from '../../core/faction-plugin.ts';

/**
 * Template for adding a new Warhammer 40,000 faction plugin (e.g. Space Marines, Aeldari, Orks).
 * Steps to onboard a new faction:
 * 1. Add src/data/factions/<id>.json (units, weapons, keywords, detachments, stratagems, ruleset_version: "11e")
 * 2. Add src/data/factions/<id>.zh-tw-overlay.json for Traditional Chinese translations
 * 3. Implement FactionPlugin below for faction-exclusive phase widgets (e.g. Oath of Moment)
 * 4. Register via registerFaction(...) in src/core/faction-registry.ts
 */
export function createFactionPluginSkeleton(
  factionId: string,
  rulesetVersion = '11e'
): FactionPlugin {
  return {
    factionId,
    rulesetVersion,
    synthesizeUnitExtras: (unit) => createNeutralUnitSynthesis(unit),
    getShootingPhaseWidget: () => null,
  };
}
