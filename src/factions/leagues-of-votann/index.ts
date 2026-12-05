import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { VOTANN_FACTION_CONFIG } from './config.ts';
import { VOTANN_LOGIC_PLUGIN } from './plugin-logic.ts';
import { PrioritisedEfficiencyWidget } from './PrioritisedEfficiencyWidget.tsx';

/**
 * Registers Leagues of Votann Prioritised Efficiency (YP + Dual Stance) ArmyRuleWidget across all battle phases.
 */
export function registerVotannUiPlugin(): void {
  registerFactionArmyRuleWidget('leagues-of-votann', {
    id: 'lov-prioritised-efficiency',
    nameZh: '效率優先 (Prioritised Efficiency · YP 與雙姿態)',
    nameEn: 'Prioritised Efficiency',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: PrioritisedEfficiencyWidget,
  });
}

export { VOTANN_FACTION_CONFIG, VOTANN_LOGIC_PLUGIN };
