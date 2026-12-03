import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { DRUKHARI_FACTION_CONFIG } from './config.ts';
import { DRUKHARI_LOGIC_PLUGIN } from './plugin-logic.ts';
import { PowerFromPainWidget } from './PowerFromPainWidget.tsx';

/**
 * Registers Drukhari Power from Pain (Pain Tokens + Empowered Unit Tracker) ArmyRuleWidget across all phases.
 */
export function registerDrukhariUiPlugin(): void {
  registerFactionArmyRuleWidget('drukhari', {
    id: 'dr-power-from-pain',
    nameZh: '痛苦之力 (Power from Pain · 痛苦標記池)',
    nameEn: 'Power from Pain',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: PowerFromPainWidget,
  });
}

export { DRUKHARI_FACTION_CONFIG, DRUKHARI_LOGIC_PLUGIN };
