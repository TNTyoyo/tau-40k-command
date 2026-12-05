import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { GSC_FACTION_CONFIG } from './config.ts';
import { GSC_LOGIC_PLUGIN } from './plugin-logic.ts';
import { CultAmbushWidget } from './CultAmbushWidget.tsx';

/**
 * Registers Genestealer Cults Cult Ambush (Resurgence Points + Ambush Marker) ArmyRuleWidget across all phases.
 */
export function registerGscUiPlugin(): void {
  registerFactionArmyRuleWidget('genestealer-cults', {
    id: 'gsc-cult-ambush',
    nameZh: '教派伏擊 (Cult Ambush · 復甦點數池)',
    nameEn: 'Cult Ambush',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: CultAmbushWidget,
  });
}

export { GSC_FACTION_CONFIG, GSC_LOGIC_PLUGIN };
