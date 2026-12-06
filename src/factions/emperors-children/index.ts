import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { EC_FACTION_CONFIG } from './config.ts';
import { EC_LOGIC_PLUGIN } from './plugin-logic.ts';
import { ThrillSeekersWidget } from './ThrillSeekersWidget.tsx';

/**
 * Registers Emperor's Children Thrill Seekers (+ Coterie Pledge) ArmyRuleWidget across all battle phases.
 */
export function registerEcUiPlugin(): void {
  registerFactionArmyRuleWidget('emperors-children', {
    id: 'ec-thrill-seekers',
    nameZh: '快感追尋者 (Thrill Seekers · 目標鎖定防呆)',
    nameEn: 'Thrill Seekers',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: ThrillSeekersWidget,
  });
}

export { EC_FACTION_CONFIG, EC_LOGIC_PLUGIN };
