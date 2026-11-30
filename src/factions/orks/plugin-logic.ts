import {
  createNeutralUnitSynthesis,
  type FactionPlugin,
} from '../../core/faction-plugin.ts';

/**
 * Node-safe pure logic plugin for Orks (11th Edition Codex).
 * UI widgets (WaaaghWidget) are registered separately in factions/orks/index.ts.
 */
export const ORKS_LOGIC_PLUGIN: FactionPlugin = {
  factionId: 'orks',
  rulesetVersion: '11e',
  synthesizeUnitExtras: (unit) => {
    const base = createNeutralUnitSynthesis(unit);
    const defenseBadges: string[] = [];

    if (unit.id === 'ork-meganobz') {
      defenseBadges.push('厚重兆甲：承受攻擊 AP 減弱 1');
    }
    if (unit.id === 'ork-battlewagon') {
      defenseBadges.push('移動要塞：承受遠程攻擊傷害 -1');
    }
    if (unit.id === 'ork-deff-dread') {
      defenseBadges.push('無畏厚甲：承受攻擊傷害 -1');
    }
    if (
      unit.id === 'ork-mozrog-skragbad' ||
      unit.id === 'ork-beastboss-squigosaur' ||
      unit.id === 'ork-hunta-rig' ||
      unit.id === 'ork-kill-rig'
    ) {
      defenseBadges.push('無懼傷痛 FNP 5+');
    } else if (unit.id === 'ork-beastboss' || unit.id === 'ork-beast-snagga-boyz') {
      defenseBadges.push('野獸獵手：無懼傷痛 FNP 6+');
    }

    return {
      ...base,
      defenseBadges,
    };
  },
};
