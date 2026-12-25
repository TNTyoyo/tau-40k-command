import {
  registerFactionArmyRuleWidget,
  registerFactionShootingWidget,
} from '../../core/faction-registry.ts';
import { TAU_FACTION_CONFIG } from './config.ts';
import { FtggQuickMark } from './FtggQuickMark.tsx';
import { FtggWidget } from './FtggWidget.tsx';
import { TAU_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Registers T'au Empire UI widgets (FTGG Army Rule Widget) into the faction registry at browser app boot.
 */
export function registerTauUiPlugin(): void {
  registerFactionShootingWidget('tau', FtggWidget);
  registerFactionArmyRuleWidget('tau', {
    id: 'tau-ftgg',
    nameZh: '為了上上善道（FTGG）快速射擊引導',
    nameEn: 'For the Greater Good (FTGG)',
    phases: ['shooting'],
    turn: 'mine',
    component: FtggWidget,
    guidedComponent: FtggQuickMark,
  });
}

export { TAU_FACTION_CONFIG, TAU_LOGIC_PLUGIN };
