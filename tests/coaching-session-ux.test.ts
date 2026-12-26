import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { advanceBattlePhase, getRelevantStratagems } from '../src/core/battle-engine.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { getDefaultPracticeOpponentId } from '../src/core/ready-rosters.ts';
import { BASIC_REROLL_STRATAGEM_ID, filterTaughtStratagems, getTeachingStages } from '../src/core/teaching-stages.ts';
import { describeUnitRoleZh } from '../src/core/unit-role.ts';
import { useAppStore } from '../src/store/useAppStore.ts';

const store = () => useAppStore.getState();
const battle = () => store().battle!;

test('練習局可以換成任何一個陣營當對手，自己的部隊與進度不變', () => {
  store().startPracticeFromPreset('tau');
  store().advancePhase();
  const mine = battle().liveUnits.map((u) => u.instanceId);
  for (const f of FACTION_CATALOG) {
    store().setPracticeOpponent(f.id);
    assert.equal(battle().players!.B.factionId, f.id);
    assert.ok(battle().players!.B.liveUnits.length > 0, f.id);
    assert.equal(battle().phase, 'movement');
    assert.deepEqual(battle().liveUnits.map((u) => u.instanceId), mine);
  }
  assert.equal(Object.values(store().battlesByFaction).some((b) => b?.isPracticePresetBattle), false);
});

test('共用一支手機、輪到對手拿著時換對手，畫面仍停在對手那一邊', () => {
  store().startPracticeFromPreset('tau', 'orks');
  assert.equal(battle().players!.B.factionId, 'orks');
  store().setDualViewMode('single-phone');
  store().handoffDualTurn();
  assert.equal(battle().viewingPlayer, 'B');
  assert.equal(battle().activeTurn, 'mine');
  store().setPracticeOpponent('necrons');
  assert.equal(battle().viewingPlayer, 'B');
  assert.equal(battle().factionId, 'necrons');
  assert.equal(battle().players!.A.factionId, 'tau');
  assert.equal(battle().dualViewMode, 'single-phone');
  store().setDualViewMode('own-phone');
  assert.equal(battle().viewingPlayer, 'A');
  // Turning sharing on in the opponent's turn hands the view to the player who is acting
  assert.equal(battle().activeTurn, 'opponent');
  store().setDualViewMode('single-phone');
  assert.equal(battle().viewingPlayer, 'B');
});

test('預設對手：星際戰士各戰團打鈦帝國，其他陣營打星際戰士', () => {
  for (const f of FACTION_CATALOG) {
    const cfg = getFactionConfig(f.id);
    const marine = cfg.id === 'space-marines' || cfg.extends === 'space-marines';
    assert.equal(getDefaultPracticeOpponentId(f.id), marine ? 'tau' : 'space-marines', f.id);
  }
});

test('教學開關可以逐項加回規則，全部打開就離開簡化模式', () => {
  store().startPracticeFromPreset('tau');
  assert.deepEqual(getTeachingStages(battle()), { cp: false, armyRules: false, secondaries: false });
  const strats = () => filterTaughtStratagems(battle(), getRelevantStratagems(battle(), getFactionConfig('tau').baseline));
  assert.equal(strats().length, 0);
  store().setTeachingStage('cp', true);
  assert.deepEqual(strats().map((s) => s.id), [BASIC_REROLL_STRATAGEM_ID]);
  assert.equal(battle().simplifiedGame, true);
  store().setTeachingStage('armyRules', true);
  assert.ok(strats().length > 1);
  store().setTeachingStage('secondaries', true);
  assert.equal(battle().simplifiedGame, false);
  store().setTeachingStage('armyRules', false);
  assert.equal(battle().simplifiedGame, true);
  assert.deepEqual(getTeachingStages(battle()), { cp: true, armyRules: false, secondaries: true });
  store().setSimplifiedGame(false);
  assert.deepEqual(getTeachingStages(battle()), { cp: true, armyRules: true, secondaries: true });
});

test('已射擊／已近戰標記在換階段與換回合時清掉，雙方都清', () => {
  store().startPracticeFromPreset('tau');
  store().setPhaseDirect('shooting');
  const id = battle().liveUnits[0].instanceId;
  store().updateLiveUnit(id, { hasShot: true });
  assert.equal(battle().liveUnits[0].hasShot, true);
  store().advancePhase();
  assert.equal(battle().liveUnits.some((u) => u.hasShot), false);
  store().setPhaseDirect('fight');
  store().updateLiveUnit(id, { hasFought: true });
  const b = battle();
  b.players!.B.liveUnits[0].hasFought = true;
  const next = advanceBattlePhase(b);
  assert.equal(next.liveUnits.some((u) => u.hasFought), false);
  assert.equal(next.players!.B.liveUnits.some((u) => u.hasFought), false);
  assert.equal(next.players!.A.liveUnits.some((u) => u.hasFought), false);
});

test('29 個陣營的每個單位都有一句白話定位', () => {
  for (const f of FACTION_CATALOG) {
    for (const u of getFactionConfig(f.id).baseline.units) {
      const line = describeUnitRoleZh(u, f.id);
      assert.ok(line.length >= 8 && line.length <= 60, `${f.id}/${u.id}: ${line}`);
      assert.doesNotMatch(line, /NaN|undefined|TODO/);
    }
  }
});

test('只有隊長能選的近戰武器，不會讓整隊步槍兵變成「主要靠近戰」', () => {
  const role = (factionId: string, nameEn: string) =>
    describeUnitRoleZh(getFactionConfig(factionId).baseline.units.find((u) => u.nameEn === nameEn)!, factionId);
  assert.match(role('space-marines', 'Intercessor Squad'), /能射也能打近戰/);
  assert.match(role('blood-angels', 'Intercessor Squad'), /能射也能打近戰/);
  assert.match(role('space-marines', 'Assault Intercessor Squad'), /主要靠衝上去近戰/);
});

test('玩家看得到的數值不會變成「DD6」，也不外露資料來源待辦字樣', () => {
  for (const file of ['src/components/BattleHUD/BattleHudPage.tsx', 'src/components/common/WeaponStatRow.tsx']) {
    const src = readFileSync(file, 'utf8');
    assert.doesNotMatch(src, /[^A-Za-z]D\$?\{[a-z.]*damage/);
    assert.doesNotMatch(src, /傷害 D'/);
  }
  const visible = (o: unknown, path: string): void => {
    if (typeof o === 'string') assert.doesNotMatch(o, /待[^。]*Wahapedia|Wahapedia 核對/, path);
    else if (Array.isArray(o)) o.forEach((v, i) => visible(v, `${path}[${i}]`));
    else if (o && typeof o === 'object')
      for (const [k, v] of Object.entries(o)) if (k !== 'pointsPendingNoteZh') visible(v, `${path}.${k}`);
  };
  for (const f of FACTION_CATALOG) visible(getFactionConfig(f.id).baseline, f.id);
});
