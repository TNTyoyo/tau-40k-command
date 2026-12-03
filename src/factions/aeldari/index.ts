import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { AELDARI_FACTION_CONFIG } from './config.ts';
import { AELDARI_LOGIC_PLUGIN } from './plugin-logic.ts';
import { BattleFocusWidget } from './BattleFocusWidget.tsx';

/**
 * Registers Aeldari Battle Focus (Agile Manoeuvres) ArmyRuleWidget across all battle phases.
 */
export function registerAeldariUiPlugin(): void {
  registerFactionArmyRuleWidget('aeldari', {
    id: 'ae-battle-focus',
    nameZh: '戰鬥專注 (Battle Focus · 靈敏機動)',
    nameEn: 'Battle Focus',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: BattleFocusWidget,
  });
}

export { AELDARI_FACTION_CONFIG, AELDARI_LOGIC_PLUGIN };
