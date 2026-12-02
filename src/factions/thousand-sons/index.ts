import { registerFactionArmyRuleWidget } from '../../core/faction-registry.ts';
import { THOUSAND_SONS_FACTION_CONFIG } from './config.ts';
import { THOUSAND_SONS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { CabalOfSorcerersWidget } from './CabalOfSorcerersWidget.tsx';

/**
 * Registers Thousand Sons Cabal of Sorcerers (11E 4 Rituals & Channel the Warp)
 * ArmyRuleWidget specifically in your Shooting phase (matching 11E rule timing).
 */
export function registerThousandSonsUiPlugin(): void {
  registerFactionArmyRuleWidget('thousand-sons', {
    id: 'ts-cabal-of-sorcerers',
    nameZh: '巫師秘會・四大儀式 (Cabal of Sorcerers)',
    nameEn: 'Cabal of Sorcerers',
    phases: ['shooting'],
    turn: 'mine',
    component: CabalOfSorcerersWidget,
  });
}

export { THOUSAND_SONS_FACTION_CONFIG, THOUSAND_SONS_LOGIC_PLUGIN };
