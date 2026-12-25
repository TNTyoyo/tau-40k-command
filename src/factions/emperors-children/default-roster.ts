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
 * 11th Edition Emperor's Children 2,000-pt Starter (Coterie of the Conceited · 3 DP)
 * Exact MFM v1.7 points: 2,000 / 2,000 pts, 0 errors!
 */
export const DEFAULT_EC_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'ec-starter-2000-11e',
  name: '傲慢秘會色孽主力軍（2,000 分 11E 範本）',
  factionId: 'emperors-children',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['ec-coterie-of-the-conceited'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('ec-2k-lucius', 'ec-lucius-the-eternal', 1, { isWarlord: true }), // 130
    makeUnit('ec-2k-dpw', 'ec-daemon-prince-wings', 1, { enhancementId: 'ec-enh-cot-fort' }), // 205 + 30 = 235
    makeUnit('ec-2k-ex1', 'ec-lord-exultant', 1, { enhancementId: 'ec-enh-cot-serv' }), // 95 + 25 = 120
    makeUnit('ec-2k-ex2', 'ec-lord-exultant', 1, { enhancementId: 'ec-enh-cot-pain' }), // 95 + 15 = 110
    makeUnit('ec-2k-kako', 'ec-lord-kakophonist', 1), // 70
    makeUnit('ec-2k-sor', 'ec-sorcerer', 1), // 55
    makeUnit('ec-2k-inf10', 'ec-infractors', 10), // 175
    makeUnit('ec-2k-inf5', 'ec-infractors', 5), // 95
    makeUnit('ec-2k-tor1', 'ec-tormentors', 5), // 85
    makeUnit('ec-2k-tor2', 'ec-tormentors', 5), // 85
    makeUnit('ec-2k-flaw', 'ec-flawless-blades', 6), // 190
    makeUnit('ec-2k-nm1', 'ec-noise-marines', 6), // 160
    makeUnit('ec-2k-nm2', 'ec-noise-marines', 6), // 160
    makeUnit('ec-2k-rh1', 'ec-chaos-rhino', 1), // 70
    makeUnit('ec-2k-rh2', 'ec-chaos-rhino', 1), // 70
    makeUnit('ec-2k-mf', 'ec-maulerfiend', 1), // 120
    makeUnit('ec-2k-sp', 'ec-chaos-spawn', 2), // 70
  ],
});

/**
 * 11th Edition Emperor's Children 1,000-pt Novice Starter (Peerless Bladesmen · 2 DP)
 * Exact MFM v1.7 points: 1,000 / 1,000 pts, 0 errors!
 */
export const STARTER_1000_EC_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'ec-starter-1000-11e',
  name: '無雙劍士團入門軍表（1,000 分 11E 新手開局）',
  factionId: 'emperors-children',
  battleSize: 'incursion',
  selectedDetachmentIds: ['ec-peerless-bladesmen'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('ec-1k-ex', 'ec-lord-exultant', 1, { isWarlord: true, enhancementId: 'ec-enh-pb-dist' }), // 95 + 25 = 120
    makeUnit('ec-1k-lucius', 'ec-lucius-the-eternal', 1), // 130
    makeUnit('ec-1k-kako', 'ec-lord-kakophonist', 1), // 70
    makeUnit('ec-1k-sor', 'ec-sorcerer', 1), // 55
    makeUnit('ec-1k-inf', 'ec-infractors', 5), // 95
    makeUnit('ec-1k-tor', 'ec-tormentors', 5), // 85
    makeUnit('ec-1k-flaw', 'ec-flawless-blades', 3), // 95
    makeUnit('ec-1k-nm', 'ec-noise-marines', 6), // 160
    makeUnit('ec-1k-rh', 'ec-chaos-rhino', 1), // 70
    makeUnit('ec-1k-mf', 'ec-maulerfiend', 1), // 120
  ],
});
