import assert from 'node:assert/strict';
import fs from 'node:fs';
import { beforeEach, test } from 'node:test';
import { deflateSync } from 'fflate';
import { buildLiveUnitsFromRoster, createDualPlayerBattle } from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import { buildDiceCoachPlan } from '../src/core/dice-coach.ts';
import { applyEnhancementStats, findEnhancement, getEnhancementStatChanges } from '../src/core/enhancement-stats.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { matchesFactionSearch, STARTER_WORDS } from '../src/core/faction-search.ts';
import { buildPlainValidationFixes, getDetachmentPlainImpact } from '../src/core/plain-fix-helper.ts';
import { createEmptyRoster } from '../src/core/ready-rosters.ts';
import { decodeRosterShareCode } from '../src/core/rosz-parser.ts';
import { getRollReminders } from '../src/core/roll-reminders.ts';
import { tokenizeRuleText } from '../src/core/rule-tokens.ts';
import { getSaveLabels } from '../src/core/save-labels.ts';
import { getSecondaryLaterVp, getSecondaryVpOptions } from '../src/core/secondary-deck.ts';
import { getFixedOrderPair } from '../src/core/side-labels.ts';
import { SECONDARY_OBJECTIVE_CATALOG } from '../src/data/battle-presets.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

const tau = getFactionConfig('tau');
const marines = getFactionConfig('space-marines');
const daemons = getFactionConfig('chaos-daemons');
const store = () => useAppStore.getState();
const battle = () => store().battle!;

beforeEach(() => {
  useAppStore.setState({
    battle: createDualPlayerBattle({
      rosterA: structuredClone(tau.starter1000Roster!),
      rosterB: structuredClone(marines.starter1000Roster!),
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
      dualViewMode: 'single-phone',
      simplifiedGame: false,
    }),
    activeFactionId: 'tau',
    battlesByFaction: {},
    battleUndoStack: [],
  });
});

test("on a shared phone the other player's card scores for them, leaves their hand, and the screen stays put", () => {
  const card = SECONDARY_OBJECTIVE_CATALOG.find((c) => c.oppTurnVp.length > 0)!.name;
  const b = battle();
  useAppStore.setState({
    battle: { ...b, players: { ...b.players!, B: { ...b.players!.B, activeSecondaries: [card] } } },
  });
  store().scoreSecondaryCard(card, 3, true, 'B');

  assert.equal(battle().viewingPlayer ?? 'A', 'A');
  assert.equal(battle().activeTurn, b.activeTurn);
  assert.equal(battle().roundScores[0].oppSecondary, 3);
  assert.equal(battle().roundScores[0].mySecondary, 0);
  assert.deepEqual(battle().players!.B.activeSecondaries, []);
  assert.deepEqual(battle().activeSecondaries, b.activeSecondaries);
  // One tap, one step back
  store().undoBattleStep();
  assert.deepEqual(battle().players!.B.activeSecondaries, [card]);
  assert.equal(battle().roundScores[0].oppSecondary, 0);
});

test('a card worth more at the end of the opponent turn says so, but not on the last turn', () => {
  const b = { ...battle(), round: 2, activeTurn: 'mine' as const };
  const richer = SECONDARY_OBJECTIVE_CATALOG.find(
    (c) => c.myTurnVp.length > 0 && Math.max(0, ...c.oppTurnVp) > Math.max(...c.myTurnVp)
  )!;
  assert.ok(richer, 'the deck has such a card');
  assert.equal(getSecondaryLaterVp(b, richer), Math.max(...richer.oppTurnVp));
  assert.ok(getSecondaryLaterVp(b, richer) > Math.max(...getSecondaryVpOptions(b, richer)));
  assert.equal(getSecondaryLaterVp({ ...b, activeTurn: 'opponent' }, richer), 0);
  assert.equal(getSecondaryLaterVp({ ...b, round: 5, goingFirst: false }, richer), 0);
});

test('CP and VP keep A on the left whoever holds the shared phone', () => {
  const shared = { dualViewMode: 'single-phone' as const };
  assert.deepEqual(getFixedOrderPair({ ...shared, viewingPlayer: 'A' }, 7, 2), [
    { tag: 'A', value: 7 },
    { tag: 'B', value: 2 },
  ]);
  // The same score seen from B: "mine" is now 2
  assert.deepEqual(getFixedOrderPair({ ...shared, viewingPlayer: 'B' }, 2, 7), [
    { tag: 'A', value: 7 },
    { tag: 'B', value: 2 },
  ]);
  assert.deepEqual(
    getFixedOrderPair({ dualViewMode: 'own-phone', viewingPlayer: 'A' }, 7, 2).map((x) => x.tag),
    ['我', '敵']
  );
});

const enhancementOf = (factionId: string, nameZh: string) =>
  getFactionConfig(factionId)
    .baseline.detachments.flatMap((d) => d.enhancements)
    .find((e) => (e.nameZh ?? '').startsWith(nameZh))!;

test("an Enhancement that changes the bearer's own numbers shows in the table, the save line and the Wounds", () => {
  const artificer = enhancementOf('space-marines', '工匠動力甲');
  const captain = marines.baseline.units.find((u) => u.stats.sv === '3+' && u.role === 'Character')!;
  const base = { m: captain.stats.m, w: captain.stats.w, invuln: captain.stats.invuln };
  const armoured = applyEnhancementStats(base, captain.stats, artificer);
  assert.equal(armoured.sv, '2+');
  assert.deepEqual(armoured.changed, ['sv']);
  assert.equal(applyEnhancementStats(base, { ...captain.stats, sv: '2+' }, artificer).changed.length, 0);
  assert.deepEqual(getEnhancementStatChanges(enhancementOf('aeldari', '方舟冠軍')), { oc: { set: 5 } });

  const roster: ArmyRoster = {
    ...createEmptyRoster(marines),
    units: [{ ...createDefaultRosterUnit(captain), instanceId: 'cap', enhancementId: artificer.id }],
  };
  assert.match(getSaveLabels(buildLiveUnitsFromRoster(roster, marines.baseline), roster, 'space-marines').cap, /護甲 2\+.*不知痛 5\+/);

  const tough = enhancementOf('leagues-of-votann', '鐵膚塗層');
  const votann = getFactionConfig('leagues-of-votann');
  const kahl = votann.baseline.units.find((u) => u.role === 'Character')!;
  const [live] = buildLiveUnitsFromRoster(
    { ...createEmptyRoster(votann), units: [{ ...createDefaultRosterUnit(kahl), enhancementId: tough.id }] },
    votann.baseline
  );
  assert.equal(live.woundsPerModel, kahl.stats.w + 2);
  assert.equal(live.currentModelWounds, live.woundsPerModel);
});

test('conditional, aura and whole-unit Enhancements are never worked into the numbers', () => {
  const changes = (textZh: string) => getEnhancementStatChanges({ textZh });
  for (const text of [
    '帶領支派戰士時全隊 OC +1。',
    '裝備者小隊獲得 5+ 無敵豁免。',
    '裝備者所屬單位全體模型獲得 5+ 無敵豁免。',
    '每場限一次：裝備者血量 W +2。',
    '3" 內敵軍 OC -1。',
    '裝備者常駐獲得遠程 4++、近戰 5++ 無敵豁免！',
  ]) {
    assert.deepEqual(changes(text), {}, text);
  }
});

test('the dice card names bonuses it does not count, from the leader and the detachment', () => {
  const cfg = getFactionConfig('adepta-sororitas');
  const enh = cfg.baseline.detachments.flatMap((d) => d.enhancements).find((e) => /烈火/.test(e.nameZh ?? ''))!;
  assert.ok(enh, '烈火與狂怒');
  const units = buildLiveUnitsFromRoster(structuredClone(cfg.starter1000Roster!), cfg.baseline).slice(0, 2);
  const [squad, leader] = [
    { ...units[0], enhancementId: undefined, attachedToInstanceId: undefined },
    { ...units[1], enhancementId: enh.id, attachedToInstanceId: units[0].instanceId },
  ];
  const ask = (deployed: 'board' | 'destroyed') =>
    getRollReminders({
      role: 'attack',
      mode: 'ranged',
      baseline: cfg.baseline,
      unit: squad,
      units: [squad, { ...leader, deploymentStatus: deployed }],
      detachmentIds: [],
    });
  assert.equal(ask('board').length, 1);
  assert.match(ask('board')[0].labelZh, /烈火與狂怒/);
  assert.equal(ask('destroyed').length, 0, 'a dead leader gives nothing');
  assert.ok(findEnhancement(cfg.baseline, enh.id));
});

test('the wound step says which dice to roll instead of calling it a re-roll', () => {
  const weapon = marines.baseline.units.flatMap((u) => u.rangedWeapons).find((w) => w.skill === '3+')!;
  const plan = buildDiceCoachPlan({
    weapon,
    weaponCount: 5,
    targetToughness: 4,
    targetSave: 3,
    targetWounds: 2,
    targetModels: 5,
    hasCover: true,
    targetHasStealth: false,
  });
  assert.match(plan.steps[1].plainExplainZh, /擲致傷骰/);
  assert.doesNotMatch(plan.steps[1].plainExplainZh, /重擲/);
  assert.doesNotMatch(plan.steps[0].plainExplainZh, /BS -1/);
});

test('突擊 the doctrine is not the weapon ability 突擊', () => {
  const ids = (text: string, o = {}) => tokenizeRuleText(text, o).filter((t) => t.hit).map((t) => t.hit!.id);
  assert.deepEqual(ids('啟用「突擊準則」時'), ['sm-combat-doctrines']);
  assert.ok(!ids('準則（突擊／毀滅／戰術）').includes('assault'));
  assert.ok(!ids('帶領突擊天蠍時').includes('assault'));
  assert.deepEqual(ids('獲得 [突擊]。'), ['assault']);
  assert.deepEqual(ids('獲得 [突擊 ASSAULT]。')[0], 'assault');
});

test('words inside an explanation can be opened too, once each, and never the entry itself', () => {
  const inside = tokenizeRuleText('在接戰範圍內仍可射擊；接戰範圍外照常。擲護甲豁免，或用 4++。', {
    withBasics: true,
    excludeId: 'close-quarters',
  }).filter((t) => t.hit);
  assert.deepEqual(inside.map((t) => t.hit!.id), ['engagement-range', 'basic-sv', 'invulnerable-save']);
  assert.equal(
    tokenizeRuleText('在接戰範圍內', { withBasics: true, excludeId: 'engagement-range' }).some((t) => t.hit),
    false
  );
});

test('a blank daemon list accepts every unit, and one wrong detachment is one reminder with a fix', () => {
  const blank = createEmptyRoster(daemons);
  const hero = daemons.baseline.units.find((u) => u.id === 'cd-skarbrand')!;
  const withHero = { ...blank, units: [createDefaultRosterUnit(hero)] };
  const codes = (r: ArmyRoster) => evaluateRoster(r, daemons.baseline, daemons.validators).issues.map((i) => i.code);
  assert.ok(!codes(withHero).some((c) => c.includes('SHADOW_LEGION')));

  const shadow = { ...withHero, selectedDetachmentIds: ['cd-shadow-legion'] };
  const summary = evaluateRoster(shadow, daemons.baseline, daemons.validators);
  assert.equal(codes(shadow).filter((c) => c.includes('EPIC_HERO_FORBIDDEN')).length, 1, 'not reported twice');
  const fix = buildPlainValidationFixes(shadow, daemons.baseline, summary).filter((f) => f.code.includes('EPIC_HERO'));
  assert.equal(fix.length, 1);
  assert.equal(fix[0].actionType, 'SWITCH_DETACHMENT');
  assert.doesNotMatch(fix[0].reasonZh, /違規/);
  assert.ok(!codes({ ...shadow, selectedDetachmentIds: [fix[0].targetDetachmentId!] }).some((c) => c.includes('SHADOW')));
});

test('detachment cards show whole sentences', () => {
  for (const { id, status } of FACTION_CATALOG) {
    if (status !== 'ready') continue;
    for (const det of getFactionConfig(id).baseline.detachments) {
      assert.doesNotMatch(getDetachmentPlainImpact(det), /…$|\*\*/, `${id} ${det.id}`);
    }
  }
});

test('people who know no faction names still find an army', () => {
  const find = (q: string) => FACTION_CATALOG.filter((f) => matchesFactionSearch(f, q)).map((f) => f.id);
  assert.ok(find('法師').includes('thousand-sons'));
  assert.ok(find('Orks').includes('orks'));
  assert.deepEqual(find('zzz'), []);
  for (const word of STARTER_WORDS) assert.ok(find(word).length > 0, word);
});

test('card texts carry no markdown marks and no known misspellings', () => {
  for (const { id, status } of FACTION_CATALOG) {
    if (status !== 'ready') continue;
    const text = JSON.stringify(getFactionConfig(id).baseline);
    assert.doesNotMatch(text, /\*\*|陷井|敏捷機動|車體重型爆彈槍|比拉克|阿爾曼/, id);
  }
});

test('adding from the unit sheet keeps the sheet open for a moment, and reading a chosen detachment never drops it', () => {
  const read = (p: string) => fs.readFileSync(new URL(`../src/components/Builder/${p}`, import.meta.url), 'utf8');
  assert.match(read('PickStep.tsx'), /setTimeout\(\(\) => done\.current\(\), ADDED_PAUSE_MS\)/);
  assert.match(read('DetachmentSection.tsx'), /selected \? \(\s*\/\/[^\n]*\n\s*<div data-testid=\{`detachment-\$\{det\.id\}`\}/);
});

test('a share code that unpacks to far too much is refused without unpacking it all', () => {
  const bomb = `40K11E:${Buffer.from(deflateSync(new Uint8Array(60_000_000))).toString('base64url')}`;
  const before = process.memoryUsage().arrayBuffers;
  assert.throws(() => decodeRosterShareCode(`${bomb.slice(0, 200)}\n${bomb.slice(200)}`));
  assert.throws(() => decodeRosterShareCode(bomb), /安全/);
  assert.ok(process.memoryUsage().arrayBuffers - before < 45_000_000);
});

test('a badly broken huge list does not freeze the builder', () => {
  const hero = daemons.baseline.units.find((u) => u.id === 'cd-skarbrand')!;
  const roster = {
    ...createEmptyRoster(daemons),
    selectedDetachmentIds: ['cd-shadow-legion'],
    units: Array.from({ length: 150 }, (_, i) => ({ ...createDefaultRosterUnit(hero), instanceId: `u${i}` })),
  };
  const summary = evaluateRoster(roster, daemons.baseline, daemons.validators);
  const start = performance.now();
  buildPlainValidationFixes(roster, daemons.baseline, summary);
  assert.ok(performance.now() - start < 1000);
});
