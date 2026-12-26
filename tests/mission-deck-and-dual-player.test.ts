import { getBattlefieldMap } from '../src/core/battlefield-map.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyOpponentUnitWoundDelta,
  calculateScoreTotals,
  createDualPlayerBattle,
  exportMatchSyncSnapshot,
  switchBattleViewingPlayer,
} from '../src/core/battle-engine.ts';
import { isUnitEligibleForEnhancement } from '../src/core/builder-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { decodeRosterShareCode, encodeRosterShareCode } from '../src/core/rosz-parser.ts';
import {
  FORCE_DISPOSITIONS,
  getPrimaryMissionForPairing,
  getUnlockedDispositionsForRoster,
  PRIMARY_MISSIONS_11E,
  TWIST_CARDS_11E,
} from '../src/data/mission-deck-11e.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

test('Part 2: Compact 40K11E roster code roundtrips T\u0027au/Custodes/Orks with Force Disposition & rejects corrupted codes', () => {
  for (const fid of ['tau', 'adeptus-custodes', 'orks'] as const) {
    const cfg = getFactionConfig(fid);
    const unlocked = getUnlockedDispositionsForRoster(cfg.defaultRoster, cfg.baseline);
    assert.ok(unlocked.length >= 1, `${fid} default roster must unlock at least 1 disposition`);

    const rosterWithDisp: ArmyRoster = {
      ...structuredClone(cfg.defaultRoster),
      selectedDisposition: unlocked[0],
    };
    const code = encodeRosterShareCode(rosterWithDisp);
    assert.ok(code.startsWith('40K11E:'), `Expected compact 40K11E: prefix for ${fid}`);
    assert.ok(code.length < 1800, `Expected compact pure-text code < 1800 chars, got ${code.length}`);

    const decoded = decodeRosterShareCode(code);
    assert.equal(decoded.factionId, fid);
    assert.equal(decoded.name, rosterWithDisp.name);
    assert.equal(decoded.selectedDisposition, unlocked[0]);
    assert.equal(decoded.units.length, rosterWithDisp.units.length);
    assert.deepEqual(decoded.selectedDetachmentIds, rosterWithDisp.selectedDetachmentIds);
  }

  // Corrupted / truncated codes must produce clear Traditional Chinese error messages
  assert.throws(() => decodeRosterShareCode(''), /請貼上軍表代碼/);
  assert.throws(() => decodeRosterShareCode('40K11E:corrupted_truncated_!!!'), /無法解析 40K11E/);
  assert.throws(() => decodeRosterShareCode('NOT_VALID_CODE'), /無法解析軍表代碼/);
});

test('Part 3: Complete 11e Mission Deck 2026-27 has 5 Force Dispositions, 25 unique 5x5 Primary Missions, 6 Twists & 3 Layouts', () => {
  assert.equal(FORCE_DISPOSITIONS.length, 5);
  assert.equal(PRIMARY_MISSIONS_11E.length, 25);
  assert.equal(TWIST_CARDS_11E.length, 6);
  // 官方每組方針配對各有 A、B、C 三張地圖（15 組 × 3 = 45 張）
  for (const a of FORCE_DISPOSITIONS) {
    for (const b of FORCE_DISPOSITIONS) {
      for (const layout of ['A', 'B', 'C'] as const) assert.equal(getBattlefieldMap(a.id, b.id, layout)?.layout, layout);
    }
  }

  // Verify every 5x5 pairing maps to an official mission and symmetric mirrors share the same mission
  const ids = new Set<string>();
  for (const a of FORCE_DISPOSITIONS) {
    for (const b of FORCE_DISPOSITIONS) {
      const m = getPrimaryMissionForPairing(a.id, b.id);
      assert.equal(m.myDisposition, a.id);
      assert.equal(m.oppDisposition, b.id);
      assert.ok(m.scoringBulletsZh.length >= 2);
      ids.add(m.id);
    }
  }
  assert.equal(ids.size, 25, 'All 25 asymmetric primary mission cells must be unique');

  // Spot check key official pairings from Wahapedia 11e / GDM 2026
  assert.equal(getPrimaryMissionForPairing('take-and-hold', 'purge-the-foe').nameEn, 'Immovable Object');
  assert.equal(getPrimaryMissionForPairing('purge-the-foe', 'take-and-hold').nameEn, 'Unstoppable Force');
  assert.equal(getPrimaryMissionForPairing('disruption', 'priority-assets').nameEn, 'Locate and Deny');
  assert.equal(getPrimaryMissionForPairing('priority-assets', 'disruption').nameEn, 'Extract Relic');
  assert.equal(getPrimaryMissionForPairing('reconnaissance', 'take-and-hold').nameEn, 'Reconnaissance Sweep');
  assert.equal(getPrimaryMissionForPairing('take-and-hold', 'reconnaissance').nameEn, 'Purge and Secure');

  // Every detachment across all 3 ready factions unlocks at least 1 canonical 11e Force Disposition
  for (const fid of ['tau', 'adeptus-custodes', 'orks'] as const) {
    const cfg = getFactionConfig(fid);
    for (const det of cfg.baseline.detachments) {
      const unlocked = getUnlockedDispositionsForRoster(
        {
          id: 'probe',
          name: 'probe',
          factionId: fid,
          battleSize: 'strike-force',
          selectedDetachmentIds: [det.id],
          units: [],
          updatedAt: '',
        },
        cfg.baseline
      );
      assert.ok(
        unlocked.length >= 1,
        `Detachment ${fid}/${det.id} must unlock >=1 canonical 11e Force Disposition`
      );
    }
  }
});

test('Part 2 & 3: Symmetric Dual-Player Battle supports Opponent Live Wounds, Single-Device A<->B Perspective Switching, 11e 45/45 VP caps & Sync Snapshot', () => {
  const tauCfg = getFactionConfig('tau');
  const orksCfg = getFactionConfig('orks');

  const battle = createDualPlayerBattle({
    rosterA: tauCfg.defaultRoster,
    rosterB: orksCfg.defaultRoster,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'priority-assets',
      dispositionB: 'take-and-hold',
      primaryMissionIdA: 'secure-asset',
      primaryMissionIdB: 'inescapable-dominion',
      layout: 'B',
      twistEnabled: false,
      attacker: 'A',
      defender: 'B',
      firstTurn: 'A',
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'tactical',
  });

  assert.equal(battle.hostFactionId, 'tau');
  assert.equal(battle.factionId, 'tau');
  assert.equal(battle.viewingPlayer, 'A');
  assert.ok(battle.players);
  assert.equal(battle.players.A.factionId, 'tau');
  assert.equal(battle.players.B.factionId, 'orks');
  assert.ok(battle.players.B.waaagh, 'Orks player slot must initialize Waaagh! state');

  // Adjust opponent (Orks) unit wounds from Player A's Opponent Live Cards drawer
  const firstOrkId = battle.players.B.liveUnits[0].instanceId;
  const origOrkWounds = battle.players.B.liveUnits[0].currentModelWounds;
  const afterOppHit = applyOpponentUnitWoundDelta(battle, firstOrkId, -1);
  assert.equal(
    afterOppHit.players!.B.liveUnits[0].currentModelWounds,
    origOrkWounds - 1
  );

  // Set 11e Chapter Approved 2026-27 scores exceeding 45 -> capped at 45/45!
  const scoredBattle = {
    ...afterOppHit,
    myCp: 3,
    oppCp: 2,
    roundScores: [
      { round: 1, myPrimary: 10, mySecondary: 10, oppPrimary: 5, oppSecondary: 5 },
      { round: 2, myPrimary: 15, mySecondary: 15, oppPrimary: 10, oppSecondary: 10 },
      { round: 3, myPrimary: 15, mySecondary: 15, oppPrimary: 10, oppSecondary: 10 },
      { round: 4, myPrimary: 15, mySecondary: 15, oppPrimary: 0, oppSecondary: 0 },
      { round: 5, myPrimary: 0, mySecondary: 0, oppPrimary: 0, oppSecondary: 0 },
    ],
  };
  const totalsA = calculateScoreTotals(scoredBattle);
  assert.equal(totalsA.primaryCap, 45);
  assert.equal(totalsA.secondaryCap, 45);
  assert.equal(totalsA.myPrimary, 45);
  assert.equal(totalsA.mySecondary, 45);
  assert.equal(totalsA.myPrimaryOverflow, true);
  assert.equal(totalsA.mySecondaryOverflow, true);

  // Switch single-device perspective A -> B (T'au -> Orks)
  const viewB = switchBattleViewingPlayer(scoredBattle, 'B');
  assert.equal(viewB.viewingPlayer, 'B');
  assert.equal(viewB.factionId, 'orks');
  assert.equal(viewB.hostFactionId, 'tau'); // hostFactionId preserved for faction isolation!
  assert.equal(viewB.myCp, 2);
  assert.equal(viewB.oppCp, 3);
  assert.equal(viewB.activeTurn, 'opponent'); // flipped because Player A was active!
  assert.equal(viewB.liveUnits[0].currentModelWounds, origOrkWounds - 1); // wound edit carried cleanly!
  assert.ok(viewB.waaagh);
  assert.equal(calculateScoreTotals(viewB).myPrimary, 25); // Orks' scores now "my" scores!
  assert.equal(calculateScoreTotals(viewB).oppPrimary, 45);

  // Switch back B -> A and verify zero state loss
  const backA = switchBattleViewingPlayer(viewB, 'A');
  assert.equal(backA.viewingPlayer, 'A');
  assert.equal(backA.factionId, 'tau');
  assert.equal(backA.myCp, 3);
  assert.equal(backA.oppCp, 2);
  assert.equal(backA.activeTurn, 'mine');

  // Verify future dual-device sync snapshot hook
  const snap = exportMatchSyncSnapshot(backA);
  assert.ok(snap);
  assert.equal(snap.schemaVersion, 1);
  assert.equal(snap.players.A.factionId, 'tau');
  assert.equal(snap.players.B.factionId, 'orks');
});

test('Errata Cleared: Orks 14 enhancements (0 TODOs + exact restrictions), Vital Link Maintain Control, and T\u0027au 3DP dual dispositions & fortification baseSize', () => {
  // 1. Orks 0 TODOs across all detachments & enhancements + exact restrictions
  const orks = getFactionConfig('orks').baseline;
  for (const det of orks.detachments) {
    assert.equal(/TODO|待勘誤|待官方確認/.test(JSON.stringify(det)), false, `Found residual TODO in ${det.id}`);
  }
  const madcap = orks.detachments.find((d) => d.id === 'orks-madcap-meks')!;
  const runtmaw = madcap.enhancements.find((e) => e.id === 'enh-ork-enhanced-runtmaw')!;
  const shokka = madcap.enhancements.find((e) => e.id === 'enh-ork-temperamental-shokka')!;
  assert.deepEqual(runtmaw.eligibleUnitIds, ['ork-big-mek-sag']);
  assert.deepEqual(shokka.eligibleUnitIds, ['ork-big-mek-sag']);

  const bigMekSag = orks.units.find((u) => u.id === 'ork-big-mek-sag')!;
  const bigMekPlain = orks.units.find((u) => u.id === 'ork-big-mek')!;
  assert.equal(isUnitEligibleForEnhancement(bigMekSag, runtmaw), true);
  assert.equal(isUnitEligibleForEnhancement(bigMekPlain, runtmaw), false);
  assert.equal(isUnitEligibleForEnhancement(bigMekSag, shokka), true);
  assert.equal(isUnitEligibleForEnhancement(bigMekPlain, shokka), false);

  const brute = orks.detachments.find((d) => d.id === 'orks-brute-bosses')!;
  const surly = brute.enhancements.find((e) => e.id === 'enh-ork-surly-squiggoth')!;
  assert.ok(surly.restrictionEn?.includes('INFANTRY WARBOSS'));
  assert.deepEqual(surly.eligibleUnitIds, ['ork-warboss', 'ork-warboss-mega-armour', 'ork-beastboss']);
  assert.equal(isUnitEligibleForEnhancement(orks.units.find((u) => u.id === 'ork-warboss'), surly), true);
  assert.equal(isUnitEligibleForEnhancement(orks.units.find((u) => u.id === 'ork-beastboss-squigosaur'), surly), false);
  assert.equal(isUnitEligibleForEnhancement(orks.units.find((u) => u.id === 'ork-deffkilla-wartrike'), surly), false);

  const wurr = orks.detachments.find((d) => d.id === 'orks-wurrband')!;
  const daKrunch = wurr.enhancements.find((e) => e.id === 'enh-ork-da-krunch')!;
  assert.equal(isUnitEligibleForEnhancement(orks.units.find((u) => u.id === 'ork-weirdboy'), daKrunch), true);
  assert.equal(isUnitEligibleForEnhancement(orks.units.find((u) => u.id === 'ork-warboss'), daKrunch), false);

  const custodes = getFactionConfig('adeptus-custodes').baseline;
  const nmv = custodes.detachments.find((d) => d.id === 'cust-null-maiden-vigil')!;
  const huntressEye = nmv.enhancements.find((e) => e.nameEn === "Huntress' Eye")!;
  assert.equal(
    isUnitEligibleForEnhancement(custodes.units.find((u) => u.id === 'cust-knight-centura'), huntressEye),
    true
  );
  assert.equal(
    isUnitEligibleForEnhancement(custodes.units.find((u) => u.id === 'cust-shield-captain'), huntressEye),
    false
  );

  // 2. Vital Link has Maintain Control action
  const vitalLink = getPrimaryMissionForPairing('priority-assets', 'purge-the-foe');
  assert.equal(vitalLink.id, 'vital-link');
  assert.ok(vitalLink.actionZh?.includes('Maintain Control'));
  assert.ok(vitalLink.actionZh?.includes('維持控制'));

  // 3. T'au 3DP detachments unlock 2 dispositions each, and fortifications have Hull baseSize
  const tau = getFactionConfig('tau').baseline;
  const montkaDisps = getUnlockedDispositionsForRoster(
    {
      id: 't-m',
      name: 'Montka',
      factionId: 'tau',
      battleSize: 'strike-force',
      selectedDetachmentIds: ['tau-montka'],
      units: [],
      updatedAt: '',
    },
    tau
  );
  assert.deepEqual(montkaDisps, ['take-and-hold', 'priority-assets']);

  const retDisps = getUnlockedDispositionsForRoster(
    {
      id: 't-r',
      name: 'Retaliation',
      factionId: 'tau',
      battleSize: 'strike-force',
      selectedDetachmentIds: ['tau-retaliation-cadre'],
      units: [],
      updatedAt: '',
    },
    tau
  );
  assert.deepEqual(retDisps, ['purge-the-foe', 'reconnaissance']);

  for (const fortName of [
    'Tidewall Shieldline',
    'Tidewall Gunrig',
    'Tidewall Droneport',
    'Drone Sentry Turret',
    'Remote Sensor Tower',
  ]) {
    const fort = tau.units.find((u) => u.nameEn === fortName);
    assert.ok(fort, `Missing T'au fortification ${fortName}`);
    assert.equal(fort.stats.baseSize, 'Hull（測量模型本體）');
  }
});
