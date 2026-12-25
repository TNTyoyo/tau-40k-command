import type { ArmyRoster, RosterUnit } from '../../types/schema.ts';
import { withStarterLoadouts } from '../../core/starter-loadouts.ts';

function makeUnit(
  instanceId: string,
  unitId: string,
  modelCount: number,
  opts?: { isWarlord?: boolean; enhancementId?: string }
): RosterUnit {
  return {
    instanceId,
    unitId,
    modelCount,
    isWarlord: Boolean(opts?.isWarlord),
    enhancementId: opts?.enhancementId,
    selectedDrones: [],
    unitWideChoices: {},
    modelSelections: [],
  };
}

/**
 * 11th Edition Imperial Knights 2,000-pt Starter (Valourstrike Lance 2DP + Dominus Foebreakers 1DP = 3DP)
 * Exact MFM v1.7 points: 1,990 / 2,000 pts, 0 errors!
 */
export const DEFAULT_IK_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'ik-starter-2000-11e',
  name: '英勇矛陣×破敵重砲聯軍（2,000 分 11E 範本）',
  factionId: 'imperial-knights',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['ik-valourstrike-lance', 'ik-dominus-foebreakers'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('ik-2k-canis', 'ik-canis-rex', 1, { isWarlord: true }), // 415
    makeUnit('ik-2k-cas', 'ik-knight-castellan', 1, { enhancementId: 'ik-enh-df-plate' }), // 425 + 30 = 455
    makeUnit('ik-2k-pal', 'ik-knight-paladin', 1, { enhancementId: 'ik-enh-vl-helm' }), // 375 + 25 = 400
    makeUnit('ik-2k-lan', 'ik-cerastus-knight-lancer', 1, { enhancementId: 'ik-enh-vl-sigil' }), // 415 + 25 = 440
    makeUnit('ik-2k-wg1', 'ik-armiger-warglaive', 1), // 140
    makeUnit('ik-2k-hel1', 'ik-armiger-helverin', 1), // 140
  ],
});

/**
 * 11th Edition Imperial Knights 1,000-pt Novice Starter (Valourstrike Lance · 2DP)
 * Exact MFM v1.7 points: 990 / 1,000 pts, 0 errors!
 */
export const STARTER_1000_IK_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'ik-starter-1000-11e',
  name: '聖潔十字軍侍從先鋒（1,000 分 11E 新手開局）',
  factionId: 'imperial-knights',
  battleSize: 'incursion',
  selectedDetachmentIds: ['ik-valourstrike-lance'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('ik-1k-cru', 'ik-knight-crusader', 1, { isWarlord: true, enhancementId: 'ik-enh-vl-helm' }), // 395 + 25 = 420
    makeUnit('ik-1k-wg1', 'ik-armiger-warglaive', 1), // 140
    makeUnit('ik-1k-wg2', 'ik-armiger-warglaive', 1), // 140
    makeUnit('ik-1k-hel1', 'ik-armiger-helverin', 1), // 140
    makeUnit('ik-1k-moi1', 'ik-armiger-moirax', 1), // 150
  ],
});
