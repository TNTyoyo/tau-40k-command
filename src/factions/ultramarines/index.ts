import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { UltramarinesCodexWidget } from './UltramarinesCodexWidget.tsx';
import { ULTRAMARINES_FACTION_CONFIG } from './config.ts';
import { ULTRAMARINES_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Ultramarines extends `space-marines`, so it automatically inherits
 * the Space Marines CombatDoctrinesWidget (with Blade of Ultramar +1 reuse!)
 * and adds its compact UltramarinesCodexWidget companion strip.
 */
export function registerUmUiPlugin(): void {
  registerFactionArmyRuleWidget('ultramarines', {
    id: 'um-codex-aureola',
    nameZh: '極限戰士 · 聖典精研與原體光環 (Sons of Guilliman)',
    nameEn: 'Sons of Guilliman',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: UltramarinesCodexWidget,
  });
}

export { ULTRAMARINES_FACTION_CONFIG, ULTRAMARINES_LOGIC_PLUGIN };
