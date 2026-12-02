import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { GREY_KNIGHTS_FACTION_CONFIG } from './config.ts';
import { GateOfInfinityWidget } from './GateOfInfinityWidget.tsx';
import { GREY_KNIGHTS_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Registers Grey Knights Gate of Infinity ArmyRuleWidget into the faction registry at browser app boot.
 */
export function registerGreyKnightsUiPlugin(): void {
  registerFactionArmyRuleWidget('grey-knights', {
    id: 'gk-gate-of-infinity',
    nameZh: '無限之門 (Gate of Infinity)',
    nameEn: 'Gate of Infinity',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: GateOfInfinityWidget,
  });
}

export { GREY_KNIGHTS_FACTION_CONFIG, GREY_KNIGHTS_LOGIC_PLUGIN };
