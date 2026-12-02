import { SPACE_WOLVES_FACTION_CONFIG } from './config.ts';
import { SPACE_WOLVES_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Space Wolves extends `space-marines`, so it automatically inherits
 * the Space Marines CombatDoctrinesWidget at resolve time.
 */
export function registerSpaceWolvesUiPlugin(): void {
  // Inherited CombatDoctrinesWidget is registered on parent 'space-marines'.
}

export { SPACE_WOLVES_FACTION_CONFIG, SPACE_WOLVES_LOGIC_PLUGIN };
