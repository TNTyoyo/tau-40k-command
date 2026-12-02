import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { CSM_FACTION_CONFIG } from './config.ts';
import { DarkPactsWidget } from './DarkPactsWidget.tsx';
import { CSM_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Registers Chaos Space Marines Dark Pacts ArmyRuleWidget into the faction registry at browser app boot.
 */
export function registerCsmUiPlugin(): void {
  registerFactionArmyRuleWidget('chaos-space-marines', {
    id: 'csm-dark-pacts',
    nameZh: '黑暗契約 (Dark Pacts)',
    nameEn: 'Dark Pacts',
    phases: ['shooting', 'fight'],
    turn: 'either',
    component: DarkPactsWidget,
  });
}

export { CSM_FACTION_CONFIG, CSM_LOGIC_PLUGIN };
