import raw from '../data/battlefield-layouts-11e.json' with { type: 'json' };
import type { BattleLayoutId, ForceDispositionId } from '../types/schema.ts';

/** 戰場座標：短邊 44 吋為 x，長邊 60 吋為 y，左上角為原點；進攻方在上方或左方。 */
export type Pt = [number, number];
export type TerrainKind = 'dense' | 'light';
export type ObjectiveKind = 'home-attacker' | 'home-defender' | 'central' | 'expansion';

interface Shape { kind: string; poly: Pt[]; walls?: Pt[][] }
interface RawLayout {
  a: ForceDispositionId; b: ForceDispositionId; layout: BattleLayoutId; zone: string;
  /** [地形件, x, y, 角度]；每件都有一個對稱 180° 的同款件 */
  pieces: [string, number, number, number][];
  /** 官方標示為「單一地形區」的組合（地形區編號） */
  merged: number[][];
  objectives: [ObjectiveKind, number][];
}
const DATA = raw as unknown as {
  ruin: { halfW: number; halfH: number };
  corners: Record<string, Shape>;
  shapes: Record<string, { area: Pt[]; features: Shape[] }>;
  zones: Record<string, { attacker: Pt[]; territoryLine: [Pt, Pt] }>;
  layouts: RawLayout[];
};

export interface MapFeature { kind: TerrainKind; name: string; area: number; poly: Pt[]; walls: Pt[][] }
export interface MapObjective { kind: ObjectiveKind; group: number; x: number; y: number; areas: number[] }
export interface BattlefieldMap {
  id: string;
  /** true：a 方針由進攻方持有的圖；兩面都通用，只影響標題 */
  dispositions: [ForceDispositionId, ForceDispositionId];
  layout: BattleLayoutId;
  attackerZone: Pt[];
  defenderZone: Pt[];
  territoryLine: [Pt, Pt];
  areas: Pt[][];
  /** 每塊地形區屬於哪個合併群組（單一地形區） */
  groups: number[];
  features: MapFeature[];
  objectives: MapObjective[];
}

export const BOARD_W = 44;
export const BOARD_H = 60;
const flip = ([x, y]: Pt): Pt => [BOARD_W - x, BOARD_H - y];

function cornerPoint(corner: string, [u, v]: Pt): Pt {
  const { halfW: w, halfH: h } = DATA.ruin;
  if (corner === 'BL') return [-w + u, h - v];
  if (corner === 'TR') return [w - u, -h + v];
  if (corner === 'TL') return [-w + v, -h + u];
  return [w - v, h - u];
}

/** 把地形件代號展開成底板與地形物（以件的中心為原點） */
function pieceShape(code: string): { area: Pt[]; features: (Shape & { name: string })[] } {
  if (code.startsWith('ruin:')) {
    const { halfW: w, halfH: h } = DATA.ruin;
    const features = code.slice(5).split(',').map((part) => {
      const [corner, name] = part.split('=');
      const s = DATA.corners[name];
      const at = (pl: Pt[]) => pl.map((p) => cornerPoint(corner, p));
      return { name, kind: s.kind, poly: at(s.poly), walls: s.walls?.map(at) };
    });
    return { area: [[-w, -h], [w, -h], [w, h], [-w, h]], features };
  }
  const mirrored = code.endsWith('~');
  const name = mirrored ? code.slice(0, -1) : code;
  const at = (pl: Pt[]) => (mirrored ? pl.map(([x, y]): Pt => [-x, y]) : pl);
  const s = DATA.shapes[name];
  return { area: at(s.area), features: s.features.map((f) => ({ name, kind: f.kind, poly: at(f.poly), walls: f.walls?.map(at) })) };
}

function expand(l: RawLayout): BattlefieldMap {
  const areas: Pt[][] = [];
  const features: MapFeature[] = [];
  for (const [code, px, py, deg] of l.pieces) {
    const t = (deg * Math.PI) / 180;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const place = ([a, b]: Pt): Pt => [px + a * c - b * s, py + a * s + b * c];
    const shape = pieceShape(code);
    for (const mirror of [false, true]) {
      const at = (pl: Pt[]) => pl.map((p) => (mirror ? flip(place(p)) : place(p)));
      const area = areas.push(at(shape.area)) - 1;
      for (const f of shape.features) {
        features.push({ kind: f.kind as TerrainKind, name: f.name, area, poly: at(f.poly), walls: (f.walls ?? []).map(at) });
      }
    }
  }
  const groups = areas.map((_, i) => l.merged.find((m) => m.includes(i))?.[0] ?? i);
  const zone = DATA.zones[l.zone];
  return {
    id: `${l.a}__${l.b}__${l.layout}`,
    dispositions: [l.a, l.b],
    layout: l.layout,
    attackerZone: zone.attacker,
    defenderZone: zone.attacker.map(flip),
    territoryLine: zone.territoryLine,
    areas,
    groups,
    features,
    objectives: l.objectives.map(([kind, group]) => {
      const own = areas.flatMap((_, i) => (groups[i] === group ? [i] : []));
      const pts = own.flatMap((i) => areas[i]);
      const mid = (k: 0 | 1) => (Math.min(...pts.map((p) => p[k])) + Math.max(...pts.map((p) => p[k]))) / 2;
      return { kind, group, x: mid(0), y: mid(1), areas: own };
    }),
  };
}

const cache = new Map<string, BattlefieldMap>();

/** 依雙方部隊方針與 A／B／C 取得官方賽事地圖（方針先後不影響） */
export function getBattlefieldMap(
  one: ForceDispositionId,
  two: ForceDispositionId,
  layout: BattleLayoutId
): BattlefieldMap | null {
  const l = DATA.layouts.find(
    (x) => x.layout === layout && ((x.a === one && x.b === two) || (x.a === two && x.b === one))
  );
  if (!l) return null;
  const key = `${l.a}__${l.b}__${l.layout}`;
  const hit = cache.get(key) ?? expand(l);
  cache.set(key, hit);
  return hit;
}

export function listBattlefieldMaps(): BattlefieldMap[] {
  return DATA.layouts.map((l) => getBattlefieldMap(l.a, l.b, l.layout)!);
}

export function insidePoly([x, y]: Pt, poly: Pt[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

const inch = (n: number) => `${Math.round(n * 2) / 2}`;

/** "(6, 12)、(18, 12)…"：每個角離左邊和上邊幾吋，取到半吋 */
export function describeArea(poly: Pt[]): string {
  return poly.map(([x, y]) => `(${inch(x)}", ${inch(y)}")`).join('、');
}
