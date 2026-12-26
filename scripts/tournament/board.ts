/** 桌面幾何：官方地圖、可站位置、可通行路徑、視線。單位都是吋。 */
import { BOARD_H, BOARD_W, insidePoly, type BattlefieldMap, type Pt } from '../../src/core/battlefield-map.ts';

export const STEP = 0.5;
export const GW = BOARD_W / STEP + 1;
export const GH = BOARD_H / STEP + 1;
export const N = GW * GH;
export const cellOf = (x: number, y: number) =>
  Math.min(GH - 1, Math.max(0, Math.round(y / STEP))) * GW + Math.min(GW - 1, Math.max(0, Math.round(x / STEP)));
export const cx = (c: number) => (c % GW) * STEP;
export const cy = (c: number) => Math.floor(c / GW) * STEP;

export function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay; const l = dx * dx + dy * dy;
  const t = l < 1e-9 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
export function polyDist(x: number, y: number, p: Pt[]) {
  if (insidePoly([x, y], p)) return 0;
  let d = 1e9;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) d = Math.min(d, segDist(x, y, p[j][0], p[j][1], p[i][0], p[i][1]));
  return d;
}
const side = (ax: number, ay: number, bx: number, by: number, px: number, py: number) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
interface Box { x0: number; y0: number; x1: number; y1: number }
const boxOf = (p: Pt[]): Box => ({ x0: Math.min(...p.map((q) => q[0])), y0: Math.min(...p.map((q) => q[1])), x1: Math.max(...p.map((q) => q[0])), y1: Math.max(...p.map((q) => q[1])) });
function segHits(ax: number, ay: number, bx: number, by: number, p: Pt[], b: Box) {
  if (Math.max(ax, bx) < b.x0 || Math.min(ax, bx) > b.x1 || Math.max(ay, by) < b.y0 || Math.min(ay, by) > b.y1) return false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [cx1, cy1] = p[j], [dx, dy] = p[i];
    const s1 = side(ax, ay, bx, by, cx1, cy1), s2 = side(ax, ay, bx, by, dx, dy);
    if (s1 > 0 === s2 > 0) continue;
    const s3 = side(cx1, cy1, dx, dy, ax, ay), s4 = side(cx1, cy1, dx, dy, bx, by);
    if (s3 > 0 !== s4 > 0) return true;
  }
  return insidePoly([ax, ay], p);
}

/** 移動類型：foot＝可穿過廢墟牆；heavy＝要繞過密集地形；sky＝飛越 */
export type MoveClass = 'foot' | 'heavy' | 'sky';

export class Board {
  map: BattlefieldMap;
  groups: { id: number; polys: Pt[][]; box: Box; obscuring: boolean }[];
  /** 每格屬於哪些合併地形區（索引） */
  private solid: { poly: Pt[]; box: Box }[];
  private endBlock: { poly: Pt[]; box: Box; ruin: boolean }[];
  private endCache = new Map<string, Uint8Array>();
  private pathCache = new Map<string, Uint8Array>();
  private fields = new Map<string, Float32Array>();
  constructor(map: BattlefieldMap) {
    this.map = map;
    const ids = [...new Set(map.groups)];
    this.groups = ids.map((id) => {
      const polys = map.areas.filter((_, i) => map.groups[i] === id);
      return { id, polys, box: boxOf(polys.flat()), obscuring: map.features.some((f) => map.groups[f.area] === id) };
    });
    const dense = map.features.filter((f) => f.kind === 'dense');
    // 廢墟的牆就是實心面；其他密集件整塊實心
    this.solid = dense.flatMap((f) => (f.walls.length ? f.walls : [f.poly])).map((poly) => ({ poly, box: boxOf(poly) }));
    this.endBlock = [
      ...dense.flatMap((f) => (f.walls.length ? f.walls : [f.poly])).map((poly) => ({ poly, box: boxOf(poly), ruin: false })),
      ...dense.filter((f) => f.walls.length).map((f) => ({ poly: f.poly, box: boxOf(f.poly), ruin: true })),
      ...map.features.filter((f) => f.kind === 'light').map((f) => ({ poly: f.poly, box: boxOf(f.poly), ruin: false })),
    ];
  }
  private hits(x: number, y: number, r: number, list: { poly: Pt[]; box: Box }[]) {
    return list.some(({ poly, box }) => x + r > box.x0 && x - r < box.x1 && y + r > box.y0 && y - r < box.y1 && polyDist(x, y, poly) < r - 0.02);
  }
  /** 能不能停在這裡（不超出桌邊、不壓在牆或矮牆上；大型模型不能卡進廢墟樓板） */
  canEndAt(x: number, y: number, r: number, foot: boolean) {
    if (x < r || y < r || x > BOARD_W - r || y > BOARD_H - r) return false;
    return !this.hits(x, y, r, this.endBlock.filter((e) => !e.ruin || !foot));
  }
  endGrid(r: number, foot: boolean) {
    const k = `${r.toFixed(2)}${foot}`; let g = this.endCache.get(k);
    if (!g) { g = new Uint8Array(N); for (let c = 0; c < N; c++) g[c] = this.canEndAt(cx(c), cy(c), r, foot) ? 1 : 0; this.endCache.set(k, g); }
    return g;
  }
  /** 能不能經過這裡 */
  pathGrid(r: number, cls: MoveClass) {
    const rr = cls === 'heavy' ? r : 0; const k = `${rr.toFixed(2)}${cls}`; let g = this.pathCache.get(k);
    if (!g) {
      g = new Uint8Array(N); const dense = this.endBlock.filter((e) => this.solid.some((s) => s.poly === e.poly) || e.ruin);
      for (let c = 0; c < N; c++) {
        const x = cx(c), y = cy(c); const m = cls === 'heavy' ? r : 0;
        g[c] = x >= m && y >= m && x <= BOARD_W - m && y <= BOARD_H - m && (cls !== 'heavy' || !this.hits(x, y, r, dense)) ? 1 : 0;
      }
      this.pathCache.set(k, g);
    }
    return g;
  }
  /** 從目標格往外算每格的路程（忽略模型），給 AI 找路用 */
  field(sources: number[], r: number, cls: MoveClass, key: string) {
    const k = `${key}|${cls === 'heavy' ? r.toFixed(2) : ''}${cls}`; let f = this.fields.get(k);
    if (!f) { f = flood(sources.map((c) => [c, 0]), this.pathGrid(r, cls), 1e9).dist; if (!key.startsWith('~')) this.fields.set(k, f); }
    return f;
  }
  groupsAt(x: number, y: number) {
    const out: number[] = [];
    this.groups.forEach((g, i) => { if (x >= g.box.x0 && x <= g.box.x1 && y >= g.box.y0 && y <= g.box.y1 && g.polys.some((p) => insidePoly([x, y], p))) out.push(i); });
    return out;
  }
  /** 底盤有任何部分在地形區內就算「在內」 */
  touching(x: number, y: number, r: number, group: number) {
    const g = this.groups.find((q) => q.id === group)!;
    if (x + r < g.box.x0 || x - r > g.box.x1 || y + r < g.box.y0 || y - r > g.box.y1) return false;
    return g.polys.some((p) => polyDist(x, y, p) <= r);
  }
  groupDist(x: number, y: number, group: number) {
    return Math.min(...this.groups.find((q) => q.id === group)!.polys.map((p) => polyDist(x, y, p)));
  }
  /** 一條視線：'' 暢通；'solid' 被實心地形擋住；'area' 穿過遮蔽地形區 */
  ray(ax: number, ay: number, bx: number, by: number, skip: number[]): '' | 'solid' | 'area' {
    for (const s of this.solid) if (segHits(ax, ay, bx, by, s.poly, s.box)) return 'solid';
    for (let i = 0; i < this.groups.length; i++) {
      const g = this.groups[i];
      if (!g.obscuring || skip.includes(i)) continue;
      if (g.polys.some((p) => segHits(ax, ay, bx, by, p, g.box))) return 'area';
    }
    return '';
  }
}

/** 二元堆 Dijkstra；allowed[c]=1 才能經過；回傳距離與可達格 */
export function flood(src: [number, number][], allowed: Uint8Array, limit: number, extra?: Uint8Array) {
  const dist = new Float32Array(N).fill(1e9); const heapC: number[] = []; const heapD: number[] = []; const reach: number[] = [];
  const push = (c: number, d: number) => {
    let i = heapC.length; heapC.push(c); heapD.push(d);
    while (i > 0) { const p = (i - 1) >> 1; if (heapD[p] <= d) break; heapC[i] = heapC[p]; heapD[i] = heapD[p]; i = p; }
    heapC[i] = c; heapD[i] = d;
  };
  for (const [c, d] of src) if (d <= limit && d < dist[c]) { dist[c] = d; push(c, d); }
  while (heapC.length) {
    const c = heapC[0], d = heapD[0]; const lc = heapC.pop()!, ld = heapD.pop()!; const n = heapC.length;
    if (n) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= n) break; if (k + 1 < n && heapD[k + 1] < heapD[k]) k++; if (heapD[k] >= ld) break; heapC[i] = heapC[k]; heapD[i] = heapD[k]; i = k; } heapC[i] = lc; heapD[i] = ld; }
    if (d > dist[c]) continue;
    reach.push(c); const x = c % GW, y = (c / GW) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const k = ny * GW + nx; if (!allowed[k] || (extra && extra[k])) continue;
      const nd = d + (dx && dy ? STEP * Math.SQRT2 : STEP); if (nd <= limit && nd < dist[k]) { dist[k] = nd; push(k, nd); }
    }
  }
  return { dist, reach };
}
