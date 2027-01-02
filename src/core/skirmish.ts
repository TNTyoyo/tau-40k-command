import { ENGAGEMENT_INCHES } from './charge-roll.ts';
import { getWoundRollNeeded } from './math-engine.ts';
import type { DemoRoll, Rng } from './one-minute-demo.ts';
import {
  gapBetween, getModelSight, isInArea, judgeSight, OBJECTIVE_MARKER_RADIUS, baseRadius,
  type FigureKind, type P2, type SceneModel, type TableScene,
} from './tabletop.ts';
import {
  nodeAt, SKIRMISH_AREAS, SKIRMISH_BOARD, SKIRMISH_NODES, SKIRMISH_OBJECTIVES, SKIRMISH_WALLS,
  type SkirmishNode, type SkirmishSide,
} from '../data/skirmish-table.ts';

/**
 * 「小遭遇戰」的引擎：各兩隊、打 3 輪、搶 3 個據點，手機代擲骰子，對手由程式操作。
 * 移動、射擊、衝鋒、近戰的順序照核心規則；位置固定，陣營能力、強化和其他計謀都不算。
 * 全部是純函式，不讀寫玩家的軍表或對戰。
 */

export const SKIRMISH_ROUNDS = 3;
export const POINTS_PER_OBJECTIVE = 5;
/** 衝鋒擲 2D6，最遠 12 吋 */
const CHARGE_MAX = 12;
const GAP = 1.4;
/** 對手常走次好的一步，也比較不敢衝，第一次玩的人才有機會。改這些數字前先看 tests/skirmish.test.ts 的勝率 */
const FOE_SLIPS = 0.5;
const FOE_CAUTION = 0.1;

/** 每一場可以自己調的平衡；規則本身都一樣 */
export interface SkirmishSetup {
  foeFirst?: boolean;
  foeSlips?: number;
}

export interface SkirmishWeapon {
  nameZh: string;
  range: number;
  attacks: number;
  rapidFire: number;
  skill: number;
  strength: number;
  ap: number;
}

export interface SkirmishUnit {
  factionId: string;
  factionZh: string;
  unitZh: string;
  role: 'shoot' | 'fight';
  fig: FigureKind;
  models: number;
  woundsEach: number;
  move: number;
  toughness: number;
  save: number;
  invuln?: number;
  oc: number;
  ranged?: SkirmishWeapon;
  melee: SkirmishWeapon;
}

export type SquadId = 'me0' | 'me1' | 'foe0' | 'foe1';
type Phase = 'move' | 'shoot' | 'charge' | 'fight';

export interface SkirmishSquad extends SkirmishUnit {
  id: SquadId;
  side: SkirmishSide;
  /** 前排中央 */
  pos: P2;
  wounds: number;
  /** 這回合或上回合開過槍，就藏不住 */
  shotLately: boolean;
  charged: boolean;
  done: Record<Phase, boolean>;
}

export interface Attack {
  from: SquadId;
  to: SquadId;
  melee: boolean;
  /** 下一次要擲什麼；apply 是豁免擲完、等玩家決定要不要重擲 */
  stage: 'wound' | 'save' | 'apply';
  pending: number;
}

export interface Charge {
  from: SquadId;
  to: SquadId;
  need: number;
  dice: [number, number];
}

export type SkirmishEvent =
  /** short：往那裡走，但還沒走到 */
  | { kind: 'moved'; moves: { id: SquadId; node: SkirmishNode | null; short?: boolean }[] }
  | { kind: 'attacked'; from: SquadId; to: SquadId; melee: boolean; lost: number; killed: number; left: number }
  | { kind: 'charged'; from: SquadId; to: SquadId; need: number; dice: [number, number]; ok: boolean; rerolled?: boolean };

export interface SkirmishState {
  round: number;
  turn: SkirmishSide;
  phase: Phase | 'round-end' | 'over';
  squads: SkirmishSquad[];
  /** 你的指揮點 */
  cp: number;
  /** 每一輪誰先動 */
  first: SkirmishSide;
  foeSlips: number;
  /** 同一個計謀每階段只能用一次 */
  rerollUsed: boolean;
  attack: Attack | null;
  charge: Charge | null;
  score: Record<SkirmishSide, number>;
  /** 這一輪剛拿到的分數 */
  gained: Record<SkirmishSide, number> | null;
  lastFighter: SkirmishSide | null;
  /** 正在看的骰子和剛發生的事，下一個動作就換掉 */
  rolls: DemoRoll[];
  event: SkirmishEvent | null;
}

const other = (side: SkirmishSide): SkirmishSide => (side === 'me' ? 'foe' : 'me');
export const modelsOf = (s: SkirmishSquad) => Math.ceil(s.wounds / s.woundsEach);
export const isAlive = (s: SkirmishSquad) => s.wounds > 0;
export const squadOf = (s: SkirmishState, id: SquadId) => s.squads.find((q) => q.id === id)!;
const enemiesOf = (s: SkirmishState, q: SkirmishSquad) => s.squads.filter((e) => e.side !== q.side && isAlive(e));

const fresh = (): SkirmishSquad['done'] => ({ move: false, shoot: false, charge: false, fight: false });

export function startSkirmish(
  me: SkirmishUnit[],
  foe: SkirmishUnit[],
  { foeFirst = false, foeSlips = FOE_SLIPS }: SkirmishSetup = {}
): SkirmishState {
  const first: SkirmishSide = foeFirst ? 'foe' : 'me';
  const build = (side: SkirmishSide) => (u: SkirmishUnit, i: number): SkirmishSquad => ({
    ...u,
    id: `${side}${i}` as SquadId,
    side,
    pos: nodeAt(side, i === 0 ? 'start-left' : 'start-right'),
    wounds: u.models * u.woundsEach,
    shotLately: false,
    charged: false,
    done: fresh(),
  });
  return settle({
    round: 1,
    turn: first,
    first,
    foeSlips,
    phase: 'move',
    squads: [...me.map(build('me')), ...foe.map(build('foe'))],
    cp: 1,
    rerollUsed: false,
    attack: null,
    charge: null,
    score: { me: 0, foe: 0 },
    gained: null,
    lastFighter: null,
    rolls: [],
    event: null,
  });
}

// ── 桌面 ──────────────────────────────────────────────

/** 從中間往兩邊排，剩下的人才會留在中間 */
const COLUMNS = [0, -1, 1, -2, 2];
export function figuresOf(q: SkirmishSquad, pos: P2 = q.pos): SceneModel[] {
  const back = q.side === 'me' ? -1 : 1;
  const left = modelsOf(q);
  return Array.from({ length: q.models }, (_, i) => ({
    id: `${q.id}-${i}`,
    unit: q.id,
    team: q.side,
    fig: q.fig,
    x: pos[0] + COLUMNS[i % 5] * GAP,
    y: pos[1] + back * Math.floor(i / 5) * GAP,
    down: i >= left,
  }));
}
const standing = (q: SkirmishSquad, pos?: P2) => figuresOf(q, pos).filter((m) => !m.down);

export const getSkirmishScene = (s: SkirmishState): TableScene => ({
  models: s.squads.flatMap((q) => figuresOf(q)),
  walls: SKIRMISH_WALLS,
  areas: SKIRMISH_AREAS,
  objectives: SKIRMISH_OBJECTIVES.map((o) => ({ at: o.at, held: holderOf(s, o.at) })),
  board: SKIRMISH_BOARD,
});

/** 兩隊最近的兩個模型 */
export function closest(a: SkirmishSquad, b: SkirmishSquad, at?: P2): { gap: number; from: P2; to: P2 } {
  let best = { gap: Infinity, from: a.pos, to: b.pos };
  for (const m of standing(a, at)) for (const n of standing(b)) {
    const gap = gapBetween(m, n);
    if (gap < best.gap) best = { gap, from: [m.x, m.y], to: [n.x, n.y] };
  }
  return best;
}
export const isEngaged = (s: SkirmishState, q: SkirmishSquad) =>
  isAlive(q) && enemiesOf(s, q).some((e) => closest(q, e).gap <= ENGAGEMENT_INCHES);

const isOn = (m: SceneModel, at: P2) => Math.hypot(m.x - at[0], m.y - at[1]) - baseRadius(m) <= 3 + OBJECTIVE_MARKER_RADIUS;
export const controlAt = (s: SkirmishState, at: P2): Record<SkirmishSide, number> => {
  const sum = (side: SkirmishSide) =>
    s.squads.filter((q) => q.side === side).reduce((n, q) => n + q.oc * standing(q).filter((m) => isOn(m, at)).length, 0);
  return { me: sum('me'), foe: sum('foe') };
};
export function holderOf(s: SkirmishState, at: P2): SkirmishSide | undefined {
  const c = controlAt(s, at);
  return c.me > c.foe ? 'me' : c.foe > c.me ? 'foe' : undefined;
}

/** 站得下、不會撞到人、沒有走進或穿過敵人身邊 */
function fits(s: SkirmishState, q: SkirmishSquad, to: P2, charging = false): boolean {
  const now = standing(q);
  return standing(q, to).every((m, i) => {
    if (Math.abs(m.x) + baseRadius(m) > SKIRMISH_BOARD.x || m.y < 0 || m.y > SKIRMISH_BOARD.depth) return false;
    return s.squads.every((o) => o.id === q.id || !isAlive(o) || standing(o).every((n) => {
      const touch = baseRadius(m) + baseRadius(n);
      const d = Math.hypot(m.x - n.x, m.y - n.y);
      if (o.side === q.side || charging) return d >= touch - 1e-6;
      if (d - touch <= ENGAGEMENT_INCHES) return false;
      const [dx, dy] = [m.x - now[i].x, m.y - now[i].y];
      const t = Math.max(0, Math.min(1, ((n.x - now[i].x) * dx + (n.y - now[i].y) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(now[i].x + dx * t - n.x, now[i].y + dy * t - n.y) > touch;
    }));
  });
}

const nodeAtObjective = (node: SkirmishNode): P2 => SKIRMISH_OBJECTIVES.find((o) => o.id === node)!.at;
const same = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05;
export const nodeOf = (q: SkirmishSquad): SkirmishNode | null => SKIRMISH_NODES.find((n) => same(nodeAt(q.side, n), q.pos)) ?? null;

/** 這次移動走得到的位置，不含留在原地 */
export const reachable = (s: SkirmishState, q: SkirmishSquad): SkirmishNode[] =>
  isEngaged(s, q) ? [] : SKIRMISH_NODES.filter((n) => {
    const to = nodeAt(q.side, n);
    const d = Math.hypot(to[0] - q.pos[0], to[1] - q.pos[1]);
    return d > 0.05 && d <= q.move + 1e-6 && fits(s, q, to);
  });

/**
 * 每個位置都太遠時（衝鋒後會停在兩個位置中間），可以朝據點走到走不動為止；
 * 不然沒有敵人在身邊的隊伍也只能留在原地。
 */
export const headable = (s: SkirmishState, q: SkirmishSquad): SkirmishNode[] =>
  isEngaged(s, q) || reachable(s, q).length > 0
    ? []
    : SKIRMISH_OBJECTIVES.map((o) => o.id).filter((n) => !same(nodeAt(q.side, n), q.pos) && fits(s, q, walkTo(q, n)));

/** 朝這個位置走，最多走到移動力為止 */
export function walkTo(q: SkirmishSquad, node: SkirmishNode): P2 {
  const to = nodeAt(q.side, node);
  const [dx, dy] = [to[0] - q.pos[0], to[1] - q.pos[1]];
  const part = Math.min(1, q.move / (Math.hypot(dx, dy) || 1));
  return [q.pos[0] + dx * part, q.pos[1] + dy * part];
}

/** 選了這個位置之後，前排中央會站在哪裡 */
export function spotOf(s: SkirmishState, id: SquadId, node: SkirmishNode | null): P2 {
  const q = squadOf(s, id);
  if (!node) return q.pos;
  return headable(s, q).includes(node) ? walkTo(q, node) : nodeAt(q.side, node);
}

// ── 擲骰門檻和預估 ─────────────────────────────────────

export const woundNeed = (w: SkirmishWeapon, to: SkirmishUnit) => getWoundRollNeeded(w.strength, to.toughness);
export const saveNeed = (w: SkirmishWeapon, to: SkirmishUnit) => Math.max(2, Math.min(to.save - w.ap, to.invuln ?? 7));
const chance = (need: number) => Math.max(0, Math.min(5, 7 - need)) / 6;

export interface ShotGroup {
  dice: number;
  need: number;
  cover: boolean;
}

const shotCache = new Map<string, ShotGroup[]>();
/** 誰看得到、夠不夠近、有沒有掩體，都一個一個模型照桌面算 */
export function planShots(s: SkirmishState, from: SkirmishSquad, to: SkirmishSquad): ShotGroup[] {
  const gun = from.ranged;
  if (!gun || !isAlive(from) || !isAlive(to) || isEngaged(s, from) || isEngaged(s, to)) return [];
  const key = JSON.stringify([from.id, to.id, to.shotLately, gun, s.squads.map((q) => [q.fig, q.pos, modelsOf(q)])]);
  const known = shotCache.get(key);
  if (known) return known;
  const scene = getSkirmishScene(s);
  const targets = standing(to);
  const dice = { clear: 0, cover: 0 };
  for (const m of standing(from)) {
    const seen = targets.filter((t) => gapBetween(m, t) <= gun.range && getModelSight(scene, m, t, { targetShot: to.shotLately }).visible);
    if (!seen.length) continue;
    const verdict = judgeSight(scene, m.id, to.id, { targetShot: to.shotLately });
    if (verdict === 'none') continue;
    const near = seen.some((t) => gapBetween(m, t) <= gun.range / 2);
    dice[verdict] += gun.attacks + (near ? gun.rapidFire : 0);
  }
  const groups = ([['clear', 0], ['cover', 1]] as const)
    .map(([k, worse]) => ({ dice: dice[k], need: Math.min(6, gun.skill + worse), cover: k === 'cover' }))
    .filter((g) => g.dice > 0);
  if (shotCache.size > 500) shotCache.clear();
  shotCache.set(key, groups);
  return groups;
}
const planFight = (from: SkirmishSquad): ShotGroup[] => [{ dice: modelsOf(from) * from.melee.attacks, need: from.melee.skill, cover: false }];

/** 平均打倒幾個 */
function expectKills(groups: ShotGroup[], w: SkirmishWeapon, to: SkirmishSquad): number {
  const hits = groups.reduce((n, g) => n + g.dice * chance(g.need), 0);
  return Math.min(modelsOf(to), (hits * chance(woundNeed(w, to)) * (1 - chance(saveNeed(w, to)))) / to.woundsEach);
}
export const expectShots = (s: SkirmishState, from: SkirmishSquad, to: SkirmishSquad) =>
  from.ranged ? expectKills(planShots(s, from, to), from.ranged, to) : 0;
export const expectFight = (from: SkirmishSquad, to: SkirmishSquad) => expectKills(planFight(from), from.melee, to);

/** 衝到要擲幾點；最近的兩個模型要進到 2 吋內 */
export const chargeNeed = (from: SkirmishSquad, to: SkirmishSquad, at?: P2) =>
  Math.max(2, Math.ceil(closest(from, to, at).gap - ENGAGEMENT_INCHES - 1e-6));
export function chargeChance(need: number): number {
  let ways = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b >= need) ways++;
  return ways / 36;
}

/** 衝到之後站哪裡：盡量直直衝過去，貼著對方前排 */
function chargeSpot(s: SkirmishState, from: SkirmishSquad, to: SkirmishSquad): P2 | null {
  const dir = from.side === 'me' ? -1 : 1;
  const reach = baseRadius(figuresOf(from)[0]) + baseRadius(figuresOf(to)[0]) + 0.2;
  const y = to.pos[1] + dir * reach;
  const best = Math.max(to.pos[0] - 2 * GAP, Math.min(to.pos[0] + 2 * GAP, from.pos[0]));
  const tries = [best, ...[0, 1, -1, 2, -2, 3, -3].map((k) => to.pos[0] + k * GAP)];
  const x = tries.find((v) => fits(s, from, [v, y], true));
  return x === undefined ? null : [x, y];
}

export const shootTargets = (s: SkirmishState, q: SkirmishSquad) => enemiesOf(s, q).filter((e) => planShots(s, q, e).length > 0);
export const chargeTargets = (s: SkirmishState, q: SkirmishSquad) =>
  isEngaged(s, q) ? [] : enemiesOf(s, q).filter((e) => closest(q, e).gap <= CHARGE_MAX && chargeSpot(s, q, e));
export const fightTargets = (s: SkirmishState, q: SkirmishSquad) => enemiesOf(s, q).filter((e) => closest(q, e).gap <= ENGAGEMENT_INCHES);

// ── 建議：玩家的提示和對手的決定用同一套 ─────────────────────

export type MoveReason = 'take' | 'contest' | 'charge' | 'shoot' | 'cover' | 'hold' | 'closer' | 'none';

/** 站在這裡值多少；reason 是最主要的理由 */
export function rateSpot(s: SkirmishState, q: SkirmishSquad, to: P2): { value: number; reason: MoveReason } {
  const moved: SkirmishSquad = { ...q, pos: to };
  const next: SkirmishState = { ...s, squads: s.squads.map((o) => (o.id === q.id ? moved : o)) };
  const without: SkirmishState = { ...s, squads: s.squads.filter((o) => o.id !== q.id) };
  const parts: [MoveReason, number][] = [];
  const late = s.round === SKIRMISH_ROUNDS ? 1.6 : 1;
  for (const o of SKIRMISH_OBJECTIVES) {
    if (holderOf(without, o.at) === q.side) continue;
    const holder = holderOf(next, o.at);
    if (holder === q.side) parts.push([same(to, q.pos) ? 'hold' : 'take', 6 * late]);
    // 有沒有「擠」到，看的是這一隊站過去有沒有差，不是場上別的隊伍
    else if (!holder && holderOf(without, o.at)) parts.push(['contest', 3 * late]);
  }
  const foes = enemiesOf(s, q);
  if (q.ranged) {
    // 只用中間那個人看，算得快，差一點沒關係
    const scene = getSkirmishScene(next);
    const best = Math.max(0, ...foes.map((e) => {
      const gap = closest(moved, e).gap;
      const verdict = gap > q.ranged!.range || isEngaged(next, e) ? 'none' : judgeSight(scene, `${q.id}-0`, e.id, { targetShot: e.shotLately });
      if (verdict === 'none') return 0;
      const dice = modelsOf(q) * (q.ranged!.attacks + (gap <= q.ranged!.range / 2 ? q.ranged!.rapidFire : 0));
      return expectKills([{ dice, need: q.ranged!.skill + (verdict === 'cover' ? 1 : 0), cover: false }], q.ranged!, e) / e.models;
    }));
    parts.push(['shoot', best * 5]);
  }
  if (q.role === 'fight') {
    const best = Math.max(0, ...foes.map((e) => chargeChance(chargeNeed(moved, e)) * (expectFight(q, e) / e.models)));
    parts.push(['charge', best * 10]);
  }
  const inCover = standing(moved).every((m) => SKIRMISH_AREAS.some((a) => isInArea(m, a)));
  if (inCover) parts.push(['cover', q.role === 'shoot' ? 1.4 : 0.8]);
  const danger = q.role === 'shoot'
    ? Math.max(0, ...foes.filter((e) => e.role === 'fight').map((e) => chargeChance(chargeNeed(moved, e)))) * 1.2
    : 0;
  // 值很小的不算理由：打不到、衝不到的時候，不能說「這裡打得到敵人」
  const main = parts.filter((p) => p[1] >= 0.3).sort((a, b) => b[1] - a[1])[0] ?? ['none', 0];
  return { value: parts.reduce((n, p) => n + p[1], 0) - danger, reason: main[0] };
}

/** 朝還沒站住的據點走近，值一點點：沒有別的事好做才會選 */
const CLOSER = 0.5;

export interface MoveOption {
  node: SkirmishNode | null;
  /** 往 node 走，但這次走不到 */
  short?: boolean;
  value: number;
  reason: MoveReason;
}
/** 第一個是最推薦的；node 是 null 代表留在原地 */
export const moveOptions = (s: SkirmishState, q: SkirmishSquad): MoveOption[] => [
  ...[null, ...reachable(s, q)].map((node) => ({ node, ...rateSpot(s, q, node ? nodeAt(q.side, node) : q.pos) })),
  ...headable(s, q).map((node): MoveOption => {
    const { value, reason } = rateSpot(s, q, walkTo(q, node));
    const open = holderOf(s, nodeAtObjective(node)) !== q.side;
    return { node, short: true, value: value + (open ? CLOSER : 0), reason: reason === 'none' && open ? 'closer' : reason };
  }),
].sort((a, b) => b.value - a.value);

export const bestShot = (s: SkirmishState, q: SkirmishSquad) =>
  [...shootTargets(s, q)].sort((a, b) => expectShots(s, q, b) / b.models - expectShots(s, q, a) / a.models)[0];
/** 我方比對手多站住幾個據點 */
const lead = (s: SkirmishState, side: SkirmishSide) =>
  SKIRMISH_OBJECTIVES.reduce((n, o) => { const h = holderOf(s, o.at); return n + (h === side ? 1 : h ? -1 : 0); }, 0);

/** 值得衝的目標：勝算夠、打得贏對方的反擊，而且不會為了追人丟掉據點 */
export function bestCharge(s: SkirmishState, q: SkirmishSquad): SkirmishSquad | undefined {
  const rate = (e: SkirmishSquad) => {
    const left = Math.max(0, 1 - expectFight(q, e) / modelsOf(e));
    const fight = expectFight(q, e) / modelsOf(e) - (left * expectFight(e, q)) / modelsOf(q);
    const spot = chargeSpot(s, q, e)!;
    const ground = lead(patch(s, q.id, { pos: spot }), q.side) - lead(s, q.side);
    return chargeChance(chargeNeed(q, e)) * (fight * 1.5 + ground * 0.3);
  };
  const best = chargeTargets(s, q).map((e) => ({ e, value: rate(e) })).sort((a, b) => b.value - a.value)[0];
  return best && best.value > 0.05 + (q.side === 'foe' ? FOE_CAUTION : 0) && chargeNeed(q, best.e) <= 9 ? best.e : undefined;
}
const bestFight = (s: SkirmishState, q: SkirmishSquad) =>
  [...fightTargets(s, q)].sort((a, b) => expectFight(q, b) / b.models - expectFight(q, a) / a.models)[0];

// ── 現在輪到誰做什麼 ───────────────────────────────────

/** 剛衝鋒的先打，輪到回合的一方先選；之後雙方輪流 */
function nextFighter(s: SkirmishState): SkirmishSquad | undefined {
  const ready = s.squads.filter((q) => !q.done.fight && isEngaged(s, q));
  const first = ready.filter((q) => q.charged);
  const pool = first.length ? first : ready;
  const side = s.lastFighter ? other(s.lastFighter) : s.turn;
  return pool.find((q) => q.side === side) ?? pool[0];
}

/** 這個階段下一隊要行動的；沒有就是這個階段結束了 */
export function currentSquad(s: SkirmishState): SkirmishSquad | undefined {
  const mine = s.squads.filter((q) => q.side === s.turn && isAlive(q));
  switch (s.phase) {
    case 'move': return mine.find((q) => !q.done.move && !isEngaged(s, q));
    case 'shoot': return mine.find((q) => !q.done.shoot && shootTargets(s, q).length > 0);
    // 對手不想衝就直接略過，不用玩家按
    case 'charge': return mine.find((q) => !q.done.charge && (s.turn === 'me' ? chargeTargets(s, q).length > 0 : bestCharge(s, q)));
    case 'fight': return nextFighter(s);
    default: return undefined;
  }
}

const NEXT: Record<Phase, Phase | null> = { move: 'shoot', shoot: 'charge', charge: 'fight', fight: null };

/** 沒事可做的階段自動跳過，停在下一個有事的地方 */
function settle(s: SkirmishState): SkirmishState {
  while (!s.attack && !s.charge && s.phase !== 'round-end' && s.phase !== 'over') {
    if ((['me', 'foe'] as const).some((side) => !s.squads.some((q) => q.side === side && isAlive(q)))) return endRound(s);
    if (currentSquad(s)) return s;
    const next = NEXT[s.phase];
    if (next) s = { ...s, phase: next, rerollUsed: false, lastFighter: null };
    else if (s.turn === s.first) s = beginTurn(s, other(s.turn));
    else return endRound(s);
  }
  return s;
}

/** 每個回合一開始，雙方各拿 1 點指揮點 */
const beginTurn = (s: SkirmishState, turn: SkirmishSide): SkirmishState => ({
  ...s,
  turn,
  phase: 'move',
  cp: s.cp + 1,
  rerollUsed: false,
  lastFighter: null,
  squads: s.squads.map((q) => ({ ...q, done: fresh(), charged: false, shotLately: q.side === turn ? false : q.shotLately })),
});

function endRound(s: SkirmishState): SkirmishState {
  const held = (side: SkirmishSide) => SKIRMISH_OBJECTIVES.filter((o) => holderOf(s, o.at) === side).length * POINTS_PER_OBJECTIVE;
  const gained = { me: held('me'), foe: held('foe') };
  return { ...s, phase: 'round-end', gained, score: { me: s.score.me + gained.me, foe: s.score.foe + gained.foe } };
}

const wipedSide = (s: SkirmishState) => (['me', 'foe'] as const).find((side) => !s.squads.some((q) => q.side === side && isAlive(q)));
export function getSkirmishOutcome(s: SkirmishState): 'win' | 'lose' | 'tie' {
  const wiped = wipedSide(s);
  if (wiped) return wiped === 'foe' ? 'win' : 'lose';
  return s.score.me > s.score.foe ? 'win' : s.score.me < s.score.foe ? 'lose' : 'tie';
}
export const isWipeout = (s: SkirmishState) => wipedSide(s) !== undefined;

// ── 動作 ────────────────────────────────────────────

const patch = (s: SkirmishState, id: SquadId, change: Partial<SkirmishSquad>): SkirmishState => ({
  ...s,
  squads: s.squads.map((q) => (q.id === id ? { ...q, ...change } : q)),
});
const finish = (s: SkirmishState, id: SquadId, phase: Phase) => patch(s, id, { done: { ...squadOf(s, id).done, [phase]: true } });
const clear = (s: SkirmishState): SkirmishState => ({ ...s, rolls: [], event: null });

const d6 = (rng: Rng) => 1 + Math.floor(rng() * 6);
function roll(labelZh: string, count: number, need: number, rng: Rng): DemoRoll {
  const values = Array.from({ length: count }, () => d6(rng));
  return { labelZh, values, need, successes: values.filter((v) => v >= need).length };
}
const passed = (rolls: DemoRoll[]) => rolls.reduce((n, r) => n + r.successes, 0);

const isMyMove = (s: SkirmishState, id: SquadId, phase: Phase) =>
  s.turn === 'me' && s.phase === phase && !s.attack && !s.charge && currentSquad(s)?.id === id;

export function moveSquad(s: SkirmishState, id: SquadId, node: SkirmishNode | null): SkirmishState {
  const q = squadOf(s, id);
  if (!isMyMove(s, id, 'move')) return s;
  const short = node !== null && headable(s, q).includes(node);
  if (node && !short && !reachable(s, q).includes(node)) return s;
  const moved = patch(clear(s), id, { pos: spotOf(s, id, node) });
  return settle(finish({ ...moved, event: { kind: 'moved', moves: [{ id, node, ...(short ? { short } : {}) }] } }, id, 'move'));
}

/** 選好目標就直接擲命中 */
function beginAttack(s: SkirmishState, from: SkirmishSquad, to: SkirmishSquad, melee: boolean, rng: Rng): SkirmishState {
  const groups = melee ? planFight(from) : planShots(s, from, to);
  const who = from.side === 'foe' ? '對手命中' : '命中';
  const rolls = groups.map((g) => roll(g.cover ? `${who}（有掩體，難 1 點）` : who, g.dice, g.need, rng));
  const next = melee ? { ...s, lastFighter: from.side } : patch(s, from.id, { shotLately: true });
  return { ...next, rolls, event: null, attack: { from: from.id, to: to.id, melee, stage: 'wound', pending: passed(rolls) } };
}

export function shootAt(s: SkirmishState, id: SquadId, target: SquadId, rng: Rng = Math.random): SkirmishState {
  if (!isMyMove(s, id, 'shoot')) return s;
  const [from, to] = [squadOf(s, id), squadOf(s, target)];
  return shootTargets(s, from).includes(to) ? skipEmpty(beginAttack(s, from, to, false, rng)) : s;
}
export function fightWith(s: SkirmishState, id: SquadId, target: SquadId, rng: Rng = Math.random): SkirmishState {
  if (s.phase !== 'fight' || s.attack || currentSquad(s)?.id !== id || squadOf(s, id).side !== 'me') return s;
  const [from, to] = [squadOf(s, id), squadOf(s, target)];
  return fightTargets(s, from).includes(to) ? skipEmpty(beginAttack(s, from, to, true, rng)) : s;
}

function endAttack(s: SkirmishState, unsaved: number): SkirmishState {
  const { from, to, melee } = s.attack!;
  const target = squadOf(s, to);
  const wounds = Math.max(0, target.wounds - unsaved);
  const hit = patch(s, to, { wounds });
  const left = Math.ceil(wounds / target.woundsEach);
  const event: SkirmishEvent = { kind: 'attacked', from, to, melee, lost: target.wounds - wounds, killed: modelsOf(target) - left, left };
  return settle(finish({ ...hit, attack: null, event }, from, melee ? 'fight' : 'shoot'));
}

/** 沒有骰子可以往下帶，又沒辦法重擲，這次攻擊就結束 */
const skipEmpty = (s: SkirmishState): SkirmishState =>
  s.attack && s.attack.stage !== 'apply' && s.attack.pending === 0 && !canReroll(s) ? endAttack(s, 0) : s;

/** 擲下一種骰子：致傷，然後豁免 */
export function rollNext(s: SkirmishState, rng: Rng = Math.random): SkirmishState {
  const a = s.attack;
  if (!a) return s;
  if (a.pending === 0) return endAttack(s, 0);
  if (a.stage === 'apply') return endAttack(s, a.pending);
  const [from, to] = [squadOf(s, a.from), squadOf(s, a.to)];
  const weapon = a.melee ? from.melee : from.ranged!;
  if (a.stage === 'wound') {
    const r = roll(from.side === 'foe' ? '對手致傷' : '致傷', a.pending, woundNeed(weapon, to), rng);
    return skipEmpty({ ...s, rolls: from.side === 'foe' ? [...s.rolls, r] : [r], attack: { ...a, stage: 'save', pending: r.successes } });
  }
  const r = roll(to.side === 'me' ? '你的護甲' : '對手的護甲', a.pending, saveNeed(weapon, to), rng);
  const after: SkirmishState = { ...s, rolls: [r], attack: { ...a, stage: 'apply', pending: r.values.length - r.successes } };
  return canReroll(after) ? after : endAttack(after, after.attack!.pending);
}

/** 剩下的一次擲完，中間不停下來問要不要重擲 */
export function rollRest(s: SkirmishState, rng: Rng = Math.random): SkirmishState {
  const { attack } = s;
  if (!attack) return s;
  const shown: DemoRoll[] = [];
  let now = s;
  while (now.attack) {
    const next = rollNext(now, rng);
    if (now.attack.stage !== 'apply') shown.push(...next.rolls.filter((r) => !now.rolls.includes(r)));
    now = next;
  }
  return { ...now, rolls: shown };
}

/** 剛擲的是我的骰子、擲得比平均差、還有沒過的，才提醒可以用指揮重擲 */
export function canReroll(s: SkirmishState): boolean {
  if (s.cp < 1 || s.rerollUsed) return false;
  if (s.charge) return s.charge.dice[0] + s.charge.dice[1] < s.charge.need && squadOf(s, s.charge.from).side === 'me';
  if (!s.attack) return false;
  const attackerIsMe = squadOf(s, s.attack.from).side === 'me';
  if (attackerIsMe === (s.attack.stage === 'apply')) return false;
  const average = s.rolls.reduce((n, r) => n + r.values.length * chance(r.need), 0);
  return s.rolls.some((r) => r.successes < r.values.length) && passed(s.rolls) < average;
}

/** 花 1 點：攻擊和豁免只重擲 1 顆沒過的，衝鋒兩顆一起重擲 */
export function commandReroll(s: SkirmishState, rng: Rng = Math.random): SkirmishState {
  if (!canReroll(s)) return s;
  const paid = { ...s, cp: s.cp - 1, rerollUsed: true };
  if (s.charge) return resolveCharge({ ...paid, charge: { ...s.charge, dice: [d6(rng), d6(rng)] } }, true);
  // 兩排骰子門檻不同時，挑比較容易過的那一排
  const row = s.rolls.filter((r) => r.successes < r.values.length).sort((a, b) => a.need - b.need)[0];
  const at = row.values.findIndex((v) => v < row.need);
  const value = d6(rng);
  const ok = value >= row.need;
  const redone: DemoRoll = { ...row, values: row.values.map((v, i) => (i === at ? value : v)), rerolled: at, successes: row.successes + (ok ? 1 : 0) };
  const a = s.attack!;
  const pending = a.pending + (ok ? (a.stage === 'apply' ? -1 : 1) : 0);
  const next: SkirmishState = { ...paid, rolls: s.rolls.map((r) => (r === row ? redone : r)), attack: { ...a, pending } };
  return a.stage === 'apply' ? endAttack(next, pending) : skipEmpty(next);
}

export function chargeAt(s: SkirmishState, id: SquadId, target: SquadId | null, rng: Rng = Math.random): SkirmishState {
  if (!isMyMove(s, id, 'charge')) return s;
  if (!target) return settle(finish(clear(s), id, 'charge'));
  const [from, to] = [squadOf(s, id), squadOf(s, target)];
  if (!chargeTargets(s, from).includes(to)) return s;
  const rolled: SkirmishState = { ...clear(s), charge: { from: id, to: target, need: chargeNeed(from, to), dice: [d6(rng), d6(rng)] } };
  return canReroll(rolled) ? rolled : resolveCharge(rolled);
}
/** 沒衝到，也不重擲 */
export const acceptCharge = (s: SkirmishState) => (s.charge ? resolveCharge(s) : s);

function resolveCharge(s: SkirmishState, rerolled = false): SkirmishState {
  const c = s.charge!;
  const ok = c.dice[0] + c.dice[1] >= c.need;
  const spot = ok ? chargeSpot(s, squadOf(s, c.from), squadOf(s, c.to)) : null;
  const moved = spot ? patch(s, c.from, { pos: spot, charged: true }) : s;
  return settle(finish({ ...moved, charge: null, event: { kind: 'charged', ...c, ok, ...(rerolled ? { rerolled } : {}) } }, c.from, 'charge'));
}

/** 對手的下一個動作，一次一件事 */
export function foeActs(s: SkirmishState, rng: Rng = Math.random): SkirmishState {
  const q = currentSquad(s);
  if (!q || q.side !== 'foe' || s.attack || s.charge) return s;
  const now = clear(s);
  if (s.phase === 'move') {
    let next = now;
    const moves: { id: SquadId; node: SkirmishNode | null; short?: boolean }[] = [];
    for (const f of now.squads.filter((o) => o.side === 'foe' && isAlive(o) && !isEngaged(now, o))) {
      const [best, second] = moveOptions(next, squadOf(next, f.id));
      const { node, short } = second && rng() < s.foeSlips ? second : best;
      next = patch(next, f.id, { pos: spotOf(next, f.id, node) });
      next = finish(next, f.id, 'move');
      moves.push({ id: f.id, node, ...(short ? { short } : {}) });
    }
    return settle({ ...next, event: { kind: 'moved', moves } });
  }
  if (s.phase === 'charge') {
    const to = bestCharge(s, q)!;
    return resolveCharge({ ...now, charge: { from: q.id, to: to.id, need: chargeNeed(q, to), dice: [d6(rng), d6(rng)] } });
  }
  const melee = s.phase === 'fight';
  const to = (melee ? bestFight(s, q) : bestShot(s, q))!;
  const hit = skipEmpty(beginAttack(now, q, to, melee, rng));
  return hit.attack ? rollNext(hit, rng) : hit;
}

/** 看完這一輪的分數，往下一輪；最後一輪或有一邊全滅就結束 */
export function nextRound(s: SkirmishState): SkirmishState {
  if (s.phase !== 'round-end') return s;
  const done = clear({ ...s, gained: null });
  if (s.round >= SKIRMISH_ROUNDS || isWipeout(s)) return { ...done, phase: 'over' };
  return settle(beginTurn({ ...done, round: s.round + 1 }, s.first));
}
