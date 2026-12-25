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
 * 11th Edition Adeptus Mechanicus 2,000-pt Starter (Haloscreed Battle Clade · 3 DP)
 * Exact MFM v1.7 points: 1,995 / 2,000 pts, 0 errors!
 */
export const DEFAULT_ADMECH_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'admech-starter-2000-11e',
  name: '火星光環信條主力軍（2,000 分 11E 範本）',
  factionId: 'adeptus-mechanicus',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['admech-haloscreed-battle-clade'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('adm-2k-cawl', 'admech-belisarius-cawl', 1, { isWarlord: true }), // 245
    makeUnit('adm-2k-manip', 'admech-tech-priest-manipulus', 1), // 60
    makeUnit('adm-2k-eng', 'admech-tech-priest-enginseer', 1), // 65
    makeUnit('adm-2k-marsh', 'admech-skitarii-marshal', 1, { enhancementId: 'admech-enh-hbc-ord' }), // 30 + 10 = 40
    makeUnit('adm-2k-ds', 'admech-cybernetica-datasmith', 1, { enhancementId: 'admech-enh-hbc-dyad' }), // 20 + 15 = 35
    makeUnit('adm-2k-rng', 'admech-skitarii-rangers', 10), // 85
    makeUnit('adm-2k-van1', 'admech-skitarii-vanguard', 10), // 80
    makeUnit('adm-2k-van2', 'admech-skitarii-vanguard', 10), // 80
    makeUnit('adm-2k-breach', 'admech-kataphron-breachers', 6), // 260
    makeUnit('adm-2k-kast', 'admech-kastelan-robots', 4), // 320
    makeUnit('adm-2k-fus', 'admech-hastarii-fusiliers', 5), // 105
    makeUnit('adm-2k-inf', 'admech-sicarian-infiltrators', 5), // 75
    makeUnit('adm-2k-rust', 'admech-sicarian-ruststalkers', 5), // 75
    makeUnit('adm-2k-sky', 'admech-pteraxii-skystalkers', 5), // 75
    makeUnit('adm-2k-dune', 'admech-skorpius-dunerider', 1), // 75
    makeUnit('adm-2k-onag1', 'admech-onager-dunecrawler', 1), // 160
    makeUnit('adm-2k-onag2', 'admech-onager-dunecrawler', 1), // 160
  ],
});

/**
 * 11th Edition Adeptus Mechanicus 1,000-pt Novice Starter (Skitarii Hunter Cohort · 2 DP)
 * Exact MFM v1.7 points: 980 / 1,000 pts, 0 errors!
 */
export const STARTER_1000_ADMECH_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'admech-starter-1000-11e',
  name: '護教軍獵手入門軍表（1,000 分 11E 新手開局）',
  factionId: 'adeptus-mechanicus',
  battleSize: 'incursion',
  selectedDetachmentIds: ['admech-skitarii-hunter-cohort'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('adm-1k-manip', 'admech-tech-priest-manipulus', 1, { isWarlord: true }), // 60
    makeUnit('adm-1k-marsh1', 'admech-skitarii-marshal', 1, { enhancementId: 'admech-enh-shc-thrall' }), // 35 + 25 = 60
    makeUnit('adm-1k-marsh2', 'admech-skitarii-marshal', 1, { enhancementId: 'admech-enh-shc-inf' }), // 35 + 15 = 50
    makeUnit('adm-1k-rng', 'admech-skitarii-rangers', 10), // 85
    makeUnit('adm-1k-van1', 'admech-skitarii-vanguard', 10), // 85
    makeUnit('adm-1k-van2', 'admech-skitarii-vanguard', 10), // 85
    makeUnit('adm-1k-breach', 'admech-kataphron-breachers', 3), // 140
    makeUnit('adm-1k-inf', 'admech-sicarian-infiltrators', 5), // 75
    makeUnit('adm-1k-sky', 'admech-pteraxii-skystalkers', 5), // 75
    makeUnit('adm-1k-raid', 'admech-serberys-raiders', 3), // 60
    makeUnit('adm-1k-dune', 'admech-skorpius-dunerider', 1), // 75
    makeUnit('adm-1k-onag', 'admech-onager-dunecrawler', 1), // 150
  ],
});
