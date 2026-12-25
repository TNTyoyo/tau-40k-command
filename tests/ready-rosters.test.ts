import assert from 'node:assert/strict';
import test from 'node:test';

import { evaluateRoster } from '../src/core/builder-engine.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { getReadyRoster, getReadyRosterSize } from '../src/core/ready-rosters.ts';
import { PRACTICE_500_UNIT_IDS } from '../src/data/practice-500-lists.ts';
import { useAppStore } from '../src/store/useAppStore.ts';

const READY = FACTION_CATALOG.filter((f) => f.status === 'ready').map((f) => f.id);
const store = () => useAppStore.getState();

test('每個陣營都有 500 分入門軍表，合法、有戰帥、450–500 分、不含強化', () => {
  assert.deepEqual(Object.keys(PRACTICE_500_UNIT_IDS).sort(), [...READY].sort());
  for (const id of READY) {
    const cfg = getFactionConfig(id);
    const roster = getReadyRoster(cfg, '500');
    const s = evaluateRoster(roster, cfg.baseline, cfg.validators);
    assert.equal(roster.battleSize, 'practice-500', id);
    assert.deepEqual(s.issues, [], `${id}: ${s.issues.map((i) => i.messageZh).join('、')}`);
    assert.ok(s.totalPoints >= 450 && s.totalPoints <= 500, `${id}: ${s.totalPoints} 分`);
    assert.equal(roster.units.filter((u) => u.isWarlord).length, 1, id);
    assert.ok(roster.units.every((u) => !u.enhancementId), id);
    assert.equal(new Set(roster.units.map((u) => u.instanceId)).size, roster.units.length, id);
    assert.equal(getReadyRosterSize(cfg, roster), '500');
  }
});

test('選 500 分會直接換成 500 分內的軍表；現成的對手跟著換，對手傳來的軍表不動', () => {
  store().setActiveFactionId('tau');
  store().loadReadyRoster('1000');
  const orks = getFactionConfig('orks');
  store().setOpponentRoster(getReadyRoster(orks, '1000'));
  store().loadReadyRoster('500');
  assert.equal(store().roster.battleSize, 'practice-500');
  assert.equal(store().opponentRoster!.id, getReadyRoster(orks, '500').id);

  const sent = { ...getReadyRoster(orks, '1000'), id: 'from-friend' };
  store().setOpponentRoster(sent);
  store().loadReadyRoster('500');
  assert.equal(store().opponentRoster!.id, 'from-friend');
  store().setOpponentRoster(null);
});

test('結束練習局後，沒組過的陣營仍是空軍表；自己組的會留著', () => {
  store().setActiveFactionId('tau');
  store().loadReadyRoster('500');
  const mine = store().roster.id;
  store().startPracticeFromPreset('necrons');
  store().exitPracticeBattle();
  assert.equal(store().roster.factionId, 'necrons');
  assert.equal(store().roster.units.length, 0);
  store().startOwnedModelsBuilder('tau');
  assert.equal(store().roster.id, mine);
});
