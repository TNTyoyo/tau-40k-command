import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { DEATH_GUARD_FACTION_CONFIG } from './config.ts';
import { NurglesGiftWidget } from './NurglesGiftWidget.tsx';
import { DEATH_GUARD_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Registers Death Guard Nurgle's Gift ArmyRuleWidget into the faction registry at browser app boot.
 */
export function registerDeathGuardUiPlugin(): void {
  registerFactionArmyRuleWidget('death-guard', {
    id: 'dg-nurgles-gift',
    nameZh: '納垢之賜 (Nurgle\'s Gift)',
    nameEn: "Nurgle's Gift",
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: NurglesGiftWidget,
  });
}

export { DEATH_GUARD_FACTION_CONFIG, DEATH_GUARD_LOGIC_PLUGIN };
