import assert from 'node:assert/strict';
import fs from 'node:fs';
import { beforeEach, test } from 'node:test';

import { getDefenderReactions } from '../src/core/available-reactions.ts';
import { applyCommandPhaseCpClaim, claimMissedCommandCp, createDualPlayerBattle, switchBattleViewingPlayer } from '../src/core/battle-engine.ts';
import { CORE_RULES, createDefaultRosterUnit } from '../src/core/builder-engine.ts';
import { getCastBlockZh } from '../src/core/cast-stratagem.ts';
import { FACTION_CATALOG, getFactionConfig } from '../src/core/faction-registry.ts';
import { getStratagemBlockZh } from '../src/core/reaction-bar.ts';
import { withSimplifiedGame } from '../src/core/teaching-stages.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import type { ActiveBattleState, ArmyRoster, PhaseId } from '../src/types/schema.ts';

const core = (id: string) => CORE_RULES.coreStratagems.find((s) => s.id === id)!;
const REROLL = core('core-command-reroll');
const store = () => useAppStore.getState();
const live = () => store().battle!;

function rosterOf(factionId: string, unitIds?: string[]): ArmyRoster {
  const cfg = getFactionConfig(factionId);
  if (!unitIds) return structuredClone(cfg.starter1000Roster!);
  return {
    id: `r-${factionId}`, name: factionId, factionId, battleSize: 'incursion', updatedAt: '',
    selectedDetachmentIds: [cfg.baseline.detachments[0].id],
    units: unitIds.map((id) => createDefaultRosterUnit(cfg.baseline.units.find((u) => u.id === id)!)),
  } as ArmyRoster;
}

/** A 的回合，B 是防守方；共用一支手機。 */
function sharedBattle(a: ArmyRoster, b: ArmyRoster, patch: Partial<ActiveBattleState> = {}): ActiveBattleState {
  const battle = createDualPlayerBattle({
    rosterA: a, rosterB: b, secondaryModeA: 'tactical', secondaryModeB: 'tactical', dualViewMode: 'single-phone',
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27', dispositionA: 'take-and-hold', dispositionB: 'take-and-hold',
      primaryMissionIdA: 'take-and-hold', primaryMissionIdB: 'take-and-hold', layout: 'A', twistEnabled: false,
      attacker: 'A', defender: 'B', firstTurn: 'A',
    },
  });
  return { ...battle, setupCompleted: true, round: 2, activeTurn: 'mine', phase: 'movement', myCp: 3, oppCp: 2, ...patch };
}
const start = (battle: ActiveBattleState) =>
  useAppStore.setState({ battle, activeFactionId: battle.factionId, battlesByFaction: {}, battleUndoStack: [], touchLocked: false });
const names = (b: ActiveBattleState) => getDefenderReactions(b)!.items.map((i) => i.nameZh);

beforeEach(() => start(sharedBattle(rosterOf('tau'), rosterOf('necrons'))));

test('共用手機：輪到 A 時也看得到 B 能反應什麼，並寫明是誰、有幾 CP', () => {
  const r = getDefenderReactions(live())!;
  assert.equal(r.by, 'opponent');
  assert.equal(r.ownerZh, '太空死靈');
  assert.equal(r.cp, 2);
  assert.equal(r.items[0].nameZh, '火力警戒');
  // 切到 B 的畫面，看到的是同一件事
  const other = getDefenderReactions(switchBattleViewingPlayer(live(), 'B'))!;
  assert.equal(other.by, 'mine');
  assert.deepEqual([other.ownerZh, other.cp, other.items.map((i) => i.id)], [r.ownerZh, r.cp, r.items.map((i) => i.id)]);
});

test('各用各的手機：只在對手回合出現，稱呼用「你」', () => {
  const own = { ...live(), dualViewMode: 'own-phone' as const };
  assert.equal(getDefenderReactions(own), null);
  const r = getDefenderReactions({ ...own, activeTurn: 'opponent' })!;
  assert.deepEqual([r.by, r.ownerZh, r.cp], ['mine', '你', 3]);
});

test('共用手機：防守方用計謀只扣防守方的 CP，畫面不換人，可以復原', () => {
  const before = structuredClone(live());
  assert.equal(store().castStratagem(core('core-overwatch'), undefined, 'opponent').ok, true);
  assert.deepEqual([live().myCp, live().oppCp, live().viewingPlayer, live().activeTurn], [3, 1, before.viewingPlayer, 'mine']);
  assert.equal(live().players!.B.cp, 1);
  assert.equal(live().logs[0].by, 'B');
  // 只動到 CP 和紀錄，兩軍、分數、任務牌都一樣
  for (const key of ['liveUnits', 'roundScores', 'activeSecondaries', 'secondaryDeckState', 'factionId', 'rosterId', 'dualViewMode', 'phase', 'goingFirst'] as const) {
    assert.deepEqual(live()[key], before[key], key);
  }
  assert.deepEqual(live().players!.B.liveUnits, before.players!.B.liveUnits);
  // 同一階段不能再用，但另一位玩家的火力警戒不受影響
  assert.ok(!names(live()).includes('火力警戒'));
  assert.equal(store().castStratagem(core('core-overwatch'), undefined, 'opponent').ok, false);
  assert.equal(live().oppCp, 1);
  store().undoLastAction();
  assert.deepEqual([live().myCp, live().oppCp], [3, 2]);
  assert.ok(names(live()).includes('火力警戒'));
});

test('各用各的手機幫對手記帳，也不會變成共用手機模式', () => {
  start({ ...live(), dualViewMode: 'own-phone' });
  assert.equal(store().castStratagem(core('core-overwatch'), undefined, 'opponent').ok, true);
  assert.equal(live().dualViewMode, 'own-phone');
  assert.deepEqual([live().myCp, live().oppCp], [3, 1]);
});

test('用不了的不列：CP 不夠、第 1 回合、沒有合適的部隊、全在震懾中', () => {
  const only = (ids: string[], patch: Partial<ActiveBattleState> = {}) =>
    ({ ...sharedBattle(rosterOf('necrons'), rosterOf('tau', ids)), ...patch });
  assert.ok(!names({ ...live(), oppCp: 0 }).includes('火力警戒'));
  const why = getDefenderReactions({ ...live(), oppCp: 0 })!.blocked.find((x) => x.nameZh === '火力警戒');
  assert.match(why!.reasonZh, /CP 不足/);

  const tau = getFactionConfig('tau').baseline.units;
  const trooper = tau.find((u) => u.rangedWeapons.length > 0 && !u.keywords.some((k) => /VEHICLE|TITANIC|CHARACTER/i.test(k)))!;
  const ready = only([trooper.id]);
  assert.ok(names(ready).includes('火力警戒'));
  assert.ok(!names({ ...ready, phase: 'fight' }).includes('史詩決鬥'), '沒有角色');
  const shocked = structuredClone(ready);
  shocked.players!.B.liveUnits.forEach((u) => { u.isBattleShocked = true; });
  assert.ok(!names(shocked).includes('火力警戒'));
  assert.match(getDefenderReactions(shocked)!.blocked.find((x) => x.nameZh === '火力警戒')!.reasonZh, /震懾/);
  const titanic = tau.find((u) => u.keywords.some((k) => k.toUpperCase() === 'TITANIC'));
  if (titanic) assert.ok(!names(only([titanic.id])).includes('火力警戒'), '泰坦不能火力警戒');
});

test('沒有反應時的一句話：移動和衝鋒是「不用做事」，射擊和近戰提醒還是要擲骰', () => {
  const none = { ...live(), oppCp: 0 };
  none.players = structuredClone(none.players);
  none.players!.B.liveUnits.forEach((u) => { u.currentModels = 0; u.deploymentStatus = 'destroyed'; });
  const say = (phase: PhaseId, p: Partial<ActiveBattleState> = {}) => {
    const r = getDefenderReactions({ ...none, phase, ...p })!;
    assert.equal(r.items.length, 0, phase);
    return r.emptyZh;
  };
  // 部隊都不在了，不是缺點數
  none.oppCp = 5;
  none.selectedDetachmentIds = [];
  none.players!.B.selectedDetachmentIds = [];
  assert.equal(say('movement'), '太空死靈這階段不用做事');
  assert.equal(say('charge'), '太空死靈這階段不用做事');
  assert.equal(say('shooting'), '太空死靈沒有可用的反應，被打中時照樣擲骰擋');
  assert.equal(say('fight'), '太空死靈沒有可用的反應，被打中時照樣擲骰擋，貼著敵人的也能還手');
  // 只差點數時要說原因
  const poor = getDefenderReactions(sharedBattle(rosterOf('necrons'), rosterOf('tau'), { oppCp: 0 }))!;
  assert.equal(poor.emptyZh, '鈦帝國這階段不用做事（只剩 0 CP，不夠用計謀）');
});

test('每一項都要玩家自行確認條件，不直接說可以用', () => {
  for (const { id } of FACTION_CATALOG) {
    for (const phase of ['command', 'movement', 'shooting', 'charge', 'fight'] as const) {
      const r = getDefenderReactions(sharedBattle(rosterOf('tau'), rosterOf(id), { phase }))!;
      for (const item of r.items) {
        assert.ok(item.checkZh.length > 0, `${id} ${phase} ${item.nameZh}`);
        assert.ok(!item.strat || item.strat.cp <= 2, `${id} ${item.nameZh}`);
        assert.ok(item.effectZh.length > 0);
      }
      assert.equal(new Set(r.items.map((i) => i.id + i.unitsZh)).size, r.items.length, `${id} ${phase} 重複`);
    }
  }
});

test('部隊自己的反應能力：在對的階段出現，死了、在預備隊或用過就不列', () => {
  const b = sharedBattle(rosterOf('tau'), rosterOf('world-eaters', ['we-khorne-berzerkers']), { phase: 'shooting' });
  const blood = (x: ActiveBattleState) => getDefenderReactions(x)!.items.find((i) => !i.strat && /陣亡後，可進行最多/.test(i.effectZh));
  assert.ok(blood(b), names(b).join());
  assert.ok(blood(b)!.unitsZh);
  assert.equal(blood({ ...b, phase: 'movement' }), undefined);
  for (const status of ['destroyed', 'strategic-reserves'] as const) {
    const gone = structuredClone(b);
    gone.players!.B.liveUnits.forEach((u) => { u.deploymentStatus = status; });
    assert.equal(blood(gone), undefined, status);
  }
  // 每場一次的能力，標過「用過」就不再列
  const once = structuredClone(b);
  once.players!.B.liveUnits.forEach((u) => { u.usedOncePerBattle = [blood(b)!.nameZh]; });
  assert.equal(blood(once), undefined);
});

test('資料標的反應階段，和能力文字寫的階段一致', () => {
  const PHASE = { command: '指揮', movement: '移動', shooting: '射擊', charge: '衝鋒', fight: '近戰' } as const;
  let count = 0;
  for (const { id } of FACTION_CATALOG) {
    const { baseline } = getFactionConfig(id);
    const all = [...baseline.units.flatMap((u) => u.abilities), ...baseline.detachments.flatMap((d) => d.enhancements)];
    for (const a of all) {
      const text = a.textZh ?? '';
      for (const [phase, zh] of Object.entries(PHASE)) {
        // 「對手移動階段，敵軍…時」這種句首寫明時機的，一定要標，而且標對階段
        if (!new RegExp(`(^|，|：|。)對手的?${zh}階段(，敵軍|開始時|結束時)`).test(text) || /^你的/.test(text)) continue;
        assert.ok(a.reaction?.phases.includes(phase as PhaseId), `${id} ${a.nameEn}：${text.slice(0, 40)}`);
        count += 1;
      }
      if (a.reaction) assert.doesNotMatch(text, /^你的(指揮|射擊|衝鋒)階段(?!.*對手)/, a.nameEn);
    }
  }
  assert.ok(count > 80, String(count));
});

test('簡化模式：不列要花 CP 的，只列部隊能力', () => {
  const b = withSimplifiedGame(sharedBattle(rosterOf('tau'), rosterOf('world-eaters', ['we-khorne-berzerkers']), { phase: 'shooting' }), true);
  const r = getDefenderReactions(b)!;
  assert.equal(r.cp, null);
  assert.ok(r.items.length > 0 && r.items.every((i) => i.strat === null));
  assert.deepEqual(r.blocked, []);
});

test('指揮重擲：只在射擊和近戰列出', () => {
  for (const [phase, expected] of [['command', false], ['movement', false], ['shooting', true], ['charge', false], ['fight', true]] as const) {
    assert.equal(names({ ...live(), phase }).includes('指揮重擲'), expected, phase);
  }
});

test('指揮重擲能不能用：震懾中、同隊用過別的計謀、這階段用過、CP 不夠都不行', () => {
  const id = live().liveUnits[0].instanceId;
  const other = live().liveUnits[1].instanceId;
  const why = (target = id, by: 'mine' | 'opponent' = 'mine') => getCastBlockZh(live(), REROLL, by, target);
  assert.equal(why(), undefined);
  store().updateLiveUnit(id, { isBattleShocked: true });
  assert.match(why()!, /震懾中/);
  assert.equal(store().castStratagem(REROLL, id).ok, false);
  assert.equal(live().myCp, 3, '沒用成就不能扣點');
  store().updateLiveUnit(id, { isBattleShocked: false });

  assert.equal(store().castStratagem(core('core-epic-challenge'), id).ok, true);
  assert.match(why()!, /已經用過別的計謀/);
  assert.equal(why(other), undefined, '別隊還可以');
  assert.equal(store().castStratagem(REROLL, other).ok, true);
  assert.equal(why(other), '這個階段已經用過');
  // 對手有自己的一次
  const theirs = live().players!.B.liveUnits[0].instanceId;
  assert.equal(why(theirs, 'opponent'), undefined);
  assert.equal(store().castStratagem(REROLL, theirs, 'opponent').ok, true);
  assert.deepEqual([live().myCp, live().oppCp], [1, 1]);
  assert.equal(live().players!.B.liveUnits[0].stratagemLockedThisPhase, true);
  assert.match(why(theirs, 'opponent')!, /已經用過/);
});

test('快速介入：共用手機時由防守方付，同階段第二次會擋下', () => {
  const b = structuredClone(live());
  b.players!.B.liveUnits.slice(0, 2).forEach((u) => { u.deploymentStatus = 'strategic-reserves'; });
  start(b);
  const [first, second] = b.players!.B.liveUnits;
  assert.ok(names(live()).includes('快速介入'));
  assert.equal(store().castStratagem(core('core-rapid-ingress'), first.instanceId, 'opponent').ok, true);
  assert.deepEqual([live().myCp, live().oppCp], [3, 1]);
  assert.equal(getCastBlockZh(live(), core('core-rapid-ingress'), 'opponent', second.instanceId), '這個階段已經用過');
});

test('舊存檔（沒有新欄位）也能算，而且不會多存東西', () => {
  const old = JSON.parse(JSON.stringify(live())) as ActiveBattleState;
  old.players!.B.liveUnits.forEach((u) => { delete (u as Partial<typeof u>).usedOncePerBattle; });
  const before = JSON.stringify(old);
  assert.ok(getDefenderReactions(old)!.items.length > 0);
  assert.equal(JSON.stringify(old), before);
  assert.equal(getStratagemBlockZh({ ...old, activeTurn: 'opponent', liveUnits: [] }, getFactionConfig('tau').baseline, core('core-overwatch')), undefined);
});

test('引導畫面和熟手清單用同一行', () => {
  for (const f of ['GuidedBattleView', 'BattleHudPage']) {
    assert.match(fs.readFileSync(`src/components/BattleHUD/${f}.tsx`, 'utf8'), /<ReactionLine battle=\{battle\} \/>/, f);
  }
});

/* ---------- 新人試玩 0.13.4 找到的 6 項 ---------- */

test('付了點數，說明不會消失：留下接著怎麼做，復原就收回', () => {
  assert.equal(store().castStratagem(core('core-overwatch'), undefined, 'opponent').ok, true);
  const { used, emptyZh } = getDefenderReactions(live())!;
  assert.deepEqual(used.map((u) => u.nameZh), ['火力警戒']);
  assert.match(used[0].stepsZh.join(), /擲出 6 才命中/);
  assert.match(used[0].stepsZh.join(), /鈦帝國擲豁免/);
  assert.doesNotMatch(emptyZh, /不用做事/);
  assert.deepEqual(getDefenderReactions({ ...live(), phase: 'shooting' })!.used, [], '換階段就沒有了');
  store().undoLastAction();
  assert.deepEqual(getDefenderReactions(live())!.used, []);
});

test('隊上沒有它能指定的部隊，就不列；有的時候才列', () => {
  const fight = (ids: string[]) => {
    const roster = rosterOf('adeptus-mechanicus', ids);
    roster.selectedDetachmentIds = ['admech-skitarii-hunter-cohort'];
    return names(sharedBattle(rosterOf('tau'), roster, { phase: 'shooting' }));
  };
  const units = getFactionConfig('adeptus-mechanicus').baseline.units;
  const robots = units.find((u) => /Kastelan/.test(u.nameEn))!.id;
  const sicarian = units.find((u) => u.keywords.some((k) => k.toUpperCase() === 'SICARIAN'))!.id;
  assert.ok(!fight([robots]).includes('仿生耐力'));
  assert.ok(fight([sicarian]).includes('仿生耐力'));
});

test('計謀標的對象，在那個陣營一定找得到部隊（不然會永遠不列）', () => {
  let tagged = 0;
  for (const { id } of FACTION_CATALOG) {
    const { baseline } = getFactionConfig(id);
    const all = new Set(baseline.units.flatMap((u) => [...u.keywords, ...u.factionKeywords, u.nameEn].map((k) => k.toUpperCase())));
    for (const s of baseline.detachments.flatMap((d) => d.stratagems)) {
      if (!s.targetKeywords) continue;
      tagged += 1;
      assert.ok(s.targetKeywords.some((k) => all.has(k)), `${id} ${s.nameZh} ${s.targetKeywords}`);
      if (/剛陣亡|剛被摧毀|剛全滅|剛被殲滅/.test(s.targetZh ?? '')) assert.ok(s.targetAnywhere, `${id} ${s.nameZh}`);
    }
  }
  assert.ok(tagged > 400, String(tagged));
});

test('要等部隊陣亡之類才用得到的，另外收起來，不算進「可以反應」', () => {
  const r = getDefenderReactions(sharedBattle(rosterOf('tau'), rosterOf('dark-angels'), { phase: 'movement' }))!;
  assert.ok(r.later.some((i) => i.nameZh === '以犧牲換勝利'));
  assert.ok(!r.items.some((i) => i.nameZh === '以犧牲換勝利'));
});

test('近戰先說清楚：沒人貼到敵人時要不要管', () => {
  const note = (id: string) => getDefenderReactions(sharedBattle(rosterOf('tau'), rosterOf(id), { phase: 'fight' }))!.noteZh;
  assert.equal(note('space-marines'), '雙方都沒貼到敵人，就不用管這些');
  assert.match(note('grey-knights')!, /只看.*無限之門/);
});

test('禁軍：對手近戰列出武藝型態；全部就緒時不列「超人專注」', () => {
  const b = sharedBattle(rosterOf('tau'), rosterOf('adeptus-custodes'), { phase: 'fight' });
  const all = (x: ActiveBattleState) => { const r = getDefenderReactions(x)!; return [...r.items, ...r.later]; };
  const katah = all(b).find((i) => i.nameZh === '武藝型態')!;
  assert.match(katah.effectZh, /卡普塔里斯.*命中 -1/);
  assert.equal(katah.strat, null);
  assert.ok(!all({ ...b, phase: 'shooting' }).some((i) => i.nameZh === '武藝型態'));
  assert.ok(!all(b).some((i) => i.nameZh === '超人專注'));
  const spent = structuredClone(b);
  spent.players!.B.katah = { readiedUnitIds: [], usedByUnitId: {}, superhumanFocusUsedRoundByUnitId: {} };
  assert.ok(!all(spent).some((i) => i.nameZh === '武藝型態'));
  assert.ok(all(spent).some((i) => i.nameZh === '超人專注'));
});

test('對手回合結束時才能用的計謀，不會每個階段都列', () => {
  for (const { id } of FACTION_CATALOG) {
    for (const s of getFactionConfig(id).baseline.detachments.flatMap((d) => d.stratagems)) {
      if (/^對手回合結束時/.test(s.whenZh ?? '')) assert.deepEqual(s.phases, ['fight'], `${id} ${s.nameZh}`);
    }
  }
});

test('指揮階段還沒領點數時，先叫人領，不說「不用做事」', () => {
  const b = sharedBattle(rosterOf('necrons'), rosterOf('tau'), { phase: 'command', oppCp: 0 });
  assert.equal(getDefenderReactions(b)!.emptyZh, '領完指揮點，再看要不要反應');
  const claimed = applyCommandPhaseCpClaim(b, { canClaimWarlordBonus: false, phaseContextZh: '' }).battle;
  assert.equal(getDefenderReactions(claimed)!.emptyZh, '鈦帝國這階段不用做事');
});

test('熟手清單忘了領點數就結束回合：補一次，領過或自己記過帳的不重複加', () => {
  const b = { ...live(), phase: 'fight' as const };
  const missed = claimMissedCommandCp(b)!;
  assert.equal(missed.battle.myCp, b.myCp + missed.myAdded);
  assert.equal(missed.battle.oppCp, b.oppCp + missed.oppAdded);
  assert.equal(claimMissedCommandCp(missed.battle), null);
  store().adjustCp('mine', 1, 'HUD 手動 +1 CP');
  assert.equal(claimMissedCommandCp(live()), null);
});
