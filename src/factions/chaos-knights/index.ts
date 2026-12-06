import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { CK_FACTION_CONFIG } from './config.ts';
import { HarbingersOfDreadWidget } from './HarbingersOfDreadWidget.tsx';
import { CK_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Registers Chaos Knights Harbingers of Dread ArmyRuleWidget across all battle phases.
 */
export function registerCkUiPlugin(): void {
  registerFactionArmyRuleWidget('chaos-knights', {
    id: 'ck-harbingers-of-dread',
    nameZh: '恐懼使者 (Harbingers of Dread · 恐懼疊加面板)',
    nameEn: 'Harbingers of Dread',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: HarbingersOfDreadWidget,
  });
}

export { CK_FACTION_CONFIG, CK_LOGIC_PLUGIN };
