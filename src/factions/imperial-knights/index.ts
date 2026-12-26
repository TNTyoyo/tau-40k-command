import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { CodeChivalricWidget } from './CodeChivalricWidget.tsx';
import { IK_FACTION_CONFIG } from './config.ts';
import { IK_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Registers Imperial Knights Code Chivalric (Oath, Honoured & Bondsman) ArmyRuleWidget across all phases.
 */
export function registerIkUiPlugin(): void {
  registerFactionArmyRuleWidget('imperial-knights', {
    id: 'ik-code-chivalric',
    nameZh: '騎士法典 (Code Chivalric · 誓言與榮耀)',
    nameEn: 'Code Chivalric',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: CodeChivalricWidget,
    chooseBeforeBattleZh: '選好騎士誓言（功績和美德）',
  });
}

export { IK_FACTION_CONFIG, IK_LOGIC_PLUGIN };
