import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { ADEPTA_SORORITAS_FACTION_CONFIG } from './config.ts';
import { ADEPTA_SORORITAS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { MiracleDiceWidget } from './MiracleDiceWidget.tsx';

/**
 * Registers Adepta Sororitas Acts of Faith (Miracle Dice Pool) ArmyRuleWidget across all battle phases.
 */
export function registerAdeptaSororitasUiPlugin(): void {
  registerFactionArmyRuleWidget('adepta-sororitas', {
    id: 'as-miracle-dice',
    nameZh: '信仰奇蹟骰池 (Acts of Faith)',
    nameEn: 'Acts of Faith',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: MiracleDiceWidget,
  });
}

export { ADEPTA_SORORITAS_FACTION_CONFIG, ADEPTA_SORORITAS_LOGIC_PLUGIN };
