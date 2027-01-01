import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildLiveUnitsFromRoster, createDualPlayerBattle } from '../src/core/battle-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { useAppStore } from '../src/store/useAppStore.ts';

const store = () => useAppStore.getState();

function startGuidedBattle() {
  const cfg = getFactionConfig('tau');
  const roster = () => structuredClone(cfg.starter1000Roster!);
  const battle = createDualPlayerBattle({
    rosterA: roster(),
    rosterB: roster(),
    liveUnitsA: buildLiveUnitsFromRoster(roster(), cfg.baseline),
    dualViewMode: 'own-phone',
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'reconnaissance',
      dispositionB: 'purge-the-foe',
      primaryMissionIdA: 'reconnaissance-sweep',
      primaryMissionIdB: 'reconnaissance-sweep',
      layout: 'B',
      twistEnabled: false,
      attacker: 'B',
      defender: 'A',
      firstTurn: 'B',
    },
  });
  useAppStore.setState({ battle, battleUndoStack: [], hudViewMode: 'guided', toast: null, touchLocked: false });
}

test('引導模式按下一步後，上一個提示的「復原」要收掉，不能退到換階段', async () => {
  startGuidedBattle();
  store().updateBattleWithUndo((b) => ({ ...b, myCp: b.myCp + 1 }));
  assert.equal(store().toast?.action, 'undo');
  await Promise.resolve();
  store().updateBattleWithUndo((b) => ({ ...b, phase: b.phase === 'movement' ? 'shooting' : 'movement' }));
  assert.notEqual(store().toast?.action, 'undo');
  store().dismissToast();
});
