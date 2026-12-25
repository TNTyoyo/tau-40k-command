import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLiveUnitsFromRoster,
  createBattleFromRoster,
  createPlayerSlotFromRoster,
} from '../src/core/battle-engine.ts';
import {
  checkAddableUnits,
  createDefaultRosterUnit,
  evaluateRoster,
  resizeRosterUnit,
} from '../src/core/builder-engine.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { isLedUnitAlive, numberBattleUnits, withUnitNumbers } from '../src/core/formation-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { buildPlainValidationFixes } from '../src/core/plain-fix-helper.ts';
import { createEmptyRoster, getReadyRoster } from '../src/core/ready-rosters.ts';
import {
  findUnattachedSupports,
  getLeadOptions,
  getRosterUnitLabels,
  setLeaderAttachment,
} from '../src/core/roster-attachments.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import type { ArmyRoster, BattleSizeId } from '../src/types/schema.ts';

const store = useAppStore.getState;
const unitOf = (factionId: string, unitId: string) =>
  getFactionConfig(factionId).baseline.units.find((u) => u.id === unitId)!;

function rosterOf(factionId: string, unitIds: string[], battleSize: BattleSizeId = 'incursion'): ArmyRoster {
  return {
    ...createEmptyRoster(getFactionConfig(factionId)),
    battleSize,
    units: unitIds.map((id, i) => ({ ...createDefaultRosterUnit(unitOf(factionId, id)), instanceId: `u${i + 1}` })),
  };
}

test('隊數上限：一般 2/3、戰線與運輸 4/6、史詩英雄 1，和軍表檢查用同一套規則', () => {
  const { baseline } = getFactionConfig('tau');
  const limits = (size: BattleSizeId) => {
    const checks = checkAddableUnits(rosterOf('tau', [], size), baseline, 9999);
    return ['tau-pathfinders', 'tau-breachers', 'tau-devilfish', 'tau-farsight'].map((id) => checks.get(id)!.limit);
  };
  assert.deepEqual(limits('practice-500'), [2, 4, 4, 1]);
  assert.deepEqual(limits('incursion'), [2, 4, 4, 1]);
  assert.deepEqual(limits('strike-force'), [3, 6, 6, 1]);

  const full = rosterOf('tau', ['tau-pathfinders', 'tau-pathfinders']);
  assert.equal(checkAddableUnits(full, baseline, 9999).get('tau-pathfinders')!.canAdd, false);
  assert.equal(evaluateRoster(full, baseline).issues.some((i) => i.code === 'UNIT_COPY_EXCEEDED'), false);
  const over = rosterOf('tau', ['tau-pathfinders', 'tau-pathfinders', 'tau-pathfinders']);
  assert.ok(evaluateRoster(over, baseline).issues.some((i) => i.code === 'UNIT_COPY_EXCEEDED'));
});

test('分數不夠就不能再加，並說明差幾分（含重複編入的加價）', () => {
  for (const { id } of FACTION_CATALOG) {
    const { baseline } = getFactionConfig(id);
    for (const unit of baseline.units.filter((u) => !u.isLegends && u.role !== 'Epic Hero')) {
      const roster = rosterOf(id, [unit.id]);
      const before = evaluateRoster(roster, baseline).totalPoints;
      const check = checkAddableUnits(roster, baseline, 0).get(unit.id)!;
      const after = evaluateRoster(
        { ...roster, units: [...roster.units, { ...createDefaultRosterUnit(unit), instanceId: 'extra' }] },
        baseline
      ).totalPoints;
      assert.equal(check.nextCost, after - before, `${id} ${unit.id}`);
      assert.equal(check.shortBy, check.nextCost);
      assert.equal(check.canAdd, false);
      assert.equal(checkAddableUnits(roster, baseline, check.nextCost).get(unit.id)!.canAdd, true);
    }
  }
});

test('兩隊同名部隊各自改人數，改第二隊不會動到第一隊', () => {
  store().setActiveFactionId('space-marines');
  store().clearRoster();
  const unit = getFactionConfig('space-marines').baseline.units.find(
    (u) => u.pointsTiers.length > 1 && u.role !== 'Epic Hero' && !u.isLegends
  )!;
  store().addUnitToRoster(unit);
  store().addUnitToRoster(unit);
  const [first, second] = store().roster.units;
  const big = unit.pointsTiers[1].models;
  store().updateRosterUnit(second.instanceId, (ru) => resizeRosterUnit(ru, unit, big));
  assert.deepEqual(store().roster.units.map((u) => u.modelCount), [unit.pointsTiers[0].models, big]);
  assert.equal(store().roster.units[1].modelSelections.length, big);
  assert.deepEqual(store().roster.units[0], first);
  store().clearRoster();
});

test('帶隊：只列能帶的部隊、已有領袖的不能再選，並直接帶進對戰', () => {
  const { baseline } = getFactionConfig('tau');
  let roster = rosterOf('tau', ['tau-fireblade', 'tau-ethereal', 'tau-breachers', 'tau-pathfinders']);
  assert.deepEqual(getLeadOptions(roster, baseline, 'u1').map((o) => o.instanceId), ['u3']);
  assert.equal(setLeaderAttachment(roster, baseline, 'u1', 'u4'), roster);
  roster = setLeaderAttachment(roster, baseline, 'u1', 'u3');
  const taken = getLeadOptions(roster, baseline, 'u2')[0];
  assert.equal(taken.canAttach, false);
  assert.match(taken.disabledReason ?? '', /已有領袖/);
  const live = buildLiveUnitsFromRoster(roster, baseline);
  assert.equal(live.find((u) => u.instanceId === 'u1')?.attachedToInstanceId, 'u3');
});

test('移除被帶的部隊或領袖時，帶隊關係跟著清掉', () => {
  store().setRoster(rosterOf('tau', ['tau-fireblade', 'tau-breachers']));
  store().setUnitAttachment('u1', 'u2');
  assert.deepEqual(store().roster.leaderAttachments, { u1: 'u2' });
  store().removeUnitFromRoster('u2');
  assert.deepEqual(store().roster.leaderAttachments, {});
  store().clearRoster();
});

test('支援角色沒跟隊就不能開戰，並給一鍵處理', () => {
  const { baseline } = getFactionConfig('orks');
  const support = baseline.units.find((u) => u.isSupportLeader || u.keywords.some((k) => k.toUpperCase() === 'SUPPORT'))!;
  const alone = rosterOf('orks', [support.id]);
  const fixesOf = (r: ArmyRoster) =>
    buildPlainValidationFixes(r, baseline, evaluateRoster(r, baseline)).filter((f) => f.code === 'SUPPORT_UNATTACHED');
  assert.equal(fixesOf(alone)[0].severity, 'error');
  assert.equal(fixesOf(alone)[0].actionType, 'ADD_BODYGUARD');
  const together = rosterOf('orks', [support.id, support.leaderTargets![0]]);
  assert.equal(fixesOf(together)[0].actionType, 'ATTACH_SUPPORT');
  assert.equal(fixesOf(setLeaderAttachment(together, baseline, 'u1', 'u2')).length, 0);
});

test('29 個陣營的現成軍表都能直接開戰：支援角色已跟隊、沒有任何待處理提醒', () => {
  for (const { id } of FACTION_CATALOG) {
    const cfg = getFactionConfig(id);
    for (const size of ['500', '1000', '2000'] as const) {
      const roster = getReadyRoster(cfg, size);
      assert.deepEqual(findUnattachedSupports(roster, cfg.baseline), [], `${id} ${size}`);
      const summary = evaluateRoster(roster, cfg.baseline, cfg.validators);
      assert.deepEqual(buildPlainValidationFixes(roster, cfg.baseline, summary), [], `${id} ${size}`);
    }
  }
});

test('載入現成軍表直接到配置步驟，清空或換陣營回到選模型', () => {
  store().setActiveFactionId('tau');
  assert.equal(store().builderStep, 'pick');
  store().loadReadyRoster('500');
  assert.equal(store().builderStep, 'config');
  store().clearRoster();
  assert.equal(store().builderStep, 'pick');
});

test('被帶的部隊陣亡後，還活著的領袖會重新單獨列出', () => {
  const { baseline } = getFactionConfig('tau');
  const roster = setLeaderAttachment(rosterOf('tau', ['tau-fireblade', 'tau-breachers']), baseline, 'u1', 'u2');
  const live = buildLiveUnitsFromRoster(roster, baseline);
  assert.equal(isLedUnitAlive(live[0], live), true);
  assert.equal(isLedUnitAlive(live[1], live), false);
  const fallen = live.map((u) => (u.instanceId === 'u2' ? { ...u, currentModels: 0 } : u));
  assert.equal(isLedUnitAlive(fallen[0], fallen), false);
});

test('對戰中同名的兩隊會標 #1、#2，和「已選」畫面一致，單獨一隊不標', () => {
  const { baseline } = getFactionConfig('tau');
  const roster = rosterOf('tau', ['tau-breachers', 'tau-fireblade', 'tau-breachers']);
  const names = ['攻堅小隊 #1', '火刃首領', '攻堅小隊 #2'];
  assert.deepEqual([...getRosterUnitLabels(roster, baseline).values()], names);
  const battle = createBattleFromRoster(roster, baseline);
  assert.deepEqual(battle.liveUnits.map((u) => u.nameZh), names);
  assert.deepEqual(withUnitNumbers(battle.liveUnits).map((u) => u.nameZh), names, '重複套用不會變成 #1 #1');
});

test('更新前就開打的對戰，重新打開後也會補上 #1、#2', () => {
  const { baseline } = getFactionConfig('tau');
  const roster = rosterOf('tau', ['tau-breachers', 'tau-breachers']);
  const fresh = createBattleFromRoster(roster, baseline);
  const plain = fresh.liveUnits.map((u) => ({ ...u, nameZh: '攻堅小隊' }));
  const slot = { ...createPlayerSlotFromRoster('A', roster, baseline), liveUnits: plain };
  const old = { ...fresh, liveUnits: plain, players: { A: slot, B: { ...slot, slotId: 'B' as const } } };
  const loaded = numberBattleUnits(old);
  const numbered = ['攻堅小隊 #1', '攻堅小隊 #2'];
  assert.deepEqual(loaded.liveUnits.map((u) => u.nameZh), numbered);
  assert.deepEqual(loaded.players?.B.liveUnits.map((u) => u.nameZh), numbered);
});
