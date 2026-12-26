import type { FigureKind, P2, SceneArea, SceneModel, SceneWall, SightOptions, TableScene, TerrainKind } from '../core/tabletop.ts';

/**
 * 「新手常搞錯」的練習題。每題都對過官方核心規則（第 11 版，2026-12-26 查），rule 是條文編號。
 * 「看得到嗎」這組的答案另外由 tests/newcomer-lessons.test.ts 用 core/tabletop.ts 重算核對。
 */
export type LessonGroupId = 'sight' | 'shoot' | 'move' | 'damage';

export interface SceneLine {
  from: P2;
  to: P2;
  labelZh: string;
  tone: 'ok' | 'bad' | 'plain';
}

export interface Lesson {
  id: string;
  group: LessonGroupId;
  titleZh: string;
  scene?: TableScene;
  /** eye：從你的模型看出去；table：坐在桌邊看 */
  view?: 'eye' | 'table';
  /** 桌邊視角繞到哪一側（度） */
  yaw?: number;
  /** 看答案時切過去的視角 */
  revealView?: 'eye' | 'table';
  shooter?: string;
  target?: string;
  sight?: SightOptions;
  lines?: SceneLine[];
  factsZh?: string[];
  askZh: string;
  choices: { id: string; labelZh: string }[];
  answer: string;
  whyZh: string;
  rememberZh: string;
  rule: string;
}

export const LESSON_GROUPS: { id: LessonGroupId; titleZh: string; introZh: string }[] = [
  { id: 'sight', titleZh: '看得到嗎？有掩體嗎？', introZh: '從模型的眼睛看出去，判斷打不打得到。' },
  { id: 'shoot', titleZh: '開槍時常搞錯', introZh: '射程、隊友擋路、打近戰中的敵人。' },
  { id: 'move', titleZh: '移動和近戰常搞錯', introZh: '隊形、突進、衝鋒距離、誰先打。' },
  { id: 'damage', titleZh: '傷害和得分常搞錯', introZh: '護甲、扣血順序、誰拿下據點。' },
];

export const TERRAIN_KINDS: { kind: TerrainKind; nameZh: string; examplesZh: string; seeZh: string; moveZh: string }[] = [
  { kind: 'exposed', nameZh: '開闊地形', examplesZh: '彈坑、鐵絲網、碎石', seeZh: '不會把整隊擋到看不見', moveZh: '誰都能直接走過' },
  { kind: 'light', nameZh: '輕型地形', examplesZh: '路障、矮牆、雕像', seeZh: '隔著它就看不到', moveZh: '誰都能直接走過' },
  { kind: 'dense', nameZh: '密集地形', examplesZh: '建築、廢墟、貨櫃、樹林', seeZh: '隔著它看不到，3 吋以下的窗洞也不能看穿', moveZh: '步兵、野獸、蟲群可以穿過；車輛和怪獸多半要繞路' },
];

const rect = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const area = (kind: TerrainKind, x0: number, y0: number, x1: number, y1: number): SceneArea => ({ kind, poly: rect(x0, y0, x1, y1) });
const wall = (kind: TerrainKind, a: P2, b: P2, heights: number[], windows?: SceneWall['windows']): SceneWall => ({ kind, a, b, heights, windows });
const me = (x = 0, y = 0, id = 'me', unit = 'mine', fig: FigureKind = 'armor'): SceneModel => ({ id, unit, team: 'me', fig, x, y });
const foes = (spots: P2[], unit = 'target', fig: FigureKind = 'spiky'): SceneModel[] =>
  spots.map(([x, y], i) => ({ id: `${unit}${i}`, unit, team: 'foe', fig, x, y }));
const row = (cx: number, y: number, n: number, gap = 1.5): P2[] => Array.from({ length: n }, (_, i) => [cx + (i - (n - 1) / 2) * gap, y]);

/** 一棟四面有牆的建築，牆就在地形區邊上 */
const building = (x0: number, y0: number, x1: number, y1: number): Pick<TableScene, 'walls' | 'areas'> => ({
  areas: [area('dense', x0, y0, x1, y1)],
  walls: [
    wall('dense', [x0, y1], [x1, y1], [4.6, 5, 4.2, 4.8, 4.5]),
    wall('dense', [x0, y0], [x0, y1], [4.4, 4.8, 4.6]),
    wall('dense', [x1, y0], [x1, y1], [4.8, 4.4, 4.5]),
    wall('dense', [x0, y0], [x1, y0], [4.4, 4.9, 5, 4.6, 4.8], [{ at: 0.375, w: 0.8, z0: 1, z1: 2.4 }, { at: 0.625, w: 0.8, z0: 1, z1: 2.4 }]),
  ],
});

/** 只剩後牆和側牆的廢墟，正面敞開 */
const openRuin = (x0: number, y0: number, x1: number, y1: number): Pick<TableScene, 'walls' | 'areas'> => ({
  areas: [area('dense', x0, y0, x1, y1)],
  walls: [
    wall('dense', [x0, y1], [x1, y1], [4.8, 4.2, 5, 3.4, 3.8, 2.2], [{ at: 0.3, w: 0.8, z0: 1, z1: 2.4 }, { at: 0.68, w: 0.8, z0: 1, z1: 2.4 }]),
    wall('dense', [x0, y0 + 1.6], [x0, y1], [1.2, 3, 4.8]),
  ],
});

/** 三種地形的樣子，旁邊放一個模型當比例 */
export const TERRAIN_SAMPLES: Record<TerrainKind, TableScene> = {
  exposed: {
    models: [me(-2.4, 1)],
    areas: [area('exposed', -1.4, 0, 3.6, 3.4)],
    walls: [
      wall('exposed', [-0.8, 0.8], [0.8, 1.4], [0.12, 0.3, 0.2, 0.34, 0.1]),
      wall('exposed', [1.4, 0.9], [2.8, 0.6], [0.1, 0.28, 0.16, 0.1]),
      wall('exposed', [0.3, 2.6], [2.9, 2.5], [0.1, 0.26, 0.36, 0.2, 0.32, 0.1]),
    ],
  },
  light: {
    models: [me(-2.4, 1)],
    areas: [area('light', -1.4, 0, 3.6, 3.4)],
    walls: [
      wall('light', [-0.9, 1.7], [0.9, 1.7], [0.7, 0.9, 0.8, 0.9]),
      wall('light', [1.4, 1.7], [3.2, 1.7], [0.9, 0.75, 0.9, 0.6]),
    ],
  },
  dense: { models: [me(-2.6, 0.6)], ...openRuin(-1.4, 0, 3.8, 3.8) },
};

const SIGHT_CHOICES = [
  { id: 'clear', labelZh: '打得到，照原本的數字' },
  { id: 'cover', labelZh: '打得到，但命中難 1 點' },
  { id: 'none', labelZh: '打不到' },
];
const SIGHT_ASK = '你的模型打得到他們嗎？';
const YES_NO = [{ id: 'yes', labelZh: '可以' }, { id: 'no', labelZh: '不行' }];

const FAR_TARGETS = foes(row(0, 19, 3));

/** 查規則時，這些詞條下面會放一顆看圖練習的按鈕 */
export const GLOSSARY_LESSONS: Record<string, { group: LessonGroupId; lesson?: string }> = {
  'terrain-basics': { group: 'sight' },
  cover: { group: 'sight', lesson: 'inside' },
  hidden: { group: 'sight', lesson: 'hidden' },
  'dense-tight-terrain-v1-7': { group: 'sight', lesson: 'window' },
  charge: { group: 'move', lesson: 'charge' },
  'engagement-range': { group: 'shoot', lesson: 'engaged' },
  'basic-advance': { group: 'move', lesson: 'advance' },
  'battle-shock': { group: 'damage', lesson: 'shocked' },
  'basic-oc': { group: 'damage', lesson: 'oc' },
  'basic-damage': { group: 'damage', lesson: 'spill' },
  'invulnerable-save': { group: 'damage', lesson: 'invuln' },
};

export const LESSONS: Lesson[] = [
  {
    id: 'open', group: 'sight', titleZh: '站在空地', view: 'eye', shooter: 'me', target: 'target', sight: { targetShot: true },
    scene: { models: [me(), ...foes(row(0, 10, 3))], walls: [], areas: [] },
    askZh: SIGHT_ASK, choices: SIGHT_CHOICES, answer: 'clear',
    whyZh: '面向你的每一部分都看得到，這叫「完全可見」。中間沒有東西擋，照武器原本的數字擲。',
    rememberZh: '頭到腳都看得到＝完全可見。', rule: '06.01',
  },
  {
    id: 'blocked', group: 'sight', titleZh: '整隊在建築後面', view: 'eye', revealView: 'table', shooter: 'me', target: 'target', sight: { targetShot: true },
    scene: { models: [me(), ...foes(row(0, 11.5, 3))], ...building(-4, 5, 4, 8.5) },
    askZh: SIGHT_ASK, choices: SIGHT_CHOICES, answer: 'none',
    whyZh: '從你身上任何地方拉直線過去，都會穿過那棟建築，所以一個都看不到。看不到就不能選來打。',
    rememberZh: '看不到就不能打，射程夠也沒用。', rule: '06.01、13.10',
  },
  {
    id: 'peek', group: 'sight', titleZh: '只露出半個身體', view: 'eye', revealView: 'table', shooter: 'me', target: 'target', sight: { targetShot: true },
    scene: { models: [me(), ...foes([[1.4, 11]])], ...building(-6, 8.6, 1, 10.1) },
    askZh: SIGHT_ASK, choices: SIGHT_CHOICES, answer: 'cover',
    whyZh: '看得到一部分就能打。但他有一部分被建築擋住，不算「完全可見」，所以他有掩體，你的命中要難 1 點，例如 3 以上變成 4 以上。',
    rememberZh: '看得到一部分：能打，但對方有掩體。', rule: '06.01、13.08',
  },
  {
    id: 'inside', group: 'sight', titleZh: '站在廢墟裡的步兵', view: 'eye', revealView: 'table', shooter: 'me', target: 'target', sight: { targetShot: true },
    scene: { models: [me(), ...foes(row(0, 10.5, 3))], ...openRuin(-4, 8, 4, 13) },
    factsZh: ['他們上回合開過槍', '3 個都站在地形的範圍裡'],
    askZh: SIGHT_ASK, choices: SIGHT_CHOICES, answer: 'cover',
    whyZh: '你從頭到腳都看得到他們，但步兵只要站在地形的範圍裡就有掩體，前面不用有牆。野獸和蟲群也一樣。',
    rememberZh: '步兵踩進地形範圍就有掩體。', rule: '13.08',
  },
  {
    id: 'one-out', group: 'sight', titleZh: '有一個站在外面', view: 'eye', revealView: 'table', shooter: 'me', target: 'target', sight: { targetShot: true },
    scene: { models: [me(), ...foes([...row(-0.5, 10.5, 4), [4.5, 9]])], ...openRuin(-5, 8, 3, 13) },
    factsZh: ['他們上回合開過槍', '4 個在廢墟裡，1 個站在外面的空地'],
    askZh: SIGHT_ASK, choices: SIGHT_CHOICES, answer: 'clear',
    whyZh: '要「每一個」都有遮蔽，整隊才有掩體。外面那一個被你看得一清二楚，所以整隊都沒有。',
    rememberZh: '一個人站出去，整隊的掩體就沒了。', rule: '13.08',
  },
  {
    id: 'low-wall', group: 'sight', titleZh: '矮牆後面露出上半身', view: 'eye', revealView: 'table', shooter: 'me', target: 'target', sight: { targetShot: true },
    scene: {
      models: [me(), ...foes(row(0, 11, 3))],
      areas: [area('light', -6, 5.5, 6, 7.5)],
      walls: [wall('light', [-5.4, 6.5], [5.4, 6.5], [0.7, 0.8, 0.65, 0.8, 0.75, 0.7, 0.8])],
    },
    factsZh: ['矮牆是輕型地形', '他們站在矮牆的範圍外面'],
    askZh: SIGHT_ASK, choices: SIGHT_CHOICES, answer: 'none',
    whyZh: '這題連老手都會錯。眼睛看得到上半身，但規則看的是地面：每條線都穿過那塊有矮牆的地形範圍，就算互相看不到。你或他站進那塊範圍，才看得到。',
    rememberZh: '隔著一整塊輕型或密集地形，再矮也看不到。', rule: '13.10',
  },
  {
    id: 'window', group: 'sight', titleZh: '他站在窗戶後面', view: 'eye', revealView: 'table', shooter: 'me', target: 'target', sight: { targetShot: true },
    scene: {
      models: [me(), ...foes([[0, 10]])],
      areas: [area('dense', -4.5, 8.4, 4.5, 13)],
      walls: [
        wall('dense', [-4.5, 13], [4.5, 13], [4.8, 4.4, 5, 4.2]),
        wall('dense', [-4.5, 8.4], [4.5, 8.4], [4.6, 4.9, 4.4, 5, 4.7, 4.8], [{ at: 0.3, w: 1, z0: 0.7, z1: 2.4 }, { at: 0.5, w: 1.3, z0: 0.5, z1: 2.4 }, { at: 0.7, w: 1, z0: 0.7, z1: 2.4 }]),
      ],
    },
    factsZh: ['廢墟是密集地形', '窗洞離地不到 3 吋'],
    askZh: SIGHT_ASK, choices: SIGHT_CHOICES, answer: 'none',
    whyZh: '密集地形離地 3 吋以下的門、窗、彈孔，一律當成實心的牆。模型真的能從窗戶看到，規則上還是看不到。高於 3 吋的窗才能看穿。',
    rememberZh: '一樓的窗戶當成牆。', rule: '13.11',
  },
  {
    id: 'hidden', group: 'sight', titleZh: '躲著沒開槍', view: 'eye', revealView: 'table', shooter: 'me', target: 'target',
    scene: { models: [me(), ...FAR_TARGETS], ...openRuin(-4, 16.5, 4, 21.5) },
    lines: [{ from: [0, 0.6], to: [0, 18.4], labelZh: '約 18 吋', tone: 'bad' }],
    factsZh: ['距離約 18 吋', '他們這回合和上回合都沒開槍'],
    askZh: SIGHT_ASK, choices: SIGHT_CHOICES, answer: 'none',
    whyZh: '步兵躲在輕型或密集地形裡，而且這回合和上回合都沒開槍，就算「隱藏」。要靠到 15 吋內才看得到；如果還被密集地形擋住一部分，要 12 吋內。',
    rememberZh: '沒開槍的步兵躲在地形裡，15 吋外看不到。', rule: '13.09、13.11.01',
  },
  {
    id: 'tank', group: 'sight', titleZh: '坦克停在廢墟範圍裡', view: 'eye', revealView: 'table', shooter: 'me', target: 'target', sight: { targetShot: true },
    scene: { models: [me(), ...foes([[0, 11.5]], 'target', 'tank')], ...openRuin(-5, 9, 5, 15) },
    factsZh: ['坦克停在地形的範圍裡', '整台都看得到'],
    askZh: SIGHT_ASK, choices: SIGHT_CHOICES, answer: 'clear',
    whyZh: '「踩進範圍就有掩體」只給步兵、野獸和蟲群。車輛和怪獸要真的被擋住一部分才有。',
    rememberZh: '坦克要真的被擋到，才有掩體。', rule: '13.08',
  },

  {
    id: 'own-squad', group: 'shoot', titleZh: '隊友站在正前方', view: 'eye', shooter: 'me', target: 'target', sight: { targetShot: true },
    scene: { models: [me(), me(0.25, 2.6, 'mate', 'mine'), ...foes([[0, 10]])], walls: [], areas: [] },
    factsZh: ['前面那個是你同一隊的人'],
    askZh: '後面那個人可以開槍嗎？', choices: [{ id: 'yes', labelZh: '可以，同一隊不擋' }, { id: 'no', labelZh: '不行，被擋住了' }], answer: 'yes',
    whyZh: '判斷視線時，自己這一隊和目標那一隊的模型都當作不存在。不過別隊的模型還是會擋。',
    rememberZh: '同一隊的人不會擋到自己。', rule: '06.01',
  },
  {
    id: 'range', group: 'shoot', titleZh: '只有前排在射程內', view: 'table',
    scene: { models: [me(0, 0), ...foes([[0, 9.6], [-1.5, 11.4], [0, 11.4], [1.5, 11.4], [0, 13.2]])], walls: [], areas: [] },
    lines: [{ from: [0, 0.63], to: [0, 8.97], labelZh: '剛好在射程內', tone: 'ok' }],
    factsZh: ['你的機槍一次打 6 發', '最前面那個在射程內，其他 4 個太遠'],
    askZh: '這輪最多能打倒幾個？', choices: [{ id: 'one', labelZh: '1 個，其他太遠' }, { id: 'all', labelZh: '5 個都有可能' }], answer: 'all',
    whyZh: '你選的目標是「一整隊」，只要看得到、量得到其中一個就能打。沒擋下的傷害由對手分給隊裡的人，不用在射程內。距離從底座邊緣量到底座邊緣。',
    rememberZh: '打的是一整隊，不是最前面那個。', rule: '04.02、01.04、05.04',
  },
  {
    id: 'split', group: 'shoot', titleZh: '同一隊打兩個目標',
    factsZh: ['你這隊有 4 把步槍和 1 把反坦克飛彈', '對面有一隊步兵和一台坦克'],
    askZh: '可以步槍打步兵、飛彈打坦克嗎？', choices: YES_NO, answer: 'yes',
    whyZh: '每把武器都可以選不同的目標。但要在擲骰之前全部講好，不能看完步槍的結果，再決定飛彈打誰。',
    rememberZh: '可以分開打，先講好再擲骰。', rule: '04.02.01',
  },
  {
    id: 'engaged', group: 'shoot', titleZh: '敵人正在和隊友近戰', view: 'table',
    scene: {
      models: [me(0, 0), me(-1.6, 0, 'me2'), me(1.6, 0, 'me3'), ...[-1.5, 0, 1.5].map((x, i) => me(x, 9, `pal${i}`, 'pal')), ...foes(row(0, 10.5, 3))],
      walls: [], areas: [],
    },
    factsZh: ['中間是你的另一隊，正在和敵方步兵近戰'],
    askZh: '後面這隊可以開槍支援嗎？', choices: YES_NO, answer: 'no',
    whyZh: '敵人和你的部隊在 2 吋內，就算「接戰中」，不能選來射擊。例外是敵方的車輛和怪獸，接戰中還是能打，但不能用爆炸武器。',
    rememberZh: '近戰中的敵方步兵，不能射。', rule: '04.02、17.03',
  },
  {
    id: 'one-six', group: 'shoot', titleZh: '擲出 6 和擲出 1',
    factsZh: ['你的武器要 6 以上才命中', '對手有掩體，再難 1 點'],
    askZh: '擲出 6 會怎樣？', choices: [{ id: 'hit', labelZh: '命中' }, { id: 'miss', labelZh: '沒中，要 7 才行' }], answer: 'hit',
    whyZh: '骰子直接擲出 6 一定命中，擲出 1 一定失敗，不管加減多少。擲「致傷」時也一樣。',
    rememberZh: '6 一定成功，1 一定失敗。', rule: '05.01、05.02',
  },

  {
    id: 'coherency', group: 'move', titleZh: '隊伍可以拉多開？', view: 'table', yaw: -12,
    scene: { models: [me(-4.2, 4), me(-2.2, 4, 'm2'), me(-0.2, 4, 'm3'), me(1.8, 4, 'm4'), me(6.4, 4, 'm5')], walls: [], areas: [] },
    lines: [{ from: [2.43, 4], to: [5.77, 4], labelZh: '3 吋多', tone: 'bad' }],
    factsZh: ['最右邊那個離隊友 3 吋多'],
    askZh: '移動完可以停成這樣嗎？', choices: YES_NO, answer: 'no',
    whyZh: '每個人都要離至少一個隊友 2 吋內，而且離隊上所有人都在 9 吋內。停不成這樣，這次移動就不能做。',
    rememberZh: '離一個隊友 2 吋內，離全隊 9 吋內。', rule: '03.03',
  },
  {
    id: 'advance', group: 'move', titleZh: '突進之後',
    factsZh: ['這一隊剛剛突進，多跑了幾吋', '拿的是一般步槍，沒有「突擊」'],
    askZh: '這回合還能做什麼？', choices: [{ id: 'shoot', labelZh: '還能開槍' }, { id: 'charge', labelZh: '還能衝鋒' }, { id: 'none', labelZh: '兩個都不行' }], answer: 'none',
    whyZh: '突進後不能衝鋒，也只有帶「突擊」的武器能開槍。有些部隊的能力可以例外，單位卡上會寫。',
    rememberZh: '突進＝跑遠一點，換掉開槍和衝鋒。', rule: '09.06、10.04、10.05',
  },
  {
    id: 'charge', group: 'move', titleZh: '衝鋒差一點', view: 'table',
    scene: { models: [...row(0, 0, 3).map(([x, y], i) => me(x, y, `c${i}`)), ...foes(row(0, 9.26, 3))], walls: [], areas: [] },
    lines: [{ from: [0, 0.63], to: [0, 8.63], labelZh: '8 吋', tone: 'bad' }],
    factsZh: ['離敵人 8 吋', '你的兩顆骰子加起來是 7'],
    askZh: '衝得到嗎？反正近戰只要進到 2 吋內。', choices: [{ id: 'yes', labelZh: '衝得到，8 減 2 只要 6' }, { id: 'no', labelZh: '衝不到' }], answer: 'no',
    whyZh: '敵人的距離要在你擲出的數字以內，才能選來衝。離 8 吋就要擲 8 以上，不能先扣掉那 2 吋。沒衝到就留在原地。',
    rememberZh: '離幾吋，就要擲幾以上。', rule: '11.02、11.04',
  },
  {
    id: 'fight-back', group: 'move', titleZh: '在你的回合近戰',
    factsZh: ['你的回合，你衝進一隊敵人', '你先打完，對手還剩 3 個'],
    askZh: '對手那 3 個會還手嗎？', choices: [{ id: 'yes', labelZh: '會，馬上還手' }, { id: 'no', labelZh: '不會，等他的回合' }], answer: 'yes',
    whyZh: '近戰階段是兩邊都打。剛衝鋒的隊伍先打，之後雙方輪流選一隊來打，活著的都能還手。',
    rememberZh: '近戰兩邊都打，衝鋒的先手。', rule: '11.04、12.04',
  },
  {
    id: 'fall-back', group: 'move', titleZh: '從近戰裡退出來',
    factsZh: ['你的步兵被纏住', '你選擇撤退，走到 6 吋外'],
    askZh: '退出來後，這回合能開槍嗎？', choices: YES_NO, answer: 'no',
    whyZh: '撤退的那一隊，這回合不能開槍也不能衝鋒。好處是敵人沒人纏住了，你的其他隊伍就能射他。',
    rememberZh: '撤退的人停火，讓別隊來打。', rule: '09.07',
  },
  {
    id: 'melee-cover', group: 'move', titleZh: '近戰有沒有掩體',
    factsZh: ['敵方步兵站在廢墟裡', '你衝進去打近戰'],
    askZh: '你的近戰命中會難 1 點嗎？', choices: [{ id: 'yes', labelZh: '會，他有掩體' }, { id: 'no', labelZh: '不會' }], answer: 'no',
    whyZh: '掩體只對遠程攻擊有用。對手躲在廢墟裡難射，衝進去打是好辦法。',
    rememberZh: '掩體只擋槍，不擋刀。', rule: '13.08',
  },

  {
    id: 'spill', group: 'damage', titleZh: '傷害太多會怎樣',
    factsZh: ['你的飛彈一發傷害 3', '對手每個人只有 1 血', '這一發沒被擋下'],
    askZh: '這一發打倒幾個？', choices: [{ id: 'one', labelZh: '1 個' }, { id: 'three', labelZh: '3 個' }], answer: 'one',
    whyZh: '一發攻擊只傷一個人，多出來的傷害就浪費了。所以大砲適合打坦克，打小兵要靠很多發。「致命傷」是例外，會一點一點扣到下一個人。',
    rememberZh: '一發最多打倒一個。', rule: '05.04、06.02',
  },
  {
    id: 'invuln', group: 'damage', titleZh: '兩種豁免怎麼選',
    factsZh: ['護甲 3 以上、無敵豁免 4 以上', '對手的武器穿甲 3 點'],
    askZh: '要擲多少才擋得住？', choices: [{ id: '4', labelZh: '4 以上' }, { id: '6', labelZh: '6 以上' }, { id: '7', labelZh: '擋不住' }], answer: '4',
    whyZh: '穿甲 3 點，護甲就從 3 變成要 6 以上。無敵豁免不受穿甲影響，還是 4 以上。兩個只看比較好的那個，不能各擲一次。',
    rememberZh: '無敵豁免不怕穿甲，挑好的那個用。', rule: '05.04',
  },
  {
    id: 'wounded-first', group: 'damage', titleZh: '可以讓傷害分散嗎',
    factsZh: ['一隊 5 人，每人 2 血', '其中一個已經剩 1 血', '又有一發沒擋下，傷害 1'],
    askZh: '可以改扣沒受傷的人嗎？', choices: YES_NO, answer: 'no',
    whyZh: '要先扣受過傷的那一個，扣到倒下才換下一個。不能讓每個人都剩 1 血撐著。帶隊的角色會排在一般隊員後面。',
    rememberZh: '先扣受傷的那個。', rule: '05.03、05.04',
  },
  {
    id: 'oc', group: 'damage', titleZh: '據點上人比較少', view: 'table',
    scene: {
      models: [...([[-1.3, 6.9], [0, 6.5], [1.3, 6.9]] as P2[]).map(([x, y], i) => me(x, y, `o${i}`)), ...foes([...row(0, 11.2, 3, 1.4), ...row(0, 12.4, 2, 1.4)], 'target', 'bug')],
      walls: [], areas: [], objective: [0, 9.2],
    },
    factsZh: ['你 3 個，每個控制力 2', '對手 5 個，每個控制力 1'],
    askZh: '誰拿下據點？', choices: [{ id: 'me', labelZh: '你' }, { id: 'foe', labelZh: '對手，人比較多' }, { id: 'tie', labelZh: '平手' }], answer: 'me',
    whyZh: '比的是控制力（OC）加起來，不是人數：你 3×2＝6，對手 5×1＝5。一樣多的時候，誰都沒拿到。',
    rememberZh: '據點比控制力，不比人頭。', rule: '14.02',
  },
  {
    id: 'shocked', group: 'damage', titleZh: '嚇壞的部隊',
    factsZh: ['你 10 個人站在據點上，但正處於「戰鬥震懾」', '對手只有 1 個人站上來'],
    askZh: '誰拿下據點？', choices: [{ id: 'me', labelZh: '你' }, { id: 'foe', labelZh: '對手' }], answer: 'foe',
    whyZh: '戰鬥震懾的部隊控制力歸零，站再多人都不算。指揮階段時，剩一半人以下的部隊要擲骰，沒過就會震懾。',
    rememberZh: '震懾的部隊佔不了據點。', rule: '01.07、08.03',
  },
  {
    id: 'cp', group: 'damage', titleZh: '對手的回合',
    factsZh: ['現在是對手的指揮階段', '對手拿了 1 點指揮點（CP）'],
    askZh: '你也拿 1 點嗎？', choices: [{ id: 'yes', labelZh: '會，兩邊都拿' }, { id: 'no', labelZh: '不會，等我的回合' }], answer: 'yes',
    whyZh: '每次指揮階段，兩邊都各拿 1 點。所以對手的回合你也能花 CP，例如用計謀保護被打的部隊。',
    rememberZh: '每個指揮階段，雙方都 +1 CP。', rule: '08.02',
  },
];
