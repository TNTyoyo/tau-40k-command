/** 25 張主要任務與 18 張次要任務的計分裁判，以及 AI 會不會去做動作。條文取自 App 的任務資料。 */
import { BOARD_H, BOARD_W, type Pt } from '../../src/core/battlefield-map.ts';
import { SECONDARY_OBJECTIVE_CATALOG } from '../../src/data/battle-presets.ts';
import type { Model, Side, Unit } from './army.ts';
import type { Game } from './game.ts';

export interface Score { side: Side; kind: 'primary' | 'secondary'; vp: number; raw: number; why: string; card?: string; round: number; turnOf: Side; at: 'command' | 'end' | 'final' }
interface Kill { side: Side; unit: Unit; by: Unit | null; turn: number; obj: number[]; area: number[]; start: number }
export const cardKey = (name: string) => name.match(/\(([^)]+)\)$/)?.[1] ?? name;
const other = (s: Side): Side => (s === 'A' ? 'B' : 'A');
const live = (u: Unit) => u.models.filter((m) => m.alive);
const on = (u: Unit) => !u.reserve && u.models.some((m) => m.alive);
export const R1_REDRAW = ['Forward Position', 'Behind Enemy Lines'];

export class Missions {
  g: Game; id: Record<Side, string>; scores: Score[] = []; recent: Score[] = []; kills: Kill[] = [];
  hand: Record<Side, string[]> = { A: [], B: [] }; used: Record<Side, string[]> = { A: [], B: [] };
  charDeaths: Record<Side, { turn: number; w: number }[]> = { A: [], B: [] }; bigDeaths: Record<Side, number[]> = { A: [], B: [] };
  startControl = new Map<number, Side | null>(); marks: Record<Side, Set<number>> = { A: new Set(), B: new Set() }; relic: Record<Side, number[]> = { A: [], B: [] }; linkMarks: Record<Side, number> = { A: 0, B: 0 };
  condemned: Record<Side, Unit[]> = { A: [], B: [] }; surveil: Record<Side, boolean> = { A: false, B: false }; trapsNow: Record<Side, number[]> = { A: [], B: [] };
  acts: { side: Side; u: Unit; act: string; group: number; done?: boolean }[] = []; actionLog: { side: Side; act: string; ok: boolean; round: number }[] = [];
  beacon: Record<Side, Unit | null> = { A: null, B: null }; tempting: Record<Side, number> = { A: -1, B: -1 }; trust: Record<Side, Map<number, Unit>> = { A: new Map(), B: new Map() };
  constructor(g: Game, id: Record<Side, string>) { this.g = g; this.id = id; }
  total(s: Side) { return Math.min(45, this.sum(s, 'primary')) + Math.min(45, this.sum(s, 'secondary')) + 10; }
  sum(s: Side, k: 'primary' | 'secondary') { return this.scores.filter((x) => x.side === s && x.kind === k).reduce((n, x) => n + x.vp, 0); }
  snapshot() { return { A: [this.sum('A', 'primary'), this.sum('A', 'secondary')], B: [this.sum('B', 'primary'), this.sum('B', 'secondary')] }; }
  add(side: Side, kind: 'primary' | 'secondary', raw: number, why: string, at: Score['at'], card?: string) {
    if (raw <= 0) return; const inRound = this.scores.filter((x) => x.side === side && x.kind === kind && x.round === this.g.round && x.at !== 'final').reduce((n, x) => n + x.vp, 0);
    const vp = Math.max(0, Math.min(raw, at === 'final' ? 99 : 15 - inRound, 45 - this.sum(side, kind))); const s: Score = { side, kind, vp, raw, why, card, round: this.g.round, turnOf: this.g.active, at }; this.scores.push(s); this.recent.push(s); this.g.ev('vp', side, kind, vp, why);
  }
  drain() { const r = this.recent; this.recent = []; return r; }
  onKill(t: Unit, by: Unit | null) { this.kills.push({ side: t.side, unit: t, by, turn: this.g.turn, obj: t.onObjAtStart, area: t.inAreaAtStart, start: t.start }); }
  killsOf(s: Side, turn = this.g.turn) { return this.kills.filter((k) => k.side === other(s) && k.turn === turn); }
  private objs() { return this.g.board.map.objectives; }
  home(s: Side) { return this.g.homeOf(s).group; }
  held(s: Side) { return this.objs().filter((o) => this.g.control.get(o.group) === s).map((o) => o.group); }
  away(s: Side) { return this.held(s).filter((x) => x !== this.home(s)); }
  central() { return this.g.objOf('central').map((o) => o.group); }
  expansion() { return this.g.objOf('expansion').map((o) => o.group); }
  private terr(group: number, s: Side) { const o = this.objs().find((q) => q.group === group); if (o) return this.g.inTerritory(o.x, o.y, s); const p = this.g.board.groups.find((q) => q.id === group)!.polys[0]; return this.g.inTerritory(p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length, s); }
  only(s: Side, group: number) { const has = (x: Side) => this.g.of(x).some((u) => live(u).some((m) => this.g.board.touching(m.x, m.y, m.r, group))); return has(s) && !has(other(s)); }

  startTurn(s: Side) {
    this.startControl = new Map(this.g.control); this.surveil[s] = false; this.trapsNow[s] = []; const foe = other(s);
    if (this.id[s] === 'punishment') this.condemned[s] = this.g.of(foe).filter((u) => u.onObjAtStart.length || this.kills.some((k) => k.by === u && k.turn === this.g.turn - 1)).sort((a, b) => live(a).length - live(b).length).slice(0, 3);
    if (this.g.round === 1 && ['locate-and-deny', 'extract-relic'].includes(this.id[s]) && !this.relic[s].length) this.relic[s] = this.g.board.groups.map((q) => q.id).filter((q) => q !== this.home(s) && !this.terr(q, s)).concat(this.central()).filter((q, i, a) => a.indexOf(q) === i).slice(-5);
    if (this.hand[s].some((c) => cardKey(c) === 'Burden of Trust')) this.pickTrust(s);
  }
  private pickTrust(s: Side) { for (const o of this.objs()) { const u = this.g.of(s).find((q) => this.g.onObj(q, o.group)); if (u) this.trust[s].set(o.group, u); } }
  async draw(s: Side) {
    const fixed = this.g.hooks.wantFixed?.[s]; if (fixed) { this.hand[s] = fixed; return; }
    if (this.g.hooks.hand) this.hand[s] = await this.g.hooks.hand(s); else { const pool = SECONDARY_OBJECTIVE_CATALOG.map((c) => c.name).filter((n) => !this.hand[s].includes(n) && !this.used[s].includes(n) && !(this.g.round === 1 && [...R1_REDRAW, 'Defend Stronghold'].includes(cardKey(n)))); for (let i = 0; i < 2 && pool.length; i++) this.hand[s].push(...pool.splice(Math.floor(this.g.rng() * pool.length), 1)); }
    const has = (k: string) => this.hand[s].some((c) => cardKey(c) === k);
    if (has('Beacon') && !this.beacon[s]) this.beacon[s] = [...this.g.of(s)].sort((a, b) => a.points - b.points).find((u) => u.foot) ?? this.g.of(s)[0] ?? null;
    if (has('A Tempting Target') && this.tempting[s] < 0) { const c = this.objs().filter((o) => o.kind === 'central' || o.kind === 'expansion'); this.tempting[s] = (c.find((o) => this.g.control.get(o.group) === other(s)) ?? c[Math.floor(this.g.rng() * c.length)]).group; }
    if (has('Burden of Trust')) this.pickTrust(s); this.g.ev('hand', s, this.hand[s]);
  }

  // ---------- AI 目標 ----------
  wants(s: Side) {
    const objs = new Map<number, number>(); const places: Pt[] = []; const bump = (g: number, v: number) => objs.set(g, (objs.get(g) ?? 0) + v); const keys = this.hand[s].map(cardKey); const id = this.id[s]; const foe = other(s);
    if (keys.includes('A Tempting Target')) bump(this.tempting[s], 2.5); if (keys.includes('Forward Position')) { bump(this.home(foe), 2); this.expansion().forEach((g) => bump(g, 1)); } if (keys.includes("Secure No Man's Land")) [...this.central(), ...this.expansion()].forEach((g) => bump(g, 1));
    if (['outmanoeuvre', 'inescapable-dominion', 'punishment', 'vital-link', 'vanguard-operation', 'meatgrinder'].includes(id) && this.g.round >= 3) bump(this.home(foe), 2.5); if (['immovable-object', 'vital-link', 'search-and-scour', 'locate-and-deny', 'extract-relic', 'gather-intel', 'unstoppable-force', 'delaying-action'].includes(id)) this.central().forEach((g) => bump(g, 1.5));
    const z = this.g.zone(foe); const zx = z.reduce((n, p) => n + p[0], 0) / z.length, zy = z.reduce((n, p) => n + p[1], 0) / z.length;
    if (keys.includes('Behind Enemy Lines')) places.push([zx, zy]); if (keys.includes('Outflank')) places.push([zx < 22 ? 3 : 41, 30], [zx < 22 ? 41 : 3, 32]); if (keys.includes('Centre Ground')) places.push([22, 30]);
    if (keys.includes('Engage on All Fronts') || id === 'reconnaissance-sweep') for (const [x, y] of [[11, 15], [33, 15], [11, 45], [33, 45]] as Pt[]) if (!this.g.of(s).some((u) => this.quad(u) === (x < 22 ? 0 : 1) + (y < 30 ? 0 : 2))) places.push([x, y]);
    if (id === 'vanguard-operation') { const a = this.g.board.groups.filter((q) => this.terr(q.id, foe)).map((q) => q.polys[0]); const p = a[Math.floor(this.g.rng() * a.length)]; places.push([p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length]); }
    return { objs, places: places.slice(0, 3) };
  }

  // ---------- 動作 ----------
  async maybeAct(s: Side, u: Unit) {
    const g = this.g; if (!on(u) || u.shocked || u.mode === 'advance' || u.mode === 'fallback' || u.action || g.engaged(u) || !u.comps.some((c) => c.oc > 0) || u.comps.some((c) => c.kws.has('AIRCRAFT'))) return;
    const gun = g.gunPower(u); const id = this.id[s]; const foe = other(s); const here = g.board.groups.map((q) => q.id).filter((q) => g.onObj(u, q)); const objHere = here.filter((q) => q !== this.home(s) && this.objs().some((o) => o.group === q)); const keys = this.hand[s].map(cardKey); const busy = (act: string, group?: number) => this.acts.some((a) => a.side === s && a.act === act && (group === undefined || a.group === group));
    const start = async (act: string, group: number, now = false) => { u.action = 'busy'; const rec = { side: s, u, act, group, done: now }; this.acts.push(rec); g.ev('action', u.id, act); if (now) { this.complete(rec); } await g.hooks.on?.('action', { u, act }); return true; };
    const cheap = gun < 9 || g.bladePower(u) > gun; if (!cheap && !(id === 'triangulation' || id === 'gather-intel')) return;
    const mineAt = (q: number) => g.control.get(q) === s;
    const centre = objHere.find((q) => this.central().includes(q)); const free = objHere.find((q) => mineAt(q));
    if (id === 'death-trap') { const t = here.find((q) => (objHere.includes(q) || !this.terr(q, s)) && !this.marks[s].has(q)); if (t !== undefined && this.trapsNow[s].length < 3) return start('設陷阱', t, true); }
    if (id === 'smoke-and-mirrors' && free !== undefined && !this.marks[s].has(free) && !busy('部署誘餌', free)) return start('部署誘餌', free);
    if (['locate-and-deny', 'extract-relic'].includes(id) && centre !== undefined && mineAt(centre) && !busy('感測掃描') && this.relic[s].length > 1) return start('感測掃描', centre);
    if (id === 'triangulation' && g.round >= 2 && free !== undefined && !this.marks[s].has(free) && !busy('三角定位')) return start('三角定位', free);
    if (id === 'surveil-the-foe' && !busy('監控敵軍')) { const t = g.foes(u).find((f) => live(u).some((m) => live(f).some((q) => Math.hypot(q.x - m.x, q.y - m.y) - q.r - m.r <= 18) && g.sight(m, u, f).vis)); if (t) return start('監控敵軍', -1, true); }
    if (id === 'gather-intel' && g.round >= 2 && free !== undefined && !this.marks[s].has(free) && !busy('擷取情報', free)) return start('擷取情報', free);
    if (id === 'secure-asset' && free !== undefined && !busy('確保資產')) return start('確保資產', free);
    if (id === 'vital-link' && centre !== undefined && mineAt(centre) && !busy('維持控制')) return start('維持控制', centre);
    if (id === 'vanguard-operation' && !busy('先鋒行動')) { const t = here.find((q) => this.terr(q, foe) && this.only(s, q)); if (t !== undefined) return start('先鋒行動', t); }
    if (id === 'sabotage' && free !== undefined && !busy('破壞', free)) return start('破壞', free);
    if (keys.includes('Cleanse') && free !== undefined && !busy('肅清', free)) return start('肅清', free);
    if (keys.includes('Plunder') && !busy('劫掠')) { const t = here.find((q) => !this.terr(q, s)); if (t !== undefined) return start('劫掠', t, true); }
  }
  private complete(a: { side: Side; u: Unit; act: string; group: number }) { const { side: s, act, group } = a; this.actionLog.push({ side: s, act, ok: true, round: this.g.round }); if (['設陷阱', '部署誘餌', '三角定位', '擷取情報'].includes(act)) this.marks[s].add(group); if (act === '設陷阱') this.trapsNow[s].push(group); if (act === '監控敵軍') this.surveil[s] = true; if (act === '維持控制') this.linkMarks[s]++; if (act === '感測掃描') this.relic[s].splice(Math.floor(this.g.rng() * this.relic[s].length), 1); }
  private finishActs(s: Side) { for (const a of this.acts) if (a.side === s && !a.done) { a.done = true; const ok = on(a.u) && !a.u.shocked && (a.act === '先鋒行動' ? this.only(s, a.group) : this.g.control.get(a.group) === s); if (ok) this.complete(a); else { this.actionLog.push({ side: s, act: a.act, ok: false, round: this.g.round }); (a as any).fail = true; } } const done = this.acts.filter((a) => a.side === s && !(a as any).fail); this.acts = this.acts.filter((a) => a.side !== s); return done; }

  // ---------- 主要任務 ----------
  endCommand(s: Side) { if (this.g.round >= 2 && this.g.round <= 4) this.holdScore(s, 'command'); }
  /** 「指揮階段結束（第 5 輪改回合結束）」的據點分 */
  holdScore(s: Side, at: 'command' | 'end') {
    const away = this.away(s), held = this.held(s), foe = other(s); const more = held.length > this.held(foe).length; const p = (vp: number, why: string) => this.add(s, 'primary', vp, why, at); const one = (vp: number) => away.length && p(vp, '控制 1+ 非本陣據點');
    switch (this.id[s]) {
      case 'battlefield-dominance': p(held.length * 3 + (held.includes(this.home(s)) ? away.length * 2 : 0), '每個據點'); break;
      case 'immovable-object': p(away.length * 5, '每個非本陣據點'); break;
      case 'determined-acquisition': p(away.reduce((n, q) => n + 3 + (this.terr(q, foe) ? 3 : 0), 0), '每個據點'); break;
      case 'purge-and-secure': case 'unstoppable-force': case 'search-and-scour': p(away.length * 4, '每個非本陣據點'); break;
      case 'inescapable-dominion': if (held.length >= 2) p(5, '2+ 據點'); if (more) p(4, '據點較多'); break;
      case 'punishment': one(4); if (more) p(5, '據點較多'); break; case 'consecrate': one(4); if (more) p(4, '據點較多'); break; case 'destroyers-wrath': one(4); if (more) p(6, '據點較多'); break; case 'surveil-the-foe': one(4); if (more) p(4, '據點較多'); break;
      case 'outmanoeuvre': p(away.length * (this.g.round >= 4 ? 6 : 5), '每個非本陣據點'); break; case 'reconnaissance-sweep': one(3); break;
      case 'secure-asset': one(4); if (held.length >= 3) p(4, '3+ 據點'); break; case 'vital-link': one(4); if (away.some((q) => this.central().includes(q))) p(4, '含中央據點'); break;
      default: one(4);
    }
  }
  quad(u: Unit): number { const l = live(u); const q = new Set(l.map((m) => (m.x - m.r >= BOARD_W / 2 ? 1 : m.x + m.r <= BOARD_W / 2 ? 0 : 9) + (m.y - m.r >= BOARD_H / 2 ? 2 : m.y + m.r <= BOARD_H / 2 ? 0 : 9))); return q.size === 1 && l.every((m) => Math.hypot(m.x - 22, m.y - 30) - m.r > 6) ? [...q][0] : -1; }
  private quads(s: Side) { return new Set(this.g.of(s).filter((u) => !u.shocked).map((u) => this.quad(u)).filter((q) => q >= 0 && q < 4)).size; }
  endTurn(s: Side) {
    const g = this.g, id = this.id[s], foe = other(s), R = g.round; const p = (vp: number, why: string) => this.add(s, 'primary', vp, why, 'end'); const kills = this.killsOf(s); const done = this.finishActs(s); const did = (a: string) => done.filter((x) => x.act === a); const away = this.away(s), cen = this.central(); const holdC = away.filter((q) => cen.includes(q)).length;
    const fresh = away.filter((q) => this.startControl.get(q) !== s).length; const lastFoe = this.killsOf(foe, g.turn - 1).length;
    if (R === 5) this.holdScore(s, 'end');
    switch (id) {
      case 'battlefield-dominance': if (R <= 2 && this.held(s).length > this.held(foe).length) p(2, '據點較多'); break;
      case 'immovable-object': if (holdC) p(3, '控制中央據點'); break; case 'determined-acquisition': if (fresh) p(2, '控制新據點'); break;
      case 'purge-and-secure': if (kills.some((k) => k.obj.length || (k.by && g.onObjAny(k.by)))) p(3, '據點擊殺'); if (R >= 2 && fresh) p(3, '奪取新據點'); break;
      case 'inescapable-dominion': if (this.held(s).length >= 3) p(4, '3+ 據點'); break;
      case 'unstoppable-force': if (kills.length) p(3, '本回合有擊殺'); if (R >= 2 && fresh) p(3, '奪取新據點'); break;
      case 'meatgrinder': if (kills.length) p(3, '本回合有擊殺'); if (R >= 2 && kills.length > lastFoe) p(5, '擊殺較多'); if (R >= 2 && away.includes(this.home(foe))) p(5, '控制對手本陣'); break;
      case 'punishment': if (this.condemned[s].some((u) => !on(u))) p(5, '定罪單位離場'); break;
      case 'consecrate': for (const k of kills) if (k.by && on(k.by)) for (const o of this.objs()) if (o.group !== this.home(s) && g.onObj(k.by, o.group)) this.marks[s].add(o.group); if (this.marks[s].size) p(this.marks[s].size >= 3 ? 6 : 3, '祝聖據點'); break;
      case 'destroyers-wrath': if (kills.length) p(3, '本回合有擊殺'); if (R >= 2 && kills.length > lastFoe) p(4, '擊殺較多'); break;
      case 'death-trap': p(this.trapsNow[s].reduce((n, q) => n + 2 + (this.objs().some((o) => o.group === q) ? 3 : 0), 0), '設置陷阱'); if (kills.some((k) => k.area.some((q) => this.marks[s].has(q)))) p(3, '陷阱內擊殺'); break;
      case 'delaying-action': p(kills.length * 2, '每支擊殺'); if (R >= 2 && holdC && away.some((q) => this.expansion().includes(q))) p(3, '中央＋擴張'); break;
      case 'outmanoeuvre': if (away.includes(this.home(foe))) p(10, '控制對手本陣'); if (R === 1) p(away.length * 4, '每個非本陣據點'); break;
      case 'smoke-and-mirrors': p([...this.marks[s]].reduce((n, q) => n + 2 + (this.terr(q, foe) ? 2 : 0), 0), '誘餌標記'); break;
      case 'locate-and-deny': case 'extract-relic': if (id === 'extract-relic') p(did('感測掃描').length * 4, '完成感測掃描'); if (kills.some((k) => k.obj.length)) p(id === 'extract-relic' ? 3 : 4, '據點擊殺'); if (this.relic[s].length === 1 && this.only(s, this.relic[s][0])) p(4, '獨佔最後標記'); break;
      case 'reconnaissance-sweep': { const q = this.quads(s); if (q >= 3) p(q === 4 ? 6 : 3, `${q} 個象限`); p(kills.length, '每支擊殺'); break; }
      case 'triangulation': if (R >= 2) p([0, 3, 6, 10][Math.min(3, this.marks[s].size)], '定位據點'); break;
      case 'surveil-the-foe': if (this.surveil[s]) p(4, '監控敵軍'); for (const q of [...this.marks[foe]]) if (g.of(s).some((u) => g.onObj(u, q))) this.marks[foe].delete(q); if (R >= 2 && !this.marks[foe].size) p(5, '無敵方標記'); break;
      case 'gather-intel': if (R === 1 && holdC) p(6, '控制中央據點'); p(did('擷取情報').length * 7, '擷取情報'); break;
      case 'search-and-scour': if (holdC) p(3, '控制中央據點'); if (kills.some((k) => k.area.length)) p(2, '地形內擊殺'); break;
      case 'secure-asset': p(did('確保資產').length * 4, '確保資產'); if (kills.some((k) => k.obj.some((q) => cen.includes(q)))) p(2, '中央據點擊殺'); break;
      case 'vital-link': if (holdC) p(2 + this.linkMarks[s], '控制中央據點'); break; case 'vanguard-operation': p(did('先鋒行動').length * 4, '先鋒行動'); if (kills.length) p(2, '本回合有擊殺'); break;
      case 'sabotage': p(did('破壞').reduce((n, a) => n + 3 + (this.terr(a.group, foe) ? 2 : 0), 0), '破壞'); break;
    }
    this.secondaries(s, true, done); this.secondaries(foe, false, []);
  }
  endGame() {
    for (const s of ['A', 'B'] as const) { const foe = other(s), id = this.id[s], away = this.away(s); const p = (vp: number, why: string) => this.add(s, 'primary', vp, why, 'final'); const eh = away.includes(this.home(foe)); const m = this.marks[s];
      if (id === 'inescapable-dominion' && eh) p(5, '控制對手本陣'); if (id === 'punishment' && eh) p(8, '控制對手本陣'); if (['vital-link', 'vanguard-operation'].includes(id) && eh) p(10, '控制對手本陣'); if (id === 'unstoppable-force' && away.some((q) => this.central().includes(q))) p(5, '控制中央據點'); if (id === 'consecrate' && m.has(this.home(foe))) p(5, '祝聖對手本陣'); if (id === 'smoke-and-mirrors' && m.size >= 4) p(10, '4+ 誘餌'); if (['locate-and-deny', 'extract-relic'].includes(id) && this.relic[s].length === 1 && this.only(s, this.relic[s][0])) p(5, '獨佔最後標記'); if (id === 'triangulation' && this.held(s).length >= 4) p(10, '4+ 據點'); if (id === 'gather-intel') { if (m.size >= 3) p(5, '3+ 標記'); if (m.has(this.home(foe))) p(5, '敵方本陣標記'); } if (id === 'search-and-scour' && !this.g.of(foe).some((u) => live(u).every((q) => this.g.inTerritory(q.x, q.y, s)))) p(5, '領地內沒有敵軍'); }
  }

  // ---------- 次要任務 ----------
  secondaries(s: Side, mine: boolean, done: { act: string; group: number }[]) { const fixed = !!this.g.hooks.wantFixed?.[s]; for (const c of [...this.hand[s]]) { const vp = this.judge(s, cardKey(c), mine, fixed, done); if (vp <= 0) continue; this.add(s, 'secondary', vp, c, 'end', c); if (!fixed) { this.hand[s] = this.hand[s].filter((x) => x !== c); this.used[s].push(c); } } }
  judge(s: Side, k: string, mine: boolean, fixed: boolean, done: { act: string; group: number }[]): number {
    const g = this.g, foe = other(s), kills = this.killsOf(s), n = kills.length; const us = g.of(s).filter((u) => !u.shocked && !u.comps.some((c) => c.kws.has('AIRCRAFT'))); const every = (u: Unit, f: (m: Model) => boolean) => live(u).every(f); const noMan = (u: Unit) => every(u, (m) => !g.inZone(m, 'A') && !g.inZone(m, 'B')); const away = this.away(s); const now = g.turn;
    switch (k) {
      case 'No Prisoners': return Math.min(5, n * 2); case 'Overwhelming Force': return Math.min(5, kills.filter((q) => q.obj.length).length * 3);
      case 'Plunder': return mine && done.some((d) => d.act === '劫掠') ? 5 : 0; case 'Display of Might': { const a = us.filter(noMan).length, b = g.of(foe).filter((u) => !u.shocked && noMan(u)).length; return a > b ? (mine ? 2 : 5) : 0; }
      case 'Outflank': { if (!mine) return 0; const at = (f: (m: Model) => boolean) => us.filter((u) => every(u, f)); const outs = (l: Unit[]) => l.some((u) => every(u, (m) => !g.inTerritory(m.x, m.y, s))); const W = at((m) => m.x + m.r <= 6), E = at((m) => BOARD_W - m.x + m.r <= 6), N = at((m) => m.y + m.r <= 6), S = at((m) => BOARD_H - m.y + m.r <= 6); if ((W.length && E.length && outs([...W, ...E])) || (N.length && S.length && outs([...N, ...S]))) return 5; return outs([...W, ...E, ...N, ...S]) ? 3 : 0; }
      case 'Beacon': { const b = this.beacon[s]; if (mine || !b || !on(b)) return 0; if (every(b, (m) => !g.inTerritory(m.x, m.y, s))) return 5; return every(b, (m) => !g.inZone(m, s)) ? 3 : 0; }
      case 'Cleanse': { const c = done.filter((d) => d.act === '肅清').length; return !mine ? 0 : c >= 2 ? 5 : c ? 2 : 0; } case 'A Grievous Blow': { const c = kills.filter((q) => q.start >= 13).length; return !c ? 0 : fixed ? (c > 1 ? 5 : 4) : 5; }
      case 'Defend Stronghold': return mine || g.round < 2 || g.control.get(this.home(s)) !== s ? 0 : g.of(foe).some((u) => live(u).some((m) => g.inZone(m, s))) ? 3 : 5; case 'Engage on All Fronts': { const q = mine ? this.quads(s) : 0; return q < 3 ? 0 : fixed ? (q === 4 ? 4 : 2) : q === 4 ? 5 : 3; }
      case "Secure No Man's Land": return mine && away.filter((q) => q !== this.home(foe)).length >= 2 ? 5 : 0; case 'Forward Position': { const e = this.expansion(); return mine && (away.includes(this.home(foe)) || (e.length > 0 && e.every((q) => away.includes(q)))) ? 5 : 0; }
      case 'Centre Ground': { if (!mine) return 0; const d = (u: Unit) => Math.min(...live(u).map((m) => Math.hypot(m.x - 22, m.y - 30) - m.r)); if (!us.some((u) => d(u) <= 3)) return 0; const e = Math.min(99, ...g.of(foe).map(d)); return e > 6 ? 5 : e > 3 ? 3 : 0; }
      case 'Assassination': { const c = this.charDeaths[foe].filter((q) => q.turn === now); return fixed ? c.reduce((z, q) => z + (q.w >= 4 ? 4 : 3), 0) : c.length ? 5 : 0; } case 'A Tempting Target': return mine && away.includes(this.tempting[s]) ? 5 : 0;
      case 'Behind Enemy Lines': { const c = mine ? us.filter((u) => every(u, (m) => g.inZone(m, foe))).length : 0; return c >= 2 ? 5 : c ? 3 : 0; } case 'Bring It Down': { const c = this.bigDeaths[foe].filter((q) => q === now).length; return !c ? 0 : fixed ? (c > 1 ? 5 : 4) : 5; }
      case 'Burden of Trust': return mine ? 0 : Math.min(5, [...this.trust[s]].filter(([o, u]) => on(u) && g.onObj(u, o) && g.control.get(o) === s).length * 2);
    } return 0;
  }
}
