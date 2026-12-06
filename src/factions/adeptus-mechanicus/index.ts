import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { ADMECH_FACTION_CONFIG } from './config.ts';
import { DoctrinaImperativesWidget } from './DoctrinaImperativesWidget.tsx';
import { ADMECH_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Registers Adeptus Mechanicus Doctrina Imperatives ArmyRuleWidget across all battle phases.
 */
export function registerAdmechUiPlugin(): void {
  registerFactionArmyRuleWidget('adeptus-mechanicus', {
    id: 'admech-doctrina-imperatives',
    nameZh: '教條指令 (Doctrina Imperatives · 護衛／征服切換)',
    nameEn: 'Doctrina Imperatives',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: DoctrinaImperativesWidget,
  });
}

export { ADMECH_FACTION_CONFIG, ADMECH_LOGIC_PLUGIN };
