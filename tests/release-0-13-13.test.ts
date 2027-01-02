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

const { groupAttachedUnits } = await import('../src/core/unit-groups.ts');
const { markMove, moveLimitZh, moveDoneZh, isMoveDone, toggleMoved } = await import('../src/core/move-kind.ts');
const { getUndoneMessage } = await import('../src/core/undo-label.ts');
const { PHASE_MISTAKES } = await import('../src/data/phase-mistakes.ts');
const { advanceBattlePhase } = await import('../src/core/battle-engine.ts');

test('B3 領袖和小隊一起記走法，射擊和衝鋒頁只提醒那一隊', () => {
  beginScoring('own-phone', 'A');
  const [lead, squad] = battle().liveUnits;
  useAppStore.setState({ battle: { ...battle(), liveUnits: battle().liveUnits.map((u) => (u === lead ? { ...u, attachedToInstanceId: squad.instanceId } : u)) } });
  const groups = () => groupAttachedUnits(battle().liveUnits);
  const led = groups().find((g) => g.members.length > 1)!;
  const mark = (kind: Parameters<typeof markMove>[2]) =>
    store().updateBattleWithUndo((b) => ({ ...b, liveUnits: markMove(b.liveUnits, led.members.map((u) => u.instanceId), kind) }));
  const now = () => groups().find((g) => g.id === led.id)!.members;

  mark('advance');
  assert.ok(now().every((u) => u.hasMoved && u.moveKind === 'advance'));
  assert.match(moveLimitZh(now(), 'shooting')!, /突進過：只有「突擊」武器能射/);
  assert.match(moveLimitZh(now(), 'charge')!, /突進過：不能衝鋒/);
  for (const g of groups()) if (g.id !== led.id) for (const p of ['shooting', 'charge'] as const) assert.equal(moveLimitZh(g.members, p), undefined, g.nameZh);

  const undone = battle();
  store().undoLastAction();
  assert.ok(now().every((u) => !isMoveDone(u)), '按一次復原，整組一起退回');
  assert.match(getUndoneMessage(battle(), undone) ?? '', /突進/);

  mark('fall-back');
  assert.match(moveLimitZh(now(), 'shooting')!, /撤退過：不能射擊/);
  assert.match(moveLimitZh(now(), 'charge')!, /撤退過：不能衝鋒/);
  for (const kind of ['normal', 'stay'] as const) {
    mark(kind);
    assert.ok(now().every(isMoveDone), kind);
    for (const p of ['shooting', 'charge'] as const) assert.equal(moveLimitZh(now(), p), undefined, `${kind} ${p}`);
  }
  assert.ok(now().every((u) => !u.hasMoved), '原地不動不算移動過');
});

test('B3 走法留到射擊和衝鋒，換回合就清掉，兩邊都清', () => {
  for (const mode of ['single-phone', 'own-phone'] as const) {
    beginScoring(mode, 'A');
    useAppStore.setState({ battle: { ...battle(), phase: 'movement' } });
    store().updateBattleWithUndo((b) => ({ ...b, liveUnits: markMove(b.liveUnits, b.liveUnits.map((u) => u.instanceId), 'advance') }));
    for (const phase of ['shooting', 'charge', 'fight']) {
      useAppStore.setState({ battle: advanceBattlePhase(battle()) });
      assert.equal(battle().phase, phase);
      assert.ok(battle().liveUnits.every((u) => u.moveKind === 'advance'), phase);
    }
    store().handoffDualTurn();
    const all = [...battle().liveUnits, ...Object.values(battle().players ?? {}).flatMap((p) => p?.liveUnits ?? [])];
    assert.ok(all.every((u) => !isMoveDone(u)), mode);
  }
});

test('B3 舊存檔只有「已移動」也照樣顯示；熟手清單再點一次就取消', () => {
  const old = { ...battle().liveUnits[0], hasMoved: true };
  delete old.moveKind;
  assert.equal(moveDoneZh(old), '已移動');
  assert.equal(moveLimitZh([old], 'charge'), undefined, '不知道怎麼走的就不亂提醒');
  assert.deepEqual(toggleMoved({ ...old, moveKind: 'advance' }), { hasMoved: false, moveKind: undefined });
  assert.deepEqual(toggleMoved({ ...old, hasMoved: false }), { hasMoved: true, moveKind: undefined });
});

test('B3 移動、射擊、衝鋒頁各有一行最常錯的，其他收在裡面', () => {
  const view = read('src/components/BattleHUD/GuidedBattleView.tsx');
  for (const phase of ['movement', 'shooting', 'charge'] as const) {
    const m = PHASE_MISTAKES[phase]!;
    assert.ok(m.topZh.length <= 18, `${m.topZh} 要放得進一行`);
    assert.ok(m.moreZh.length > 0 && m.rule);
    assert.ok(view.includes(`<CommonMistake phase="${phase}" />`), phase);
  }
  assert.match(PHASE_MISTAKES.movement!.topZh, /散開/);
});

test('衝鋒：離你幾吋就要擲幾以上，不能多算 2 吋（核心規則 11.02、11.04）', () => {
  assert.doesNotMatch(read('src/components/BattleHUD/ChargeRollList.tsx'), /inches \+ ENGAGEMENT_INCHES/);
});

const { calculateReservesStatus, getReservesOverflow } = await import('../src/core/battle-engine.ts');

test('C2 預備隊超過一半不能開打，並說至少要改幾隊回場上（核心規則 20.01）', () => {
  beginScoring('own-phone', 'A');
  const [lead, squad, ...rest] = battle().liveUnits;
  const all = [{ ...lead, attachedToInstanceId: squad.instanceId, points: 100 }, { ...squad, points: 150 }, ...rest.slice(0, 3).map((u) => ({ ...u, points: 200 }))]
    .map((u) => ({ ...u, deploymentStatus: 'strategic-reserves' as const }));
  // 共 850 分，上限 500；帶隊的一組 250 分。改 2 隊（250＋200）剩 400 就夠
  const over = getReservesOverflow(all, 1000)!;
  assert.deepEqual([over.points, over.cap, over.bringBack], [850, 500, 2]);
  assert.equal(over.textZh, '預備隊 850 分，最多 500 分，至少再改 2 隊回場上');

  const fixed = all.map((u) => (u.points <= 150 || u === all[2] ? { ...u, deploymentStatus: 'board' as const } : u));
  assert.equal(getReservesOverflow(fixed, 1000), null);
  // 剛好一半可以
  const half = all.map((u, i) => ({ ...u, points: i < 2 ? 50 : i === 2 ? 400 : 0 }));
  assert.equal(getReservesOverflow(half, 1000), null);
  assert.equal(calculateReservesStatus(half, 1000).totalExceeded, false);
});

test('C2 快速開始和完整設定的開打按鈕都會先檢查預備隊', () => {
  const src = read('src/components/SetupWizard/SetupWizardPage.tsx');
  const launch = src.slice(src.indexOf('const handleLaunchBattle ='), src.indexOf('startDualPlayerBattle({'));
  assert.match(launch, /stopForReserves\(\)/);
});

test('C3 結果頁的退回按鈕說的是漏記分，不是沒打完', () => {
  const src = read('src/components/BattleHUD/BattleFinishedCard.tsx');
  assert.match(src, /漏記分了？回上一步/);
  assert.doesNotMatch(src, /還沒打完，回上一步/);
});
