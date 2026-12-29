import type { P2, SceneArea, SceneWall } from '../core/tabletop.ts';

/**
 * 「小遭遇戰」的桌面：30×22 吋，左右前後轉 180 度完全對稱，兩邊一樣公平。
 * 位置是固定的幾個點，玩家不用自己量。距離和站不站得下由 tests/skirmish.test.ts 核對。
 */
export type SkirmishNode = 'left' | 'centre' | 'right' | 'ruins' | 'open' | 'start-left' | 'start-right';
export type SkirmishSide = 'me' | 'foe';

export const SKIRMISH_BOARD = { x: 15, depth: 22 };
export const SKIRMISH_OBJECTIVES: { id: 'left' | 'centre' | 'right'; nameZh: string; at: P2 }[] = [
  { id: 'left', nameZh: '左邊據點', at: [-10, 11] },
  { id: 'centre', nameZh: '中央據點', at: [0, 11] },
  { id: 'right', nameZh: '右邊據點', at: [10, 11] },
];

/** 前排中央的位置，從玩家這一側看 */
const MINE: Record<SkirmishNode, P2> = {
  left: [-10, 9.2],
  centre: [0, 9.2],
  right: [10, 9.2],
  ruins: [-5.3, 6.5],
  open: [5.3, 6.5],
  'start-left': [-9, 3.4],
  'start-right': [9, 3.4],
};
export const SKIRMISH_NODES = Object.keys(MINE) as SkirmishNode[];

const turn = ([x, y]: P2): P2 => [-x, SKIRMISH_BOARD.depth - y];
/** 對手的點位是玩家的轉 180 度；名稱一律從玩家這邊看，所以左右據點要對調 */
export function nodeAt(side: SkirmishSide, node: SkirmishNode): P2 {
  if (side === 'me') return MINE[node];
  return turn(MINE[node === 'left' ? 'right' : node === 'right' ? 'left' : node]);
}

const NODE_NAMES: Record<SkirmishNode, string> = {
  left: '左邊據點',
  centre: '中央據點',
  right: '右邊據點',
  ruins: '廢墟',
  open: '空地',
  'start-left': '左後方',
  'start-right': '右後方',
};
export const nodeNameZh = (node: SkirmishNode) => NODE_NAMES[node];

const RUIN_AREA: SceneArea = { kind: 'dense', poly: [[-8.9, 4.6], [-1.7, 4.6], [-1.7, 7.1], [-8.9, 7.1]] };
const RUIN_WALLS: SceneWall[] = [
  { kind: 'dense', a: [-8.8, 4.6], b: [-8.8, 7.1], heights: [1.8, 2.6, 3, 2.7] },
  { kind: 'dense', a: [-8.8, 7.1], b: [-7.7, 7.1], heights: [2.7, 1.8, 0.8] },
  { kind: 'dense', a: [-8.8, 4.6], b: [-6.9, 4.6], heights: [1.8, 1.1, 0.5] },
];
export const SKIRMISH_AREAS: SceneArea[] = [RUIN_AREA, { ...RUIN_AREA, poly: RUIN_AREA.poly.map(turn) }];
export const SKIRMISH_WALLS: SceneWall[] = [...RUIN_WALLS, ...RUIN_WALLS.map((w) => ({ ...w, a: turn(w.a), b: turn(w.b) }))];
