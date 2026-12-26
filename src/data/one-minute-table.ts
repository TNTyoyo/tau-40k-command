import type { DemoState } from '../core/one-minute-demo.ts';
import { foeModels, myModels } from '../core/one-minute-demo.ts';
import type { P2, SceneModel, TableScene } from '../core/tabletop.ts';
import { getOneMinuteFigures } from './one-minute-sides.ts';

/** 「1 分鐘體驗」的桌面，單位是英吋。距離、移動和視線都由 tests/one-minute-demo.test.ts 核對。 */
export const DEMO_OBJECTIVE: P2 = [0, 12];
/** 每隊前排中央的位置；雙方每次移動都不超過 6 吋 */
export const DEMO_SPOTS: Record<'start' | 'objective' | 'ruins', P2> = {
  start: [0, 4.3],
  objective: [0, 10.2],
  ruins: [-5, 7.2],
};
const FOE_FRONT: P2 = [0, 13.6];
const GAP = 1.4;

const place = (count: number, front: P2, back: 1 | -1, base: Omit<SceneModel, 'id' | 'x' | 'y' | 'down'>, left: number): SceneModel[] =>
  Array.from({ length: count }, (_, i) => ({
    ...base,
    id: `${base.team}${i}`,
    x: front[0] + ((i % 5) - 2) * GAP,
    y: front[1] + back * Math.floor(i / 5) * GAP,
    down: i >= left,
  }));

const RUIN: Pick<TableScene, 'walls' | 'areas'> = {
  areas: [{ kind: 'dense', poly: [[-8.8, 5], [-1.5, 5], [-1.5, 8], [-8.8, 8]] }],
  walls: [
    { kind: 'dense', a: [-8.7, 5], b: [-8.7, 8], heights: [2.6, 4.2, 4.6, 4.4] },
    { kind: 'dense', a: [-8.7, 8], b: [-7.5, 8], heights: [4.4, 3.2, 1.4] },
    { kind: 'dense', a: [-8.7, 5], b: [-6.8, 5], heights: [2.6, 1.6, 0.7] },
  ],
};

export function getDemoScene(s: DemoState): TableScene {
  const figures = getOneMinuteFigures(s);
  return {
    models: [
      ...place(s.foe.models, FOE_FRONT, 1, { unit: 'foe', team: 'foe', fig: figures.foe }, foeModels(s)),
      ...place(s.me.models, DEMO_SPOTS[s.spot ?? 'start'], -1, { unit: 'me', team: 'me', fig: figures.me }, myModels(s)),
    ],
    ...RUIN,
    objective: DEMO_OBJECTIVE,
  };
}
