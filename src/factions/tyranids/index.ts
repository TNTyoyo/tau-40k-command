import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { TYRANIDS_FACTION_CONFIG } from './config.ts';
import { TYRANIDS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { SynapseShadowWidget } from './SynapseShadowWidget.tsx';

/**
 * Registers Tyranids Synapse & Shadow in the Warp ArmyRuleWidget at browser app boot.
 */
export function registerTyranidsUiPlugin(): void {
  registerFactionArmyRuleWidget('tyranids', {
    id: 'tyr-synapse-shadow',
    nameZh: '突觸網路 (Synapse) ＋ 亞空間陰影',
    nameEn: 'Synapse & Shadow in the Warp',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: SynapseShadowWidget,
  });
}

export { TYRANIDS_FACTION_CONFIG, TYRANIDS_LOGIC_PLUGIN };
