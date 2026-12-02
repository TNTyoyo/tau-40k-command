import { DARK_ANGELS_FACTION_CONFIG } from './config.ts';
import { DARK_ANGELS_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Dark Angels extends `space-marines`, so it automatically inherits
 * the Space Marines CombatDoctrinesWidget at resolve time without duplicating widget registration.
 */
export function registerDarkAngelsUiPlugin(): void {
  // Inherited CombatDoctrinesWidget is registered on parent 'space-marines'.
}

export { DARK_ANGELS_FACTION_CONFIG, DARK_ANGELS_LOGIC_PLUGIN };
