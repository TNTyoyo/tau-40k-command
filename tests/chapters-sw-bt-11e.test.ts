import assert from 'node:assert/strict';
import test from 'node:test';
import { createBattleFromRoster } from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import {
  FACTION_CATALOG,
  getFactionArmyRuleWidgets,
  getFactionConfig,
  isFactionReady,
  registerFactionArmyRuleWidget,
} from '../src/core/faction-registry.ts';
import {
  applyLeaderAttachmentChange,
  evaluateDeepStrikeEligibility,
  getEligibleBodyguardOptions,
  getTransportOptionsForUnit,
} from '../src/core/formation-engine.ts';
import { getGlossaryEntriesForFaction } from '../src/core/glossary-dict.ts';
import { decodeRosterShareCode, encodeRosterShareCode } from '../src/core/rosz-parser.ts';
import {
  DEFAULT_BT_ROSTER,
  STARTER_1000_BT_ROSTER,
} from '../src/factions/black-templars/default-roster.ts';
import { isSpaceMarinesFamily } from '../src/factions/space-marines/combat-doctrines-engine.ts';
import {
  DEFAULT_SW_ROSTER,
  STARTER_1000_SW_ROSTER,
} from '../src/factions/space-wolves/default-roster.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

const baConfig = getFactionConfig('blood-angels');
const swConfig = getFactionConfig('space-wolves');
const btConfig = getFactionConfig('black-templars');

test('Part 1 — Blood Angels Chief Librarian Mephiston 11E updated stats (M8" / T6 / Sv2+ / InSv4+ / W6)', () => {
  const meph = baConfig.units.find((u) => u.id === 'ba-mephiston')!;
  assert.ok(meph);
  assert.equal(meph.stats.m, '8"');
  assert.equal(meph.stats.t, 6);
  assert.equal(meph.stats.sv, '2+');
  assert.equal(meph.stats.invuln, '4+');
  assert.equal(meph.stats.w, 6);
});

test('Part 2 — Space Wolves (`extends: "space-marines"`): 88 units (67+21), 18 detachments, Apothecary exclusion, Champions of Fenris Terminator mutex', () => {
  assert.equal(isFactionReady('space-wolves'), true);
  assert.equal(FACTION_CATALOG.filter((e) => e.status === 'ready').length, 10);
  assert.equal(swConfig.extends, 'space-marines');
  assert.equal(isSpaceMarinesFamily('space-wolves'), true);

  assert.equal(swConfig.units.length, 88);
  assert.equal(swConfig.detachments.length, 18);

  const swById = new Map(swConfig.units.map((u) => [u.id, u]));
  // Excluded other chapter heroes AND Apothecary / Apothecary Biologis
  assert.equal(swById.has('sm-roboute-guilliman'), false);
  assert.equal(swById.has('sm-apothecary'), false);
  assert.equal(swById.has('sm-apothecary-biologis'), false);
  // SW unique units present
  assert.ok(swById.has('sw-logan-grimnar'));
  assert.ok(swById.has('sw-ragnar-blackmane'));
  assert.ok(swById.has('sw-wolf-guard-headtakers'));
  assert.ok(swById.has('sw-thunderwolf-cavalry'));
  assert.ok(swById.has('sw-wulfen'));
  assert.ok(swById.has('sw-wolf-scouts'));

  // Inherited Terminator & Phobos Leaders gain SW bodyguards
  assert.ok(swById.get('sm-captain-terminator')?.leaderTargets?.includes('sw-wolf-guard-terminators'));
  assert.ok(swById.get('sm-captain-phobos')?.leaderTargets?.includes('sw-wolf-scouts'));

  // Champions of Fenris (1DP, exclusiveTag: Terminator) conflicts with Terminator Storm Force (1DP)
  const mutexRoster: ArmyRoster = {
    ...STARTER_1000_SW_ROSTER,
    battleSize: 'strike-force',
    selectedDetachmentIds: ['sw-champions-of-fenris', 'sm-terminator-storm-force'],
  };
  const mutexEval = evaluateRoster(mutexRoster, swConfig.baseline);
  assert.equal(mutexEval.isValid, false);
  assert.ok(mutexEval.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'));

  // Inherited CombatDoctrinesWidget works on Space Wolves
  registerFactionArmyRuleWidget('space-marines', {
    id: 'sm-combat-doctrines',
    nameZh: '戰術準則 (Combat Doctrines)',
    nameEn: 'Combat Doctrines',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: (() => null) as never,
  });
  assert.ok(
    getFactionArmyRuleWidgets('space-wolves', 'command', 'mine').some(
      (w) => w.id === 'sm-combat-doctrines'
    )
  );

  // Glossary includes SW + parent SM without leaking BT
  const swGlossary = getGlossaryEntriesForFaction('space-wolves');
  assert.ok(swGlossary.some((g) => g.id === 'sw-saga-of-the-great-wolf'));
  assert.ok(swGlossary.some((g) => g.id === 'sm-combat-doctrines'));
  assert.equal(swGlossary.some((g) => g.id === 'bt-templar-vows'), false);
});

test('Part 2 — Space Wolves 0-error 1k & 2k starters, Step 4 formations (Thunderwolf no-transport, Wulfen/WGT 2-slot Land Raider, Logan Deep Strike), share code', () => {
  const eval1k = evaluateRoster(STARTER_1000_SW_ROSTER, swConfig.baseline);
  assert.equal(eval1k.isValid, true, `SW 1k issues: ${eval1k.issues.map((i) => i.messageZh).join('; ')}`);
  assert.equal(eval1k.totalPoints, 990);
  assert.equal(eval1k.dpUsed, 2);

  const eval2k = evaluateRoster(DEFAULT_SW_ROSTER, swConfig.baseline);
  assert.equal(eval2k.isValid, true, `SW 2k issues: ${eval2k.issues.map((i) => i.messageZh).join('; ')}`);
  assert.equal(eval2k.totalPoints, 1990);
  assert.equal(eval2k.dpUsed, 3);

  const swById = new Map(swConfig.units.map((u) => [u.id, u]));
  const transportTestRoster: ArmyRoster = {
    id: 'sw-step4-test',
    name: 'SW Step 4 Test',
    factionId: 'space-wolves',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['sw-saga-of-the-great-wolf'],
    updatedAt: '2026-12-01T20:25:00Z',
    units: [
      { ...createDefaultRosterUnit(swById.get('sw-logan-grimnar')!), instanceId: 'logan', isWarlord: true },
      { ...createDefaultRosterUnit(swById.get('sw-wolf-guard-terminators')!), instanceId: 'wgt' },
      { ...createDefaultRosterUnit(swById.get('sw-thunderwolf-cavalry')!), instanceId: 'twc' },
      { ...createDefaultRosterUnit(swById.get('sw-wulfen')!), instanceId: 'wulfen' },
      { ...createDefaultRosterUnit(swById.get('sm-impulsor')!), instanceId: 'imp' },
      { ...createDefaultRosterUnit(swById.get('sm-land-raider')!), instanceId: 'lr' },
    ],
  };
  const battle = createBattleFromRoster(transportTestRoster, swConfig.baseline);
  const byId = (id: string) => battle.liveUnits.find((u) => u.instanceId === id)!;

  // Logan can lead Wolf Guard Terminators and has Deep Strike
  const loganTargets = getEligibleBodyguardOptions(byId('logan'), battle.liveUnits, swById);
  assert.deepEqual(loganTargets.map((o) => o.bodyguard.instanceId), ['wgt']);
  assert.equal(
    evaluateDeepStrikeEligibility(byId('logan'), battle.liveUnits, swById, swConfig.baseline, transportTestRoster).eligible,
    true
  );

  // Thunderwolf Cavalry (MOUNTED) CANNOT embark in ANY transport
  assert.equal(getTransportOptionsForUnit(byId('twc'), battle.liveUnits, swById).length, 0);

  // Wulfen (5m) & Wolf Guard Terminators (5m) CANNOT embark in Impulsor, CAN embark in Land Raider using 10/12 slots!
  const wulfenTransports = getTransportOptionsForUnit(byId('wulfen'), battle.liveUnits, swById);
  assert.deepEqual(wulfenTransports.map((t) => t.transport.instanceId), ['lr']);
  assert.equal(wulfenTransports[0].neededSlots, 10);
  assert.equal(wulfenTransports[0].canFit, true);

  const wgtTransports = getTransportOptionsForUnit(byId('wgt'), battle.liveUnits, swById);
  assert.deepEqual(wgtTransports.map((t) => t.transport.instanceId), ['lr']);
  assert.equal(wgtTransports[0].neededSlots, 10);

  // Share code roundtrip
  const code = encodeRosterShareCode(DEFAULT_SW_ROSTER);
  assert.ok(code.startsWith('40K11E:'));
  const decoded = decodeRosterShareCode(code, swConfig.baseline);
  assert.equal(decoded.factionId, 'space-wolves');
  assert.equal(decoded.units.length, DEFAULT_SW_ROSTER.units.length);
});

test('Part 3 — Black Templars (`extends: "space-marines"`): 75 units, ZERO PSYKER units, Chapter vehicle replacements, 18 detachments', () => {
  assert.equal(isFactionReady('black-templars'), true);
  assert.equal(btConfig.extends, 'space-marines');
  assert.equal(isSpaceMarinesFamily('black-templars'), true);

  assert.equal(btConfig.units.length, 75);
  assert.equal(btConfig.detachments.length, 18);

  // CRITICAL: ZERO PSYKER units in the entire Black Templars unit pool!
  const psykers = btConfig.units.filter((u) =>
    [...u.keywords, ...u.factionKeywords].some((k) => k.toUpperCase() === 'PSYKER')
  );
  assert.equal(
    psykers.length,
    0,
    `Black Templars must contain 0 PSYKER units, found: ${psykers.map((u) => u.id).join(', ')}`
  );

  const btById = new Map(btConfig.units.map((u) => [u.id, u]));
  // Generic Librarians & generic SM replaced vehicles must be excluded
  assert.equal(btById.has('sm-librarian'), false);
  assert.equal(btById.has('sm-librarian-phobos'), false);
  assert.equal(btById.has('sm-librarian-terminator'), false);
  assert.equal(btById.has('sm-impulsor'), false);
  assert.equal(btById.has('sm-gladiator-lancer'), false);
  assert.equal(btById.has('sm-repulsor'), false);
  // BT Multi-melta variants present
  assert.ok(btById.has('bt-impulsor'));
  assert.ok(btById.has('bt-gladiator-lancer'));
  assert.ok(btById.has('bt-repulsor-executioner'));
  assert.ok(btById.has('bt-high-marshal-helbrecht'));
  assert.ok(btById.has('bt-execrator'));
  assert.ok(btById.has('bt-crusade-ancient'));

  // Inherited generic Leaders gain Crusader Squad & Sword Brethren Squad
  assert.ok(btById.get('sm-chaplain')?.leaderTargets?.includes('bt-crusader-squad'));
  assert.ok(btById.get('sm-judiciar')?.leaderTargets?.includes('bt-sword-brethren-squad'));

  // Inherited CombatDoctrinesWidget works on Black Templars
  assert.ok(
    getFactionArmyRuleWidgets('black-templars', 'command', 'mine').some(
      (w) => w.id === 'sm-combat-doctrines'
    )
  );
});

test('Part 3 — Black Templars 0-error 1k & 2k starters, Step 4 Helbrecht + Castellan (Support) co-attachment, and 40K11E share code', () => {
  const eval1k = evaluateRoster(STARTER_1000_BT_ROSTER, btConfig.baseline);
  assert.equal(eval1k.isValid, true, `BT 1k issues: ${eval1k.issues.map((i) => i.messageZh).join('; ')}`);
  assert.equal(eval1k.totalPoints, 1000);
  assert.equal(eval1k.dpUsed, 2);

  const eval2k = evaluateRoster(DEFAULT_BT_ROSTER, btConfig.baseline);
  assert.equal(eval2k.isValid, true, `BT 2k issues: ${eval2k.issues.map((i) => i.messageZh).join('; ')}`);
  assert.equal(eval2k.totalPoints, 1990);
  assert.equal(eval2k.dpUsed, 3);

  // Step 4: Helbrecht + Castellan (Support) both legally co-attach to 10-man Sword Brethren Squad!
  const btById = new Map(btConfig.units.map((u) => [u.id, u]));
  const battle = createBattleFromRoster(DEFAULT_BT_ROSTER, btConfig.baseline);
  const afterHel = applyLeaderAttachmentChange(
    battle.liveUnits,
    'bt2k-helbrecht',
    'bt2k-sb10',
    btById
  );
  assert.equal(afterHel.error, undefined);
  const afterCast = applyLeaderAttachmentChange(
    afterHel.units,
    'bt2k-castellan',
    'bt2k-sb10',
    btById
  );
  assert.equal(afterCast.error, undefined, 'Castellan (Support) must legally co-attach with High Marshal Helbrecht');

  // 5-man Sword Brethren can embark in BT Impulsor (5 <= 7) and Land Raider Redeemer (5 <= 14)
  const sb5 = battle.liveUnits.find((u) => u.instanceId === 'bt2k-sb5')!;
  const sb5Transports = getTransportOptionsForUnit(sb5, battle.liveUnits, btById);
  assert.deepEqual(
    sb5Transports.map((t) => t.transport.instanceId).sort(),
    ['bt2k-imp', 'bt2k-lrr']
  );

  // Share code roundtrip
  const code = encodeRosterShareCode(DEFAULT_BT_ROSTER);
  assert.ok(code.startsWith('40K11E:'));
  const decoded = decodeRosterShareCode(code, btConfig.baseline);
  assert.equal(decoded.factionId, 'black-templars');
  assert.equal(decoded.units.length, DEFAULT_BT_ROSTER.units.length);
});
