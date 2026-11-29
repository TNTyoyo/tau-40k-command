import { registerFactionShootingWidget } from '../../core/faction-registry.ts';
import { FtggWidget } from './FtggWidget.tsx';
import { TAU_LOGIC_PLUGIN } from './plugin-logic.ts';

/**
 * Registers T'au UI widgets into the faction registry at browser app boot.
 */
export function registerTauUiPlugin(): void {
  registerFactionShootingWidget('tau', FtggWidget);
}

export { TAU_LOGIC_PLUGIN };
