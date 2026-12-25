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
 * 11th Edition Chaos Knights 2,000-pt Starter (Infernal Lance · 3DP)
 * Exact MFM v1.7 points: 2,000 / 2,000 pts, 0 errors!
 */
export const DEFAULT_CK_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'ck-starter-2000-11e',
  name: '煉獄矛陣恐懼大軍（2,000 分 11E 範本）',
  factionId: 'chaos-knights',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['ck-infernal-lance'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('ck-2k-dsp', 'ck-knight-despoiler', 1, { isWarlord: true, enhancementId: 'ck-enh-il-eng' }), // 360 + 35 = 395
    makeUnit('ck-2k-ram', 'ck-knight-rampager', 1, { enhancementId: 'ck-enh-il-diab' }), // 350 + 25 = 375
    makeUnit('ck-2k-abo', 'ck-knight-abominant', 1, { enhancementId: 'ck-enh-il-flesh' }), // 350 + 35 = 385
    makeUnit('ck-2k-tyr', 'ck-knight-tyrant', 1, { enhancementId: 'ck-enh-il-best' }), // 390 + 30 = 420
    makeUnit('ck-2k-kar1', 'ck-war-dog-karnivore', 1), // 145
    makeUnit('ck-2k-kar2', 'ck-war-dog-karnivore', 1), // 145
    makeUnit('ck-2k-brg1', 'ck-war-dog-brigand', 1), // 135
  ],
});

/**
 * 11th Edition Chaos Knights 1,000-pt Novice Starter (Traitoris Lance · 2DP)
 * Exact MFM v1.7 points: 1,000 / 1,000 pts, 0 errors!
 */
export const STARTER_1000_CK_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'ck-starter-1000-11e',
  name: '叛徒矛陣雙巨神獵犬（1,000 分 11E 新手開局）',
  factionId: 'chaos-knights',
  battleSize: 'incursion',
  selectedDetachmentIds: ['ck-traitoris-lance'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('ck-1k-abo', 'ck-knight-abominant', 1, { isWarlord: true, enhancementId: 'ck-enh-tl-veil' }), // 350 + 35 = 385
    makeUnit('ck-1k-rui', 'ck-knight-ruinator', 1, { enhancementId: 'ck-enh-tl-nm' }), // 325 + 20 = 345
    makeUnit('ck-1k-brg1', 'ck-war-dog-brigand', 1), // 135
    makeUnit('ck-1k-stk1', 'ck-war-dog-stalker', 1), // 135
  ],
});
