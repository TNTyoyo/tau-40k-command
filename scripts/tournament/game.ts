/** 一局完整的 5 回合對戰：每個模型都有底盤位置，移動、視線、攻擊依第 11 版核心規則處理。 */
import { BOARD_H, BOARD_W, insidePoly, type MapObjective, type Pt } from '../../src/core/battlefield-map.ts';
import { Board, GW, N, STEP, cellOf, cx, cy, flood, polyDist, type MoveClass } from './board.ts';
import type { Comp, Model, Side, Unit, Weapon } from './army.ts';
import { Missions } from './missions.ts';

export type Phase = 'command' | 'movement' | 'shooting' | 'charge' | 'fight' | 'end';
export interface AttackResult { att: Unit; attComp: Comp; w: Weapon; def: Unit; melee: boolean; models: number; attacks: number; hits: number; wounds: number; unsaved: number; dmg: number[]; net: number[]; mortal: number; lost: number; killed: boolean; byComp: Record<string, number>; cover: boolean; half: boolean; charged: boolean; still: boolean }
export interface Style { aggro: number; careful: number; greedy: number }
export interface Hooks { on?(stage: string, data?: any): Promise<void> | void; hand?(side: Side): Promise<string[]>; wantFixed?: Record<Side, string[] | null> }
export type Ev = [string, ...any[]];

export const alive = (u: Unit) => u.models.some((m) => m.alive);
export const onBoard = (u: Unit) => !u.reserve && alive(u);
export const live = (u: Unit) => u.models.filter((m) => m.alive);
export const woundsLeft = (u: Unit) => live(u).reduce((n, m) => n + m.hp, 0);
export const other = (s: Side): Side => (s === 'A' ? 'B' : 'A');
export const edge = (a: { x: number; y: number; r: number }, b: { x: number; y: number; r: number }) => Math.max(0, Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r);
export const gap = (a: Unit, b: Unit) => { let d = 1e9; for (const m of a.models) if (m.alive) for (const n of b.models) if (n.alive) d = Math.min(d, edge(m, n)); return d; };
const ENGAGE = 2;
const EPS = 0.02;

export class Game {
  board: Board; units: Unit[]; rng: () => number; hooks: Hooks; style: Record<Side, Style>; missions: Missions;
  round = 0; turn = 0; active: Side = 'A'; attacker: Side; first: Side; phase: Phase = 'command';
  cp: Record<Side, number> = { A: 0, B: 0 }; control = new Map<number, Side | null>();
  log: Ev[] = []; violations: string[] = []; checks = 0; stratUsed = new Set<string>(); spent: { side: Side; id: string; cp: number; unit?: string; round: number; phase: Phase }[] = [];
  bonusCp: Record<Side, boolean>; insaneUsed: Record<Side, boolean> = { A: false, B: false };
  stats = { shots: 0, charges: 0, chargesMade: 0, moves: 0, advances: 0, fallbacks: 0, shocks: 0, coverShots: 0, hiddenSaved: 0, reserves: 0, coherencyLost: 0 };
  constructor(o: { board: Board; armies: Record<Side, Unit[]>; rng: () => number; attacker: Side; first: Side; missionIds: Record<Side, string>; style: Record<Side, Style>; bonusCp: Record<Side, boolean>; hooks?: Hooks }) {
    this.board = o.board; this.units = [...o.armies.A, ...o.armies.B]; this.rng = o.rng; this.attacker = o.attacker; this.first = o.first; this.style = o.style; this.hooks = o.hooks ?? {}; this.bonusCp = o.bonusCp;
    this.missions = new Missions(this, o.missionIds);
  }
  d6() { return 1 + Math.floor(this.rng() * 6); }
  roll(expr: string): number { let n = 0; for (const p of expr.toUpperCase().split('+')) { const m = p.match(/^(\d*)D(\d+)$/); if (m) for (let i = 0; i < (Number(m[1]) || 1); i++) n += 1 + Math.floor(this.rng() * Number(m[2])); else n += Number(p) || 0; } return n; }
  avg(expr: string): number { let n = 0; for (const p of expr.toUpperCase().split('+')) { const m = p.match(/^(\d*)D(\d+)$/); n += m ? (Number(m[1]) || 1) * (Number(m[2]) + 1) / 2 : Number(p) || 0; } return n; }
  of(s: Side) { return this.units.filter((u) => u.side === s && onBoard(u)); }
  foes(u: Unit) { return this.of(other(u.side)); }
  engagedWith(u: Unit) { return this.foes(u).filter((f) => gap(u, f) <= ENGAGE); }
  engaged(u: Unit) { return this.foes(u).some((f) => gap(u, f) <= ENGAGE); }
  center(u: Unit): Pt { const l = live(u); return [l.reduce((n, m) => n + m.x, 0) / l.length, l.reduce((n, m) => n + m.y, 0) / l.length]; }
  objOf(kind: MapObjective['kind']) { return this.board.map.objectives.filter((o) => o.kind === kind); }
  homeOf(s: Side) { return this.objOf(s === this.attacker ? 'home-attacker' : 'home-defender')[0]; }
  zone(s: Side): Pt[] { return s === this.attacker ? this.board.map.attackerZone : this.board.map.defenderZone; }
  inZone(m: Model, s: Side) { const z = this.zone(s); return insidePoly([m.x, m.y], z) && this.edgeInside(m, z); }
  private edgeInside(m: { x: number; y: number; r: number }, z: Pt[]) {
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; const p: Pt = [m.x + Math.cos(a) * (m.r - 0.03), m.y + Math.sin(a) * (m.r - 0.03)]; if (!insidePoly(p, z)) return false; } return true;
  }
  /** 是否在某方的「領地」（部署區那半邊） */
  inTerritory(x: number, y: number, s: Side) {
    const [[ax, ay], [bx, by]] = this.board.map.territoryLine; const f = (px: number, py: number) => (bx - ax) * (py - ay) - (by - ay) * (px - ax); const h = this.objOf('home-attacker')[0];
    const same = f(x, y) > 0 === f(h.x, h.y) > 0; return s === this.attacker ? same : !same;
  }
  coherent(ms: { x: number; y: number; r: number }[]) {
    if (ms.length < 2) return true;
    for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) if (edge(ms[i], ms[j]) > 9 + EPS) return false;
    const seen = new Set([0]); const st = [0]; while (st.length) { const i = st.pop()!; ms.forEach((m, j) => { if (!seen.has(j) && edge(ms[i], m) <= 2 + EPS) { seen.add(j); st.push(j); } }); }
    return seen.size === ms.length;
  }
  ev(...e: Ev) { this.log.push(e); }
  pos(u: Unit) { return live(u).map((m) => [m.id, Math.round(m.x * 100) / 100, Math.round(m.y * 100) / 100]); }

  // ---------- 擺放與移動 ----------
  /** 逐一替模型找合法位置。reach：每個模型可到達的格子與路程；沒有 reach 就是直接擺放。 */
  place(u: Unit, o: { score: (c: number, m: Model) => number; allow?: (x: number, y: number, m: Model) => boolean; reach?: Map<number, { dist: Float32Array; reach: number[] }>; mayEngage?: Unit[]; mustEngage?: Unit; budget?: number }): Map<number, [number, number]> | null {
    const ms = live(u); const out = new Map<number, [number, number]>(); const placed: { x: number; y: number; r: number }[] = [];
    const rest = this.units.filter((q) => q !== u && onBoard(q)).flatMap((q) => live(q).map((m) => ({ x: m.x, y: m.y, r: m.r, foe: q.side !== u.side, unit: q })));
    const order = [...ms].sort((a, b) => o.score(cellOf(a.x, a.y), a) - o.score(cellOf(b.x, b.y), b) || b.r - a.r);
    if (!o.reach) order.sort((a, b) => b.r - a.r);
    let anchor: { x: number; y: number } | null = null;
    for (const m of order) {
      const grid = this.board.endGrid(m.r, u.foot); const fl = o.reach?.get(m.id); const cells = fl ? fl.reach : ALL; const cand: [number, number][] = [];
      for (const c of cells) {
        if (!grid[c]) continue;
        const x = cx(c), y = cy(c); if (anchor && (Math.abs(x - anchor.x) > 12 + m.r || Math.abs(y - anchor.y) > 12 + m.r)) continue;
        if (o.allow && !o.allow(x, y, m)) continue;
        cand.push([o.score(c, m) + (anchor ? 0.12 * Math.hypot(x - anchor.x, y - anchor.y) : 0) + (fl ? fl.dist[c] * 0.001 : 0), c]);
      }
      if (fl && this.stayable(u, m, o)) cand.push([o.score(cellOf(m.x, m.y), m) + (anchor ? 0.12 * Math.hypot(m.x - anchor.x, m.y - anchor.y) : 0), -1]);
      cand.sort((a, b) => a[0] - b[0]); let ok = false;
      for (const [, c] of cand) {
        const p = c < 0 ? { x: m.x, y: m.y, r: m.r } : { x: cx(c), y: cy(c), r: m.r };
        if (placed.length) {
          let near = false, bad = false;
          for (const q of placed) { const d = Math.hypot(p.x - q.x, p.y - q.y) - p.r - q.r; if (d < 0) { bad = true; break; } if (d > 9) { bad = true; break; } if (d <= 2) near = true; }
          if (bad || !near) continue;
        }
        let bad = false;
        for (const q of rest) { const d = Math.hypot(p.x - q.x, p.y - q.y) - p.r - q.r; if (d < 0 || (q.foe && d <= ENGAGE + EPS && !o.mayEngage?.includes(q.unit))) { bad = true; break; } }
        if (bad) continue;
        if (o.mustEngage && !placed.length && !live(o.mustEngage).some((t) => edge(p, t) <= ENGAGE)) continue;
        placed.push(p); out.set(m.id, [p.x, p.y]); anchor ??= p; ok = true; break;
      }
      if (!ok) return null;
    }
    return out;
  }
  private stayable(u: Unit, m: Model, o: any) { return this.board.canEndAt(m.x, m.y, m.r, u.foot) && (!o.allow || o.allow(m.x, m.y, m)); }
  private floods(u: Unit, extra: number, cls: MoveClass, through: boolean, cap = 1e9) {
    const map = new Map<number, { dist: Float32Array; reach: number[] }>(); const foes = this.foes(u).flatMap((f) => live(f).map((m) => ({ ...m, big: f.big }))); const cache = new Map<string, Uint8Array>();
    for (const m of live(u)) {
      const k = m.r.toFixed(2); let block = cache.get(k);
      if (!block) { block = new Uint8Array(N); if (!through && cls !== 'sky') for (const f of foes) { if (u.big && !f.big) continue; const R = m.r + f.r - 0.05; for (let y = Math.ceil((f.y - R) / STEP); y * STEP <= f.y + R; y++) for (let x = Math.ceil((f.x - R) / STEP); x * STEP <= f.x + R; x++) if (x >= 0 && y >= 0 && x < GW && y * GW + x < N && Math.hypot(x * STEP - f.x, y * STEP - f.y) < R) block[y * GW + x] = 1; } cache.set(k, block); }
      const lim = Math.min(cap, u.comps[m.c].m + extra); const grid = this.board.pathGrid(m.r, cls); const src: [number, number][] = [];
      const gx = Math.floor(m.x / STEP), gy = Math.floor(m.y / STEP);
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = gx + a, y = gy + b; if (x < 0 || y < 0 || x >= GW || y * GW + x >= N) continue; const c = y * GW + x; if (grid[c] || cls === 'sky') src.push([c, Math.hypot(x * STEP - m.x, y * STEP - m.y)]); }
      map.set(m.id, flood(src, cls === 'sky' ? ONES : grid, lim, block));
    }
    return map;
  }
  clsOf(u: Unit): MoveClass { return u.foot || this.isTitan(u) ? 'foot' : 'heavy'; }
  isTitan(u: Unit) { return u.comps[0].wpm >= 18 && u.walker; }
  commit(u: Unit, to: Map<number, [number, number]>, kind: string, fl?: Map<number, { dist: Float32Array }>, limit?: number) {
    const from = this.pos(u); u.movedMax = 0;
    for (const m of live(u)) { const p = to.get(m.id)!; const d = fl ? (p[0] === m.x && p[1] === m.y ? 0 : fl.get(m.id)!.dist[cellOf(p[0], p[1])]) : 0; m.moved = d; u.movedMax = Math.max(u.movedMax, d); if (limit !== undefined && d > u.comps[m.c].m * (limit >= 100 ? 1 : 0) + (limit % 100) + EPS) this.bad(u, kind, `移動 ${d.toFixed(1)} 吋超過上限`); [m.x, m.y] = p; }
    this.ev(kind, u.id, from, this.pos(u), Math.round(u.movedMax * 10) / 10);
  }
  bad(u: Unit, kind: string, why: string) { this.violations.push(`R${this.round} ${kind} ${u.name}：${why}`); }
  /** 裁判：每次移動或擺放後獨立檢查（不沿用找位置時的判斷） */
  referee(u: Unit, kind: string, allowEngaged = false) {
    this.checks++; const ms = live(u);
    if (!this.coherent(ms)) this.bad(u, kind, '不符合隊形');
    for (const m of ms) {
      if (m.x < m.r - EPS || m.y < m.r - EPS || m.x > BOARD_W - m.r + EPS || m.y > BOARD_H - m.r + EPS) this.bad(u, kind, '超出桌邊');
      if (!this.board.canEndAt(m.x, m.y, m.r, u.foot)) this.bad(u, kind, '壓在地形牆面上');
      for (const q of this.units) if (onBoard(q)) for (const n of live(q)) if (n !== m && Math.hypot(n.x - m.x, n.y - m.y) < n.r + m.r - EPS) this.bad(u, kind, `和${q.name}底盤重疊`);
    }
    if (!allowEngaged && this.engaged(u)) this.bad(u, kind, '停在接戰範圍內');
  }
  /** 朝目標移動；找不到合法隊形就縮短距離再試 */
  tryMove(u: Unit, kind: string, score: (c: number) => number, extra: number, opt: { through?: boolean; near?: number } = {}): boolean {
    let cls = this.clsOf(u); let sub = 0;
    if (u.fly && !u.foot) { cls = 'sky'; sub = -2; }
    const cur = live(u).reduce((n, m) => n + score(cellOf(m.x, m.y)), 0);
    for (const cap of [1e9, 6, 3, 1.5]) {
      const fl = this.floods(u, extra + sub, cls, !!opt.through, cap); const to = this.place(u, { score, reach: fl });
      if (!to) continue; const next = live(u).reduce((n, m) => n + score(cellOf(...to.get(m.id)!)), 0);
      if (next > cur - 0.4 && kind !== 'fallback') return false;
      this.commit(u, to, kind, fl, 100 + Math.max(0, extra + sub)); this.referee(u, kind);
      if (this.isTitan(u) && this.d6() === 1) this.mortal(u, this.roll('D3'), null);
      this.stats.moves++; return true;
    }
    return false;
  }

  // ---------- 視線與掩體 ----------
  private areaOf(m: Model) { return this.board.groupsAt(m.x, m.y); }
  inArea(m: Model) { return this.board.groups.some((g) => this.board.touching(m.x, m.y, m.r, g.id)); }
  look(a: Model, au: Unit, t: Model, tu: Unit): { vis: boolean; full: boolean } {
    const d = Math.hypot(a.x - t.x, a.y - t.y); const skip = [...this.areaOf(a), ...this.areaOf(t)];
    const nx = -(t.y - a.y) / (d || 1), ny = (t.x - a.x) / (d || 1); const k = t.r * 0.85; let clear = 0, solid = false;
    for (const s of [0, 1, -1]) { const r = this.board.ray(a.x, a.y, t.x + nx * k * s, t.y + ny * k * s, skip); if (!r) clear++; else if (r === 'solid') solid = true; }
    if (!clear) { if (a.r < 1) return NOVIS; const k2 = a.r * 0.8; for (const s of [1, -1]) if (!this.board.ray(a.x + nx * k2 * s, a.y + ny * k2 * s, t.x, t.y, skip)) { clear = 1; break; } if (!clear) return NOVIS; }
    const full = clear === 3; const e = Math.max(0, d - a.r - t.r);
    if (tu.foot && tu.shot < this.turn - 1 && e > (solid && !full ? 12 : 15) && this.board.groups.some((g) => g.obscuring && this.board.touching(t.x, t.y, t.r, g.id))) { this.stats.hiddenSaved++; return NOVIS; }
    if (tu.lone && e > tu.lone) return NOVIS;
    return { vis: true, full };
  }
  /** 一個模型看得到目標單位嗎？目標有沒有掩體？ */
  sight(a: Model, au: Unit, tu: Unit): { vis: boolean; cover: boolean; near: number } {
    const key = `${a.id}|${tu.id}`; const hit = this.sightCache.get(key); if (hit) return hit;
    let vis = false, cover = true, near = 1e9;
    for (const t of live(tu)) { near = Math.min(near, edge(a, t)); const l = this.look(a, au, t, tu); if (l.vis) vis = true; if (l.full && !(tu.foot && this.inArea(t))) cover = false; }
    const r = { vis, cover: vis && (cover || tu.stealth || tu.smoke), near }; this.sightCache.set(key, r); return r;
  }
  sightCache = new Map<string, { vis: boolean; cover: boolean; near: number }>();

  // ---------- 攻擊 ----------
  kw(w: Weapon, re: RegExp) { return w.kw.map((k) => k.match(re)).find(Boolean); }
  private applies(tag: string | undefined, t: Unit) { if (!tag) return true; const ks = new Set(t.comps.filter((_, i) => live(t).some((m) => m.c === i)).flatMap((c) => [...c.kws])); const neg = tag.startsWith('NON-'); const any = tag.replace('NON-', '').split('/').some((k) => ks.has(k.trim())); return neg ? !any : any; }
  toughness(t: Unit) { const body = t.comps.filter((c, i) => !c.lead && live(t).some((m) => m.c === i)); return Math.max(...(body.length ? body : t.comps.filter((_, i) => live(t).some((m) => m.c === i))).map((c) => c.t)); }
  woundNeed(s: number, t: number) { return s >= 2 * t ? 2 : s > t ? 3 : s === t ? 4 : s * 2 <= t ? 6 : 5; }
  /** 期望傷害（給 AI 選武器與目標） */
  expect(w: Weapon, t: Unit, o: { cover?: boolean; half?: boolean; charged?: boolean; count?: number } = {}) {
    const c = t.comps[live(t)[0].c]; const T = this.toughness(t); let a = this.avg(w.a); const n = live(t).length;
    const blast = this.kw(w, /^BLAST ?(\d*)/); if (blast) a += (Number(blast[1]) || 1) * Math.floor(n / 5); if (o.half) a += this.avg(this.kw(w, /^RAPID FIRE (.+)/)?.[1] ?? '0');
    const auto = w.skill === 0 || !!this.kw(w, /^TORRENT/); const hit = auto ? 1 : Math.max(1 / 6, Math.min(5 / 6, (7 - (w.skill + (o.cover && w.range && !this.kw(w, /^IGNORES COVER/) ? 1 : 0))) / 6));
    const sus = Number(this.kw(w, /^SUSTAINED HITS (\d)/)?.[1] ?? 0); let need = this.woundNeed(w.s, T); const anti = w.kw.map((k) => k.match(/^ANTI-(.+) (\d)\+/)).find((m) => m && this.applies(m[1], t)); if (anti) need = Math.min(need, Number(anti[2]));
    if (o.charged && this.kw(w, /^LANCE/)) need = Math.max(2, need - 1); let wd = (7 - need) / 6; if (this.kw(w, /^TWIN-LINKED/)) wd += (1 - wd) * wd;
    const sv = Math.min(c.sv + w.ap, c.inv); const fail = Math.max(1 / 6, Math.min(1, (sv - 1) / 6)); let d = this.avg(w.d); if (o.half) d += Number(this.kw(w, /^MELTA (\d)/)?.[1] ?? 0);
    const perModel = Math.min(d, c.wpm + (d - c.wpm) * 0.1); return (o.count ?? w.count) * a * (hit + sus / 6) * wd * fail * perModel * (c.fnp < 7 ? (c.fnp - 1) / 6 : 1);
  }
  carriers(u: Unit, ci: number, w: Weapon) { const ms = live(u).filter((m) => m.c === ci); const per = Math.max(1, Math.ceil(w.count / u.comps[ci].max)); return { ms, per, n: Math.min(ms.length, Math.ceil(w.count / per)) }; }
  resolve(u: Unit, ci: number, w: Weapon, t: Unit, shooters: { cover: boolean; half: boolean }[], per: number, o: { melee: boolean; hitMod: number; overwatch?: boolean; indirect?: 0 | 1 | 2; precision?: boolean }): AttackResult {
    const c = u.comps[ci]; const n0 = live(t).length; const T = this.toughness(t); const res: AttackResult = { att: u, attComp: c, w, def: t, melee: o.melee, models: shooters.length, attacks: 0, hits: 0, wounds: 0, unsaved: 0, dmg: [], net: [], mortal: 0, lost: 0, killed: false, byComp: {}, cover: false, half: false, charged: u.charged, still: u.mode === 'stay' || u.mode === '' };
    const auto = w.skill === 0 || !!this.kw(w, /^TORRENT/); const ign = !!this.kw(w, /^IGNORES COVER/) && !t.stealth; const psy = !!this.kw(w, /^PSYCHIC/); const crits: number[] = [];
    let normal = 0, devs = 0; const before = new Map(t.models.map((m) => [m.id, m.hp * (m.alive ? 1 : 0)]));
    for (const s of shooters) for (let k = 0; k < per; k++) {
      let a = this.roll(w.a); const bl = this.kw(w, /^BLAST ?(\d*)/), cl = this.kw(w, /^CLEAVE (\d+)/); if (bl) a += (Number(bl[1]) || 1) * Math.floor(n0 / 5); if (cl) a += Number(cl[1]) * Math.floor(n0 / 5); if (s.half) { a += this.roll(this.kw(w, /^RAPID FIRE (.+)/)?.[1] ?? '0'); res.half = true; }
      const cover = !o.melee && s.cover && !ign && !auto; if (cover) res.cover = true; res.attacks += a;
      for (let i = 0; i < a; i++) {
        let hits = 1, lethal = false;
        if (!auto) {
          const d = this.d6(); const need = w.skill + (cover && !psy ? 1 : 0); const mod = psy ? Math.max(0, o.hitMod) : Math.max(-1, Math.min(1, o.hitMod));
          if (o.overwatch) { if (d !== 6) continue; } else if (o.indirect && d <= (o.indirect === 2 ? 3 : 5) && d !== 6) continue; else if (d === 1 || (d !== 6 && d + mod < need)) continue;
          if (d === 6 && !o.overwatch) { const m = this.kw(w, /^SUSTAINED HITS (\d|D3)(?:: ?(.+))?/); if (m && this.applies(m[2], t)) hits += this.roll(m[1]); const L = this.kw(w, /^LETHAL HITS(?:: ?(.+))?$/); if (L && this.applies(L[1], t)) lethal = true; }
        }
        res.hits += hits;
        for (let h = 0; h < hits; h++) {
          if (lethal && h === 0) { normal++; continue; }
          let need = this.woundNeed(w.s, T); const anti = w.kw.map((x) => x.match(/^ANTI-(.+) (\d)\+/)).find((m) => m && this.applies(m[1], t)); const mod = u.charged && this.kw(w, /^LANCE/) ? 1 : 0; const crit = anti ? Number(anti[2]) : 6;
          const ok = (x: number) => x !== 1 && (x >= crit || x === 6 || x + mod >= need); let d = this.d6(); if (!ok(d) && this.kw(w, /^TWIN-LINKED/)) d = this.d6(); if (!ok(d)) continue;
          const dv = this.kw(w, /^DEVASTATING WOUNDS(?:: ?(.+))?$/); if (d >= crit && dv && this.applies(dv[1], t)) { devs++; crits.push(1); } else normal++;
        }
      }
    }
    res.wounds = normal + devs; const melta = res.half ? Number(this.kw(w, /^MELTA (\d)/)?.[1] ?? 0) : 0;
    for (let i = 0; i < normal && alive(t); i++) {
      const v = this.victim(t, !!o.precision || !!this.kw(w, /^PRECISION/)); const vc = t.comps[v.c]; const d = this.d6(); if (d !== 1 && (d - w.ap >= vc.sv || d >= vc.inv)) continue;
      res.unsaved++; const dm = this.roll(w.d) + melta; res.dmg.push(dm); res.net.push(this.hurt(t, v, dm, u));
    }
    for (let i = 0; i < devs && alive(t); i++) { const dm = this.roll(w.d) + melta; res.unsaved++; res.dmg.push(dm); res.mortal += dm; res.net.push(this.hurt(t, this.victim(t, false), dm, u)); }
    for (const m of t.models) { const l = before.get(m.id)! - (m.alive ? m.hp : 0); if (l > 0) { res.lost += l; const k = t.comps[m.c].inst; res.byComp[k] = (res.byComp[k] ?? 0) + l; } }
    res.killed = !alive(t); if (res.killed) this.died(t, u); return res;
  }
  /** 傷害分配：先打已受傷的，再打護衛模型，角色最後；挑移除後仍維持隊形的模型 */
  victim(t: Unit, precision: boolean): Model {
    const ms = live(t); const lead = ms.filter((m) => t.comps[m.c].lead); if (precision && lead.length) return lead[0];
    const pool = ms.some((m) => !t.comps[m.c].lead) ? ms.filter((m) => !t.comps[m.c].lead) : ms; const hurt = pool.find((m) => m.hp < t.comps[m.c].wpm); if (hurt) return hurt; if (pool.length === 1) return pool[0];
    const [ax, ay] = this.center(t); const sorted = [...pool].sort((a, b) => Math.hypot(b.x - ax, b.y - ay) - Math.hypot(a.x - ax, a.y - ay)); if (t.reserve) return sorted[0];
    return sorted.find((m) => this.coherent(ms.filter((q) => q !== m))) ?? sorted[0];
  }
  hurt(t: Unit, m: Model, dmg: number, by: Unit | null): number { const c = t.comps[m.c]; let d = dmg; if (c.fnp < 7) { d = 0; for (let i = 0; i < dmg; i++) if (this.d6() < c.fnp) d++; } m.hp -= d; if (m.hp <= 0) { m.hp = 0; m.alive = false; this.ev('x', t.id, m.id); if (c.character) this.missions.charDeaths[t.side].push({ turn: this.turn, w: c.wpm }); if (c.wpm >= 10) this.missions.bigDeaths[t.side].push(this.turn); if (c.demise) this.demises.push({ unit: t, m, x: c.demise }); } return d; }
  demises: { unit: Unit; m: Model; x: string }[] = [];
  mortal(t: Unit, n: number, by: Unit | null) { const b = woundsLeft(t); for (let i = 0; i < n && alive(t); i++) this.hurt(t, this.victim(t, false), 1, by); if (!alive(t)) this.died(t, by); return b - woundsLeft(t); }
  died(t: Unit, by: Unit | null) { if (t.diedTurn >= 0) return; t.diedTurn = this.turn; t.diedR = this.round; this.ev('dead', t.id); this.sightCache.clear(); if (by) by.killsThisTurn++; this.missions.onKill(t, by); }
  /** 致命爆炸：模型陣亡後擲 1 顆，6 就對 6 吋內每個單位造成致命傷 */
  async flushDemises(out: { u: Unit; lost: Record<string, number> }[]) {
    while (this.demises.length) { const { m, x } = this.demises.shift()!; if (this.d6() !== 6) continue; this.ev('boom', Math.round(m.x * 10) / 10, Math.round(m.y * 10) / 10);
      for (const u of this.units.filter(onBoard)) if (live(u).some((q) => edge(q, m) <= 6)) { const b = this.compWounds(u); this.mortal(u, this.roll(x), null); out.push({ u, lost: this.diff(u, b) }); } }
  }
  compWounds(u: Unit) { return u.comps.map((_, i) => live(u).filter((m) => m.c === i).reduce((n, m) => n + m.hp, 0)); }
  diff(u: Unit, b: number[]) { const a = this.compWounds(u); const o: Record<string, number> = {}; u.comps.forEach((c, i) => { if (b[i] > a[i]) o[c.inst] = b[i] - a[i]; }); return o; }

  // ---------- 計謀 ----------
  canStrat(s: Side, id: string, cp: number, u?: Unit) { const k = `${this.turn}|${this.phase}`; return this.cp[s] >= cp && !this.stratUsed.has(`${k}|${s}|${id}`) && (!u || (!u.shocked && u.stratPhase !== k)); }
  async strat(s: Side, id: string, cp: number, u?: Unit) { const k = `${this.turn}|${this.phase}`; this.cp[s] -= cp; this.stratUsed.add(`${k}|${s}|${id}`); if (u) u.stratPhase = k; const rec = { side: s, id, cp, unit: u?.name, round: this.round, phase: this.phase }; this.spent.push(rec); this.ev('strat', s, id, cp, u?.id ?? 0); await this.hooks.on?.('strat', { ...rec, u }); }

  // ---------- 控制權 ----------
  ocAt(s: Side, group: number) { let n = 0; for (const u of this.of(s)) { if (u.shocked) continue; for (const m of live(u)) if (this.board.touching(m.x, m.y, m.r, group)) n += u.comps[m.c].oc; } return n; }
  updateControl() { for (const o of this.board.map.objectives) { const a = this.ocAt('A', o.group), b = this.ocAt('B', o.group); this.control.set(o.group, a > b ? 'A' : b > a ? 'B' : null); } }
  onObj(u: Unit, group: number) { return onBoard(u) && live(u).some((m) => this.board.touching(m.x, m.y, m.r, group)); }

  // ---------- 流程 ----------
  async play() {
    await this.deploy(); this.updateControl(); await this.hooks.on?.('deployed');
    const order: Side[] = [this.first, other(this.first)];
    for (this.round = 1; this.round <= 5; this.round++) { let bonus = true; for (const s of order) { this.turn++; this.active = s; await this.takeTurn(s, bonus); bonus = false; if (!this.units.some((u) => u.side === 'A' && alive(u)) || !this.units.some((u) => u.side === 'B' && alive(u))) { /* 一方全滅仍會打完計分 */ } } }
    this.round = 5; this.ev('final', this.missions.total('A'), this.missions.total('B')); await this.hooks.on?.('final');
  }
  setPhase(p: Phase) { this.phase = p; this.sightCache.clear(); this.ev('phase', this.round, this.active, p); }
  async takeTurn(s: Side, bonus: boolean) {
    const foe = other(s); this.setPhase('command'); for (const u of this.units) { u.killsThisTurn = 0; u.smoke = false; u.charged = false; u.fought = false; u.action = ''; u.onObjAtStart = onBoard(u) ? this.board.map.objectives.filter((o) => this.onObj(u, o.group)).map((o) => o.group) : []; u.inAreaAtStart = onBoard(u) ? this.board.groups.filter((g) => live(u).some((m) => this.board.touching(m.x, m.y, m.r, g.id))).map((g) => g.id) : []; if (u.side === s) { u.mode = ''; u.movedMax = 0; } }
    this.missions.startTurn(s); await this.hooks.on?.('turn', { side: s, round: this.round });
    this.cp.A++; this.cp.B++; if (bonus) for (const x of ['A', 'B'] as const) if (this.bonusCp[x] && this.units.some((u) => u.side === x && u.comps.some((c, i) => c.warlord && live(u).some((m) => m.c === i)))) this.cp[x]++;
    this.ev('cp', this.cp.A, this.cp.B); await this.hooks.on?.('cp', { side: s });
    // 戰鬥震懾：已震懾或不到半數的單位
    for (const u of this.of(s)) { const l = live(u).length; const need = u.shocked || (u.start === 1 ? woundsLeft(u) <= u.comps[0].wpm / 2 : l <= u.start / 2); if (!need) continue; const ld = Math.min(...u.comps.filter((_, i) => live(u).some((m) => m.c === i)).map((c) => c.ld));
      let auto = false; if (!u.shocked && !this.insaneUsed[s] && this.canStrat(s, 'core-insane-bravery', 1, u) && this.board.map.objectives.some((o) => this.onObj(u, o.group) && this.control.get(o.group) === s) && ld >= 7) { this.insaneUsed[s] = true; await this.strat(s, 'core-insane-bravery', 1, u); auto = true; }
      const was = u.shocked; const r = this.d6() + this.d6(); u.shocked = !auto && r < ld; if (u.shocked) this.stats.shocks++; if (u.shocked !== was) { this.ev('shock', u.id, u.shocked ? 1 : 0, r); await this.hooks.on?.('shock', { u, on: u.shocked }); } }
    this.updateControl(); await this.missions.draw(s); this.missions.endCommand(s); await this.hooks.on?.('commandEnd', { side: s });
    this.setPhase('movement'); await this.movement(s); this.updateControl(); await this.endMovementReactions(foe); await this.hooks.on?.('phaseEnd', { side: s, phase: 'movement' });
    this.setPhase('shooting'); await this.shooting(s); this.updateControl(); await this.hooks.on?.('phaseEnd', { side: s, phase: 'shooting' });
    this.setPhase('charge'); await this.charges(s); this.updateControl(); await this.hooks.on?.('phaseEnd', { side: s, phase: 'charge' });
    this.setPhase('fight'); await this.fights(s); this.updateControl(); await this.hooks.on?.('phaseEnd', { side: s, phase: 'fight' });
    this.setPhase('end'); const lost: { u: Unit; lost: Record<string, number> }[] = [];
    for (const u of this.units.filter(onBoard)) { let guard = 0; const b = this.compWounds(u); while (alive(u) && !this.coherent(live(u)) && guard++ < 30) { const v = this.stray(u); v.alive = false; v.hp = 0; this.stats.coherencyLost++; this.ev('x', u.id, v.id); } if (guard) lost.push({ u, lost: this.diff(u, b) }); if (!alive(u)) this.died(u, null); }
    if (this.round === 3 && s !== this.first) for (const u of this.units) if (u.reserve) { u.reserve = false; const b = this.compWounds(u); u.models.forEach((m) => { m.alive = false; m.hp = 0; }); this.died(u, null); lost.push({ u, lost: this.diff(u, b) }); }
    if (lost.length) await this.hooks.on?.('losses', { lost, why: '隊形' });
    this.updateControl(); this.missions.endTurn(s); if (this.round === 5 && s !== this.first) this.missions.endGame(); this.ev('score', this.round, s, this.missions.snapshot()); await this.hooks.on?.('turnEnd', { side: s, round: this.round });
  }
  private stray(u: Unit) { const ms = live(u); const [ax, ay] = this.center(u); return [...ms].sort((a, b) => Math.hypot(b.x - ax, b.y - ay) - Math.hypot(a.x - ax, a.y - ay))[0]; }

  // ---------- 部署 ----------
  gunPower(u: Unit) { const t = this.units.filter((q) => q.side !== u.side && alive(q)); const s = t.slice(0, 6); return u.comps.reduce((n, c) => n + Math.max(0, ...[0]) + c.guns.filter((w) => w.range >= 12).reduce((k, w) => k + s.reduce((z, q) => z + this.expect(w, q), 0) / Math.max(1, s.length), 0), 0); }
  bladePower(u: Unit, t?: Unit) { const s = t ? [t] : this.units.filter((q) => q.side !== u.side && alive(q)).slice(0, 6); return u.comps.reduce((n, c, i) => { const k = live(u).filter((m) => m.c === i).length; if (!k || !c.blades.length) return n; const best = Math.max(...c.blades.map((w) => s.reduce((z, q) => z + this.expect(w, q, { count: Math.min(k, Math.max(w.count, 1)), charged: true }), 0) / Math.max(1, s.length))); return n + best; }, 0); }
  maxRange(u: Unit) { return Math.max(0, ...u.comps.flatMap((c) => c.guns.map((w) => w.range))); }
  isMelee(u: Unit) { return (u as any)._ml ??= this.bladePower(u) > this.gunPower(u) * 0.9; }
  srcOf(group: number, r: number, foot: boolean) { const g = this.board.groups.find((q) => q.id === group)!; const end = this.board.endGrid(r, foot); const out: number[] = []; for (let c = 0; c < N; c++) if (end[c] && g.polys.some((p) => insidePoly([cx(c), cy(c)], p))) out.push(c); return out.length ? out : [cellOf((g.box.x0 + g.box.x1) / 2, (g.box.y0 + g.box.y1) / 2)]; }
  fieldTo(u: Unit, group: number) { const r = Math.max(...live(u).map((m) => m.r)); const cls = u.fly && !u.foot ? 'sky' : this.clsOf(u); return this.board.field(this.srcOf(group, r, u.foot), r, cls, `g${group}|${r.toFixed(2)}`); }
  fieldPoint(u: Unit, x: number, y: number) { const r = Math.max(...live(u).map((m) => m.r)); const cls = u.fly && !u.foot ? 'sky' : this.clsOf(u); return this.board.field([cellOf(x, y)], r, cls, `p${Math.round(x)},${Math.round(y)}`); }
  private picked = false;
  /** 開打前先宣告預備隊（不超過一半分數） */
  pickReserves() {
    if (this.picked) return; this.picked = true;
    for (const s of ['A', 'B'] as const) {
      const mine = this.units.filter((u) => u.side === s); const total = mine.reduce((n, u) => n + u.points, 0); let used = 0;
      for (const u of mine.filter((q) => q.deepStrike).sort((a, b) => this.bladePower(b) - this.bladePower(a))) { if (used + u.points > Math.min(total / 2, 1000) * (0.35 + this.style[s].aggro * 0.4) || mine.filter((q) => q.reserve).length >= 3) continue; u.reserve = true; used += u.points; this.stats.reserves++; }
    }
  }
  async deploy() {
    this.ev('phase', 0, other(this.attacker), 'deploy'); const def = other(this.attacker); const queue: Record<Side, Unit[]> = { A: [], B: [] };
    this.pickReserves(); for (const s of ['A', 'B'] as const) { const mine = this.units.filter((u) => u.side === s);
      queue[s] = mine.filter((u) => !u.reserve).sort((a, b) => Number(a.infiltrate) - Number(b.infiltrate) || b.models[0].r - a.models[0].r || b.points - a.points);
    }
    this.ev('reserve', this.units.filter((u) => u.reserve).map((u) => u.id)); let s: Side = def; const homeTaken: Record<Side, boolean> = { A: false, B: false };
    while (queue.A.length || queue.B.length) {
      if (!queue[s].length) s = other(s); const u = queue[s].shift()!; const z = this.zone(s); const objs = this.board.map.objectives.filter((o) => o.kind === 'central' || o.kind === 'expansion').sort((a, b) => this.near(a, z) - this.near(b, z));
      let goal: Float32Array; let bias = (c: number) => 0; const melee = this.isMelee(u);
      if (!homeTaken[s] && u.foot && u.points <= 160 && !melee && queue[s].length < 6) { goal = this.fieldTo(u, this.homeOf(s).group); homeTaken[s] = true; }
      else { goal = this.fieldTo(u, objs[Math.floor(this.rng() * Math.min(objs.length, u.foot || melee ? 3 : 4))].group); if (!melee && this.maxRange(u) >= 30) { const g = goal; bias = (c) => Math.abs(g[c] - 16) * 0.8 - g[c]; } }
      const inArea = (c: number) => (u.foot && this.board.groupsAt(cx(c), cy(c)).length ? -2.5 : 0); const score = (c: number) => goal[c] + bias(c) + inArea(c); const foes = this.foes(u).flatMap(live); const enemyZone = this.zone(other(s));
      const allow = u.infiltrate ? (x: number, y: number, m: Model) => polyDist(x, y, enemyZone) > 8 + m.r && foes.every((f) => Math.hypot(f.x - x, f.y - y) - f.r - m.r > 8) : (x: number, y: number, m: Model) => this.edgeInside({ x, y, r: m.r }, z);
      const grid = u.infiltrate && this.of(other(s)).length ? score : score; let to = this.place(u, { score: grid, allow }) ?? this.place(u, { score: (c) => goal[c] * 0.3, allow: u.infiltrate ? (x, y, m) => this.edgeInside({ x, y, r: m.r }, z) : allow });
      if (!to) { u.reserve = true; this.ev('reserve', [u.id]); } else { live(u).forEach((m) => { [m.x, m.y] = to!.get(m.id)!; }); this.ev('deploy', u.id, this.pos(u)); this.referee(u, '部署'); if (!u.infiltrate) for (const m of live(u)) if (!this.edgeInside(m, z)) this.bad(u, '部署', '沒有完全在部署區內'); }
      s = other(s);
    }
    this.phase = 'movement'; // 斥候移動：先攻方開始輪流
    const sc = { A: this.units.filter((u) => u.side === 'A' && u.scouts && onBoard(u)), B: this.units.filter((u) => u.side === 'B' && u.scouts && onBoard(u)) }; let t = this.first;
    while (sc.A.length || sc.B.length) { if (!sc[t].length) t = other(t); const u = sc[t].shift()!; if (live(u).every((m) => this.inZone(m, u.side))) { const o = this.board.map.objectives.filter((q) => q.kind !== 'home-attacker' && q.kind !== 'home-defender').sort((a, b) => this.near(a, this.zone(t)) - this.near(b, this.zone(t)))[0]; const f = this.fieldTo(u, o.group); const fl = this.floods(u, 0, this.clsOf(u), false, u.scouts); const foes = this.foes(u).flatMap(live); const to = this.place(u, { score: (c) => f[c], reach: fl, allow: (x, y, m) => foes.every((q) => Math.hypot(q.x - x, q.y - y) - q.r - m.r > 8) }); if (to) { this.commit(u, to, 'scout', fl, u.scouts); this.referee(u, '斥候移動'); if (this.foes(u).some((q) => gap(u, q) <= 8)) this.bad(u, '斥候移動', '離敵人 8 吋內'); } } t = other(t); }
  }
  near(o: { x: number; y: number }, z: Pt[]) { return polyDist(o.x, o.y, z); }

  // ---------- 移動階段 ----------
  async movement(s: Side) {
    const foe = other(s); const mine = this.of(s); const objs = this.board.map.objectives; const assigned = new Map<number, number>(); const st = this.style[s]; const want = this.missions.wants(s);
    const plan = mine.map((u) => ({ u, k: u.comps.reduce((n, c, i) => n + c.oc * live(u).filter((m) => m.c === i).length, 0) })).sort((a, b) => b.k - a.k); let extras = want.places.length;
    for (const { u, k } of plan) {
      const eng = this.engagedWith(u); u.mode = 'stay';
      if (eng.length) { // 接戰中：打不贏或主要靠槍就撤退
        const give = eng.reduce((n, f) => n + this.bladePower(u, f), 0), take = eng.reduce((n, f) => n + this.bladePower(f, u), 0); const hold = objs.some((o) => this.onObj(u, o.group)) && !u.shocked;
        if (give < take * (0.55 - st.aggro * 0.3) && !hold && !(u.big && this.gunPower(u) > 3)) { const home = this.fieldTo(u, this.homeOf(s).group); if (u.shocked) { const b = this.compWounds(u); let n = 0; for (const m of [...live(u)]) { if (this.d6() <= 2) n += u.comps[m.c].character || u.big ? 3 : 1; } if (n) { this.mortal(u, n, null); await this.hooks.on?.('losses', { lost: [{ u, lost: this.diff(u, b) }], why: '拚死撤退' }); } if (!alive(u)) continue; } if (this.tryMove(u, 'fallback', (c) => home[c] * 0.5, 0, { through: u.shocked })) { u.mode = 'fallback'; this.stats.fallbacks++; await this.hooks.on?.('moved', { u, mode: 'fallback' }); } }
        continue;
      }
      const r0 = live(u)[0]; const M = u.comps[r0.c].m; const melee = this.isMelee(u); const here = cellOf(r0.x, r0.y); const isFar = this.maxRange(u) >= 30 && !melee;
      let best = { v: -1, f: null as Float32Array | null, tag: '', g: -1 };
      for (const o of objs) {
        const f = this.fieldTo(u, o.group); const d = Math.min(...live(u).map((m) => f[cellOf(m.x, m.y)])); const home = o === this.homeOf(s), ehome = o === this.homeOf(foe); let v = o.kind === 'central' ? 6 : o.kind === 'expansion' ? 5.5 : home ? 3.2 : this.round >= 3 ? 4.5 : 1.2; v += want.objs.get(o.group) ?? 0;
        const enemy = this.ocAt(foe, o.group), have = assigned.get(o.group) ?? 0; if (have > enemy + (home ? 0 : 1)) v *= home ? 0.1 : 0.42; else if (have + k <= enemy) v *= 0.75; if (k === 0) v *= 0.3; if (home && this.round > 1 && !this.control.get(o.group)) v += 2; if (ehome && !melee) v *= 0.7; const t = Math.max(0, Math.ceil((d - 1) / Math.max(1, M))); v /= 1 + 0.55 * t; if (this.onObj(u, o.group)) v *= 1.35; if (isFar && !home) v *= 0.55 + st.aggro * 0.3; if (v > best.v) best = { v, f, tag: 'obj', g: o.group };
      }
      if (melee && !this.onObjAny(u)) for (const e of this.foes(u)) { const d = gap(u, e); if (d > M + 14) continue; const val = Math.min(this.bladePower(u, e), woundsLeft(e)) * 0.35 + (this.onObjAny(e) ? 2 : 0) + e.points / 80; const v = (val * (0.6 + st.aggro)) / (1 + Math.max(0, d - M - 5) / 6); if (v > best.v) { const [x, y] = this.center(e); best = { v, f: this.fieldPoint(u, x, y), tag: 'hunt', g: e.id }; } }
      if (extras && best.v < 3.4 && u.foot) { const p = want.places[--extras]; best = { v: 3, f: this.fieldPoint(u, p[0], p[1]), tag: 'side', g: -1 }; }
      if (best.g >= 0 && best.tag === 'obj') assigned.set(best.g, (assigned.get(best.g) ?? 0) + k);
      const f = best.f!; const d = f[here]; const inside = best.tag === 'obj' && live(u).filter((m) => this.board.touching(m.x, m.y, m.r, best.g)).length;
      if (inside && inside >= Math.min(live(u).length, 5)) { await this.hooks.on?.('moved', { u, mode: 'stay' }); continue; }
      let sc = (c: number) => f[c] + (u.foot && this.board.groupsAt(cx(c), cy(c)).length ? -0.8 : 0);
      if (isFar) { const tg = this.foes(u).slice(0, 12).map((e) => ({ e, m: live(e)[0], v: this.gunValue(u, e) })).sort((a, b) => b.v - a.v).slice(0, 5); const R = this.maxRange(u); const memo = new Map<number, number>(); const base = sc; sc = (c) => { let q = memo.get(c); if (q === undefined) { q = 0; const x = cx(c), y = cy(c); if ((c % 2) === 0 || true) for (const t of tg) { const e = Math.hypot(t.m.x - x, t.m.y - y); if (e < R && !this.board.ray(x, y, t.m.x, t.m.y, [...this.board.groupsAt(x, y), ...this.board.groupsAt(t.m.x, t.m.y)])) { q = -t.v; break; } } const thr = this.foes(u).reduce((n, e) => { if (!this.isMelee(e)) return n; const g = Math.hypot(live(e)[0].x - x, live(e)[0].y - y); return n + (g < 14 ? (14 - g) * 0.25 : 0); }, 0); q += thr * st.careful; memo.set(c, q); } return base(c) * 0.35 + q; }; }
      if (melee && best.tag === 'hunt') { const e = this.units.find((q) => q.id === best.g)!; const tm = live(e); const base = sc; sc = (c) => { const g = Math.min(...tm.map((m) => Math.hypot(m.x - cx(c), m.y - cy(c)) - m.r)); return Math.max(base(c), g < 3 ? 0 : base(c)); }; }
      const shotNow = !isFar && this.foes(u).some((e) => gap(u, e) < this.maxRange(u) + M * 0.6); const adv = d > M + 1 && !melee && !shotNow && this.gunPower(u) < 12 ? true : melee && d > M + 11;
      if (adv) { const roll = this.d6(); if (this.tryMove(u, 'advance', sc, roll)) { u.mode = 'advance'; this.stats.advances++; } } else if (this.tryMove(u, 'move', sc, 0)) u.mode = 'move';
      await this.hooks.on?.('moved', { u, mode: u.mode });
    }
    if (this.round >= 2) for (const u of this.units.filter((q) => q.side === s && q.reserve && alive(q))) if (this.round >= 3 || this.rng() < 0.55 + st.aggro * 0.4) await this.arrive(u);
  }
  onObjAny(u: Unit) { return this.board.map.objectives.some((o) => this.onObj(u, o.group)); }
  gunValue(u: Unit, e: Unit) { const ev = u.comps.reduce((n, c) => n + c.guns.filter((w) => w.range).reduce((k, w) => k + this.expect(w, e), 0), 0); return Math.min(ev, woundsLeft(e)) * (e.points / Math.max(1, e.comps.reduce((n, c) => n + c.wpm * c.max, 0))) * 0.12; }
  async arrive(u: Unit) {
    const s = u.side; const foes = this.of(other(s)).flatMap(live); const ez = this.zone(other(s)); const objs = this.board.map.objectives.filter((o) => o !== this.homeOf(s)).sort((a, b) => Number(this.control.get(a.group) === s) - Number(this.control.get(b.group) === s) || this.rng() - 0.5);
    for (const o of objs.slice(0, 4)) {
      const f = this.fieldTo(u, o.group); const allow = (x: number, y: number, m: Model) => { for (const q of foes) if (Math.hypot(q.x - x, q.y - y) - q.r - m.r <= 8) return false; if (u.deepStrike) return true; const e = m.r; const near = Math.min(x, y, BOARD_W - x, BOARD_H - y) + e <= 6; return near && (this.round >= 3 || polyDist(x, y, ez) >= m.r); };
      const to = this.place(u, { score: (c) => f[c], allow }); if (!to) continue; u.reserve = false; u.arrived = this.turn; u.mode = 'move'; live(u).forEach((m) => { [m.x, m.y] = to.get(m.id)!; }); this.ev('arrive', u.id, this.pos(u)); this.referee(u, '預備隊進場'); if (this.foes(u).some((q) => gap(u, q) <= 8)) this.bad(u, '預備隊進場', '離敵人 8 吋內'); await this.hooks.on?.('arrive', { u }); return true;
    }
    return false;
  }
  async endMovementReactions(s: Side) {
    if (this.round >= 2 && this.cp[s] >= 2 && this.rng() < 0.3) { const u = this.units.find((q) => q.side === s && q.reserve && alive(q)); if (u && this.canStrat(s, 'core-rapid-ingress', 1, u) && (await this.arrive(u))) await this.strat(s, 'core-rapid-ingress', 1, u); }
    if (this.cp[s] < 2 || !this.canStrat(s, 'core-overwatch', 1)) return; this.sightCache.clear();
    let best = { v: 1.6, u: null as Unit | null, t: null as Unit | null }; for (const u of this.of(s)) { if (u.shocked || this.engaged(u) || this.isTitan(u)) continue; for (const t of this.of(other(s))) { if (gap(u, t) > 24 || this.engaged(t)) continue; if (!live(u).some((m) => this.sight(m, u, t).vis)) continue; let v = 0; u.comps.forEach((c, i) => { for (const w of c.guns) if (w.range + 0.01 >= gap(u, t)) { const auto = w.skill === 0 || this.kw(w, /^TORRENT/); v += this.expect(w, t) * (auto ? 1 : 0.25); } }); if (v > best.v) best = { v, u, t }; } }
    if (best.u) { await this.strat(s, 'core-overwatch', 1, best.u); await this.fire(best.u, 'overwatch', best.t!); }
  }

  // ---------- 射擊階段 ----------
  canBeShot(u: Unit, t: Unit, mine: Unit[]) { return t.big || !mine.some((q) => q !== u && gap(q, t) <= ENGAGE); }
  async fire(u: Unit, kind: 'normal' | 'overwatch', only?: Unit) {
    const s = u.side; const mine = this.of(s); const eng = this.engagedWith(u); const results: AttackResult[] = []; const targets = only ? [only] : this.foes(u); const shots: { ci: number; w: Weapon; t: Unit; sh: { cover: boolean; half: boolean }[]; per: number; mod: number; ind: 0 | 1 | 2 }[] = [];
    const cqOnly = eng.length > 0 && !u.big; if (eng.length && u.mode === 'fallback') return results;
    u.comps.forEach((c, ci) => {
      if (!live(u).some((m) => m.c === ci)) return; const byBase = new Map<string, Weapon[]>(); for (const w of c.guns) { if (!w.range || (w.used && this.kw(w, /^ONE SHOT/))) continue; const cq = !!this.kw(w, /^(PISTOL|CLOSE-QUARTERS)/); if (cqOnly && !cq) continue; if (u.mode === 'advance' && !this.kw(w, /^ASSAULT/)) continue; if (!byBase.has(w.base)) byBase.set(w.base, []); byBase.get(w.base)!.push(w); }
      const picks: { w: Weapon; t: Unit; ev: number; sh: any[]; per: number; mod: number; ind: 0 | 1 | 2; cq: boolean }[] = [];
      for (const ws of byBase.values()) { let best: any = null; for (const w of ws) for (const t of targets) {
        const inEng = eng.includes(t); if (cqOnly && !inEng) continue; if (!inEng && !this.canBeShot(u, t, mine)) continue; const teng = mine.some((q) => gap(q, t) <= ENGAGE); if (this.kw(w, /^BLAST/) && teng) continue; if (gap(u, t) > w.range + 0.01) continue;
        const { ms, per, n } = this.carriers(u, ci, w); let ind: 0 | 1 | 2 = 0; let sh = ms.map((m) => ({ m, s: this.sight(m, u, t) })).filter((q) => q.s.vis && q.s.near <= w.range + 0.001).map((q) => ({ cover: q.s.cover, half: q.s.near <= w.range / 2 }));
        if (!sh.length && kind === 'normal' && this.kw(w, /^INDIRECT/) && !eng.length && u.mode !== 'advance') { ind = u.mode === 'stay' && mine.some((q) => live(q).some((m) => this.sight(m, q, t).vis)) ? 2 : 1; sh = ms.filter((m) => live(t).some((q) => edge(m, q) <= w.range)).map(() => ({ cover: true, half: false })); }
        sh.sort((a, b) => Number(a.cover) - Number(b.cover)); sh = sh.slice(0, n); if (!sh.length) continue; const cq = !!this.kw(w, /^(PISTOL|CLOSE-QUARTERS)/); let mod = 0; if (u.big && eng.length && !(cq && inEng)) mod--; else if (!eng.length && t.big && teng) mod--; if (this.kw(w, /^HEAVY/) && !eng.length && u.arrived !== this.turn && u.movedMax <= 3 && kind === 'normal') mod++; if (c.damaged && live(u).some((m) => m.c === ci && m.hp <= c.damaged)) mod--;
        let ev = this.expect(w, t, { cover: sh[0].cover, half: sh[0].half, count: sh.length * per }) * (ind ? (ind === 2 ? 0.7 : 0.3) : 1); const left = woundsLeft(t); ev = Math.min(ev, left * 1.1) * (t.points / Math.max(1, t.comps.reduce((k, x) => k + x.wpm * x.max, 0))) * (this.onObjAny(t) ? 1.35 : 1) * (left < 6 ? 1.2 : 1); if (!best || ev > best.ev) best = { w, t, ev, sh, per, mod, ind, cq };
      } if (best) picks.push(best); }
      const pistols = picks.filter((p) => p.cq), rest = picks.filter((p) => !p.cq); const use = u.big || !rest.length || !pistols.length ? picks : pistols.reduce((n, p) => n + p.ev, 0) > rest.reduce((n, p) => n + p.ev, 0) ? pistols : rest; for (const p of use) shots.push({ ci, ...p });
    });
    if (!shots.length) return results; await this.hooks.on?.('fire', { u, kind }); const mine0 = shots.map((q) => q);
    for (const q of mine0) { if (!alive(q.t)) continue; if (this.kw(q.w, /^ONE SHOT/)) q.w.used = true; const r = this.resolve(u, q.ci, q.w, q.t, q.sh, q.per, { melee: false, hitMod: q.mod, overwatch: kind === 'overwatch', indirect: q.ind }); results.push(r); this.stats.shots++; if (r.cover) this.stats.coverShots++; this.ev('shoot', u.id, q.t.id, q.w.nameZh, r.models, r.attacks, r.hits, r.wounds, r.unsaved, r.lost); await this.hooks.on?.('attack', r); }
    const haz = mine0.filter((q) => this.kw(q.w, /^HAZARDOUS/)); if (haz.length) { const b = this.compWounds(u); let n = 0; for (const q of haz) for (let i = 0; i < q.sh.length * q.per; i++) if (this.d6() <= 2) n += u.big || u.comps[q.ci].character ? 3 : 1; if (n && alive(u)) { this.mortal(u, n, null); this.ev('hazard', u.id, n); await this.hooks.on?.('losses', { lost: [{ u, lost: this.diff(u, b) }], why: '危險武器' }); } }
    const dl: any[] = []; await this.flushDemises(dl); if (dl.length) await this.hooks.on?.('losses', { lost: dl, why: '致命爆炸' }); u.shot = this.turn; this.sightCache.clear(); return results;
  }
  async shooting(s: Side) {
    const foe = other(s); const smokers = this.of(foe).filter((u) => u.comps.some((c) => c.kws.has('SMOKE')) && !u.shocked); if (smokers.length && this.cp[foe] >= 2 && this.rng() < 0.4) { const u = smokers.sort((a, b) => b.points - a.points)[0]; if (this.canStrat(foe, 'core-smokescreen', 1, u)) { await this.strat(foe, 'core-smokescreen', 1, u); u.smoke = true; } }
    const list = this.of(s).filter((u) => u.mode !== 'fallback').sort((a, b) => this.gunPower(b) - this.gunPower(a));
    for (const u of [...list].reverse()) await this.missions.maybeAct(s, u);
    for (const u of list) {
      if (!alive(u) || u.action === 'busy') continue; const g = u.comps.some((c) => c.kws.has('GRENADES') || c.kws.has('EXPLOSIVES'));
      if (g && u.mode !== 'advance' && !this.engaged(u) && this.cp[s] >= 2 && this.canStrat(s, 'core-grenades', 1, u)) { const t = this.foes(u).filter((f) => !this.engaged(f) && gap(u, f) <= 8 && live(u).some((m) => this.sight(m, u, f).vis)).sort((a, b) => b.points - a.points)[0]; if (t && t.points >= 90) { await this.strat(s, 'core-grenades', 1, u); let n = 0; for (let i = 0; i < 6; i++) if (this.d6() >= 4) n++; const b = this.compWounds(t); this.mortal(t, n, u); this.ev('mortal', u.id, t.id, n, '爆裂物'); await this.hooks.on?.('losses', { lost: [{ u: t, lost: this.diff(t, b) }], why: '爆裂物', by: u }); if (!alive(u)) continue; } }
      await this.fire(u, 'normal');
    }
  }

  // ---------- 衝鋒與近戰 ----------
  async charges(s: Side) {
    const list = this.of(s).filter((u) => u.mode !== 'advance' && u.mode !== 'fallback' && u.action !== 'busy' && u.comps.some((c) => c.blades.length)).sort((a, b) => this.bladePower(b) - this.bladePower(a));
    for (const u of list) {
      if (!alive(u) || this.engaged(u)) continue; const st = this.style[s];
      const opts = this.foes(u).map((t) => ({ t, d: gap(u, t) })).filter((q) => q.d <= 12).map((q) => { const need = Math.max(2.5, q.d - 1.5); const p = P2D6(need); const give = Math.min(this.bladePower(u, q.t), woundsLeft(q.t)), take = Math.min(this.bladePower(q.t, u), woundsLeft(u)); return { ...q, p, v: p * (give * (1 + st.aggro) - take * (0.8 - st.aggro * 0.5) + (this.onObjAny(q.t) ? 2.5 : 0)) }; }).filter((q) => q.v > 0.8 - st.aggro && q.p > 0.25 - st.aggro * 0.15).sort((a, b) => b.v - a.v);
      if (!opts.length) continue; this.stats.charges++; let roll = this.d6() + this.d6(); const go = () => { for (const q of opts) if (q.d <= roll + 0.001) { const to = this.chargeTo(u, q.t, roll); if (to) return { t: q.t, ...to }; } return null; };
      let r = go(); if (!r && this.cp[s] >= 2 && opts[0].p > 0.4 && this.canStrat(s, 'core-command-reroll', 1, u)) { await this.strat(s, 'core-command-reroll', 1, u); roll = this.d6() + this.d6(); r = go(); }
      if (!r) { this.ev('chargefail', u.id, opts[0].t.id, roll); await this.hooks.on?.('charge', { u, t: opts[0].t, roll, ok: false }); continue; }
      this.commit(u, r.to, 'charge', r.fl); for (const m of live(u)) if (m.moved > roll + EPS) this.bad(u, '衝鋒', '超過衝鋒距離'); this.referee(u, '衝鋒', true); const e = this.engagedWith(u); if (!e.includes(r.t)) this.bad(u, '衝鋒', '沒有和目標接戰'); if (e.some((q) => q !== r!.t)) this.bad(u, '衝鋒', '和非目標接戰');
      u.charged = true; this.stats.chargesMade++; this.ev('charged', u.id, r.t.id, roll); await this.hooks.on?.('charge', { u, t: r.t, roll, ok: true });
      if (u.big && this.cp[s] >= 2 && this.canStrat(s, 'core-tank-shock', 1, u)) { await this.strat(s, 'core-tank-shock', 1, u); const T = u.comps[0].t; let own = 0, hit = 0; for (let i = 0; i < T; i++) { const d = this.d6(); if (d === 1) own++; else if (d >= 5) hit++; } const bt = this.compWounds(r.t), bu = this.compWounds(u); this.mortal(r.t, Math.min(6, hit), u); this.mortal(u, Math.min(6, own), null); this.ev('mortal', u.id, r.t.id, Math.min(6, hit), '猛烈衝擊'); await this.hooks.on?.('losses', { lost: [{ u: r.t, lost: this.diff(r.t, bt) }, { u, lost: this.diff(u, bu) }], why: '猛烈衝擊', by: u }); }
    }
  }
  chargeTo(u: Unit, t: Unit, roll: number) {
    const cls = u.fly && !u.foot ? 'sky' : this.clsOf(u); const lim = cls === 'sky' ? roll - 2 : roll; const map = this.floodsFixed(u, lim, cls); const tm = live(t); const d = (c: number, m: Model) => Math.min(...tm.map((q) => Math.hypot(q.x - cx(c), q.y - cy(c)) - q.r - m.r));
    const start = new Map(live(u).map((m) => [m.id, Math.min(...tm.map((q) => edge(q, m)))])); const to = this.place(u, { score: (c, m) => { const g = d(c, m); return g < 0 ? 99 : g; }, reach: map, mayEngage: [t], mustEngage: t, allow: (x, y, m) => Math.min(...tm.map((q) => Math.hypot(q.x - x, q.y - y) - q.r - m.r)) < start.get(m.id)! });
    return to ? { to, fl: map } : null;
  }
  private floodsFixed(u: Unit, lim: number, cls: MoveClass) { const keep = u.comps.map((c) => c.m); u.comps.forEach((c) => { c.m = lim; }); const f = this.floods(u, 0, cls, false); u.comps.forEach((c, i) => { c.m = keep[i]; }); return f; }
  /** 堆入與鞏固：最多 3 吋，貼底的模型不動，其餘要更靠近敵人 */
  shuffle(u: Unit, kind: string) {
    const near = this.foes(u).filter((f) => gap(u, f) <= (kind === '堆入' ? 5 : 3)); const eng = this.engagedWith(u); const tg = eng.length ? eng : near; if (!tg.length) return false; const tm = tg.flatMap(live); const dist = (x: number, y: number, r: number) => Math.min(...tm.map((q) => Math.hypot(q.x - x, q.y - y) - q.r - r));
    const contact = new Set(live(u).filter((m) => dist(m.x, m.y, m.r) <= 0.3).map((m) => m.id)); const map = this.floodsFixed(u, 3, this.clsOf(u)); for (const m of live(u)) if (contact.has(m.id)) map.set(m.id, { dist: new Float32Array(N), reach: [] });
    const start = new Map(live(u).map((m) => [m.id, dist(m.x, m.y, m.r)])); const engNow = new Map(live(u).map((m) => [m.id, tg.filter((t) => live(t).some((q) => edge(q, m) <= ENGAGE))]));
    const to = this.place(u, { score: (c, m) => (contact.has(m.id) ? -5 : Math.max(0, dist(cx(c), cy(c), m.r))), reach: map, mayEngage: tg, allow: (x, y, m) => (x === m.x && y === m.y) || (dist(x, y, m.r) < start.get(m.id)! - 0.01 && engNow.get(m.id)!.every((t) => live(t).some((q) => Math.hypot(q.x - x, q.y - y) - q.r - m.r <= ENGAGE))) });
    if (!to) return false; const moved = live(u).some((m) => to.get(m.id)![0] !== m.x || to.get(m.id)![1] !== m.y); if (!moved) return false; this.commit(u, to, kind === '堆入' ? 'pile' : 'consol', map); for (const m of live(u)) if (m.moved > 3 + EPS) this.bad(u, kind, '超過 3 吋'); this.referee(u, kind, true); return true;
  }
  consolidateObj(u: Unit) {
    const o = this.board.map.objectives.find((q) => !this.onObj(u, q.group) && live(u).some((m) => this.board.groupDist(m.x, m.y, q.group) - m.r <= 3)); if (!o) return; const map = this.floodsFixed(u, 3, this.clsOf(u)); const to = this.place(u, { score: (c) => this.board.groupDist(cx(c), cy(c), o.group), reach: map }); if (!to) return; const b = live(u).map((m) => [m.x, m.y]); this.commit(u, to, 'consol', map); if (!this.onObj(u, o.group)) { live(u).forEach((m, i) => { [m.x, m.y] = b[i] as [number, number]; }); this.log.pop(); } else this.referee(u, '鞏固');
  }
  async fights(s: Side) {
    const foe = other(s); const startEng = new Set(this.units.filter((u) => onBoard(u) && this.engaged(u)).map((u) => u.id));
    for (const side of [s, foe]) for (const u of this.of(side)) if (this.engaged(u) || u.charged) this.shuffle(u, '堆入');
    const elig = (u: Unit) => onBoard(u) && !u.fought && (this.engaged(u) || startEng.has(u.id) || u.charged); const ff = (u: Unit) => u.charged || u.firstStrike; let turn = s; let guard = 0; let forced: Unit | null = null; const was = new Set<number>();
    while (guard++ < 120) {
      const all = this.units.filter(elig); if (!all.length) break; const first = all.filter(ff); const pool = first.length ? first : all; let mine = pool.filter((u) => u.side === turn); if (!mine.length) { turn = other(turn); mine = pool.filter((u) => u.side === turn); }
      const u: Unit = forced && elig(forced) ? forced : mine.sort((a, b) => this.threat(b) - this.threat(a))[0]; forced = null; u.fought = true; was.add(u.id); if (!this.engaged(u)) this.shuffle(u, '堆入'); await this.strike(u);
      if (u.side === s && this.cp[foe] >= 3 && this.canStrat(foe, 'core-counter-offensive', 2)) { const c = this.units.filter((q) => q.side === foe && elig(q) && !q.shocked).sort((a, b) => this.threat(b) - this.threat(a))[0]; if (c && this.threat(c) > 6 && this.units.some((q) => q.side === s && elig(q))) { await this.strat(foe, 'core-counter-offensive', 2, c); forced = c; } }
      turn = other(u.side);
    }
    for (const side of [s, foe]) for (const u of this.of(side)) if (was.has(u.id)) { if (this.engaged(u) || this.foes(u).some((f) => gap(u, f) <= 3)) { const before = this.engagedWith(u); this.shuffle(u, '鞏固'); for (const f of this.engagedWith(u)) if (!before.includes(f) && !f.fought && onBoard(f)) { f.fought = true; await this.strike(f); if (!alive(u)) break; } } else this.consolidateObj(u); }
  }
  threat(u: Unit) { return this.engagedWith(u).reduce((n, f) => Math.max(n, Math.min(this.bladePower(u, f), woundsLeft(f))), 0); }
  async strike(u: Unit) {
    const picks: { ci: number; w: Weapon; t: Unit; n: number; per: number }[] = []; const foes = this.engagedWith(u); if (!foes.length) return;
    u.comps.forEach((c, ci) => {
      const ms = live(u).filter((m) => m.c === ci); if (!ms.length || !c.blades.length) return; const avail = new Map<number, number>(); const reach = foes.map((t) => ({ t, n: ms.filter((m) => live(t).some((q) => edge(q, m) <= ENGAGE)).length })).filter((q) => q.n); if (!reach.length) return;
      const extra = c.blades.filter((w) => this.kw(w, /^EXTRA ATTACKS/)), main = c.blades.filter((w) => !this.kw(w, /^EXTRA ATTACKS/)); const ev = (w: Weapon, t: Unit, n: number) => Math.min(this.expect(w, t, { count: n, charged: u.charged }), woundsLeft(t)) * (t.points / Math.max(1, t.comps.reduce((k, x) => k + x.wpm * x.max, 0))); void avail;
      const tBest = reach.sort((a, b) => Math.max(...c.blades.map((w) => ev(w, b.t, b.n))) - Math.max(...c.blades.map((w) => ev(w, a.t, a.n))))[0]; let left = tBest.n; const seen = new Set<string>();
      for (const w of [...main].sort((a, b) => ev(b, tBest.t, 1) - ev(a, tBest.t, 1))) { if (left <= 0) break; if (seen.has(w.base)) continue; seen.add(w.base); const k = Math.min(left, Math.max(1, Math.ceil(w.count * ms.length / c.max))); picks.push({ ci, w, t: tBest.t, n: k, per: 1 }); left -= k; } for (const w of extra) picks.push({ ci, w, t: tBest.t, n: Math.min(tBest.n, Math.max(1, w.count)), per: 1 });
    });
    let precise = false; const lead = u.comps.some((c, i) => c.character && live(u).some((m) => m.c === i)); if (lead && this.cp[u.side] >= 2 && picks.some((p) => p.t.comps.length > 1 && live(p.t).some((m) => p.t.comps[m.c].lead)) && this.canStrat(u.side, 'core-epic-challenge', 1, u)) { await this.strat(u.side, 'core-epic-challenge', 1, u); precise = true; }
    await this.hooks.on?.('fire', { u, kind: 'melee' });
    for (const p of picks) { if (!alive(p.t)) continue; const dmg = u.comps[p.ci].damaged && live(u).some((m) => m.c === p.ci && m.hp <= u.comps[p.ci].damaged) ? -1 : 0; const r = this.resolve(u, p.ci, p.w, p.t, Array.from({ length: p.n }, () => ({ cover: false, half: false })), p.per, { melee: true, hitMod: dmg, precision: precise && u.comps[p.ci].character }); this.ev('melee', u.id, p.t.id, p.w.nameZh, r.models, r.attacks, r.hits, r.wounds, r.unsaved, r.lost); await this.hooks.on?.('attack', r); }
    const dl: any[] = []; await this.flushDemises(dl); if (dl.length) await this.hooks.on?.('losses', { lost: dl, why: '致命爆炸' });
  }
}
const ALL = Array.from({ length: N }, (_, i) => i);
const ONES = new Uint8Array(N).fill(1);
const NOVIS = { vis: false, full: false };
const P2D6 = (need: number) => { let n = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b >= need) n++; return n / 36; };
