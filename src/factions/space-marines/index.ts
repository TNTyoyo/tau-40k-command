import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { CombatDoctrinesWidget } from './CombatDoctrinesWidget.tsx';
import { SPACE_MARINES_FACTION_CONFIG } from './config.ts';
import { SPACE_MARINES_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Registers Space Marines "Combat Doctrines (戰術準則)" ArmyRuleWidget at browser app boot.
 * Because child Chapters declare `extends: 'space-marines'`, they automatically inherit this widget!
 */
export function registerSpaceMarinesUiPlugin(): void {
  registerFactionArmyRuleWidget('space-marines', {
    id: 'sm-combat-doctrines',
    nameZh: '戰術準則 (Combat Doctrines)',
    nameEn: 'Combat Doctrines',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: CombatDoctrinesWidget,
  });
}

export { SPACE_MARINES_FACTION_CONFIG, SPACE_MARINES_LOGIC_PLUGIN };
