import {
  createNeutralUnitSynthesis,
  type FactionPlugin,
} from '../../core/faction-plugin.ts';

/**
 * Node-safe pure logic plugin for Adeptus Custodes (no JSX imports).
 * UI widgets (MartialKatahWidget) are registered separately in factions/custodes/index.ts.
 */
export const CUSTODES_LOGIC_PLUGIN: FactionPlugin = {
  factionId: 'adeptus-custodes',
  rulesetVersion: '11e',
  synthesizeUnitExtras: (unit) => {
    const base = createNeutralUnitSynthesis(unit);
    const upperKws = [...unit.keywords, ...unit.factionKeywords].map((k) => k.toUpperCase());
    const defenseBadges: string[] = [];
    if (upperKws.includes('ADEPTUS CUSTODES') && !upperKws.includes('ANATHEMA PSYKANA')) {
      defenseBadges.push('帝皇之盾：致命傷 FNP 5+');
    }
    if (upperKws.includes('ANATHEMA PSYKANA')) {
      defenseBadges.push('深淵之女：靈能 FNP 3+（6" 光環友軍禁軍 5+）');
    }
    return {
      ...base,
      defenseBadges,
    };
  },
};
