import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import type { ActiveBattleState, LiveUnitState, Stratagem } from '../src/types/schema.ts';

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
const { advanceBattlePhase, switchBattleViewingPlayer, switchToMyTurn, switchToOpponentTurn, getActivePlayer } = await import('../src/core/battle-engine.ts');
const { getFactionConfig, FACTION_REGISTRY } = await import('../src/core/faction-registry.ts');
const { CORE_RULES } = await import('../src/core/builder-engine.ts');
const { getCastBlockZh } = await import('../src/core/cast-stratagem.ts');
const { buildDiceCoachPlan } = await import('../src/core/dice-coach.ts');
const { countPasses } = await import('../src/core/dice-tray.ts');
const { findNextToFight } = await import('../src/core/unit-groups.ts');
const { getUndoneMessage } = await import('../src/core/undo-label.ts');

const store = () => useAppStore.getState();
const battle = () => store().battle!;
const read = (p: string) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

/** 正式對戰：faction 是玩家 A，對手是鈦帝國 */
function begin(faction: string, mode: 'single-phone' | 'own-phone', goingFirst: boolean, rival = 'tau') {
  store().startPracticeFromPreset(faction, rival);
  const b = battle();
  useAppStore.setState({
    battle: { ...b, isPracticePresetBattle: false, simplifiedGame: false, dualViewMode: mode, goingFirst, activeTurn: goingFirst ? 'mine' : 'opponent', round: 1, phase: 'command', myCp: 9, oppCp: 9 },
    battleUndoStack: [],
  });
  if (mode === 'single-phone' && !goingFirst) useAppStore.setState({ battle: { ...switchBattleViewingPlayer(battle(), 'B') } });
}
const viewOf = (b: ActiveBattleState, side: 'A' | 'B') => ((b.viewingPlayer ?? 'A') === side ? b : switchBattleViewingPlayer(b, side));
/** 改玩家 A 的資料，不管畫面現在是誰 */
function setA(change: (a: ActiveBattleState) => Partial<ActiveBattleState>) {
  const b = battle();
  const view = b.viewingPlayer ?? 'A';
  const a = viewOf(b, 'A');
  useAppStore.setState({ battle: { ...viewOf({ ...a, ...change(a) }, view), dualViewMode: b.dualViewMode } });
}
const A = () => viewOf(battle(), 'A');

/** 各陣營「用掉了」的樣子，和換回合之後應該重設成什麼 */
const ABILITIES: { faction: string; when: 'turn' | 'round'; use: (a: ActiveBattleState) => Partial<ActiveBattleState>; used: (a: ActiveBattleState) => boolean }[] = [
  { faction: 'space-marines', when: 'turn', use: (a) => ({ combatDoctrines: { ...a.combatDoctrines!, activeDoctrine: 'assault' } }), used: (a) => a.combatDoctrines?.activeDoctrine != null },
  { faction: 'astra-militarum', when: 'turn', use: (a) => ({ voiceOfCommand: { ...a.voiceOfCommand, activeOrders: { [a.liveUnits[0].instanceId]: 'take-aim' } } as ActiveBattleState['voiceOfCommand'] }), used: (a) => Object.keys(a.voiceOfCommand?.activeOrders ?? {}).length > 0 },
  { faction: 'thousand-sons', when: 'turn', use: (a) => ({ cabalRituals: { ...a.cabalRituals!, attemptedRituals: ['x'] as never } }), used: (a) => (a.cabalRituals?.attemptedRituals.length ?? 0) > 0 },
  { faction: 'adeptus-custodes', when: 'turn', use: (a) => ({ katah: { ...a.katah!, readiedUnitIds: [] } }), used: (a) => a.katah?.readiedUnitIds.length === 0 },
  { faction: 'world-eaters', when: 'round', use: (a) => ({ blessingsOfKhorne: { ...a.blessingsOfKhorne!, activeBlessings: ['x'] as never, rolledDice: [1] } }), used: (a) => (a.blessingsOfKhorne?.activeBlessings.length ?? 0) > 0 },
  { faction: 'aeldari', when: 'round', use: (a) => ({ battleFocus: { ...a.battleFocus!, remainingTokens: -1 } }), used: (a) => a.battleFocus?.remainingTokens === -1 },
];

for (const mode of ['single-phone', 'own-phone'] as const) for (const goingFirst of [true, false]) {
  test(`A1 陣營能力換輪會重設：${mode}，${goingFirst ? '先手' : '後手'}`, () => {
    for (const { faction, when, use, used } of ABILITIES) {
      begin(faction, mode, goingFirst);
      // 走到玩家 A 的回合，用掉能力
      if (getActivePlayer(battle()) !== 'A') store().handoffDualTurn();
      assert.equal(getActivePlayer(battle()), 'A');
      setA(use);
      assert.equal(used(A()), true, `${faction} 先用掉`);
      const round = battle().round;
      for (let n = 0; n < 2; n++) {
        store().handoffDualTurn();
        const due = when === 'round' ? battle().round > round : getActivePlayer(battle()) === 'A';
        assert.equal(used(A()), !due, `${faction} 換 ${n + 1} 次回合後`);
        if (due) break;
      }
      assert.equal(used(A()), false, `${faction} 打過一整輪要重設`);
      store().undoLastAction();
      assert.equal(used(A()), true, `${faction} 復原換回合，能力也回到用掉的樣子`);
    }
  });
}

test('A1 共用手機：歐克吶喊每換一次回合剛好少一次，不漏也不重複', () => {
  for (const mode of ['single-phone', 'own-phone'] as const) {
    begin('orks', mode, true);
    setA((a) => ({ waaagh: { ...a.waaagh, called: true, active: true, turnsRemaining: 2 } }));
    store().handoffDualTurn();
    assert.deepEqual([A().waaagh!.turnsRemaining, A().waaagh!.active], [1, true], mode);
    store().handoffDualTurn();
    assert.deepEqual([A().waaagh!.turnsRemaining, A().waaagh!.active], [0, false], mode);
  }
});

test('A1 換回合時兩邊的「已移動、衝到了」都清掉；熟手的兩顆切換鈕也一樣', () => {
  const steps: [string, (b: ActiveBattleState) => ActiveBattleState][] = [
    ['下一步', (b) => advanceBattlePhase({ ...b, phase: 'fight' })],
    ['切到對手', switchToOpponentTurn],
    ['切回我方', (b) => switchToMyTurn({ ...b, activeTurn: 'opponent' })],
  ];
  for (const [name, go] of steps) {
    begin('space-marines', 'single-phone', true);
    const mark = (us: LiveUnitState[]) => us.map((u) => ({ ...u, hasMoved: true, hasCharged: true, stratagemLockedThisPhase: true, isBattleShocked: true }));
    const b = battle();
    const after = go({ ...b, liveUnits: mark(b.liveUnits), players: { A: { ...b.players!.A, liveUnits: mark(b.liveUnits) }, B: { ...b.players!.B, liveUnits: mark(b.players!.B.liveUnits) } } });
    for (const side of ['A', 'B'] as const) for (const u of viewOf(after, side).liveUnits) {
      assert.deepEqual([u.hasMoved, u.hasCharged, u.stratagemLockedThisPhase], [false, false, false], `${name} ${side}`);
      assert.equal(u.isBattleShocked, true, '震懾不會因為換回合就消失');
    }
  }
});

const core = (id: string) => CORE_RULES.coreStratagems.find((s) => s.id === id)!;
test('A2 無畏英勇整場一次：換輪擋下、對手仍可用、復原後又能用', () => {
  for (const mode of ['single-phone', 'own-phone'] as const) {
    begin('space-marines', mode, true);
    const brave = core('core-insane-bravery');
    const unit = battle().liveUnits[0].instanceId;
    assert.equal(store().castStratagem(brave, unit).ok, true);
    store().undoLastAction();
    assert.equal(getCastBlockZh(battle(), brave, 'mine'), undefined, '復原後又能用');
    assert.equal(store().castStratagem(brave, unit).ok, true);
    store().handoffDualTurn();
    // 對手在他的回合用得了
    const rival = mode === 'single-phone' ? 'mine' : 'opponent';
    assert.equal(getCastBlockZh(battle(), brave, rival), undefined, `${mode} 對手還沒用過`);
    store().handoffDualTurn();
    assert.equal(battle().round, 2);
    assert.match(getCastBlockZh(battle(), brave, 'mine') ?? '', /整場只能用一次/);
    assert.equal(store().castStratagem(brave, unit).ok, false);
    // 對戰紀錄只留 50 筆，洗掉了也要擋
    useAppStore.setState({ battle: { ...battle(), logs: [] } });
    assert.match(getCastBlockZh(battle(), brave, 'mine') ?? '', /整場只能用一次/);
    // 存檔再讀回來
    useAppStore.setState({ battle: JSON.parse(JSON.stringify(battle())) });
    assert.match(getCastBlockZh(battle(), brave, 'mine') ?? '', /整場只能用一次/);
    // 其他計謀不受影響
    assert.doesNotMatch(getCastBlockZh(battle(), core('core-command-reroll'), 'mine') ?? '', /整場/);
  }
});

test('A2 更新前就用掉的，從對戰紀錄認得出來', () => {
  begin('space-marines', 'single-phone', true);
  const log = { id: 'x', timestamp: '', round: 1, turn: 'mine' as const, phase: 'command' as const, message: '發動「無畏英勇」 (-1 CP)' };
  const old = (by: 'A' | 'B') => ({ ...battle(), round: 2, logs: [{ ...log, by }] });
  assert.match(getCastBlockZh(old('A'), core('core-insane-bravery'), 'mine') ?? '', /整場/);
  assert.equal(getCastBlockZh(old('B'), core('core-insane-bravery'), 'mine'), undefined);
});

test('A2 資料寫著「整場一次」的計謀都有標記', () => {
  const all: Stratagem[] = [...CORE_RULES.coreStratagems, ...Object.values(FACTION_REGISTRY).flatMap((f) => f.detachments.flatMap((d) => d.stratagems))];
  const says = (s: Stratagem) =>
    /once(\/| per )battle(?! per|,| round)/i.test([s.whenEn, s.targetEn, s.effectEn].join(' ')) && !/per character|per unit\)/i.test([s.whenEn, s.targetEn, s.effectEn].join(' '));
  assert.ok(all.filter(says).length >= 6);
  for (const s of all) assert.equal(Boolean(s.oncePerBattle), says(s), `${s.id}：${s.whenEn}`);
});

const gun = (more = {}) => ({ id: 'g', nameEn: 'g', type: 'ranged', range: '24"', attacks: '2', skill: '3+', strength: 4, ap: 0, damage: '1', keywords: [] as string[], ...more }) as never;
const shot = (more: Partial<Parameters<typeof buildDiceCoachPlan>[0]> = {}) =>
  buildDiceCoachPlan({ weapon: gun(), weaponCount: 5, targetToughness: 4, targetSave: 3, targetWounds: 2, targetModels: 5, hasCover: false, ...more });
test('A3 加減 1 之後，大字、說明、骰盤和平均用同一個門檻', () => {
  const [hit, wound] = [(m: number, cover = false) => shot({ hitModifier: m, hasCover: cover }), (m: number) => shot({ woundModifier: m })];
  assert.deepEqual([hit(0), hit(-1), hit(1)].map((p) => [p.steps[0].thresholdLabel, p.hitNeeded]), [['3+', 3], ['4+', 4], ['2+', 2]]);
  assert.deepEqual([wound(0), wound(-1), wound(1)].map((p) => [p.steps[1].thresholdLabel, p.woundNeeded]), [['4+', 4], ['5+', 5], ['3+', 3]]);
  assert.match(hit(-1).steps[0].plainExplainZh, /減 1.*4\+/);
  assert.match(wound(1).steps[1].plainExplainZh, /加 1.*3\+/);
  // 掩體改的是 BS，和命中骰的加減分開算，可以疊
  assert.equal(hit(-1, true).steps[0].thresholdLabel, '5+');
  assert.equal(hit(1, true).steps[0].thresholdLabel, '3+');
  // 平均也跟著變
  assert.ok(hit(-1).carried.hits < hit(0).carried.hits && hit(0).carried.hits < hit(1).carried.hits);
  assert.ok(wound(-1).carried.wounds < wound(1).carried.wounds);
});
test('A3 骰面 1 一定失敗、6 一定成功；反○○ 的暴擊門檻不受加減影響', () => {
  assert.equal(shot({ weapon: gun({ skill: '2+' }), hitModifier: 1 }).steps[0].thresholdLabel, '2+');
  assert.equal(shot({ weapon: gun({ skill: '6+' }), hitModifier: -1 }).steps[0].thresholdLabel, '6+');
  const anti = (m: number) => shot({ weapon: gun({ keywords: ['ANTI-INFANTRY 4+'] }), targetToughness: 10, targetKeywords: ['INFANTRY'], woundModifier: m });
  assert.equal(anti(0).woundNeeded, 4);
  assert.equal(anti(-1).woundNeeded, 4, '4 以上是暴擊，減 1 也算');
  assert.equal(anti(1).woundNeeded, 4, '本來要 6，加 1 變 5，還是 4 比較好');
  const faces = [1, 2, 3, 4, 5, 6].map((value) => ({ value, rerolled: false }));
  assert.equal(countPasses(faces, { need: anti(1).woundNeeded, critNeeded: 4 }), 3);
  assert.doesNotMatch(read('src/components/BattleHUD/DiceStepCoachSheet.tsx'), /modifier: rollMods/, '骰盤不再自己另外算一次');
});

/** 假的瀏覽器環境，跑真正的 public/sw.js */
function runWorker(fetchImpl: (url: string) => Promise<Response>, timeoutMs = 20) {
  const handlers: Record<string, (e: unknown) => void> = {};
  const stores = new Map<string, Map<string, Response>>();
  const abs = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, 'https://site.test/app/').href;
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name)!;
    return {
      match: async (r: string) => m.get(abs(r))?.clone(),
      put: async (r: string, res: Response) => void m.set(abs(r), res),
      add: async (r: string) => void m.set(abs(r), await fetchImpl(abs(r))),
      addAll: async (rs: string[]) => void (await Promise.all(rs.map(async (r) => m.set(abs(r), await fetchImpl(abs(r)))))),
      keys: async () => [...m.keys()].map((url) => ({ url })),
      delete: async (r: { url: string }) => m.delete(abs(r)),
    };
  };
  const caches = { open, keys: async () => [...stores.keys()], delete: async (k: string) => stores.delete(k), match: async (r: string, o: { cacheName: string }) => (await open(o.cacheName)).match(r) };
  const self = { addEventListener: (n: string, f: (e: unknown) => void) => void (handlers[n] = f), registration: { scope: 'https://site.test/app/' }, location: { origin: 'https://site.test' }, skipWaiting: async () => {}, clients: { claim: async () => {} } };
  const src = read('public/sw.js').replace(/const PAGE_TIMEOUT_MS = \d+/, `const PAGE_TIMEOUT_MS = ${timeoutMs}`);
  new Function('self', 'caches', 'fetch', src)(self, caches, (r: string | { url: string }) => fetchImpl(abs(r)));
  const waits: Promise<unknown>[] = [];
  const fire = async (name: string, more = {}) => {
    let out: Promise<Response> | undefined;
    handlers[name]({ waitUntil: (p: Promise<unknown>) => waits.push(p), respondWith: (p: Promise<Response>) => (out = Promise.resolve(p)), ...more });
    const res = await out;
    await Promise.all(waits.splice(0));
    return res;
  };
  return { install: () => fire('install'), open: () => fire('fetch', { request: { method: 'GET', mode: 'navigate', url: 'https://site.test/app/' } }), stores };
}
const page = (v: string) => `<html><script type="module" src="./assets/${v}.js"></script>`;
const reply = (body: string, status = 200, redirected = false) => {
  const r = new Response(body, { status });
  const fix = (x: Response): Response => Object.defineProperties(x, { type: { value: 'basic' }, redirected: { value: redirected }, clone: { value: () => fix(new Response(body, { status })) } });
  return fix(r);
};
test('A4 離線版：503、不回應、斷線都打得開；有新版會換；別人的頁面不會蓋掉離線版', async () => {
  let server: (url: string) => Promise<Response> = async () => reply(page('v1'));
  const w = runWorker((url) => (/\/app\/(index\.html)?$/.test(url) ? server(url) : Promise.resolve(reply('asset'))));
  await w.install();
  const text = async () => (await w.open())!.text();
  assert.match(await text(), /v1/, '正常連線');
  server = async () => reply('壞掉了', 503);
  assert.match(await text(), /v1/, '503 用離線版');
  server = () => new Promise((done) => setTimeout(() => done(reply(page('v1'))), 120));
  const t = Date.now();
  assert.match(await text(), /v1/, '不回應用離線版');
  assert.ok(Date.now() - t < 1000);
  server = async () => { throw new TypeError('offline'); };
  assert.match(await text(), /v1/, '斷線用離線版');
  server = async () => reply('<html>請登入 Wi-Fi</html>');
  assert.match(await text(), /Wi-Fi/, '登入頁照樣給玩家看');
  server = async () => reply(page('evil'), 200, true);
  await w.open();
  server = async () => { throw new TypeError('offline'); };
  assert.match(await text(), /v1/, '別人的頁面、被轉址的頁面都沒有存進離線版');
  server = async () => reply(page('v2'));
  assert.match(await text(), /v2/, '有新版');
  server = async () => { throw new TypeError('offline'); };
  assert.match(await text(), /v2/, '離線版也換成新版');
  const files = [...[...w.stores.values()][0].keys()].filter((u) => u.includes('/assets/'));
  assert.deepEqual(files, ['https://site.test/app/assets/v2.js'], '舊版的檔案清掉，新版的留著');
});
test('A4 第一次來、還沒有離線版：照伺服器給的顯示，不會卡住', async () => {
  const w = runWorker(async () => reply('壞掉了', 503));
  assert.equal((await w.open())!.status, 503);
  const slow = runWorker(() => new Promise((done) => setTimeout(() => done(reply(page('v1'))), 80)));
  assert.match(await (await slow.open())!.text(), /v1/, '慢網路第一次開，等得到');
});

test('A5 打完還沒存戰報，重新整理後留在結算；存過的、練習局維持原樣', async () => {
  const reload = async (change: Partial<ActiveBattleState>) => {
    begin('space-marines', 'single-phone', true);
    const b = { ...battle(), setupCompleted: true, ...change };
    useAppStore.setState({ battle: b, battlesByFaction: { [b.hostFactionId ?? b.factionId]: b }, activeTab: 'battle', hasCompletedOnboarding: true });
    await new Promise((r) => setTimeout(r, 350));
    useAppStore.setState({ activeTab: 'builder' }, false);
    const saved = mem.get('tau-tactical-command-store-v4')!;
    await new Promise((r) => setTimeout(r, 350));
    mem.set('tau-tactical-command-store-v4', saved);
    await useAppStore.persist.rehydrate();
    return store().activeTab;
  };
  assert.equal(await reload({}), 'battle', '打到一半');
  assert.equal(await reload({ isFinished: true, round: 5 }), 'battle', '打完還沒存');
  assert.equal(await reload({ isFinished: true, archivedAt: '2027-01-02T00:00:00Z' }), 'builder', '存過戰報');
  assert.equal(await reload({ isFinished: true, isPracticePresetBattle: true }), 'builder', '練習局');
});

test('近戰擲骰卡先帶出剛衝鋒、還沒打的隊伍', () => {
  const u = (id: string, more = {}) => ({ instanceId: id, ...more }) as LiveUnitState;
  const list = [u('a'), u('b', { hasCharged: true }), u('c', { hasCharged: true, hasFought: true })];
  assert.equal(findNextToFight(list)?.instanceId, 'b');
  assert.equal(findNextToFight([u('a', { hasFought: true }), u('d')])?.instanceId, 'd', '沒有人衝鋒就照順序');
  assert.equal(findNextToFight([u('a', { hasFought: true })])?.instanceId, 'a', '都打完了');
  assert.equal(findNextToFight([]), undefined);
});

test('復原的提示寫退回之後是多少，和畫面上的數字一樣', () => {
  begin('tau', 'single-phone', true, 'space-marines');
  const undone = (run: () => void) => { run(); store().undoLastAction(); return store().toast!.message; };
  assert.equal(undone(() => store().adjustCp('mine', -1, '計謀')), '已復原：鈦帝國 CP 回到 9');
  const both = { ...battle(), myCp: 11, oppCp: 10 };
  assert.equal(getUndoneMessage(battle(), both), '已復原：鈦帝國 CP 回到 9、星際戰士 CP 回到 9', '兩邊一起變就都寫');
  const hero = battle().liveUnits.find((x) => x.maxModels === 1 && x.woundsPerModel > 2)!;
  assert.equal(undone(() => store().adjustUnitWounds(hero.instanceId, -1)), `已復原：鈦帝國「${hero.nameZh}」回到剩 ${hero.woundsPerModel} 血`);
  store().adjustUnitWounds(hero.instanceId, -1);
  assert.equal(undone(() => store().adjustUnitWounds(hero.instanceId, 1)), `已復原：鈦帝國「${hero.nameZh}」回到剩 ${hero.woundsPerModel - 1} 血`, '退掉「按錯 +1」看得出是又扣回去');
  const team = battle().liveUnits.find((x) => x.maxModels > 1)!;
  assert.match(undone(() => store().adjustUnitWounds(team.instanceId, -team.woundsPerModel)), new RegExp(`「.+」回到剩 ${team.maxModels} 個模型$`));
  // 壞掉的存檔少了血量欄位，不能寫出 NaN
  const now = battle();
  const broken = { ...now, liveUnits: now.liveUnits.map((x, i) => (i ? x : ({ ...x, currentModelWounds: undefined } as never))) };
  assert.doesNotMatch(getUndoneMessage(broken, now), /NaN|undefined/);
});
