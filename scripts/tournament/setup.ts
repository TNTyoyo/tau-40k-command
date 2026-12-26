import { listBattlefieldMaps } from '../../src/core/battlefield-map.ts';
import { getReadyRoster } from '../../src/core/ready-rosters.ts';
import { getFactionConfig, listFactionConfigs } from '../../src/core/faction-registry.ts';
import { getPrimaryMissionForPairing, getUnlockedDispositionsForRoster } from '../../src/data/mission-deck-11e.ts';
import { Board } from './board.ts'; import { buildArmy } from './army.ts'; import { Game, type Hooks } from './game.ts';
export const makeRng = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export function DEFAULT(seed: number, hooks?: Hooks) {
  const rng = makeRng(seed * 7919 + 3); const cfgs = listFactionConfigs(); const c = [cfgs[seed % cfgs.length], cfgs[(seed * 7 + 3) % cfgs.length]].map((x: any) => getFactionConfig(x.id));
  const rosters = c.map((x) => getReadyRoster(x, '2000')!); const disp = rosters.map((r, i) => (getUnlockedDispositionsForRoster(r, c[i].baseline) as any)[0]); const layout = (['A', 'B', 'C'] as const)[seed % 3];
  void listBattlefieldMaps; const map = getMap(disp[0], disp[1], layout);
  const g = new Game({ board: new Board(map), armies: { A: buildArmy('A', rosters[0]), B: buildArmy('B', rosters[1]) }, rng, attacker: rng() < 0.5 ? 'A' : 'B', first: rng() < 0.5 ? 'A' : 'B', missionIds: { A: getPrimaryMissionForPairing(disp[0], disp[1])!.id, B: getPrimaryMissionForPairing(disp[1], disp[0])!.id }, style: { A: { aggro: rng(), careful: rng(), greedy: rng() }, B: { aggro: rng(), careful: rng(), greedy: rng() } }, bonusCp: { A: false, B: false }, hooks });
  return { g, names: `${c[0].id} vs ${c[1].id} ${map.id}` };
}
import { getBattlefieldMap } from '../../src/core/battlefield-map.ts';
const getMap = (a: any, b: any, l: any) => getBattlefieldMap(a, b, l)!;
