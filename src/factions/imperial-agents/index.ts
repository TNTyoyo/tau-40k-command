import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { AssignedAgentsWidget } from './AssignedAgentsWidget.tsx';
import { IA_FACTION_CONFIG } from './config.ts';
import { IA_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Registers Imperial Agents Assigned Agents & Shadow Assignment ArmyRuleWidget across all phases.
 */
export function registerIaUiPlugin(): void {
  registerFactionArmyRuleWidget('imperial-agents', {
    id: 'ia-assigned-agents',
    nameZh: '審判庭特勤指令 (Assigned Agents · 暗影指派)',
    nameEn: 'Assigned Agents',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: AssignedAgentsWidget,
  });
}

export { IA_FACTION_CONFIG, IA_LOGIC_PLUGIN };
