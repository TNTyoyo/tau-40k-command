import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceBattlePhase,
  createBattleFromRoster,
  switchToMyTurn,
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
  getGlossaryEntriesForFaction,
  getGlossaryTipForFaction,
} from '../src/core/glossary-dict.ts';
import {
  activateKatahStance,
  getFavouredKatahForDetachments,
  getStancesForPhase,
  MARTIAL_KATAH_STANCES,
  reReadyKatahUnit,
} from '../src/factions/custodes/katah-engine.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

const custodesConfig = getFactionConfig('adeptus-custodes');
const custodes = custodesConfig.baseline;
const tauConfig = getFactionConfig('tau');

test('Custodes Stage 1 #1: Catalog status is ready (6/29), FactionConfig complete, and 100% isolated from T\u0027au', () => {
  const entry = getFactionCatalogEntry('adeptus-custodes');
  assert.ok(entry);
  assert.equal(entry.status, 'ready');
  assert.equal(entry.accentColor, '#D4AF37');
  assert.equal(isFactionReady('adeptus-custodes'), true);
  assert.equal(
    FACTION_CATALOG.filter((e) => e.status === 'ready').length,
    6,
    'Exactly 6 factions (tau + adeptus-custodes + orks + space-marines + blood-angels + dark-angels) should be ready'
  );

  assert.equal(custodesConfig.id, 'adeptus-custodes');
  assert.equal(custodesConfig.nameZh, '帝皇禁軍');
  assert.equal(custodesConfig.nameEn, 'Adeptus Custodes');
  assert.ok(custodesConfig.searchPlaceholder.includes('禁軍衛隊'));
  assert.equal(custodes.armyRules?.length, 5);
  assert.equal(custodesConfig.detachments.length, 13);
  assert.equal(custodesConfig.enhancements.length, 29);
  assert.equal(custodesConfig.stratagems.length, 41);

  // Strict glossary & tip isolation between T'au and Adeptus Custodes
  const custEntries = getGlossaryEntriesForFaction('adeptus-custodes');
  const tauEntries = getGlossaryEntriesForFaction('tau');
  assert.ok(custEntries.some((e) => e.id === 'martial-katah'));
  assert.ok(custEntries.some((e) => e.id === 'aegis-of-the-emperor'));
  assert.ok(custEntries.some((e) => e.id === 'aquila-commander'));
  assert.ok(custEntries.some((e) => e.id === 'daughters-of-the-abyss'));
  assert.ok(custEntries.some((e) => e.id === 'anathema-psykana'));
  assert.equal(custEntries.some((e) => e.id === 'ftgg'), false, 'Custodes must NOT show T\u0027au FTGG glossary');
  assert.equal(tauEntries.some((e) => e.id === 'martial-katah'), false, 'T\u0027au must NOT show Custodes Ka\u0027tah glossary');

  const cover = findGlossaryEntry('Cover')!;
  const custCoverTip = getGlossaryTipForFaction(cover, 'adeptus-custodes');
  const tauCoverTip = getGlossaryTipForFaction(cover, 'tau');
  assert.ok(custCoverTip?.includes('薩爾武斯'));
  assert.ok(tauCoverTip?.includes('標記光'));
  assert.notEqual(custCoverTip, tauCoverTip);

  // T'au config untouched (62 units)
  assert.equal(tauConfig.units.length, 62);
});

test('Custodes Stage 1 #2: All 5 detachments, 12 enhancements, and 18 stratagems match 11e Codex (2026.10 App v2.8.1)', () => {
  const detById = new Map(custodes.detachments.map((d) => [d.id, d]));

  // 1. Guardians of the Throne (3 DP, 4 enh, 6 strats all 1 CP)
  const got = detById.get('cust-guardians-of-the-throne')!;
  assert.equal(got.dpCost, 3);
  assert.equal(got.exclusiveTag, undefined);
  assert.deepEqual(
    got.enhancements.map((e) => [e.nameEn, e.points]),
    [
      ['Bane of Abominations', 20],
      ["Emperor's Light", 15],
      ["Castellan's Mark", 25],
      ["Eagle's Eye", 30],
    ]
  );
  assert.equal(got.stratagems.length, 6);
  assert.ok(got.stratagems.every((s) => s.cp === 1));

  // 2. Aquilan Shield (1 DP, [Shield Host], 2 enh, 3 strats)
  const aq = detById.get('cust-aquilan-shield')!;
  assert.equal(aq.dpCost, 1);
  assert.equal(aq.exclusiveTag, 'Shield Host');
  assert.deepEqual(
    aq.enhancements.map((e) => [e.nameEn, e.points]),
    [
      ['Not a Shell Wasted', 10],
      ["Pareldor's Caducatrix", 30],
    ]
  );
  assert.equal(aq.stratagems.length, 3);

  // 3. Dread Host (1 DP, [Shield Host], 2 enh, 3 strats with Moiraides 2 CP)
  const dh = detById.get('cust-dread-host')!;
  assert.equal(dh.dpCost, 1);
  assert.equal(dh.exclusiveTag, 'Shield Host');
  assert.deepEqual(
    dh.enhancements.map((e) => [e.nameEn, e.points]),
    [
      ['Flawless Bladework', 15],
      ['Auric Exemplar', 15],
    ]
  );
  assert.equal(dh.stratagems.find((s) => s.id === 'st-cust-golden-light-moiraides')?.cp, 2);

  // 4. Emperor's Chosen (1 DP, [Shield Host], 2 enh, 3 strats)
  const ec = detById.get('cust-emperors-chosen')!;
  assert.equal(ec.dpCost, 1);
  assert.equal(ec.exclusiveTag, 'Shield Host');
  assert.deepEqual(
    ec.enhancements.map((e) => [e.nameEn, e.points]),
    [
      ['From the Hall of Armouries', 15],
      ['Radiant Mantle', 40],
    ]
  );
  assert.equal(ec.stratagems.length, 3);

  // 5. Emissaries Imperatus (1 DP, [Shield Host], 2 enh, 3 strats)
  const ei = detById.get('cust-emissaries-imperatus')!;
  assert.equal(ei.dpCost, 1);
  assert.equal(ei.exclusiveTag, 'Shield Host');
  assert.deepEqual(
    ei.enhancements.map((e) => [e.nameEn, e.points]),
    [
      ['Edge of the Blade', 15],
      ['Auriferous Orb', 20],
    ]
  );
  assert.equal(ei.stratagems.length, 3);
});

test('Custodes Stage 1 #3: Validators enforce Unique: Shield Host mutex & Anathema Psykana Warlord restriction', () => {
  const scDs = custodes.units.find((u) => u.id === 'cust-shield-captain')!;
  const prosDs = custodes.units.find((u) => u.id === 'cust-prosecutors')!;

  // Default starter roster is 100% legal
  const starterEval = evaluateRoster(custodesConfig.defaultRoster, custodes);
  assert.equal(starterEval.isValid, true, JSON.stringify(starterEval.issues));

  // 1. Selecting two [Shield Host] detachments triggers CUSTODES_SHIELD_HOST_CONFLICT (and no duplicate generic conflict)
  const dualShieldHost: ArmyRoster = {
    id: 'r-cust-sh-conflict',
    name: 'Dual Shield Host Test',
    factionId: 'adeptus-custodes',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['cust-aquilan-shield', 'cust-dread-host'],
    units: [{ ...createDefaultRosterUnit(scDs), isWarlord: true }],
    updatedAt: '',
  };
  const shEval = evaluateRoster(dualShieldHost, custodes);
  assert.equal(shEval.isValid, false);
  assert.equal(
    shEval.issues.filter((i) => i.code === 'CUSTODES_SHIELD_HOST_CONFLICT').length,
    1
  );
  assert.equal(
    shEval.issues.filter((i) => i.code === 'DETACHMENT_TAG_CONFLICT').length,
    0,
    'Should not duplicate generic DETACHMENT_TAG_CONFLICT alongside CUSTODES_SHIELD_HOST_CONFLICT'
  );

  // 2. Anathema Psykana as Warlord is blocked unless Null Maiden Vigil is selected
  const anathemaWarlord: ArmyRoster = {
    id: 'r-cust-anathema-wl',
    name: 'Anathema Warlord Test',
    factionId: 'adeptus-custodes',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['cust-guardians-of-the-throne'],
    units: [{ ...createDefaultRosterUnit(prosDs), isWarlord: true }],
    updatedAt: '',
  };
  const anEval = evaluateRoster(anathemaWarlord, custodes);
  assert.equal(anEval.isValid, false);
  assert.ok(anEval.issues.some((i) => i.code === 'ANATHEMA_PSYKANA_WARLORD_FORBIDDEN'));

  // With Null Maiden Vigil detachment selected, Anathema Psykana Warlord error is cleared
  const nmvEval = evaluateRoster(
    { ...anathemaWarlord, selectedDetachmentIds: ['cust-null-maiden-vigil'] },
    custodes
  );
  assert.equal(
    nmvEval.issues.some((i) => i.code === 'ANATHEMA_PSYKANA_WARLORD_FORBIDDEN'),
    false
  );
});

test('Custodes Stage 1 #4: Martial Ka\u0027tah engine tracks Readied, phase stances, Favoured Ka\u0027tah, Superhuman Focus & auto-ready on My Command Phase', () => {
  assert.equal(MARTIAL_KATAH_STANCES.length, 6);
  assert.deepEqual(
    getStancesForPhase('command', 'mine').map((s) => s.id),
    ['conservai']
  );
  assert.deepEqual(
    getStancesForPhase('movement', 'mine').map((s) => s.id),
    ['calistus']
  );
  assert.deepEqual(
    getStancesForPhase('shooting', 'mine').map((s) => s.id),
    ['salvus']
  );
  assert.deepEqual(
    getStancesForPhase('fight', 'mine').map((s) => s.id),
    ['dacatarai', 'kaptaris', 'rendax']
  );
  assert.deepEqual(
    getStancesForPhase('fight', 'opponent').map((s) => s.id),
    ['dacatarai', 'kaptaris', 'rendax']
  );
  assert.deepEqual(getStancesForPhase('charge', 'mine'), []);

  // Favoured Ka'tah mappings
  assert.equal(getFavouredKatahForDetachments(['cust-aquilan-shield'])[0]?.stanceId, 'salvus');
  assert.equal(getFavouredKatahForDetachments(['cust-dread-host'])[0]?.stanceId, 'dacatarai');
  assert.equal(getFavouredKatahForDetachments(['cust-emperors-chosen'])[0]?.stanceId, 'rendax');
  assert.equal(getFavouredKatahForDetachments(['cust-emissaries-imperatus'])[0]?.stanceId, 'conservai');

  // Create battle with 2 Custodes units + 1 Anathema Psykana unit
  const scDs = custodes.units.find((u) => u.id === 'cust-shield-captain')!;
  const cgDs = custodes.units.find((u) => u.id === 'cust-custodian-guard')!;
  const prosDs = custodes.units.find((u) => u.id === 'cust-prosecutors')!;
  const mixedRoster: ArmyRoster = {
    ...custodesConfig.defaultRoster,
    selectedDetachmentIds: ['cust-aquilan-shield'],
    units: [
      { ...createDefaultRosterUnit(scDs), instanceId: 'cust-sc-1', isWarlord: true },
      { ...createDefaultRosterUnit(cgDs), instanceId: 'cust-cg-1' },
      { ...createDefaultRosterUnit(prosDs), instanceId: 'cust-pros-1' },
    ],
  };

  let battle = createBattleFromRoster(mixedRoster, custodes);
  battle.myCp = 2;

  // Only the 2 ADEPTUS CUSTODES units start Readied; Anathema Psykana does NOT
  assert.ok(battle.katah);
  assert.equal(battle.katah.readiedUnitIds.length, 2);
  assert.equal(battle.katah.readiedUnitIds.includes('cust-pros-1'), false);

  // Activate Salvus (Favoured Ka'tah for Aquilan Shield) on unit 0
  const targetId = battle.liveUnits[0].instanceId;
  battle.phase = 'shooting';
  const act1 = activateKatahStance(battle, targetId, 'salvus', custodes);
  assert.equal(act1.ok, true);
  battle = act1.nextBattle;
  assert.equal(battle.katah?.readiedUnitIds.includes(targetId), false);
  assert.equal(battle.katah?.usedByUnitId[targetId]?.stanceId, 'salvus');
  assert.equal(battle.katah?.usedByUnitId[targetId]?.favouredActive, true);

  // Cannot activate again while non-Readied
  const actDup = activateKatahStance(battle, targetId, 'rendax', custodes);
  assert.equal(actDup.ok, false);

  // Superhuman Focus (-1 CP, once per battle round per unit) re-readies the unit
  const sf1 = reReadyKatahUnit(battle, targetId, custodes, 'superhuman-focus');
  assert.equal(sf1.ok, true);
  battle = sf1.nextBattle;
  assert.equal(battle.myCp, 1);
  assert.equal(battle.katah?.readiedUnitIds.includes(targetId), true);

  // Consume again, then Superhuman Focus in the SAME battle round must be blocked
  battle = activateKatahStance(battle, targetId, 'dacatarai', custodes).nextBattle;
  const sf2 = reReadyKatahUnit(battle, targetId, custodes, 'superhuman-focus');
  assert.equal(sf2.ok, false);

  // Switching from Opponent Turn back to My Turn Command Phase auto-readies all Custodes units
  battle.activeTurn = 'opponent';
  battle.phase = 'fight';
  const backToMine = switchToMyTurn(battle);
  assert.equal(backToMine.activeTurn, 'mine');
  assert.equal(backToMine.phase, 'command');
  assert.equal(backToMine.katah?.readiedUnitIds.includes(targetId), true);

  // Also test advanceBattlePhase from opponent fight -> mine command
  const viaAdvance = advanceBattlePhase(battle);
  assert.equal(viaAdvance.activeTurn, 'mine');
  assert.equal(viaAdvance.phase, 'command');
  assert.equal(viaAdvance.katah?.readiedUnitIds.includes(targetId), true);
});

test('Custodes Stage 1 #5: All Custodes unit & weapon keywords translate cleanly to Chinese with clickable glossary entries', () => {
  for (const u of custodes.units) {
    for (const kw of u.keywords) {
      const zh = formatKeywordZh(kw);
      assert.match(zh, /[\u4e00-\u9fff]/, `Unit keyword "${kw}" -> "${zh}" must be Chinese`);
      assert.ok(findGlossaryEntry(kw), `Unit keyword "${kw}" must have a glossary entry`);
    }
    for (const w of [...u.rangedWeapons, ...u.meleeWeapons]) {
      for (const kw of w.keywords) {
        const zh = formatKeywordZh(kw);
        assert.match(zh, /[\u4e00-\u9fff]/, `Weapon keyword "${kw}" -> "${zh}" must be Chinese`);
        assert.ok(findGlossaryEntry(kw), `Weapon keyword "${kw}" must have a glossary entry`);
      }
    }
  }
});
