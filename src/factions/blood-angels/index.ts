import { BLOOD_ANGELS_FACTION_CONFIG } from './config.ts';
import { BLOOD_ANGELS_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Blood Angels extends `space-marines`, so it automatically inherits
 * the Space Marines CombatDoctrinesWidget at resolve time without duplicating widget registration.
 */
export function registerBloodAngelsUiPlugin(): void {
  // Inherited CombatDoctrinesWidget is registered on parent 'space-marines'.
}

export { BLOOD_ANGELS_FACTION_CONFIG, BLOOD_ANGELS_LOGIC_PLUGIN };
