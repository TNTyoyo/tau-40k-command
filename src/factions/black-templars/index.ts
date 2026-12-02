import { BLACK_TEMPLARS_FACTION_CONFIG } from './config.ts';
import { BLACK_TEMPLARS_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Black Templars extends `space-marines`, so it automatically inherits
 * the Space Marines CombatDoctrinesWidget (with Vow-Sworn Crusaders Vow tracker!) at resolve time.
 */
export function registerBlackTemplarsUiPlugin(): void {
  // Inherited CombatDoctrinesWidget is registered on parent 'space-marines'.
}

export { BLACK_TEMPLARS_FACTION_CONFIG, BLACK_TEMPLARS_LOGIC_PLUGIN };
