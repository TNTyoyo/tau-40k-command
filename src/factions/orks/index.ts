import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { ORKS_FACTION_CONFIG } from './config.ts';
import { ORKS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { WaaaghWidget } from './WaaaghWidget.tsx';

/**
 * Registers Orks Waaagh! (War Cry) ArmyRuleWidget into the faction registry at browser app boot.
 */
export function registerOrksUiPlugin(): void {
  registerFactionArmyRuleWidget('orks', {
    id: 'orks-waaagh-war-cry',
    nameZh: 'Waaagh! 狂潮（戰爭吶喊）',
    nameEn: 'Waaagh! (War Cry)',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: WaaaghWidget,
  });
}

export { ORKS_FACTION_CONFIG, ORKS_LOGIC_PLUGIN };
