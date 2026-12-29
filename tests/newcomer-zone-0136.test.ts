import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const memory = new Map<string, string>();
const storage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
};
Object.assign(globalThis, { localStorage: storage, window: { localStorage: storage } });

const { useAppStore } = await import('../src/store/useAppStore.ts');
const { getFactionConfig } = await import('../src/core/faction-registry.ts');
const { createEmptyRoster, getClosestReadyRoster, getReadyRoster } = await import('../src/core/ready-rosters.ts');
const { CORE_RULES, createDefaultRosterUnit, evaluateRoster } = await import('../src/core/builder-engine.ts');
const { getGlossaryEntriesForFaction } = await import('../src/core/glossary-dict.ts');
const { roundsZh } = await import('../src/core/mission-plain.ts');
const { createBackStack } = await import('../src/core/use-back-step.ts');
const { PRIMARY_MISSIONS_11E } = await import('../src/data/mission-deck-11e.ts');

const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const store = () => useAppStore.getState();
const initial = useAppStore.getInitialState();
const reset = () => useAppStore.setState(initial, true);
const pointsOf = (r: ReturnType<typeof getReadyRoster>) => {
  const cfg = getFactionConfig(r.factionId);
  return evaluateRoster(r, cfg.baseline, cfg.validators).totalPoints;
};

// ---- 首頁和新手專區 ----

test('首頁平常只有 3 個選擇，入門用的都收進新手專區', () => {
  const gate = read('components/Onboarding/OnboardingGate.tsx');
  const menu = gate.slice(gate.indexOf("{intent === 'menu' ? ("), gate.indexOf("intent === 'newcomer' ? (\n          <div"));
  assert.deepEqual([...menu.matchAll(/testId="([\w-]+)"/g)].map((m) => m[1]), [
    'onboarding-resume-battle', 'onboarding-newcomer', 'onboarding-owned-models', 'onboarding-rule-lookup',
  ]);
  assert.match(menu, /\{resumableBattle && \(\s*<HomeCard\s+lit\s+testId="onboarding-resume-battle"/);
  const zone = gate.slice(gate.indexOf('onboarding-newcomer-zone'), gate.indexOf('<GlossaryPage lookupOnly'));
  assert.deepEqual([...zone.matchAll(/testId="([\w-]+)"\s+step=\{(\d)\}/g)].map((m) => `${m[2]} ${m[1]}`), [
    '1 onboarding-one-minute', '2 onboarding-skirmish', '3 onboarding-quiz', '4 onboarding-preset-practice',
  ]);
  assert.match(zone, /onboarding-lessons/);
  assert.match(zone, /onboarding-what-to-bring/);
});

test('導覽列剩 3 個；舊存檔停在「參考軍表」時回到組軍頁', () => {
  const app = read('App.tsx');
  const nav = app.slice(app.indexOf('const PRIMARY_NAV'), app.indexOf('];', app.indexOf('const PRIMARY_NAV')));
  assert.deepEqual([...nav.matchAll(/id: '(\w+)'/g)].map((m) => m[1]), ['builder', 'battle', 'glossary']);
  assert.match(app, /activeTab === 'tutorial' \|\| activeTab === 'meta' \? 'builder'/);
  reset();
  const { merge, partialize } = useAppStore.persist.getOptions();
  const saved = { ...JSON.parse(JSON.stringify(partialize!(store()))), lastTab: 'meta' };
  assert.equal(merge!(saved, initial).activeTab, 'builder');
});

test('比賽棋鐘只有「全部顯示」才看得到', () => {
  assert.match(read('components/Tools/ToolsPage.tsx'), /const view: ToolSubTab = noviceMode \? 'dice' : subTab;/);
});

// ---- 手機返回鍵 ----

test('墊底的返回步驟最後才輪到，不管它是先加還是後加', () => {
  const entries: { state: unknown }[] = [{ state: null }];
  const stack = createBackStack(
    {
      get state() { return entries.at(-1)!.state; },
      pushState: (state) => void entries.push({ state }),
      back: () => { entries.pop(); stack.onPop(); },
    },
    (fn) => fn()
  );
  const ran: string[] = [];
  const press = () => { entries.pop(); stack.onPop(); };
  const closeSheet = stack.add(() => { ran.push('關視窗'); closeSheet(); });
  const leaveBase = stack.add(() => { ran.push('回首頁'); leaveBase(); }, true);
  press();
  press();
  assert.deepEqual(ran, ['關視窗', '回首頁']);
  assert.equal(entries.length, 1, '都用完了，再按才會離開網站');
});

// ---- 對手分數 ----

test('自選約 450 分時，配到分數最接近的對手，不是固定 1,000 分', () => {
  const cfg = getFactionConfig('space-marines');
  const near = getClosestReadyRoster(cfg, 450, 'incursion');
  assert.ok(Math.abs(pointsOf(near) - 450) < 150, String(pointsOf(near)));
  assert.equal(near.battleSize, 'incursion', '規模要和自己一樣，才不會又跳出規模不同的提醒');
  assert.equal(pointsOf(getClosestReadyRoster(cfg, 1000, 'incursion')), pointsOf(getReadyRoster(cfg, '1000')));
  assert.equal(pointsOf(getClosestReadyRoster(cfg, 1995, 'strike-force')), pointsOf(getReadyRoster(cfg, '2000')));
});

const startMine = () => {
  reset();
  store().setRoster(getReadyRoster(getFactionConfig('tau'), '500'));
  store().startNewBattleWizard();
  return structuredClone(store().roster);
};

test('朋友用同一支手機組軍：自己的軍表不動，朋友的變成對手', () => {
  const mine = startMine();
  const savedMarines = getReadyRoster(getFactionConfig('space-marines'), '1000');
  useAppStore.setState((s) => ({ rostersByFaction: { ...s.rostersByFaction, 'space-marines': savedMarines } }));
  store().startFriendBuild('space-marines');
  assert.equal(store().roster.units.length, 0, '朋友要從空白開始，不是看到你存的軍表');
  assert.equal(store().roster.battleSize, mine.battleSize);
  store().loadReadyRoster('500');
  const theirs = store().roster.units.map((u) => u.unitId);
  store().finishFriendBuild();
  assert.deepEqual(store().roster.units, mine.units);
  assert.deepEqual(store().opponentRoster!.units.map((u) => u.unitId), theirs);
  assert.deepEqual(store().rostersByFaction['space-marines'], savedMarines);
  assert.equal(store().activeTab, 'battle');
  assert.equal(store().battle?.setupCompleted, false, '回到開打前的問題');
  assert.equal(store().friendBuild, null);
});

test('朋友和你同陣營也一樣；取消就當沒發生', () => {
  const mine = startMine();
  const before = getReadyRoster(getFactionConfig('orks'), '500');
  store().setOpponentRoster(before);
  store().startFriendBuild('tau');
  store().loadReadyRoster('1000');
  store().finishFriendBuild(false);
  assert.deepEqual(store().roster.units, mine.units);
  assert.deepEqual(store().opponentRoster, before);
});

test('朋友組到一半重新整理：留在組軍頁，自己的軍表還拿得回來', () => {
  const mine = startMine();
  store().startFriendBuild('orks');
  store().loadReadyRoster('500');
  const { merge, partialize } = useAppStore.persist.getOptions();
  const saved = JSON.parse(JSON.stringify(partialize!(store())));
  reset();
  useAppStore.setState(merge!(saved, initial), true);
  assert.equal(store().activeTab, 'builder');
  store().finishFriendBuild();
  assert.deepEqual(store().roster.units, mine.units);
  assert.equal(store().opponentRoster?.factionId, 'orks');
});

test('朋友組到一半跑去別頁，也會先把自己的軍表換回來', () => {
  for (const leave of [() => store().setActiveTab('battle'), () => store().setActiveTab('report'), () => store().openOnboardingHome()]) {
    const mine = startMine();
    store().startFriendBuild('orks');
    store().loadReadyRoster('500');
    leave();
    assert.equal(store().friendBuild, null);
    assert.deepEqual(store().roster.units, mine.units);
  }
});

// ---- 抽牌和用字 ----

test('指揮階段先看到抽次要任務，再來才是領指揮點', () => {
  const view = read('components/BattleHUD/GuidedBattleView.tsx');
  const from = view.indexOf("if (activeStep === 'command') {");
  assert.ok(from > 0);
  assert.ok(view.indexOf('<SecondaryHand', from) < view.indexOf('guided-claim-cp-btn', from));
  assert.match(view.slice(from, from + 700), /secondariesNotDrawn && '先抽 2 張次要任務，'/);
});

test('任務卡的 R1–R5 在畫面上一律說「第幾輪」', () => {
  assert.equal(roundsZh('R1–R5 回合結束：3 VP'), '第 1–5 輪回合結束：3 VP');
  assert.equal(
    roundsZh('R2–R5 指揮階段結束（R5 改回合結束）：4 VP'),
    '第 2–5 輪指揮階段結束（第 5 輪改回合結束）：4 VP'
  );
  for (const m of PRIMARY_MISSIONS_11E) for (const l of m.scoringBulletsZh) assert.doesNotMatch(roundsZh(l), /R\d/, m.id);
});

test('一輪是雙方各動一次：帶號碼的一律說「輪」，不說「第幾回合」', () => {
  for (const f of [
    'components/BattleHUD/GuidedBattleView.tsx', 'components/BattleHUD/BattleHudPage.tsx', 'components/BattleHUD/ScoreEditSheet.tsx',
    'components/BattleHUD/BattleFinishedCard.tsx', 'components/BattleHUD/ReservesList.tsx', 'components/BattleHUD/TeachingStagesPanel.tsx',
    'components/Scoreboard/ScoreboardPage.tsx', 'components/SetupWizard/SetupWizardPage.tsx', 'components/Report/ReportPage.tsx',
    'components/Onboarding/OnboardingGate.tsx', 'core/battle-engine.ts', 'core/round-score.ts', 'core/report-summary.ts',
    'core/debrief-engine.ts', 'core/undo-label.ts', 'core/reaction-bar.ts', 'store/useAppStore.ts',
  ]) assert.doesNotMatch(read(f), /第 ?(\d|\$?\{[^}]*\}) ?回合|\d 個回合|>\s*R\{/, f);
});

// ---- 試玩找到的 ----

test('10 個核心計謀在規則詞典都查得到，用英文或常見別稱也行', () => {
  const entries = getGlossaryEntriesForFaction('tau');
  const find = (q: string) => entries.find((e) => e.terms.some((t) => t.toLowerCase().includes(q.toLowerCase())))?.terms[0];
  assert.equal(find('Overwatch'), '火力警戒');
  assert.equal(find('警戒射擊'), '火力警戒');
  assert.equal(find('Tank Shock'), '猛烈衝擊');
  for (const s of CORE_RULES.coreStratagems) {
    const entry = entries.find((e) => e.id === `stratagem-${s.id}`);
    assert.ok(entry?.coreRule.includes(s.effectZh), s.nameZh);
    assert.ok(entry.plainZh.includes(`${s.cp} CP`), s.nameZh);
  }
});

const { getScoutMoves } = await import('../src/core/scout-moves.ts');
const { getWargearNotes, getRollReminders, getUsedStratagemReminders, wargearIgnoresCover } = await import('../src/core/roll-reminders.ts');
const { getSecondaryVpOptions } = await import('../src/core/secondary-deck.ts');
const { getSecondaryObjectiveMeta } = await import('../src/data/battle-presets.ts');
const { buildLiveUnitsFromRoster, createBattleFromRoster } = await import('../src/core/battle-engine.ts');

/** 找出選了就會附帶某段規則的裝備，組成只有那一隊的軍表 */
function rosterWithNote(factionId: string, note: RegExp) {
  const { baseline } = getFactionConfig(factionId);
  for (const ds of baseline.units) {
    for (const opt of ds.wargearOptions) {
      const choice = opt.choices.find((c) => note.test(c.grantsAbilityNoteZh ?? ''));
      if (!choice) continue;
      const unit = createDefaultRosterUnit(ds);
      const picked =
        opt.scope === 'unit-wide'
          ? { ...unit, unitWideChoices: { ...unit.unitWideChoices, [opt.id]: choice.id } }
          : {
              ...unit,
              modelSelections: unit.modelSelections.map((m, i) => (i === 0 ? { ...m, choices: { ...m.choices, [opt.id]: choice.id } } : m)),
            };
      return { baseline, ds, roster: { ...createEmptyRoster(getFactionConfig(factionId)), units: [picked] } };
    }
  }
  throw new Error(`${factionId} 沒有這種裝備`);
}

test('裝了讓整隊無視掩體的裝備，擲骰卡直接算進去，不用玩家自己記', () => {
  const { baseline, roster } = rosterWithNote('adeptus-mechanicus', /IGNORES COVER/);
  const [unit] = buildLiveUnitsFromRoster(roster, baseline);
  const notesOf = (u: typeof unit) => getWargearNotes(roster, baseline, u);
  assert.ok(notesOf(unit).some((n) => n.includes('IGNORES COVER')), '這隊真的選到了那個裝備');
  assert.equal(wargearIgnoresCover(unit, [unit], baseline, notesOf), true);
  const reminders = getRollReminders({ role: 'attack', mode: 'ranged', baseline, unit, units: [unit], detachmentIds: [], notesOf });
  assert.equal(reminders.length, 0, '算進去了就不再提醒');
  assert.equal(wargearIgnoresCover(unit, [unit], baseline, () => []), false);
});

test('開打前提醒斥候先動：整隊都有才算，強化給的也算', () => {
  const { baseline } = getFactionConfig('astra-militarum');
  const scout = getFactionConfig('tau').baseline.units.find((u) => u.abilities.some((a) => /^Scouts 7"/.test(a.nameEn)))!;
  const tau = { ...createEmptyRoster(getFactionConfig('tau')), units: [createDefaultRosterUnit(scout)] };
  const [live] = buildLiveUnitsFromRoster(tau, getFactionConfig('tau').baseline);
  assert.deepEqual(getScoutMoves([live], getFactionConfig('tau').baseline).map((m) => m.inches), [7]);

  const enh = baseline.detachments.flatMap((d) => d.enhancements).find((e) => /急進先鋒/.test(e.nameZh ?? ''))!;
  const plain = baseline.units.filter((u) => !u.abilities.some((a) => /^Scouts/.test(a.nameEn)));
  const leader = plain.find((u) => u.keywords.some((k) => k.toUpperCase() === 'CHARACTER'))!;
  const squad = plain.find((u) => u.keywords.some((k) => k.toUpperCase() === 'BATTLELINE'))!;
  const units = buildLiveUnitsFromRoster(
    { ...createEmptyRoster(getFactionConfig('astra-militarum')), units: [createDefaultRosterUnit(squad), createDefaultRosterUnit(leader)] },
    baseline
  );
  const led = [units[0], { ...units[1], attachedToInstanceId: units[0].instanceId }];
  assert.deepEqual(getScoutMoves(led, baseline), []);
  const withEnh = [led[0], { ...led[1], enhancementId: enh.id }];
  assert.deepEqual(getScoutMoves(withEnh, baseline).map((m) => m.inches), [6]);
});

test('固守要塞第 1 輪不能得分，第 2 輪起才出現得分按鈕', () => {
  const { baseline } = getFactionConfig('tau');
  const roster = getReadyRoster(getFactionConfig('tau'), 500);
  const battle = { ...createBattleFromRoster(roster, baseline), activeTurn: 'opponent' as const };
  const card = getSecondaryObjectiveMeta('固守要塞 (Defend Stronghold)')!;
  assert.deepEqual(getSecondaryVpOptions({ ...battle, round: 1 }, card), []);
  assert.deepEqual(getSecondaryVpOptions({ ...battle, round: 2 }, card), [3, 5]);
});

test('這階段用過的計謀會列在擲骰卡上，換階段就不列', () => {
  const { baseline } = getFactionConfig('tau');
  const roster = getReadyRoster(getFactionConfig('tau'), 500);
  const base = createBattleFromRoster(roster, baseline);
  const battle = {
    ...base,
    round: 1,
    activeTurn: 'opponent' as const,
    phase: 'shooting' as const,
    logs: [{ id: 'x', at: '', round: 1, turn: 'opponent' as const, phase: 'shooting' as const, message: '發動「煙霧彈」 (-1 CP)' }],
  };
  assert.deepEqual(getUsedStratagemReminders(battle as never, 'ranged').map((r) => r.labelZh), ['剛用的計謀「煙霧彈」']);
  assert.deepEqual(getUsedStratagemReminders({ ...battle, phase: 'charge' } as never, 'ranged'), []);
});

test('朋友組到一半回去過，再按「繼續改」會接著同一份', () => {
  const s = useAppStore.getState();
  s.setActiveFactionId('tau');
  useAppStore.setState({ friendBuild: null, roster: getReadyRoster(getFactionConfig('tau'), 500) });
  useAppStore.getState().startFriendBuild('orks');
  const orks = getFactionConfig('orks').baseline.units[0];
  useAppStore.getState().addUnitToRoster(orks);
  useAppStore.getState().finishFriendBuild();
  assert.equal(useAppStore.getState().opponentRoster?.units.length, 1);
  useAppStore.getState().startFriendBuild('orks', true);
  assert.equal(useAppStore.getState().roster.units.length, 1);
  assert.equal(useAppStore.getState().roster.factionId, 'orks');
  useAppStore.getState().finishFriendBuild(false);
  assert.equal(useAppStore.getState().roster.factionId, 'tau');
  useAppStore.getState().startFriendBuild('orks');
  assert.equal(useAppStore.getState().roster.units.length, 0, '沒說要接著改就從頭開始');
  useAppStore.getState().finishFriendBuild(false);
});

test('參考軍表的份數看玩家自己的陣營，沒有的陣營不顯示入口', () => {
  assert.match(readFileSync('src/components/Builder/PickStep.tsx', 'utf8'), /getFactionConfig\(roster\.factionId\)\.metaLists\.length/);
  assert.equal(getFactionConfig('adepta-sororitas').metaLists.length, 0);
});
