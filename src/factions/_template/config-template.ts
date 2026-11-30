import type { FactionConfig, FactionRosterValidator } from '../../core/faction-config.ts';
import type { FactionBaselineData, FactionZhOverlay } from '../../types/schema.ts';
import { applyZhOverlay } from '../../core/faction-registry.ts';
import { createFactionPluginSkeleton } from './plugin-template.ts';

/**
 * Complete blueprint for adding a 2nd Warhammer 40,000 faction (e.g. Space Marines, Orks, Aeldari).
 *
 * Onboarding steps:
 * 1. Create `src/factions/<factionId>/` with:
 *    - `<factionId>_11e.json` (units, weapons, detachments, enhancements, stratagems)
 *    - `zh-tw-overlay.json` (Traditional Chinese localization overlay)
 *    - `default-roster.ts` (starter ArmyRoster)
 *    - `validators.ts` (faction-exclusive roster legality checks, e.g. chapter mutex)
 *    - `glossary-tips.ts` (Record<glossaryEntryId, string> for faction-specific glossary tips)
 *    - `config.ts` (exports `<FACTION>_FACTION_CONFIG` using `createFactionConfigSkeleton`)
 *    - `<ArmyRule>Widget.tsx` + `index.ts` (registers ArmyRuleWidget on target phases/turn)
 * 2. Register `<FACTION>_FACTION_CONFIG` in `src/core/faction-registry.ts`
 * 3. Call `register<Faction>UiPlugin()` at boot in `src/App.tsx`
 */
export function createFactionConfigSkeleton(params: {
  baseline: FactionBaselineData;
  overlay?: FactionZhOverlay;
  shortLabel: string;
  searchPlaceholder: string;
  glossaryTips?: Record<string, string>;
  validators?: FactionRosterValidator[];
}): FactionConfig {
  const resolved = params.overlay
    ? applyZhOverlay(params.baseline, params.overlay)
    : { ...params.baseline, ruleset_version: params.baseline.ruleset_version ?? '11e' };

  const defaultDetId = resolved.detachments[0]?.id;

  return {
    id: resolved.factionId,
    rulesetVersion: resolved.ruleset_version ?? '11e',
    nameZh: resolved.nameZh ?? resolved.nameEn,
    nameEn: resolved.nameEn,
    shortLabel: params.shortLabel,
    hqSummaryZh: '指揮總部（軍團規則 · 已選分遣隊與態勢）',
    defaultRoster: {
      id: `${resolved.factionId}-starter-2000`,
      name: `${resolved.nameZh ?? resolved.nameEn}・標準部隊`,
      factionId: resolved.factionId,
      battleSize: 'strike-force',
      selectedDetachmentIds: defaultDetId ? [defaultDetId] : [],
      units: [],
      updatedAt: new Date().toISOString(),
    },
    searchPlaceholder: params.searchPlaceholder,
    baseline: resolved,
    units: resolved.units,
    detachments: resolved.detachments,
    enhancements: resolved.detachments.flatMap((d) => d.enhancements),
    stratagems: resolved.detachments.flatMap((d) => d.stratagems),
    metaLists: [],
    glossaryTips: params.glossaryTips ?? {},
    validators: params.validators ?? [],
    plugin: createFactionPluginSkeleton(resolved.factionId, resolved.ruleset_version ?? '11e'),
    armyRuleWidgets: [],
  };
}
