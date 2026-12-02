import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { NECRONS_FACTION_CONFIG } from './config.ts';
import { NECRONS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { ReanimationProtocolsWidget } from './ReanimationProtocolsWidget.tsx';

/**
 * Registers Necrons Command Phase Reanimation Protocols ArmyRuleWidget at browser app boot.
 */
export function registerNecronsUiPlugin(): void {
  registerFactionArmyRuleWidget('necrons', {
    id: 'nec-reanimation-protocols',
    nameZh: '復生協議 (Reanimation Protocols)',
    nameEn: 'Reanimation Protocols',
    phases: ['command'],
    turn: 'mine',
    component: ReanimationProtocolsWidget,
  });
}

export { NECRONS_FACTION_CONFIG, NECRONS_LOGIC_PLUGIN };
