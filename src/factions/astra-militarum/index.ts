import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { ASTRA_MILITARUM_FACTION_CONFIG } from './config.ts';
import { ASTRA_MILITARUM_LOGIC_PLUGIN } from './plugin-logic.ts';
import { VoiceOfCommandWidget } from './VoiceOfCommandWidget.tsx';

/**
 * Registers Astra Militarum Voice of Command ArmyRuleWidget across all battle phases.
 */
export function registerAstraMilitarumUiPlugin(): void {
  registerFactionArmyRuleWidget('astra-militarum', {
    id: 'am-voice-of-command',
    nameZh: '指揮號令 (Voice of Command)',
    nameEn: 'Voice of Command',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: VoiceOfCommandWidget,
  });
}

export { ASTRA_MILITARUM_FACTION_CONFIG, ASTRA_MILITARUM_LOGIC_PLUGIN };
