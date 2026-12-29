/**
 * 桌面場景與視線規則（單位：英吋；x 向右、y 向前、z 向上）。
 * 畫面（tabletop-view.ts）和答案用同一份場景資料，所以圖上看到的就是程式判定的。
 * 規則出處：官方核心規則 06.01（可見／完全可見）、13.02～13.11（地形、掩體、隱藏、遮蔽、實心）。
 */
export type P2 = readonly [number, number];
export type FigureKind = 'armor' | 'spiky' | 'bug' | 'scout' | 'tank';
/** 開闊、輕型、密集 */
export type TerrainKind = 'exposed' | 'light' | 'dense';

export interface SceneModel {
  id: string;
  /** 同一隊的模型不互相擋視線 */
  unit: string;
  team: 'me' | 'foe';
  fig: FigureKind;
  x: number;
  y: number;
  down?: boolean;
}

export interface SceneWall {
  kind: TerrainKind;
  a: P2;
  b: P2;
  /** 從 a 到 b 等距排列的高度，斷垣殘壁就靠這個 */
  heights: number[];
  /** 牆上的窗，只畫出來。3 吋以下的窗洞不能看穿（13.11） */
  windows?: { at: number; w: number; z0: number; z1: number }[];
}

export interface SceneArea {
  kind: TerrainKind;
  /** 凸多邊形 */
  poly: P2[];
}

export interface TableScene {
  models: SceneModel[];
  walls: SceneWall[];
  areas: SceneArea[];
  objective?: P2;
  /** 有好幾個據點時用這個；held 是誰站住了 */
  objectives?: { at: P2; held?: 'me' | 'foe' }[];
  /** 桌子的邊：x 從 -x 到 x，y 從 0 到 depth */
  board?: { x: number; depth: number };
}

export const FIGURE_SIZE: Record<FigureKind, { base: number; body: number; height: number }> = {
  armor: { base: 0.63, body: 0.45, height: 1.6 },
  spiky: { base: 0.63, body: 0.45, height: 1.6 },
  bug: { base: 0.56, body: 0.45, height: 1.3 },
  scout: { base: 0.5, body: 0.38, height: 1.5 },
  tank: { base: 2, body: 1.6, height: 2.7 },
};

export const DETECTION_RANGE = 15;
export const GONE_TO_GROUND_RANGE = 12;
export const OBJECTIVE_MARKER_RADIUS = 20 / 25.4;

const isFootSoldier = (m: SceneModel) => m.fig !== 'tank';
export const baseRadius = (m: SceneModel) => FIGURE_SIZE[m.fig].base;

/** 量距離一律從底座邊緣到底座邊緣 */
export const gapBetween = (a: SceneModel, b: SceneModel) =>
  Math.max(0, Math.hypot(a.x - b.x, a.y - b.y) - baseRadius(a) - baseRadius(b));

/** 線段 pq 和 ab 的交點，傳回各自的比例 */
function cross(p: P2, q: P2, a: P2, b: P2): { t: number; s: number } | null {
  const rx = q[0] - p[0];
  const ry = q[1] - p[1];
  const sx = b[0] - a[0];
  const sy = b[1] - a[1];
  const d = rx * sy - ry * sx;
  if (Math.abs(d) < 1e-9) return null;
  const t = ((a[0] - p[0]) * sy - (a[1] - p[1]) * sx) / d;
  const s = ((a[0] - p[0]) * ry - (a[1] - p[1]) * rx) / d;
  return t >= 0 && t <= 1 && s >= 0 && s <= 1 ? { t, s } : null;
}

const edges = (poly: P2[]) => poly.map((p, i) => [p, poly[(i + 1) % poly.length]] as const);

function pointInPoly(p: P2, poly: P2[]): boolean {
  let inside = false;
  for (const [a, b] of edges(poly)) {
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

function distToSegment(p: P2, a: P2, b: P2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

/** 底座有任何一部分在範圍裡就算在裡面（01.04.01） */
export function isInArea(m: SceneModel, area: SceneArea): boolean {
  const p: P2 = [m.x, m.y];
  return pointInPoly(p, area.poly) || edges(area.poly).some(([a, b]) => distToSegment(p, a, b) <= baseRadius(m));
}

export function wallHeightAt(wall: SceneWall, s: number): number {
  const n = wall.heights.length - 1;
  if (n < 1) return wall.heights[0] ?? 0;
  const i = Math.min(n - 1, Math.floor(s * n));
  const f = s * n - i;
  return wall.heights[i] * (1 - f) + wall.heights[i + 1] * f;
}

/** 有輕型或密集地形的地形區會遮蔽視線（13.10） */
const isObscuring = (area: SceneArea) => area.kind !== 'exposed';

type P3 = readonly [number, number, number];

/** 模型面向對方那一面的取樣點 */
function bodyPoints(m: SceneModel, towards: SceneModel): P3[] {
  const { body, height } = FIGURE_SIZE[m.fig];
  const d = Math.hypot(towards.x - m.x, towards.y - m.y) || 1;
  const px = -(towards.y - m.y) / d;
  const py = (towards.x - m.x) / d;
  return [-1, -0.5, 0, 0.5, 1].flatMap((k) =>
    [0.08, 0.35, 0.65, 0.95].map((z) => [m.x + px * k * body, m.y + py * k * body, z * height] as const)
  );
}

function isBlocked(from: P3, to: P3, scene: TableScene, areas: SceneArea[], walls: SceneWall[], bodies: SceneModel[]): boolean {
  const p: P2 = [from[0], from[1]];
  const q: P2 = [to[0], to[1]];
  if (areas.some((area) => edges(area.poly).some(([a, b]) => cross(p, q, a, b)))) return true;
  if (walls.some((w) => {
    const hit = cross(p, q, w.a, w.b);
    return hit !== null && from[2] + (to[2] - from[2]) * hit.t < wallHeightAt(w, hit.s);
  })) return true;
  return bodies.some((m) => {
    const { body, height } = FIGURE_SIZE[m.fig];
    if (distToSegment([m.x, m.y], p, q) >= body) return false;
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const t = ((m.x - p[0]) * (q[0] - p[0]) + (m.y - p[1]) * (q[1] - p[1])) / (len * len);
    return from[2] + (to[2] - from[2]) * t < height;
  });
}

export interface ModelSight {
  /** 看得到任何一部分 */
  visible: boolean;
  /** 面向你的每一部分都看得到 */
  fully: boolean;
  hidden: boolean;
}

export interface SightOptions {
  /** 目標這回合或上回合開過槍，就不能隱藏 */
  targetShot?: boolean;
}

export function getModelSight(scene: TableScene, from: SceneModel, to: SceneModel, options: SightOptions = {}): ModelSight {
  const areas = scene.areas.filter((a) => isObscuring(a) && !isInArea(from, a) && !isInArea(to, a));
  const others = scene.models.filter((m) => !m.down && m.unit !== from.unit && m.unit !== to.unit);
  const eyes = bodyPoints(from, to);
  const seen = (walls: SceneWall[], bodies: SceneModel[]) =>
    bodyPoints(to, from).map((point) => eyes.some((eye) => !isBlocked(eye, point, scene, areas, walls, bodies)));
  const parts = seen(scene.walls, others);
  const fully = parts.every(Boolean);
  const inHidingPlace = isFootSoldier(to) && scene.areas.some((a) => isObscuring(a) && isInArea(to, a));
  const hidden = inHidingPlace && !options.targetShot;
  let visible = parts.some(Boolean);
  if (visible && hidden) {
    const behindDense = !seen(scene.walls.filter((w) => w.kind === 'dense'), []).every(Boolean);
    visible = gapBetween(from, to) <= (behindDense ? GONE_TO_GROUND_RANGE : DETECTION_RANGE);
  }
  return { visible, fully: visible && fully, hidden };
}

/** none：不能選為目標；cover：能打，但命中難 1 點；clear：能打，照原本的數字 */
export type SightVerdict = 'none' | 'cover' | 'clear';

/** 一個模型對一整隊：看得到任何一個就能打；要「每一個」都符合條件才有掩體（13.08） */
export function judgeSight(scene: TableScene, shooterId: string, targetUnit: string, options: SightOptions = {}): SightVerdict {
  const from = scene.models.find((m) => m.id === shooterId);
  const targets = scene.models.filter((m) => m.unit === targetUnit && !m.down);
  if (!from || targets.length === 0) return 'none';
  const sights = targets.map((m) => ({ m, sight: getModelSight(scene, from, m, options) }));
  if (!sights.some((s) => s.sight.visible)) return 'none';
  // 掩體只看地形擋不擋，別隊的模型擋住不算
  const terrainOnly: TableScene = { ...scene, models: [from, ...targets] };
  const covered = targets.every(
    (m) =>
      (isFootSoldier(m) && scene.areas.some((a) => isInArea(m, a))) ||
      !getModelSight(terrainOnly, from, m, { targetShot: true }).fully
  );
  return covered ? 'cover' : 'clear';
}
