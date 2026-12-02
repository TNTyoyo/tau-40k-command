import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { WORLD_EATERS_FACTION_CONFIG } from './config.ts';
import { WORLD_EATERS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { BlessingsOfKhorneWidget } from './BlessingsOfKhorneWidget.tsx';

/**
 * Registers World Eaters Blessings of Khorne (8D6 + Bloodshed Points) ArmyRuleWidget across all battle phases.
 */
export function registerWorldEatersUiPlugin(): void {
  registerFactionArmyRuleWidget('world-eaters', {
    id: 'we-blessings-of-khorne',
    nameZh: '恐虐賜福 (Blessings of Khorne)',
    nameEn: 'Blessings of Khorne',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: BlessingsOfKhorneWidget,
  });
}

export { WORLD_EATERS_FACTION_CONFIG, WORLD_EATERS_LOGIC_PLUGIN };
