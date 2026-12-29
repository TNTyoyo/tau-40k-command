import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FIGURE_SIZE, OBJECTIVE_MARKER_RADIUS, type P2, type SceneModel, type TableScene } from '../../core/tabletop.ts';
import {
  boxFaces, circlePoints, createProjector, mixCamera, orbitCamera, overviewCamera, VIEW_H, VIEW_W, wallFaces,
  type Camera, type Face, type Projector, type V3,
} from '../../core/tabletop-view.ts';

/** 自己畫的小模型：100 單位＝1 吋，腳底在 (0,0) */
const Armor: React.FC<{ back: boolean; spiky: boolean }> = ({ back, spiky }) => {
  const pack = (
    <g className="tt-dark">
      <path d="M-27-132h54v34h-54Z" />
      <circle cx="-25" cy="-134" r="10" /><circle cx="25" cy="-134" r="10" />
      {spiky && <path d="M-30-140-46-176-18-144ZM30-140 46-176 18-144Z" />}
    </g>
  );
  return (
    <>
      {!back && pack}
      <path className="tt-main" d="M-38 0-32-34-34-66-6-70-5 0ZM38 0 32-34 34-66 6-70 5 0Z" />
      <path className="tt-dark" d="M-33-34h26v9h-27ZM33-34H7v9h27Z" />
      <path className="tt-main" d="M-29-62-37-112 0-124 37-112 29-62Z" />
      {back ? pack : <path className="tt-trim" d="M-19-104 0-97 19-104 14-88 0-92-14-88Z" />}
      <path className="tt-main" d="M-15-120v-23Q0-164 15-143v23Z" />
      {spiky && <path className="tt-trim" d="M-14-144-28-166-6-152ZM14-144 28-166 6-152Z" />}
      {!back && <path className="tt-eye" d="M-11-139-2-135v4l-9-2ZM11-139 2-135v4l9-2Z" />}
      <path className="tt-main" d="M-62-106q3-23 23-24 14 2 15 24-17 14-38 0ZM62-106q-3-23-23-24-14 2-15 24 17 14 38 0Z" />
      <path className="tt-line" d="M-61-104q18 13 37-1M61-104q-18 13-37-1" />
      {!back && <path className="tt-dark" d="M-44-92h74v-7h16v5h22v8H46v7H24l-4 13H8l2-12h-54Z" />}
      <path className="tt-shade" d="M4-122 37-112 62-106 38-90 30-62 34-66 38 0H6Z" />
    </>
  );
};

const Scout: React.FC<{ back: boolean }> = ({ back }) => (
  <>
    <path className="tt-dark" d="M-24 0-20-62h15L-5 0ZM24 0 20-62H5L5 0Z" />
    <path className="tt-main" d="M-27-20h21l-2-28h-16ZM27-20H6l2-28h16Z" />
    <path className="tt-main" d="M-21-56-26-106 0-114 26-106 21-56Z" />
    <path className="tt-dark" d="M-21-68h42v8h-42Z" />
    <path className="tt-dark" d="M12-148 20-172 18-146Z" />
    <path className="tt-main" d="M-18-112-20-134-12-149H10L20-134 17-112Z" />
    {back ? <path className="tt-dark" d="M-16-104h32v32h-32Z" /> : <><path className="tt-line" d="M-19-126H19" /><circle className="tt-eye" cx="7" cy="-134" r="5" /></>}
    <path className="tt-main" d="M-52-76-50-114-20-116-20-80Z" />
    <path className="tt-line" d="M-51-90-20-92" />
    {!back && <path className="tt-dark" d="M-34-86H14v-6h48v7H34v7H10L6-66H-4l1-12h-31Z" />}
    <path className="tt-shade" d="M4-149h6l10 15-3 22 9 6-5 48 6 36-3 20H6Z" />
  </>
);

/** 前傾的蟲：低身、長頭冠、兩把鐮刀臂、反折的腳 */
const Bug: React.FC<{ back: boolean }> = ({ back }) => (
  <>
    <path className="tt-dark" d="M-22-46-50-52-40-22-52 0h14l10-24-6-14 18 2ZM22-46 50-52 40-22 52 0H38L28-24l6-14-18 2Z" />
    <path className="tt-trim" d="M-26-78-54-98-60-128-42-104-20-90ZM26-78 54-98 60-128 42-104 20-90Z" />
    {back && <path className="tt-main" d="M-9-44Q-2-14 22-8L48-14Q22-22 11-46Z" />}
    <path className="tt-main" d="M-26-40Q-38-66-24-88 0-104 24-88 38-66 26-40 0-26-26-40Z" />
    <path className="tt-line" d="M-29-54Q0-68 29-54M-29-70Q0-84 29-70" />
    {back ? (
      <>
        <path className="tt-main" d="M-22-84-30-112-14-126 0-120 14-126 30-112 22-84 0-76Z" />
        <path className="tt-line" d="M0-120V-78M-14-124-10-82M14-124 10-82" />
      </>
    ) : (
      <>
        <path className="tt-main" d="M-20-92-34-122-12-116 0-128 12-116 34-122 20-92 10-70H-10Z" />
        <path className="tt-eye" d="M-16-96-6-90v5l-9-4ZM16-96 6-90v5l9-4Z" />
        <path className="tt-trim" d="M-9-74-5-60-2-73ZM9-74 5-60 2-73Z" />
        <path className="tt-dark" d="M-34-58-10-54 44-58v9L-6-42-32-46Z" />
      </>
    )}
    <path className="tt-shade" d="M3-122 12-116 30-114 20-88Q36-68 26-40 14-33 3-33Z" />
  </>
);

const wallColor = (f: Face) => `color-mix(in srgb, var(--tt-wall) ${Math.round(52 + f.light * 48)}%, #000)`;
const FaceShape: React.FC<{ f: Face; color?: string }> = ({ f, color }) => (
  <>
    {f.holes?.map((h) => <polygon key={h} points={h} className="tt-hole" />)}
    <path
      d={[f.points, ...(f.holes ?? [])].map((p) => `M${p}Z`).join('')}
      fillRule="evenodd"
      className="tt-face"
      fill={color ? `color-mix(in srgb, ${color} ${Math.round(45 + f.light * 50)}%, #0b0d10)` : wallColor(f)}
    />
  </>
);

const Tank: React.FC<{ m: SceneModel; pr: Projector; camera: Camera; color: string }> = ({ m, pr, camera, color }) => {
  const dir = m.team === 'me' ? 1 : -1;
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    boxFaces([m.x + x0, m.y + Math.min(y0 * dir, y1 * dir), z0], [m.x + x1, m.y + Math.max(y0 * dir, y1 * dir), z1], pr, camera);
  const treads: { faces: Face[]; dark: boolean }[] = [
    { faces: box(-1.6, -2, 0, -0.95, 2, 1.1), dark: true },
    { faces: box(0.95, -2, 0, 1.6, 2, 1.1), dark: true },
  ];
  // 靠相機的履帶後畫
  if (camera.eye[0] < m.x) treads.reverse();
  const barrel = box(-0.13, 0.8, 1.95, 0.13, 3, 2.2);
  const turret = box(-0.85, -1.1, 1.5, 0.85, 0.9, 2.6);
  const facesUs = (camera.eye[1] - m.y) * dir > 0;
  const parts = [
    treads[0],
    { faces: box(-0.95, -1.9, 0.3, 0.95, 1.9, 1.5), dark: false },
    treads[1],
    ...(facesUs ? [{ faces: turret, dark: false }, { faces: barrel, dark: true }] : [{ faces: barrel, dark: true }, { faces: turret, dark: false }]),
  ];
  return <g>{parts.flatMap((p, i) => p.faces.map((f, j) => <FaceShape key={`${i}-${j}`} f={f} color={p.dark ? 'var(--tt-iron)' : color} />))}</g>;
};

export interface SceneRay {
  from: P2;
  to: P2;
  tone: 'ok' | 'part' | 'bad' | 'plain';
  labelZh?: string;
}

const GLIDE_MS = 520;
const canGlide = () =>
  document.documentElement.dataset.fx !== 'off' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 換視角、走動時平順地移過去；關掉特效或減少動態效果時直接到位 */
function useGlide(camera: Camera, models: SceneModel[]) {
  const goal = { camera, models };
  const [shown, setShown] = useState(goal);
  const current = useRef(goal);
  const key = JSON.stringify([camera, models.map((m) => [m.id, m.x, m.y])]);
  const firstKey = useRef(key);
  useEffect(() => {
    if (firstKey.current === key) return;
    firstKey.current = key;
    const start = current.current;
    const put = (next: typeof goal) => { current.current = next; setShown(next); };
    if (!canGlide()) { put(goal); return; }
    let frame = 0;
    let began = 0;
    const tick = (now: number) => {
      began ||= now;
      const raw = Math.min(1, (now - began) / GLIDE_MS);
      const t = raw * raw * (3 - 2 * raw);
      put(raw >= 1 ? goal : {
        camera: mixCamera(start.camera, camera, t),
        models: models.map((m) => {
          const old = start.models.find((o) => o.id === m.id);
          return old ? { ...m, x: old.x + (m.x - old.x) * t, y: old.y + (m.y - old.y) * t } : m;
        }),
      });
      if (raw < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // key 已經包含鏡頭和位置
  }, [key]);
  // 倒下的人要馬上反映，不等動畫
  return { camera: shown.camera, models: models.map((m) => ({ ...m, ...(({ x, y }) => ({ x, y }))(shown.models.find((o) => o.id === m.id) ?? m) })) };
}

const NO_TURN = { yaw: 0, pitch: 0 };
/** 手指或滑鼠移動 1 px 轉幾度 */
const DEG_PER_PX = 0.45;

export const TabletopScene: React.FC<{
  scene: TableScene;
  camera: Camera;
  label: string;
  /** 從這個模型的眼睛看出去，所以不畫他自己 */
  hideId?: string;
  colors?: { me: string; foe: string };
  rays?: SceneRay[];
  /** 剛倒下的模型 */
  falling?: string[];
  tags?: { unit: string; textZh: string; below?: boolean; hot?: boolean }[];
  /** 可以拖曳轉視角；從模型的眼睛看時要關掉，不然看到的就不是他看到的 */
  orbit?: boolean;
  /** 地上的編號，對應下面的按鈕 */
  spots?: { at: P2; label: string; hot?: boolean }[];
  className?: string;
}> = ({ scene, camera: goalCamera, label, hideId, colors, rays = [], falling = [], tags = [], spots = [], orbit = true, className = '' }) => {
  const [overview, setOverview] = useState(false);
  const [turn, setTurn] = useState(NO_TURN);
  const drag = useRef<{ id: number; x: number; y: number; turning: boolean } | null>(null);
  const goalKey = JSON.stringify(goalCamera);
  // 換下一步或換視角時，回到替玩家安排好的方向
  useEffect(() => setTurn(NO_TURN), [goalKey]);
  const glided = useGlide(orbit && overview ? overviewCamera(scene) : goalCamera, scene.models);
  const { models } = glided;
  const turned = orbit && (turn.yaw !== 0 || turn.pitch !== 0);
  const camera = useMemo(() => (turned ? orbitCamera(glided.camera, turn.yaw, turn.pitch) : glided.camera), [glided.camera, turned, turn]);
  const rotate = (yaw: number, pitch: number) =>
    setTurn((t) => ({ yaw: (t.yaw + yaw) % 360, pitch: Math.max(-70, Math.min(70, t.pitch + pitch)) }));
  const pr = useMemo(() => createProjector(camera), [camera]);
  const colorOf = (m: SceneModel) => (m.team === 'me' ? colors?.me ?? 'var(--faction-primary)' : colors?.foe ?? 'var(--tt-foe)');
  const strip = (a: V3, b: V3, w: number) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const n: P2 = [(-dy / l) * w, (dx / l) * w];
    return pr.polygon([[a[0] - n[0], a[1] - n[1], a[2]], [a[0] + n[0], a[1] + n[1], a[2]], [b[0] + n[0], b[1] + n[1], b[2]], [b[0] - n[0], b[1] - n[1], b[2]]]);
  };
  const shown = models.filter((m) => m.id !== hideId && (!m.down || falling.includes(m.id)));

  const drawn: { depth: number; node: React.ReactNode }[] = [];
  scene.walls.forEach((w, wi) => wallFaces(w, pr, camera).forEach((faces, si) => {
    if (faces.length) drawn.push({ depth: faces[0].depth, node: <g key={`w${wi}-${si}`}>{faces.map((f, i) => <FaceShape key={i} f={f} />)}</g> });
  }));
  shown.forEach((m) => {
    const p = pr.point([m.x, m.y, 0]);
    if (!p) return;
    const depth = pr.toCamera([m.x, m.y, 0])[2];
    const color = colorOf(m);
    if (m.fig === 'tank') {
      drawn.push({ depth, node: <Tank key={m.id} m={m} pr={pr} camera={camera} color={color} /> });
      return;
    }
    const facing = m.team === 'me' ? 1 : -1;
    const back = (camera.eye[1] - m.y) * facing < 0;
    const base = pr.polygon(circlePoints(m.x, m.y, FIGURE_SIZE[m.fig].base, 16));
    const down = m.down;
    drawn.push({
      depth,
      node: (
        <g key={m.id} className="tt-model" data-down={down || undefined}>
          {base && <polygon points={base} className="tt-base" data-team={m.team} />}
          <g transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${(p.scale / 100).toFixed(4)})${down ? ' rotate(78)' : ''}`} style={{ '--tt-c': color } as React.CSSProperties}>
            {m.fig === 'bug' ? <Bug back={back} /> : m.fig === 'scout' ? <Scout back={back} /> : <Armor back={back} spiky={m.fig === 'spiky'} />}
          </g>
        </g>
      ),
    });
  });
  drawn.sort((a, b) => b.depth - a.depth);

  const { board } = scene;
  const rect = (x0: number, y0: number, x1: number, y1: number) => pr.polygon([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]);
  const ground = board ? rect(-board.x, 0, board.x, board.depth) : rect(-70, -70, 70, 90);
  const grid = board
    ? [
        ...[-12, -6, 0, 6, 12].map((v) => strip([v, 0, 0], [v, board.depth, 0], 0.03)),
        ...[5, 11, 17].map((v) => strip([-board.x, v, 0], [board.x, v, 0], 0.03)),
      ]
    : [-18, -12, -6, 0, 6, 12, 18, 24, 30].flatMap((v) => [
        strip([v - 6, -12, 0], [v - 6, 36, 0], 0.03),
        strip([-30, v, 0], [30, v, 0], 0.03),
      ]);
  const objectives: NonNullable<TableScene['objectives']> = [...(scene.objective ? [{ at: scene.objective }] : []), ...(scene.objectives ?? [])];
  const teamColor = { me: colors?.me ?? 'var(--faction-primary)', foe: colors?.foe ?? 'var(--tt-foe)' };
  return (
    <div
      className={`tt-wrap ${className}`}
      data-orbit={orbit || undefined}
      onPointerDown={orbit ? (e) => {
        if (e.button !== 0 || (e.target as Element).closest('button')) return;
        // 手指要先往左右移才算轉視角；直接上下滑是在捲頁面
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, turning: e.pointerType !== 'touch' };
        e.currentTarget.setPointerCapture(e.pointerId);
      } : undefined}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d?.id !== e.pointerId) return;
        if (!d.turning && Math.abs(e.clientX - d.x) < 6) return;
        rotate(-(e.clientX - d.x) * DEG_PER_PX, (e.clientY - d.y) * DEG_PER_PX);
        drag.current = { id: d.id, x: e.clientX, y: e.clientY, turning: true };
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
    >
    <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label={label} className="tt-scene">
      <rect width={VIEW_W} height={VIEW_H} className="tt-sky" />
      {ground && <polygon points={ground} className="tt-mat" />}
      {grid.map((d, i) => d && <polygon key={i} points={d} className="tt-grid" />)}
      {scene.areas.map((a, i) => {
        const d = pr.polygon(a.poly.map((p) => [p[0], p[1], 0] as V3));
        return d && <polygon key={i} points={d} className="tt-area" data-kind={a.kind} />;
      })}
      {objectives.flatMap(({ at, held }, n) => [3 + OBJECTIVE_MARKER_RADIUS, OBJECTIVE_MARKER_RADIUS].map((r, i) => {
        const d = pr.polygon(circlePoints(at[0], at[1], r));
        return d && <polygon key={`${n}-${i}`} points={d} className={i ? 'tt-marker' : 'tt-ring'} style={held && { fill: teamColor[held], stroke: i ? undefined : teamColor[held] }} data-held={held} />;
      }))}
      {drawn.map((d) => d.node)}
      {spots.map(({ at, label: text, hot }) => {
        const p = pr.point([at[0], at[1], 0]);
        return p && (
          <g key={text} className="tt-spot" data-hot={hot || undefined}>
            <circle cx={p.x} cy={p.y} r="10" />
            <text x={p.x} y={p.y + 4.6} textAnchor="middle">{text}</text>
          </g>
        );
      })}
      {rays.map((r, i) => {
        const a = pr.point([r.from[0], r.from[1], 1]);
        const b = pr.point([r.to[0], r.to[1], 1]);
        if (!a || !b) return null;
        return (
          <g key={i} className="tt-ray" data-tone={r.tone}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
            {r.labelZh && <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 7} textAnchor="middle">{r.labelZh}</text>}
          </g>
        );
      })}
      {tags.map(({ unit, textZh, below, hot }) => {
        const mine = shown.filter((m) => m.unit === unit);
        if (!mine.length) return null;
        const at = mine.map((m) => pr.point([m.x, m.y, below ? 0 : FIGURE_SIZE[m.fig].height + 0.2])).filter((p) => p !== null);
        if (!at.length) return null;
        const x = at.reduce((n, p) => n + p.x, 0) / at.length;
        const y = below ? Math.max(...at.map((p) => p.y)) + 28 : Math.min(...at.map((p) => p.y));
        return <text key={unit} x={Math.max(24, Math.min(VIEW_W - 24, x))} y={Math.min(VIEW_H - 6, Math.max(15, y - 5))} textAnchor="middle" className="tt-tag" data-hot={hot || undefined}>{textZh}</text>;
      })}
    </svg>
      {orbit && (
        <div className="tt-tools">
          <span aria-hidden="true">{turned || overview ? '' : '拖曳可轉視角'}</span>
          <button
            type="button"
            data-testid="scene-view"
            onClick={() => {
              setTurn(NO_TURN);
              setOverview(!turned && !overview);
            }}
          >
            {turned || overview ? '回原視角' : '看全局'}
          </button>
        </div>
      )}
    </div>
  );
};
