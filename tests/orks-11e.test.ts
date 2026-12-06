import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceBattlePhase,
  createBattleFromRoster,
  switchToMyTurn,
  switchToOpponentTurn,
} from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import {
  FACTION_CATALOG,
  getFactionCatalogEntry,
  getFactionConfig,
  isFactionReady,
} from '../src/core/faction-registry.ts';
import {
  findGlossaryEntry,
  formatKeywordZh,
  formatRoleZh,
  getGlossaryEntriesForFaction,
  getGlossaryTipForFaction,
} from '../src/core/glossary-dict.ts';
import {
  DEFAULT_ORKS_ROSTER,
  STARTER_1000_ORKS_ROSTER,
  VALIDATION_DEMO_ORKS_ROSTER,
} from '../src/factions/orks/default-roster.ts';
import {
  callWaaaghWarCry,
  hasDaBossWarlord,
  resetWaaaghState,
} from '../src/factions/orks/waaagh-engine.ts';
import { DEFAULT_TAU_ROSTER } from '../src/factions/tau/default-roster.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

const tauConfig = getFactionConfig('tau');
const orksConfig = getFactionConfig('orks');
const orks = orksConfig.baseline;

test('Part A #1: T\u0027au 2,000-pt default starter roster is 1,950-2,000 pts with 0 errors and legal DP/wargear', () => {
  const summary = evaluateRoster(DEFAULT_TAU_ROSTER, tauConfig.baseline);
  assert.equal(summary.isValid, true, `Unexpected T'au starter errors: ${JSON.stringify(summary.issues)}`);
  assert.equal(summary.issues.length, 0);
  assert.ok(
    summary.totalPoints >= 1950 && summary.totalPoints <= 2000,
    `Expected T'au 2000-pt starter to be 1950-2000 pts, got ${summary.totalPoints}`
  );
  assert.equal(summary.dpUsed, 3);
  assert.equal(summary.dpLimit, 3);
  assert.equal(summary.totalPoints, 1995);
});

test('Part A #2: Battle HUD one-click switchToOpponentTurn mirrors switchToMyTurn with accurate round progression & Battle-shock preservation', () => {
  // Case 1: goingFirst = true -> switching My Turn to Opponent Turn keeps same round
  const b1 = createBattleFromRoster(DEFAULT_TAU_ROSTER, tauConfig.baseline, '歐克蠻人', '標準', '標準', true);
  b1.phase = 'movement';
  b1.liveUnits[0].isBattleShocked = true;
  b1.liveUnits[0].hasMoved = true;

  const opp1 = switchToOpponentTurn(b1);
  assert.equal(opp1.activeTurn, 'opponent');
  assert.equal(opp1.phase, 'command');
  assert.equal(opp1.round, 1);
  assert.equal(opp1.liveUnits[0].isBattleShocked, true, '11e Battle-shock must persist across turns');
  assert.equal(opp1.liveUnits[0].hasMoved, false);
  assert.ok(opp1.logs[0].message.includes('一鍵切至對手回合'));

  // No-op when already opponent turn
  assert.equal(switchToOpponentTurn(opp1), opp1);

  // Case 2: goingFirst = false -> ending My Turn advances round +1
  const b2 = createBattleFromRoster(DEFAULT_TAU_ROSTER, tauConfig.baseline, '歐克蠻人', '標準', '標準', false);
  const my2 = switchToMyTurn(b2);
  assert.equal(my2.round, 1);
  assert.equal(my2.activeTurn, 'mine');
  const opp2 = switchToOpponentTurn(my2);
  assert.equal(opp2.activeTurn, 'opponent');
  assert.equal(opp2.round, 2, 'When opponent goes first, switching My Turn -> Opponent Turn advances round');
});

test('Part B #1: Orks catalog entry is ready (8/29) with all 15 11e detachments and 55 official non-Legends units', () => {
  const entry = getFactionCatalogEntry('orks');
  assert.ok(entry);
  assert.equal(entry.status, 'ready');
  assert.equal(entry.accentColor, '#22C55E');
  assert.equal(isFactionReady('orks'), true);
  assert.equal(FACTION_CATALOG.filter((e) => e.status === 'ready').length, 29);

  assert.equal(orksConfig.detachments.length, 15);
  assert.equal(orksConfig.units.length, 55);
  assert.equal(orks.armyRules?.length, 4);

  // War Horde is 3 DP; all other 14 detachments are 1 DP; zero exclusive tags
  const warHorde = orksConfig.detachments.find((d) => d.id === 'orks-war-horde');
  assert.ok(warHorde);
  assert.equal(warHorde.dpCost, 3);
  const oneDpDets = orksConfig.detachments.filter((d) => d.id !== 'orks-war-horde');
  assert.equal(oneDpDets.length, 14);
  for (const d of oneDpDets) {
    assert.equal(d.dpCost, 1, `Detachment ${d.id} must cost 1 DP`);
    assert.equal(d.exclusiveTag, undefined, `Orks detachment ${d.id} has no Unique Tag in 11e`);
  }
});

test('Part B #2: Orks 11e MFM v1.6 repetition taxes and wargear surcharges compute accurately', () => {
  const unitById = new Map(orks.units.map((u) => [u.id, u]));

  const makeUnit = (id: string, idx: number, modelCount?: number) => {
    const ds = unitById.get(id)!;
    const ru = createDefaultRosterUnit(ds);
    ru.instanceId = `${id}-${idx}`;
    if (modelCount) {
      ru.modelCount = modelCount;
      ru.modelSelections = Array.from({ length: modelCount }, (_, i) => ({
        modelIndex: i + 1,
        label: `模型 #${i + 1}`,
        choices: { ...(ru.modelSelections[0]?.choices ?? {}) },
      }));
    }
    return ru;
  };

  // Test Gunwagon Zzap Gun (+10) + Meganobz Killsaw (+5/model) + Nobz Paired Krumpas (+5/model) + Boyz 4th (+10) + SAG Big Mek 2nd (+15)
  const wb = makeUnit('ork-warboss', 1);
  wb.isWarlord = true;

  const gunwagon = makeUnit('ork-gunwagon', 1);
  gunwagon.unitWideChoices['opt-gwag-main'] = 'ch-gwag-zzap'; // 150 + 10 = 160

  const meganobz = makeUnit('ork-meganobz', 1, 3); // 105 + 3*5 = 120
  for (const m of meganobz.modelSelections) {
    m.choices['opt-mnobz-loadout'] = 'ch-mnobz-tksaw';
  }

  const nobz = makeUnit('ork-nobz', 1, 5); // 115 + 2*5 = 125 (2 models with Paired Krumpas)
  nobz.modelSelections[0].choices['opt-nobz-melee'] = 'ch-nobz-krumpas';
  nobz.modelSelections[1].choices['opt-nobz-melee'] = 'ch-nobz-krumpas';

  const boyz1 = makeUnit('ork-boyz', 1, 10);
  const boyz2 = makeUnit('ork-boyz', 2, 10);
  const boyz3 = makeUnit('ork-boyz', 3, 10);
  const boyz4 = makeUnit('ork-boyz', 4, 10); // 4th Boyz: 85 + 10 = 95

  const sag1 = makeUnit('ork-big-mek-sag', 1); // 110
  const sag2 = makeUnit('ork-big-mek-sag', 2); // 110 + 15 = 125

  const roster: ArmyRoster = {
    id: 'test-orks-mfm',
    name: 'MFM v1.6 驗證',
    factionId: 'orks',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['orks-green-tide', 'orks-bully-boyz', 'orks-wreckas'],
    units: [wb, gunwagon, meganobz, nobz, boyz1, boyz2, boyz3, boyz4, sag1, sag2],
    updatedAt: '',
  };

  const summary = evaluateRoster(roster, orks);
  assert.equal(summary.isValid, true, `Expected valid roster, got ${JSON.stringify(summary.issues)}`);
  assert.equal(summary.dpUsed, 3);
  assert.equal(summary.unitPricing[gunwagon.instanceId].wargearPoints, 10);
  assert.equal(summary.unitPricing[gunwagon.instanceId].totalPoints, 160);
  assert.equal(summary.unitPricing[meganobz.instanceId].wargearPoints, 15);
  assert.equal(summary.unitPricing[meganobz.instanceId].totalPoints, 120);
  assert.equal(summary.unitPricing[nobz.instanceId].wargearPoints, 10);
  assert.equal(summary.unitPricing[nobz.instanceId].totalPoints, 125);
  assert.equal(summary.unitPricing[boyz3.instanceId].repetitionTax, 0);
  assert.equal(summary.unitPricing[boyz4.instanceId].repetitionTax, 10);
  assert.equal(summary.unitPricing[sag1.instanceId].repetitionTax, 0);
  assert.equal(summary.unitPricing[sag2.instanceId].repetitionTax, 15);
});

test('Part B #3: Orks starter rosters (2,000 & 1,000 pts) are 0-error; Incursion single 3-DP exemption, Battleline grants, & Ghazghkull Warlord rule enforced', () => {
  // 2,000-pt Starter Roster
  const s2k = evaluateRoster(DEFAULT_ORKS_ROSTER, orks);
  assert.equal(s2k.isValid, true, `2000pt starter errors: ${JSON.stringify(s2k.issues)}`);
  assert.equal(s2k.issues.length, 0);
  assert.equal(s2k.totalPoints, 1990);
  assert.equal(s2k.dpUsed, 3);

  // 1,000-pt Starter Roster (Incursion single 3-DP War Horde exemption!)
  const s1k = evaluateRoster(STARTER_1000_ORKS_ROSTER, orks);
  assert.equal(s1k.isValid, true, `1000pt starter errors: ${JSON.stringify(s1k.issues)}`);
  assert.equal(s1k.issues.length, 0);
  assert.equal(s1k.totalPoints, 975);
  assert.equal(s1k.dpUsed, 3);
  assert.equal(s1k.dpLimit, 2);

  // Validation Demo Roster: Ghazghkull not Warlord + Incursion 3DP+1DP overflow
  const sDemo = evaluateRoster(VALIDATION_DEMO_ORKS_ROSTER, orks);
  assert.equal(sDemo.isValid, false);
  assert.ok(sDemo.issues.some((i) => i.code === 'SUPREME_COMMANDER_WARLORD'));
  assert.ok(sDemo.issues.some((i) => i.code === 'DP_EXCEEDED'));

  // Dynamic Battleline grants (Runt Swarm -> 4 Gretchin legal at Strike Force)
  const unitById = new Map(orks.units.map((u) => [u.id, u]));
  const wb = createDefaultRosterUnit(unitById.get('ork-warboss')!);
  wb.isWarlord = true;
  const fourGrots = [1, 2, 3, 4].map((i) => {
    const g = createDefaultRosterUnit(unitById.get('ork-gretchin')!);
    g.instanceId = `grot-${i}`;
    return g;
  });
  const withoutRuntSwarm: ArmyRoster = {
    id: 'no-runt', name: 'No Runt Swarm', factionId: 'orks', battleSize: 'strike-force',
    selectedDetachmentIds: ['orks-war-horde'], units: [wb, ...fourGrots], updatedAt: '',
  };
  const withRuntSwarm: ArmyRoster = {
    ...withoutRuntSwarm, id: 'with-runt', selectedDetachmentIds: ['orks-runt-swarm'],
  };
  assert.ok(evaluateRoster(withoutRuntSwarm, orks).issues.some((i) => i.code === 'UNIT_COPY_EXCEEDED'));
  assert.equal(evaluateRoster(withRuntSwarm, orks).isValid, true);
});

test('Part B #4: Orks Waaagh! (War Cry) activates Riled Up for 2 half-turns, locks once-per-battle, auto-expires, and detects Da Boss Warlord', () => {
  const battle = createBattleFromRoster(DEFAULT_ORKS_ROSTER, orks, '星際戰士', '標準', '標準', true);
  assert.ok(battle.waaagh);
  assert.equal(battle.waaagh.called, false);
  assert.equal(battle.waaagh.active, false);
  assert.equal(hasDaBossWarlord(battle, orks), true);

  // Declare War Cry in R1 My Command
  const callRes = callWaaaghWarCry(battle);
  assert.equal(callRes.ok, true);
  assert.equal(callRes.nextBattle.waaagh?.called, true);
  assert.equal(callRes.nextBattle.waaagh?.active, true);
  assert.equal(callRes.nextBattle.waaagh?.turnsRemaining, 2);
  assert.equal(callRes.nextBattle.waaagh?.calledRound, 1);

  // Cannot call twice
  const secondCall = callWaaaghWarCry(callRes.nextBattle);
  assert.equal(secondCall.ok, false);

  // Switch to Opponent Turn -> still active (turnsRemaining = 1)
  const oppTurn = switchToOpponentTurn(callRes.nextBattle);
  assert.equal(oppTurn.waaagh?.active, true);
  assert.equal(oppTurn.waaagh?.turnsRemaining, 1);

  // Advance through Opponent Turn phases -> stays active until turn ends
  let progressed = oppTurn;
  for (let i = 0; i < 4; i++) progressed = advanceBattlePhase(progressed); // -> fight
  assert.equal(progressed.phase, 'fight');
  assert.equal(progressed.waaagh?.active, true);

  // End of Opponent Fight -> My Turn R2 Command -> Waaagh! expires automatically
  const r2Mine = advanceBattlePhase(progressed);
  assert.equal(r2Mine.round, 2);
  assert.equal(r2Mine.activeTurn, 'mine');
  assert.equal(r2Mine.waaagh?.called, true);
  assert.equal(r2Mine.waaagh?.active, false);
  assert.equal(r2Mine.waaagh?.turnsRemaining, 0);

  // Manual reset for misclick recovery
  const reset = resetWaaaghState(r2Mine);
  assert.equal(reset.waaagh?.called, false);
  assert.equal(reset.waaagh?.active, false);
});

test('Part B #5: 100% of Orks unit roles, unit keywords, and weapon keywords translate to Traditional Chinese and link to Glossary entries', () => {
  const untranslated: string[] = [];
  const missingGlossary: string[] = [];
  const checked = new Set<string>();

  for (const u of orks.units) {
    assert.notEqual(formatRoleZh(u.role), u.role, `Role ${u.role} not translated`);
    const allKws = [
      ...u.keywords,
      ...u.factionKeywords,
      ...u.rangedWeapons.flatMap((w) => w.keywords),
      ...u.meleeWeapons.flatMap((w) => w.keywords),
    ];
    for (const kw of allKws) {
      if (checked.has(kw)) continue;
      checked.add(kw);
      const zh = formatKeywordZh(kw);
      if (zh === kw) untranslated.push(kw);
      const entry = findGlossaryEntry(kw);
      if (!entry) missingGlossary.push(kw);
    }
  }

  assert.deepEqual(untranslated, [], `Untranslated Orks keywords: ${untranslated.join(', ')}`);
  assert.deepEqual(missingGlossary, [], `Orks keywords missing glossary entry: ${missingGlossary.join(', ')}`);

  // Verify strict glossary tip isolation across Orks, Custodes, and T'au
  const orksEntries = getGlossaryEntriesForFaction('orks');
  assert.ok(orksEntries.some((e) => e.id === 'orks-waaagh'));
  assert.ok(orksEntries.some((e) => e.id === 'orks-riled-up'));
  assert.ok(!orksEntries.some((e) => e.id === 'martial-katah'));

  const chargeEntry = findGlossaryEntry('Charge');
  assert.ok(chargeEntry);
  assert.ok(getGlossaryTipForFaction(chargeEntry, 'orks')?.includes('Waaagh!'));
  assert.ok(!getGlossaryTipForFaction(chargeEntry, 'orks')?.includes('恐懼軍團'));
});
