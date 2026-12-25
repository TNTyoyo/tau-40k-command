import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

import { createDualPlayerBattle, getActivePlayer } from '../src/core/battle-engine.ts';
import { TARGET_PRESETS } from '../src/core/dice-coach.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { findGlossaryEntry, getGlossaryEntryById, GLOSSARY_ENTRIES } from '../src/core/glossary-dict.ts';
import { BASE_TARGET_PRESETS } from '../src/data/battle-presets.ts';
import { FTGG_TARGET_PRESETS } from '../src/factions/tau/ftgg-engine.ts';
import { useAppStore } from '../src/store/useAppStore.ts';

const tau = getFactionConfig('tau');
const sm = getFactionConfig('space-marines');
const store = () => useAppStore.getState();

function startBattle(dualViewMode: 'own-phone' | 'single-phone', simplifiedGame = false) {
  const battle = createDualPlayerBattle({
    rosterA: structuredClone(tau.starter1000Roster!),
    rosterB: structuredClone(sm.starter1000Roster!),
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'reconnaissance',
      dispositionB: 'purge-the-foe',
      primaryMissionIdA: 'reconnaissance-sweep',
      primaryMissionIdB: 'reconnaissance-sweep',
      layout: 'A',
      twistEnabled: false,
      attacker: 'A',
      defender: 'B',
      firstTurn: 'A',
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'tactical',
    dualViewMode,
    simplifiedGame,
  });
  useAppStore.setState({ battle, activeFactionId: 'tau', battlesByFaction: {}, battleUndoStack: [] });
}

test('退回上一個回合：回到前一位玩家交棒前的狀態，分數保留', () => {
  for (const mode of ['own-phone', 'single-phone'] as const) {
    startBattle(mode);
    assert.equal(store().returnToPreviousTurn(), false, '第一個回合沒有上一回合');
    store().setPhaseDirect('fight');
    store().updateRoundScore(1, 'myPrimary', 5);
    store().handoffDualTurn();
    assert.equal(getActivePlayer(store().battle!), 'B');
    store().adjustCp('mine', 1, '測試');
    assert.equal(store().returnToPreviousTurn(), true);
    const back = store().battle!;
    assert.equal(getActivePlayer(back), 'A');
    assert.equal(back.round, 1);
    assert.equal(back.phase, 'fight');
    assert.equal(back.viewingPlayer, 'A');
    assert.equal(back.roundScores[0].myPrimary, 5);
  }
});

test('練習局：自動配好對手、預設簡化，而且不會寫進已存的對戰與軍表', () => {
  for (const [mine, foe] of [['tau', 'space-marines'], ['orks', 'space-marines'], ['space-marines', 'tau'], ['blood-angels', 'tau']]) {
    store().startPracticeFromPreset(mine);
    const b = store().battle!;
    assert.equal(b.isPracticePresetBattle, true);
    assert.equal(b.simplifiedGame, true);
    assert.equal(b.players!.B.factionId, foe);
    assert.ok(b.players!.B.liveUnits.length > 0);
    assert.equal(Object.values(store().battlesByFaction).some((x) => x?.isPracticePresetBattle), false);
  }
  store().setSimplifiedGame(false);
  assert.equal(store().battle!.simplifiedGame, false);
  store().exitPracticeBattle();
});

test('簡化模式的旗標會從開戰設定帶進對戰', () => {
  startBattle('own-phone', true);
  assert.equal(store().battle!.simplifiedGame, true);
  startBattle('own-phone');
  assert.equal(store().battle!.simplifiedGame, undefined);
});

test('星際戰士預設目標的數值與單位資料一致', () => {
  const stats = sm.baseline.units.find((u) => u.id === sm.starter1000Roster!.units.find((r) => /assault/i.test(r.unitId))!.unitId)!.stats;
  for (const t of [
    TARGET_PRESETS.find((p) => p.id === 'space-marine')!.toughness,
    BASE_TARGET_PRESETS.find((p) => p.id === 'marine-infantry')!.profile.toughness,
    FTGG_TARGET_PRESETS.find((p) => p.id === 'marine-infantry')!.profile.toughness,
  ]) {
    assert.equal(t, stats.t);
  }
});

test('新手基本詞都查得到，但不會自動變成連結', () => {
  const has = (q: string) => GLOSSARY_ENTRIES.some((e) => e.terms.includes(q));
  for (const q of ['據點', '致傷', '造傷', '韌性', '護甲豁免', 'VP', 'CP', 'WS', 'BS', 'OC', 'AP', '聚攏', '重整', '整隊', '象限', '本陣', '部署區', '射程']) {
    assert.ok(has(q), `查不到「${q}」`);
  }
  for (const q of ['據點', 'OC', '命中', '韌性']) assert.equal(findGlossaryEntry(q), undefined);
  assert.equal(findGlossaryEntry('特保')?.id, 'invulnerable-save');
  assert.equal(getGlossaryEntryById('basic-objective')?.pendingConfirmation, undefined);
  assert.equal(new Set(GLOSSARY_ENTRIES.map((e) => e.id)).size, GLOSSARY_ENTRIES.length);
});

test('用詞統一：畫面與資料不再混用造傷、絕對豁免、目標點', () => {
  let hits = '';
  try {
    hits = execFileSync('grep', ['-rnP', '造傷(?!害)|絕對豁免|目標點|整隊 \\(Consolidate', 'src'], { encoding: 'utf8' });
  } catch {
    // grep exits 1 when nothing matches
  }
  const bad = hits.split('\n').filter((l) => l && !/glossary\.json:\d+:\s+"(造傷|絕對豁免|目標點)",?$/.test(l));
  assert.deepEqual(bad, []);
});
