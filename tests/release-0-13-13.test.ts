import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const mem = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  },
});
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: { localStorage: globalThis.localStorage, matchMedia: () => ({ matches: true }) },
});
const { useAppStore } = await import('../src/store/useAppStore.ts');
const { switchBattleViewingPlayer } = await import('../src/core/battle-engine.ts');
const { getGlossaryEntriesForFaction } = await import('../src/core/glossary-dict.ts');
const { searchGlossary } = await import('../src/core/glossary-search.ts');

const store = () => useAppStore.getState();
const battle = () => store().battle!;
const read = (p: string) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const CORE_ENTRIES = getGlossaryEntriesForFaction('tau').filter((e) => !e.factionId && e.category !== 'tau' && e.category !== 'faction');
/** 依畫面順序列出 id；看圖練習的題目前面加「題:」 */
const find = (q: string, entries = CORE_ENTRIES) =>
  searchGlossary(entries, q).results.map((r) => (r.kind === 'entry' ? r.entry.id : `題:${r.lesson.id}`));
const top = (q: string, want: string, within = 3) => {
  const got = find(q);
  assert.ok(got.slice(0, within).includes(want), `「${q}」前 ${within} 條應該有 ${want}，實際是 ${got.slice(0, 6).join('、') || '找不到'}`);
};

test('B2 新手打的白話，找得到對的那一條', () => {
  const asked: Record<string, string[]> = {
    '題:coherency': ['隊員距離', '散開', '隊形', '要黏一起嗎'],
    '題:split': ['分開打', '分火', '打兩個目標', '打兩隊'],
    '題:range': ['只有兩個看得到'],
    '題:peek': ['部分看到', '部分看得到'],
    '題:blocked': ['看不看得到'],
    '題:window': ['一樓窗戶看得到嗎'],
    '題:fall-back': ['撤退', '撤退後能做什麼'],
    'terrain-basics': ['繞過去', '步兵能穿牆嗎'],
    'basic-vp': ['計分'],
    'basic-deployment-zone': ['布陣'],
    'rapid-fire': ['速射', '一半距離'],
    charge: ['衝鋒怎算啊'],
  };
  for (const [id, queries] of Object.entries(asked)) for (const q of queries) top(q, id);
});

test('B2 整句話找不到時，用句子裡的規則詞找', () => {
  top('突進後能開槍嗎', 'basic-advance', 1);
  top('突進後能開槍嗎？', 'basic-advance', 1);
  top('滲透跟集結差在哪', 'infiltrators');
  top('滲透跟集結差在哪', 'basic-pile-in');
  top('OC 是什麼', 'basic-oc', 1);
  top('一樓窗戶看得到嗎', '題:window', 1);
  assert.equal(searchGlossary(CORE_ENTRIES, '突進後能開槍嗎').fromSentence, true);
  assert.equal(searchGlossary(CORE_ENTRIES, '突進').fromSentence, false);
  assert.ok(find('步兵能穿牆嗎').length <= 6, '只列最相關的幾條，不要倒一整排');
});

test('B2 沒寫過的規則照實說找不到，不拿別條充數', () => {
  for (const q of ['今天天氣如何', 'asdf', '次要任務能換牌嗎']) assert.deepEqual(find(q), [], q);
});

test('B2 原本找得到的詞，第一條還是自己', () => {
  for (const [q, id] of [['掩體', 'cover'], ['據點', 'basic-objective'], ['OC', 'basic-oc'], ['衝鋒', 'charge'], ['CP', 'basic-cp'], ['突進', 'basic-advance'], ['隱藏', 'hidden'], ['集結', 'basic-pile-in'], ['torrent', 'torrent']] as const) {
    top(q, id, 1);
  }
});

const { shouldConfirmZeroScore } = await import('../src/core/round-score.ts');

/** 第 2 輪、計分步驟前；共用手機時輪到誰就看誰的畫面 */
function beginScoring(mode: 'single-phone' | 'own-phone', turn: 'A' | 'B', round = 2) {
  store().startPracticeFromPreset('tau', 'space-marines');
  const b = battle();
  const base = { ...b, isPracticePresetBattle: false, simplifiedGame: false, dualViewMode: mode, goingFirst: true, round, phase: 'fight' as const, activeTurn: turn === 'A' ? ('mine' as const) : ('opponent' as const) };
  useAppStore.setState({ battle: mode === 'single-phone' && turn === 'B' ? switchBattleViewingPlayer(base, 'B') : base, battleUndoStack: [] });
}

test('C1 換人前主要和次要都是 0 要問一聲；共用手機和各自手機、我方和對手回合都一樣', () => {
  for (const mode of ['single-phone', 'own-phone'] as const) for (const turn of ['A', 'B'] as const) {
    beginScoring(mode, turn);
    const own = battle().activeTurn === 'mine' ? 'my' : 'opp';
    const other = own === 'my' ? 'opp' : 'my';
    const where = `${mode} ${turn}`;
    assert.equal(shouldConfirmZeroScore(battle(), true), true, where);
    store().updateRoundScore(2, `${other}Primary`, 5);
    assert.equal(shouldConfirmZeroScore(battle(), true), true, `${where}：別人的分數不算`);
    store().updateRoundScore(2, `${own}Secondary`, 3);
    assert.equal(shouldConfirmZeroScore(battle(), true), false, `${where}：記了次要分就不問`);
    store().updateRoundScore(2, `${own}Secondary`, 0);
    store().updateRoundScore(2, `${own}Primary`, 5);
    assert.equal(shouldConfirmZeroScore(battle(), true), false, `${where}：記了主要分就不問`);
  }
});

test('C1 本來就拿不到主要分的回合不問', () => {
  beginScoring('own-phone', 'A', 1);
  assert.equal(shouldConfirmZeroScore(battle(), false), false, '任務這一輪沒有得分條件');
  useAppStore.setState({ battle: { ...battle(), missionSetup: undefined } });
  assert.equal(shouldConfirmZeroScore(battle(), true), false, '第 1 輪不計主要分的任務牌');
  useAppStore.setState({ battle: { ...battle(), round: 2 } });
  assert.equal(shouldConfirmZeroScore(battle(), true), true, '第 2 輪起照問');
});
