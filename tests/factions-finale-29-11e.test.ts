import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createBattleFromRoster,
  createDualPlayerBattle,
  switchBattleViewingPlayer,
} from '../src/core/battle-engine.ts';
import { evaluateRoster } from '../src/core/builder-engine.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionById, getFactionConfig } from '../src/core/faction-registry.ts';
import { decodeRosterShareCode, encodeRosterShareCode } from '../src/core/rosz-parser.ts';
import { DEFAULT_CD_ROSTER, STARTER_1000_CD_ROSTER } from '../src/factions/chaos-daemons/default-roster.ts';
import {
  adjustFluxTokens,
  createInitialShadowOfChaosState,
  toggleShadowZone,
} from '../src/factions/chaos-daemons/shadow-of-chaos-engine.ts';
import {
  activateOrdoXenosTactic,
  createInitialAssignedAgentsState,
  setAtAllCostsMode,
  setAtAllCostsTarget,
  toggleShadowAssignment,
} from '../src/factions/imperial-agents/assigned-agents-engine.ts';
import { DEFAULT_IA_ROSTER, STARTER_1000_IA_ROSTER } from '../src/factions/imperial-agents/default-roster.ts';
import {
  getCombatDoctrineAllowances,
  isSpaceMarinesFamily,
} from '../src/factions/space-marines/combat-doctrines-engine.ts';
import { DEFAULT_UM_ROSTER, STARTER_1000_UM_ROSTER } from '../src/factions/ultramarines/default-roster.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

// =========================================================================
// Grand Finale: FACTION_CATALOG reaches 29 / 29 (ALL FACTIONS LIVE, 0 planned!)
// =========================================================================

test('FACTION_CATALOG reaches 29 / 29 ready factions (0 coming_soon) with CD, IA, and Ultramarines live', () => {
  const ready = FACTION_CATALOG.filter((e) => e.status === 'ready');
  const planned = FACTION_CATALOG.filter((e) => e.status !== 'ready');
  assert.equal(ready.length, 29);
  assert.equal(planned.length, 0);
  assert.ok(ready.some((e) => e.id === 'chaos-daemons'));
  assert.ok(ready.some((e) => e.id === 'imperial-agents'));
  assert.ok(ready.some((e) => e.id === 'ultramarines'));
});

// =========================================================================
// Part 1: Chaos Daemons (11E Faction Pack · GW MFM v1.6)
// =========================================================================

test('Chaos Daemons 11E: 53 non-Legends units, 9 detachments, 0-error 2,000 & 1,000-pt starters', () => {
  const cd = getFactionById('chaos-daemons');
  assert.equal(cd.units.length, 53);
  assert.equal(cd.detachments.length, 9);

  const detIds = new Set(cd.detachments.map((d) => d.id));
  for (const expected of [
    'cd-daemonic-incursion',
    'cd-shadow-legion',
    'cd-blood-legion',
    'cd-scintillating-legion',
    'cd-plague-legion',
    'cd-legion-of-excess',
    'cd-cavalcade-of-chaos',
    'cd-lords-of-the-warp',
    'cd-warptide',
  ]) {
    assert.ok(detIds.has(expected), `Missing CD detachment ${expected}`);
  }

  const eval2k = evaluateRoster(DEFAULT_CD_ROSTER, cd);
  assert.equal(eval2k.totalPoints, 2000);
  assert.equal(eval2k.issues.filter((v) => v.severity === 'error').length, 0);

  const eval1k = evaluateRoster(STARTER_1000_CD_ROSTER, cd);
  assert.ok(eval1k.totalPoints <= 1000 && eval1k.totalPoints >= 950);
  assert.equal(eval1k.issues.filter((v) => v.severity === 'error').length, 0);
});

test('Chaos Daemons 11E validators enforce Be’lakor Warlord & Shadow Legion bans', () => {
  const cd = getFactionById('chaos-daemons');

  const illegalShadowLegion: ArmyRoster = {
    id: 'cd-shadow-illegal',
    name: 'Shadow Legion Illegal',
    factionId: 'chaos-daemons',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['cd-shadow-legion'],
    selectedDisposition: 'take-and-hold',
    units: [
      {
        instanceId: 'u1',
        unitId: 'cd-belakor',
        modelCount: 1,
        isWarlord: false, // violates Supreme Commander
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
      {
        instanceId: 'u2',
        unitId: 'cd-skarbrand', // violates Shadow Legion Epic Hero ban
        modelCount: 1,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
      {
        instanceId: 'u3',
        unitId: 'cd-daemon-prince', // violates Shadow Legion Daemon Prince ban
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
    ],
    updatedAt: '2026-12-06T00:00:00.000Z',
  };

  const evalRes = evaluateRoster(illegalShadowLegion, cd);
  const codes = new Set(evalRes.issues.map((i) => i.code));
  assert.ok(codes.has('CD_BELAKOR_MUST_BE_WARLORD'));
  assert.ok(codes.has('CD_SHADOW_LEGION_EPIC_HERO_FORBIDDEN'));
  assert.ok(codes.has('CD_SHADOW_LEGION_DAEMON_PRINCE_FORBIDDEN'));
});

test('Chaos Daemons Shadow of Chaos engine toggles 3 zones & adjusts Flux tokens with battle logs', () => {
  const cd = getFactionById('chaos-daemons');
  const battle = createBattleFromRoster(DEFAULT_CD_ROSTER, cd);
  assert.deepEqual(battle.shadowOfChaos, createInitialShadowOfChaosState());

  const b1 = toggleShadowZone(battle, 'no-mans-land');
  assert.equal(b1.shadowOfChaos?.noMansLandActive, true);
  assert.equal(b1.shadowOfChaos?.opponentDeploymentActive, false);
  assert.ok(b1.logs[0].message.includes('無主之地'));

  const b2 = toggleShadowZone(b1, 'opponent-deployment');
  assert.equal(b2.shadowOfChaos?.opponentDeploymentActive, true);
  assert.ok(b2.logs[0].message.includes('敵方部署區'));

  const b3 = adjustFluxTokens(b2, 'mine', 2);
  assert.equal(b3.shadowOfChaos?.myFluxTokens, 5);
  const b4 = adjustFluxTokens(b3, 'opponent', 1);
  assert.equal(b4.shadowOfChaos?.oppFluxTokens, 1);
});

// =========================================================================
// Part 2: Imperial Agents (11E Faction Pack · GW MFM v1.6)
// =========================================================================

test('Imperial Agents 11E: 29 non-Legends units, 5 detachments, 0-error 2,000 & 1,000-pt starters', () => {
  const ia = getFactionById('imperial-agents');
  assert.equal(ia.units.length, 29);
  assert.equal(ia.detachments.length, 5);

  const detIds = new Set(ia.detachments.map((d) => d.id));
  for (const expected of [
    'ia-imperialis-fleet',
    'ia-ordo-hereticus',
    'ia-ordo-malleus',
    'ia-ordo-xenos',
    'ia-veiled-blade',
  ]) {
    assert.ok(detIds.has(expected), `Missing IA detachment ${expected}`);
  }

  const eval2k = evaluateRoster(DEFAULT_IA_ROSTER, ia);
  assert.equal(eval2k.totalPoints, 2000);
  assert.equal(eval2k.issues.filter((v) => v.severity === 'error').length, 0);

  const eval1k = evaluateRoster(STARTER_1000_IA_ROSTER, ia);
  assert.ok(eval1k.totalPoints <= 1000 && eval1k.totalPoints >= 950);
  assert.equal(eval1k.issues.filter((v) => v.severity === 'error').length, 0);
});

test('Imperial Agents 11E validator forbids Officio Assassinorum Warlord & AssignedAgents engine tracks states', () => {
  const ia = getFactionById('imperial-agents');
  const illegalAssassinWarlord: ArmyRoster = {
    id: 'ia-illegal-warlord',
    name: 'Assassin Warlord Test',
    factionId: 'imperial-agents',
    battleSize: 'incursion',
    selectedDetachmentIds: ['ia-imperialis-fleet'],
    selectedDisposition: 'take-and-hold',
    units: [
      {
        instanceId: 'u1',
        unitId: 'ia-callidus-assassin',
        modelCount: 1,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
    ],
    updatedAt: '2026-12-06T00:00:00.000Z',
  };
  const evalRes = evaluateRoster(illegalAssassinWarlord, ia);
  assert.ok(evalRes.issues.some((i) => i.code === 'IA_ASSASSIN_CANNOT_BE_WARLORD'));

  const battle = createBattleFromRoster(DEFAULT_IA_ROSTER, ia);
  assert.deepEqual(battle.assignedAgents, createInitialAssignedAgentsState());

  const b1 = toggleShadowAssignment(battle, 'Callidus → Culexus');
  assert.equal(b1.assignedAgents?.shadowAssignmentUsed, true);
  assert.equal(b1.assignedAgents?.swappedAssassinNote, 'Callidus → Culexus');
  assert.ok(b1.logs[0].message.includes('暗影指派'));

  const b2 = setAtAllCostsMode(b1, 'acquire');
  assert.equal(b2.assignedAgents?.atAllCostsMode, 'acquire');
  const b3 = setAtAllCostsTarget(b2, '中央據點');
  assert.equal(b3.assignedAgents?.markedTargetLabel, '中央據點');

  const b4 = activateOrdoXenosTactic(b3, 'furor');
  assert.equal(b4.assignedAgents?.activeOrdoXenosTactic, 'furor');
  assert.deepEqual(b4.assignedAgents?.usedOrdoXenosTactics, ['furor']);
});

// =========================================================================
// Part 3: Ultramarines (11E Codex: Space Marines · extends space-marines)
// =========================================================================

test('Ultramarines 11E: extends space-marines cleanly (77 units, 16 detachments, 11E Guilliman & Calgar, Blade of Ultramar)', () => {
  const umCfg = getFactionConfig('ultramarines');
  assert.equal(umCfg.extends, 'space-marines');
  assert.equal(isSpaceMarinesFamily('ultramarines'), true);

  // 69 generic SM + 8 Ultramarines exclusive units = 77 (10 other First Founding heroes excluded)
  assert.equal(umCfg.units.length, 77);
  // 15 SM core + 1 Blade of Ultramar (3 DP) = 16
  assert.equal(umCfg.detachments.length, 16);
  assert.ok(umCfg.detachments.some((d) => d.id === 'um-blade-of-ultramar' && d.dpCost === 3));

  // Verify 11E Guilliman & Calgar stats
  const guilliman = umCfg.units.find((u) => u.id === 'sm-roboute-guilliman');
  assert.ok(guilliman);
  assert.equal(guilliman.stats.w, 16);
  assert.equal(guilliman.stats.oc, 4);
  assert.ok(guilliman.keywords.includes('FEEL NO PAIN 5+'));

  const calgar = umCfg.units.find((u) => u.id === 'sm-marneus-calgar');
  assert.ok(calgar);
  assert.ok(calgar.keywords.includes('TERMINATOR'));
  assert.ok(calgar.abilities.some((a) => a.nameEn.includes('Deep Strike')));

  // Excluded non-UM First Founding heroes must not appear
  assert.equal(umCfg.units.some((u) => u.id === 'sm-vulkan-hestan'), false);
  assert.equal(umCfg.units.some((u) => u.id === 'sm-darnath-lysander'), false);

  // Blade of Ultramar grants +1 allowance to all 3 Combat Doctrines (2/2/2)
  const allowances = getCombatDoctrineAllowances(['um-blade-of-ultramar']);
  assert.equal(allowances.assault, 2);
  assert.equal(allowances.devastator, 2);
  assert.equal(allowances.tactical, 2);

  // Both 2k and 1k starters have 0 errors
  const um = getFactionById('ultramarines');
  const eval2k = evaluateRoster(DEFAULT_UM_ROSTER, um);
  assert.ok(eval2k.totalPoints <= 2000 && eval2k.totalPoints >= 1950);
  assert.equal(eval2k.issues.filter((v) => v.severity === 'error').length, 0);

  const eval1k = evaluateRoster(STARTER_1000_UM_ROSTER, um);
  assert.equal(eval1k.totalPoints, 1000);
  assert.equal(eval1k.issues.filter((v) => v.severity === 'error').length, 0);
});

// =========================================================================
// Part 4: Share Code Roundtrip & Dual-Player Battle Switch (CD vs IA)
// =========================================================================

test('Share codes roundtrip cleanly for CD, IA, and Ultramarines + Dual-Player CD vs IA switches state cleanly', () => {
  for (const [fid, roster] of [
    ['chaos-daemons', DEFAULT_CD_ROSTER],
    ['imperial-agents', DEFAULT_IA_ROSTER],
    ['ultramarines', DEFAULT_UM_ROSTER],
  ] as const) {
    const code = encodeRosterShareCode(roster);
    const decoded = decodeRosterShareCode(code);
    assert.ok(decoded && decoded.factionId === fid && decoded.units.length === roster.units.length);
  }

  const dual = createDualPlayerBattle({
    rosterA: DEFAULT_CD_ROSTER,
    rosterB: DEFAULT_IA_ROSTER,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'take-and-hold',
      dispositionB: 'take-and-hold',
      primaryMissionIdA: 'take-and-hold',
      primaryMissionIdB: 'take-and-hold',
      layout: 'A',
      twistEnabled: false,
      attacker: 'A',
      defender: 'B',
      firstTurn: 'A',
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'tactical',
  });
  assert.equal(dual.factionId, 'chaos-daemons');
  assert.ok(dual.shadowOfChaos);
  assert.equal(dual.assignedAgents, undefined);

  const dualWithZone = toggleShadowZone(dual, 'no-mans-land');
  const switchedToB = switchBattleViewingPlayer(dualWithZone, 'B');
  assert.equal(switchedToB.factionId, 'imperial-agents');
  assert.ok(switchedToB.assignedAgents);

  const backToA = switchBattleViewingPlayer(switchedToB, 'A');
  assert.equal(backToA.factionId, 'chaos-daemons');
  assert.equal(backToA.shadowOfChaos?.noMansLandActive, true);
});
