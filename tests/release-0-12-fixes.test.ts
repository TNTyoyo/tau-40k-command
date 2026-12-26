import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const mem = new Map<string, string>();
const storage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};
Object.assign(globalThis, { localStorage: storage, window: { localStorage: storage } });

const { useAppStore } = await import('../src/store/useAppStore.ts');
const { summarizeReport } = await import('../src/core/report-summary.ts');
const { getFactionConfig } = await import('../src/core/faction-registry.ts');
const { createBattleFromRoster, advanceBattlePhase, changePhaseActionMarks } = await import(
  '../src/core/battle-engine.ts'
);
const { getShootableWeapons, getDefaultWeaponId } = await import('../src/core/weapon-marks.ts');
const { buildDiceCoachPlan } = await import('../src/core/dice-coach.ts');
const { setHeldSecondary } = await import('../src/core/secondary-deck.ts');
const { findEntryScript } = await import('../src/core/new-version.ts');
const { decodeRosterShareCode } = await import('../src/core/rosz-parser.ts');

const newBattle = (factionId: string) => {
  const c = getFactionConfig(factionId);
  return createBattleFromRoster(c.starter1000Roster!, c.baseline);
};
const read = (p: string) => fs.readFileSync(p, 'utf8');

test('存檔：戰報缺任何一個欄位都打得開，其他戰報也還在', () => {
  const merge = useAppStore.persist.getOptions().merge!;
  const now = useAppStore.getState();
  useAppStore.getState().addSampleReport();
  const good = useAppStore.getState().matchHistory[0];
  for (const key of Object.keys(good)) {
    const bad: Record<string, unknown> = { ...good, id: 'bad' };
    delete bad[key];
    const st = merge({ matchHistory: [bad, null, 'x', good] }, now) as typeof now;
    assert.equal(st.matchHistory.length, 2, key);
    st.matchHistory.forEach((r) => assert.doesNotThrow(() => summarizeReport(r), key));
  }
  assert.deepEqual((merge({ matchHistory: null }, now) as typeof now).matchHistory, []);
});

test('存檔：完好的戰報讀回來一字不差', () => {
  const merge = useAppStore.persist.getOptions().merge!;
  const good = JSON.parse(JSON.stringify(useAppStore.getState().matchHistory[0]));
  const st = merge({ matchHistory: [good] }, useAppStore.getState()) as { matchHistory: unknown[] };
  assert.deepEqual(JSON.parse(JSON.stringify(st.matchHistory[0])), good);
});

test('存檔：對戰缺任何一個欄位都不會讓整個 App 打不開', () => {
  const merge = useAppStore.persist.getOptions().merge!;
  const b = newBattle('space-marines') as unknown as Record<string, unknown>;
  for (const key of Object.keys(b)) {
    const bad = { ...b };
    delete bad[key];
    assert.doesNotThrow(() => merge({ activeFactionId: 'space-marines', battle: bad }, useAppStore.getState()), key);
  }
});

test('手槍和其他槍只能擇一；載具不受限（24.07）', () => {
  const guns = [
    { id: 'rifle', nameEn: 'Bolt rifle', count: 5, keywords: [] },
    { id: 'pistol', nameEn: 'Bolt pistol', count: 5, keywords: ['PISTOL'] },
  ];
  const ids = (resolved: string[], isBig = false) =>
    getShootableWeapons(guns, resolved, { models: 5, isBig }).map((w) => w.id);
  assert.deepEqual(ids([]), ['rifle', 'pistol']);
  assert.deepEqual(ids(['rifle']), ['rifle']);
  assert.deepEqual(ids(['pistol']), ['pistol']);
  assert.deepEqual(ids(['rifle'], true), ['rifle', 'pistol']);
});

test('整場只能用一次的武器不會先幫玩家選好', () => {
  const guns = [
    { id: 'once', nameEn: 'Demolition charge', count: 1, keywords: ['ONE SHOT'] },
    { id: 'gun', nameEn: 'Phosphor', count: 1, keywords: [] },
  ];
  assert.equal(getDefaultWeaponId('ranged', guns), 'gun');
  assert.equal(getDefaultWeaponId('ranged', guns, ['gun']), 'once');
});

test('擲骰卡：平均值一路帶小數，不會每一步各自四捨五入', () => {
  const weapon = {
    id: 'w', nameEn: 'Gun', type: 'ranged', range: '24"', attacks: '3D3', skill: '4+',
    strength: 4, ap: 0, damage: '1', keywords: ['SUSTAINED HITS 1'],
  } as unknown as Parameters<typeof buildDiceCoachPlan>[0]['weapon'];
  const plan = buildDiceCoachPlan({
    weapon, weaponCount: 1, targetToughness: 4, targetSave: 4, targetWounds: 1, targetModels: 10, hasCover: false,
  });
  // 6 次攻擊：命中 3 + 連擊 1 = 4；致傷 2；沒擋下 1
  assert.deepEqual(plan.carried, { hits: 4, wounds: 2, failedSaves: 1 });
  assert.equal(plan.steps[3].thresholdCaptionZh, '不用擲，直接扣');
  assert.equal(plan.steps[3].diceCaptionZh, '沒擋下');
});

test('回上一階段：這階段用過的計謀鎖定還在，新階段則解除', () => {
  let b = { ...newBattle('space-marines'), phase: 'shooting' as const };
  b = { ...b, liveUnits: b.liveUnits.map((u, i) => (i === 0 ? { ...u, stratagemLockedThisPhase: true } : u)) };
  const charge = advanceBattlePhase(b);
  assert.equal(charge.phase, 'charge');
  assert.equal(charge.liveUnits[0].stratagemLockedThisPhase, false);
  assert.equal(changePhaseActionMarks(charge, 'shooting').liveUnits[0].stratagemLockedThisPhase, true);
});

test('鈦族：從衝鋒退回射擊，引導設定還在；換回合就清空', () => {
  const ftgg = { spottedTargets: [], guidedUnitIds: ['x'] };
  const b = { ...newBattle('tau'), phase: 'shooting' as const, ftgg };
  const charge = advanceBattlePhase(b);
  assert.deepEqual(charge.ftgg.guidedUnitIds, []);
  assert.deepEqual(changePhaseActionMarks(charge, 'shooting').ftgg, ftgg);
  const nextTurn = advanceBattlePhase(advanceBattlePhase(charge));
  assert.equal(nextTurn.phase, 'command');
  assert.equal(nextTurn.savedFtgg, undefined);
});

test('實體次要任務卡：點了就登錄，再點一次收回', () => {
  const b = { ...newBattle('space-marines'), activeSecondaries: [] as string[] };
  const one = setHeldSecondary(b, 'Assassination', true);
  assert.deepEqual(one.activeSecondaries, ['Assassination']);
  assert.deepEqual(setHeldSecondary(one, 'Assassination', true).activeSecondaries, ['Assassination']);
  assert.deepEqual(setHeldSecondary(one, 'Assassination', false).activeSecondaries, []);
});

test('新版提示：只比對自己網站主程式的檔名', () => {
  assert.equal(
    findEntryScript('<script type="module" crossorigin src="/tau-40k-command/assets/index-Ab12.js"></script>'),
    '/assets/index-Ab12.js'
  );
  assert.equal(findEntryScript('<script type="module" src="/src/main.tsx"></script>'), null);
});

test('第一次開啟：程式還沒下載完就看得到「載入中」', () => {
  const html = read('index.html');
  const root = html.slice(html.indexOf('id="root"'), html.indexOf('</body>'));
  assert.match(root, /載入中/);
  assert.match(root, /<noscript>/);
});

test('貼上別的工具的文字時，說清楚讀不了和怎麼辦', () => {
  assert.throws(() => decodeRosterShareCode('++ Army Roster (2000 points) ++'), /只收本站的代碼.*組軍頁/);
  assert.doesNotMatch(read('src/components/BattleHUD/OpponentUnitsDrawer.tsx'), /TAU11E/);
});

test('黑色聖堂沒有智庫：不出現智庫規則，其他戰團照舊', () => {
  const has = (id: string) =>
    (getFactionConfig(id).baseline.armyRules ?? []).some((r) => r.id === 'sm-rule-librarius');
  assert.equal(has('black-templars'), false);
  assert.equal(has('blood-angels'), true);
});

type Entry = { id: string; terms: string[]; plainZh: string; coreRule: string; tableExampleZh: string };
test('規則詞典：滲透 8"、震懾 OC「-」、掩體條件、地形條目，畫面統一寫「接戰」', () => {
  const all = JSON.parse(read('src/data/glossary.json')) as Entry[];
  const of = (id: string) => all.find((e) => e.id === id)!;
  assert.match(of('infiltrators').coreRule, /敵方部署區.*8"/);
  assert.doesNotMatch(JSON.stringify(of('infiltrators')), /9"/);
  assert.match(of('battle-shock').plainZh, /OC 變成「-」/);
  assert.match(of('cover').coreRule, /「每一個」模型/);
  assert.ok(of('terrain-basics').terms.includes('地形'));
  assert.equal(new Set(all.map((e) => e.id)).size, all.length);
  for (const e of all) assert.doesNotMatch(e.plainZh + e.coreRule + e.tableExampleZh, /交戰/, e.id);
});

test('陣營資料的中文也統一寫「接戰」', () => {
  for (const id of fs.readdirSync('src/factions')) {
    for (const f of fs.readdirSync(`src/factions/${id}`).filter((n) => n.endsWith('.json'))) {
      assert.doesNotMatch(read(`src/factions/${id}/${f}`), /交戰/, `${id}/${f}`);
    }
  }
});
