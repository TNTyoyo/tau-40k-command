/** 把 App 的軍表換成桌上的模型：數值、武器、底盤都取自專案資料。 */
import { evaluateRoster } from '../../src/core/builder-engine.ts';
import { getFactionConfig } from '../../src/core/faction-registry.ts';
import { getUnitAllKeywords } from '../../src/core/formation-engine.ts';
import { resolveUnitLoadout } from '../../src/core/wargear-engine.ts';
import { buildLiveUnitsFromRoster } from '../../src/core/battle-engine.ts';
import type { ArmyRoster } from '../../src/types/schema.ts';

export type Side = 'A' | 'B';
export interface Weapon {
  id: string; nameZh: string; base: string; range: number; a: string; skill: number; s: number; ap: number; d: string; kw: string[]; count: number; used: boolean;
}
export interface Comp {
  inst: string; nameZh: string; max: number; wpm: number; t: number; sv: number; inv: number; ld: number; oc: number; m: number;
  kws: Set<string>; character: boolean; warlord: boolean; fnp: number; demise: string; damaged: number; guns: Weapon[]; blades: Weapon[]; points: number; lead: boolean;
}
export interface Model { id: number; c: number; x: number; y: number; r: number; hp: number; alive: boolean; moved: number }
export interface Unit {
  id: number; side: Side; name: string; comps: Comp[]; models: Model[]; start: number; points: number;
  foot: boolean; big: boolean; fly: boolean; walker: boolean; deepStrike: boolean; infiltrate: boolean; scouts: number; stealth: boolean; lone: number; firstStrike: boolean;
  reserve: boolean; arrived: number; shocked: boolean; mode: '' | 'stay' | 'move' | 'advance' | 'fallback'; charged: boolean; shot: number; fought: boolean; action: string; actionAt: number;
  onObjAtStart: number[]; inAreaAtStart: number[]; diedTurn: number; diedR: number; killsThisTurn: number; stratPhase: string; smoke: boolean; movedMax: number;
}

const num = (v: unknown) => parseInt(String(v ?? '').replace(/[^\d-]/, ''), 10) || 0;
/** 底盤半徑（吋）。橢圓底取長短邊平均的圓，車體沒有底盤時用常見車體大小估算。 */
export function baseRadius(raw: string, big: boolean, w: number): number {
  const m = String(raw ?? '').match(/(\d+(?:\.\d+)?)\s*(?:mm)?\s*(?:x\s*(\d+(?:\.\d+)?))?/i);
  if (m && num(m[1]) >= 20) { const a = parseFloat(m[1]); const b = m[2] ? parseFloat(m[2]) : a; return Math.min(3.2, (a + b) / 4 / 25.4); }
  return big ? (w >= 16 ? 2.4 : w >= 10 ? 2 : 1.6) : 0.63;
}

let modelId = 0;
export function buildArmy(side: Side, roster: ArmyRoster): Unit[] {
  const cfg = getFactionConfig(roster.factionId); const live = buildLiveUnitsFromRoster(roster, cfg.baseline); const units: Unit[] = [];
  void evaluateRoster;
  const comp = new Map<string, { c: Comp; r: number; core: string[]; kws: Set<string> }>();
  for (const l of live) {
    const ru = roster.units.find((u) => u.instanceId === l.instanceId)!; const ds = cfg.baseline.units.find((u) => u.id === ru.unitId)!; const st = ds.stats as any;
    const lo = resolveUnitLoadout(ds, ru, roster.factionId); const kws = new Set([...getUnitAllKeywords(ds)].map((k) => k.toUpperCase())); lo.effectiveKeywords.forEach((k) => kws.add(k.toUpperCase()));
    const conv = (e: any, melee: boolean): Weapon => { const w = e.weapon; return {
      id: w.id, nameZh: w.nameZh ?? w.nameEn, base: String(w.nameEn).split(/ - | – /)[0], range: melee ? 0 : num(w.range), a: String(w.attacks), skill: num(w.skill), s: num(w.strength), ap: Math.abs(num(w.ap)), d: String(w.damage),
      kw: (w.keywords ?? []).map((k: string) => k.toUpperCase()), count: Math.max(1, e.equippedCount), used: false }; };
    const core = ds.abilities.map((a) => a.nameEn); const find = (re: RegExp) => core.map((n) => n.match(re)).find(Boolean);
    const wpm = l.woundsPerModel; const big = kws.has('VEHICLE') || kws.has('MONSTER');
    comp.set(l.instanceId, { kws, core, r: baseRadius(st.baseSize, big, wpm), c: {
      inst: l.instanceId, nameZh: l.nameZh, max: l.maxModels, wpm, t: num(st.t), sv: num(st.sv) || 7, inv: num(lo.effectiveInvuln ?? st.invuln) || 7, ld: num(st.ld) || 7, oc: num(st.oc), m: num(lo.effectiveMove ?? st.m),
      kws, character: kws.has('CHARACTER') || l.role === 'Character' || l.role === 'Epic Hero', warlord: l.isWarlord, fnp: num(find(/^Feel No Pain (\d)\+/)?.[1]) || 7, demise: find(/^Deadly Demise ([\dD+]+)/)?.[1] ?? '', damaged: num(find(/^Damaged (\d+)/)?.[1]),
      guns: lo.rangedWeapons.map((e) => conv(e, false)), blades: lo.meleeWeapons.map((e) => conv(e, true)), points: l.points, lead: !!l.attachedToInstanceId } });
  }
  for (const l of live) {
    if (l.attachedToInstanceId && live.some((x) => x.instanceId === l.attachedToInstanceId)) continue;
    const ids = [l.instanceId, ...live.filter((x) => x.attachedToInstanceId === l.instanceId).map((x) => x.instanceId)]; const cs = ids.map((i) => comp.get(i)!);
    const all = (re: RegExp) => cs.every((c) => c.core.some((n) => re.test(n))); const body = cs[0];
    const has = (k: string) => cs.every((c) => c.kws.has(k)); const foot = cs.every((c) => ['INFANTRY', 'BEASTS', 'SWARM', 'MOBILE', 'BEAST'].some((k) => c.kws.has(k)));
    const models: Model[] = cs.flatMap((c, i) => Array.from({ length: c.c.max }, () => ({ id: ++modelId, c: i, x: -9, y: -9, r: Math.round(c.r * 100) / 100, hp: c.c.wpm, alive: true, moved: 0 })));
    units.push({
      id: units.length + (side === 'A' ? 100 : 200), side, name: cs.length > 1 ? `${body.c.nameZh}＋${cs.slice(1).map((c) => c.c.nameZh).join('＋')}` : body.c.nameZh, comps: cs.map((c) => c.c), models, start: models.length, points: cs.reduce((n, c) => n + c.c.points, 0),
      foot, big: body.kws.has('VEHICLE') || body.kws.has('MONSTER'), fly: has('FLY'), walker: body.kws.has('WALKER'), deepStrike: all(/^Deep Strike/), infiltrate: all(/^Infiltrators/), scouts: all(/^Scouts/) ? Math.min(...cs.map((c) => num(c.core.map((n) => n.match(/^Scouts (\d+)/)).find(Boolean)?.[1]))) : 0,
      stealth: all(/^Stealth$/), lone: cs.length === 1 && all(/^Lone Operative/) ? num(body.core.map((n) => n.match(/^Lone Operative (\d+)/)).find(Boolean)?.[1]) || 12 : 0, firstStrike: all(/^Fights First/),
      reserve: false, arrived: 0, shocked: false, mode: '', charged: false, shot: -9, fought: false, action: '', actionAt: -1, onObjAtStart: [], inAreaAtStart: [], diedTurn: -1, diedR: 0, killsThisTurn: 0, stratPhase: '', smoke: false, movedMax: 0,
    });
  }
  return units;
}
