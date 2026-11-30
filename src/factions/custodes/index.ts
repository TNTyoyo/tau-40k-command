import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { CUSTODES_FACTION_CONFIG } from './config.ts';
import { MartialKatahWidget } from './MartialKatahWidget.tsx';
import { CUSTODES_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Registers Adeptus Custodes Martial Ka'tah ArmyRuleWidget into the faction registry at browser app boot.
 */
export function registerCustodesUiPlugin(): void {
  registerFactionArmyRuleWidget('adeptus-custodes', {
    id: 'custodes-martial-katah',
    nameZh: '武藝型態（Martial Ka\'tah）',
    nameEn: "Martial Ka'tah",
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: MartialKatahWidget,
  });
}

export { CUSTODES_FACTION_CONFIG, CUSTODES_LOGIC_PLUGIN };
