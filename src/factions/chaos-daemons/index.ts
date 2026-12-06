import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { ShadowOfChaosWidget } from './ShadowOfChaosWidget.tsx';
import { CD_FACTION_CONFIG } from './config.ts';
import { CD_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Registers Chaos Daemons Shadow of Chaos (3-Zone & Flux) ArmyRuleWidget across all phases.
 */
export function registerCdUiPlugin(): void {
  registerFactionArmyRuleWidget('chaos-daemons', {
    id: 'cd-shadow-of-chaos',
    nameZh: '混沌之影 (The Shadow of Chaos · 三區追蹤)',
    nameEn: 'The Shadow of Chaos',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: ShadowOfChaosWidget,
  });
}

export { CD_FACTION_CONFIG, CD_LOGIC_PLUGIN };
