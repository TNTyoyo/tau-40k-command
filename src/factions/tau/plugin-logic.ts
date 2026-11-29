import type { FactionPlugin } from '../../core/faction-plugin.ts';
import { TAU_DRONE_CATALOG, synthesizeUnitWithDrones } from './drone-engine.ts';

/**
 * Node-safe pure logic plugin for T'au Empire (no JSX imports).
 * UI widgets (such as FtggWidget) are attached separately in factions/tau/index.ts.
 */
export const TAU_LOGIC_PLUGIN: FactionPlugin = {
  factionId: 'tau',
  rulesetVersion: '11e',
  synthesizeUnitExtras: (unit, selectedDrones, modelCount) =>
    synthesizeUnitWithDrones(unit, selectedDrones, modelCount),
  getTokenLabel: (token) => TAU_DRONE_CATALOG[token]?.nameZh ?? token,
};
