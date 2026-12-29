import type { P2, SceneModel, SceneWall, TableScene } from './tabletop.ts';
import { FIGURE_SIZE, wallHeightAt } from './tabletop.ts';

/** 很小的透視投影，只畫桌面場景用，不需要 3D 套件 */
export type V3 = readonly [number, number, number];

export interface Camera {
  eye: V3;
  look: V3;
  /** 水平視角（度） */
  fov: number;
}

export const VIEW_W = 360;
export const VIEW_H = 230;
const NEAR = 0.4;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export interface Projector {
  /** 相機座標：右、上、深度 */
  toCamera: (p: V3) => V3;
  /** 畫面座標；在相機後面時是 null */
  point: (p: V3) => { x: number; y: number; scale: number } | null;
  /** 多邊形轉成 SVG points，超出相機後方的部分會切掉 */
  polygon: (points: V3[]) => string | null;
  horizonY: number;
}

export function createProjector(camera: Camera): Projector {
  const forward = unit(sub(camera.look, camera.eye));
  const right = unit(cross3(forward, [0, 0, 1]));
  const up = cross3(right, forward);
  const f = VIEW_W / 2 / Math.tan((camera.fov * Math.PI) / 360);
  const toCamera = (p: V3): V3 => {
    const d = sub(p, camera.eye);
    return [dot(d, right), dot(d, up), dot(d, forward)];
  };
  const screen = (c: V3) => ({ x: VIEW_W / 2 + (c[0] / c[2]) * f, y: VIEW_H / 2 - (c[1] / c[2]) * f, scale: f / c[2] });
  const flat = Math.hypot(forward[0], forward[1]) || 1e-6;
  return {
    toCamera,
    point: (p) => {
      const c = toCamera(p);
      return c[2] < NEAR ? null : screen(c);
    },
    polygon: (points) => {
      const cam = points.map(toCamera);
      const out: V3[] = [];
      cam.forEach((a, i) => {
        const b = cam[(i + 1) % cam.length];
        if (a[2] >= NEAR) out.push(a);
        if (a[2] >= NEAR !== b[2] >= NEAR) {
          const t = (NEAR - a[2]) / (b[2] - a[2]);
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]);
        }
      });
      if (out.length < 3) return null;
      return out.map((c) => { const s = screen(c); return `${s.x.toFixed(1)},${s.y.toFixed(1)}`; }).join(' ');
    },
    horizonY: VIEW_H / 2 + (forward[2] / flat) * f,
  };
}

export interface Face {
  points: string;
  /** 0（暗）～1（亮） */
  light: number;
  /** 窗洞，畫的時候會挖空，看得到後面 */
  holes?: string[];
  depth: number;
}

const LIGHT = unit([-0.5, -0.75, 0.9]);

/** 凸體的一面；背對相機的不畫 */
function face(pr: Projector, camera: Camera, points: V3[], outward: V3, depth: number): Face | null {
  if (dot(sub(camera.eye, points[0]), outward) <= 0) return null;
  const drawn = pr.polygon(points);
  return drawn ? { points: drawn, light: Math.max(0, dot(unit(outward), LIGHT)), depth } : null;
}

/** 把牆切成一小段一小段，遮擋順序才會對 */
export function wallFaces(wall: SceneWall, pr: Projector, camera: Camera): Face[][] {
  const [ax, ay] = wall.a;
  const dx = wall.b[0] - ax;
  const dy = wall.b[1] - ay;
  const len = Math.hypot(dx, dy) || 1;
  const n: P2 = [-dy / len, dx / len];
  const th = wall.kind === 'dense' ? 0.16 : 0.22;
  const steps = wall.heights.length - 1;
  const at = (s: number, side: number, z: number): V3 => [ax + dx * s + n[0] * th * side, ay + dy * s + n[1] * th * side, z];
  return Array.from({ length: steps }, (_, i) => {
    const s0 = i / steps;
    const s1 = (i + 1) / steps;
    const h0 = wall.heights[i];
    const h1 = wall.heights[i + 1];
    const depth = pr.toCamera([ax + dx * ((s0 + s1) / 2), ay + dy * ((s0 + s1) / 2), 0])[2];
    const along: V3 = [dx / len, dy / len, 0];
    const back: V3 = [-along[0], -along[1], 0];
    const faces = [
      face(pr, camera, [at(s0, 1, h0), at(s1, 1, h1), at(s1, -1, h1), at(s0, -1, h0)], [0, 0, 1], depth),
      i === 0 ? face(pr, camera, [at(0, 1, 0), at(0, 1, h0), at(0, -1, h0), at(0, -1, 0)], back, depth) : null,
      i === steps - 1 ? face(pr, camera, [at(1, 1, 0), at(1, 1, h1), at(1, -1, h1), at(1, -1, 0)], along, depth) : null,
      ...[1, -1].flatMap((side) => {
        const out: V3 = [n[0] * side, n[1] * side, 0];
        const slab = face(pr, camera, [at(s0, side, 0), at(s0, side, h0), at(s1, side, h1), at(s1, side, 0)], out, depth);
        if (slab) slab.holes = (wall.windows ?? [])
          .filter((w) => w.at >= s0 && w.at < s1)
          .map((w) => {
            const half = w.w / 2 / len;
            const top = Math.min(w.z1, wallHeightAt(wall, w.at) - 0.2);
            return pr.polygon([at(w.at - half, side, w.z0), at(w.at - half, side, top), at(w.at + half, side, top), at(w.at + half, side, w.z0)]);
          })
          .filter((x): x is string => x !== null);
        return [slab];
      }),
    ];
    return faces.filter((x): x is Face => x !== null);
  });
}

/** 方塊的面，用來拼車輛 */
export function boxFaces(min: V3, max: V3, pr: Projector, camera: Camera): Face[] {
  const [x0, y0, z0] = min;
  const [x1, y1, z1] = max;
  return [
    face(pr, camera, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], 0),
    face(pr, camera, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], 0),
    face(pr, camera, [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], [-1, 0, 0], 0),
    face(pr, camera, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], 0),
    face(pr, camera, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], 0),
  ].filter((x): x is Face => x !== null);
}

export const circlePoints = (x: number, y: number, r: number, n = 24): V3[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI), 0] as const);

/** 從這個模型的眼睛看出去 */
export function eyeCamera(from: SceneModel, targets: SceneModel[]): Camera {
  const x = targets.reduce((n, t) => n + t.x, 0) / targets.length;
  const y = targets.reduce((n, t) => n + t.y, 0) / targets.length;
  const z = FIGURE_SIZE[from.fig].height * 0.92;
  const d = Math.hypot(x - from.x, y - from.y) || 1;
  const wide = Math.max(...targets.map((t) => Math.abs((t.x - from.x) * (y - from.y) - (t.y - from.y) * (x - from.x)) / d + FIGURE_SIZE[t.fig].body));
  const fov = Math.max(46, Math.min(66, (2 * 180 * Math.atan2(wide * 1.5 + 1, d)) / Math.PI));
  return { eye: [from.x, from.y, z], look: [x, y, z * 0.85], fov };
}

/** 坐在桌邊往前看；自動退到所有東西都進畫面為止 */
export function tableCamera(scene: TableScene, pitch = 36, yaw = 0): Camera {
  const pts: V3[] = [
    ...scene.models.flatMap((m) => {
      const r = FIGURE_SIZE[m.fig].base;
      return [[m.x - r, m.y - r, 0], [m.x + r, m.y + r, 0], [m.x, m.y, FIGURE_SIZE[m.fig].height + 0.5]] as V3[];
    }),
    ...scene.areas.flatMap((a) => a.poly.map((p) => [p[0], p[1], 0] as V3)),
    ...scene.walls.flatMap((w) => [[w.a[0], w.a[1], w.heights[0]], [w.b[0], w.b[1], w.heights[w.heights.length - 1]]] as V3[]),
    ...(scene.objectives ?? []).flatMap((o) => circlePoints(o.at[0], o.at[1], 3.8, 8)),
    ...(scene.objective ? circlePoints(scene.objective[0], scene.objective[1], 3.8, 8) : []),
  ];
  const lo = [0, 1].map((i) => Math.min(...pts.map((p) => p[i])));
  const hi = [0, 1].map((i) => Math.max(...pts.map((p) => p[i])));
  const look: V3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0.4];
  const a = (pitch * Math.PI) / 180;
  const b = (yaw * Math.PI) / 180;
  const dir: V3 = [-Math.sin(b) * Math.cos(a), -Math.cos(b) * Math.cos(a), Math.sin(a)];
  for (let d = 9; ; d += 0.75) {
    const camera: Camera = { eye: [look[0] + dir[0] * d, look[1] + dir[1] * d, look[2] + dir[2] * d], look, fov: 40 };
    const pr = createProjector(camera);
    const fits = pts.every((p) => {
      const s = pr.point(p);
      return s && s.x > 10 && s.x < VIEW_W - 10 && s.y > 12 && s.y < VIEW_H - 8;
    });
    if (fits || d > 90) return camera;
  }
}

/** 站在一隊人後面、越過肩膀看另一隊 */
export function shoulderCamera(from: SceneModel[], to: SceneModel[]): Camera {
  const mid = (ms: SceneModel[]): P2 => [ms.reduce((n, m) => n + m.x, 0) / ms.length, ms.reduce((n, m) => n + m.y, 0) / ms.length];
  const a = mid(from);
  const b = mid(to);
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const back = 6.5;
  return {
    eye: [a[0] - ((b[0] - a[0]) / d) * back, a[1] - ((b[1] - a[1]) / d) * back, 4.2],
    look: [a[0] + (b[0] - a[0]) * 0.7, a[1] + (b[1] - a[1]) * 0.7, 0.7],
    fov: 52,
  };
}

const RAD = Math.PI / 180;
/** 太低會鑽進桌面，太高站著的模型會看不懂 */
const PITCH_MIN = 8;
const PITCH_MAX = 72;

/** 繞著正在看的那一點轉：yaw 左右、pitch 高低（度） */
export function orbitCamera(camera: Camera, yaw: number, pitch: number): Camera {
  const v = sub(camera.eye, camera.look);
  const r = Math.hypot(...v) || 1;
  const now = Math.asin(v[2] / r) / RAD;
  const el = Math.max(Math.min(PITCH_MIN, now), Math.min(Math.max(PITCH_MAX, now), now + pitch)) * RAD;
  const az = Math.atan2(v[1], v[0]) + yaw * RAD;
  return {
    ...camera,
    eye: [camera.look[0] + r * Math.cos(el) * Math.cos(az), camera.look[1] + r * Math.cos(el) * Math.sin(az), camera.look[2] + r * Math.sin(el)],
  };
}

/** 從高處看整張桌子 */
export const overviewCamera = (scene: TableScene): Camera => tableCamera(scene, 62, -12);

const mixV = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mixCamera = (a: Camera, b: Camera, t: number): Camera => ({
  eye: mixV(a.eye, b.eye, t),
  look: mixV(a.look, b.look, t),
  fov: a.fov + (b.fov - a.fov) * t,
});
