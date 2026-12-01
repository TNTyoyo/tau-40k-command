import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLiveUnitsFromRoster } from '../src/core/battle-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import {
  applyLeaderAttachmentChange,
  applyUnitDeploymentStatusChange,
  applyUnitEmbarkChange,
  evaluateDeepStrikeEligibility,
  getEligibleBodyguardOptions,
  getTransportLoadState,
  getTransportOptionsForUnit,
} from '../src/core/formation-engine.ts';
import type { ArmyRoster, FactionBaselineData, UnitDatasheet } from '../src/types/schema.ts';

function unitMapFor(faction: FactionBaselineData): Map<string, UnitDatasheet> {
  return new Map(faction.units.map((u) => [u.id, u]));
}

function makeRoster(
  factionId: string,
  detachmentIds: string[],
  units: Array<{ instanceId: string; unitId: string; modelCount: number; enhancementId?: string }>
): ArmyRoster {
  return {
    id: `test-${factionId}`,
    name: `Test ${factionId}`,
    factionId,
    battleSize: 'strike-force',
    selectedDetachmentIds: detachmentIds,
    units: units.map((u, idx) => ({
      instanceId: u.instanceId,
      unitId: u.unitId,
      modelCount: u.modelCount,
      isWarlord: idx === 0,
      ...(u.enhancementId ? { enhancementId: u.enhancementId } : {}),
      unitWideChoices: {},
      modelSelections: [],
      selectedDrones: [],
    })),
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
}

test('All 20 transports across T\u0027au (6), Custodes (4), and Orks (10) define structured 11e transportRules', () => {
  const expected: Record<string, number> = {
    tau: 6,
    'adeptus-custodes': 4,
    orks: 10,
  };
  for (const [fid, count] of Object.entries(expected)) {
    const baseline = getFactionConfig(fid).baseline;
    const transports = baseline.units.filter(
      (u) => u.keywords.includes('TRANSPORT') || (u.transportCapacity ?? 0) > 0
    );
    assert.equal(transports.length, count, `${fid} transport count mismatch`);
    for (const tr of transports) {
      assert.ok(tr.transportRules, `${fid}/${tr.id} missing transportRules`);
      assert.ok(tr.transportRules.capacity > 0, `${fid}/${tr.id} capacity must be > 0`);
      assert.ok(
        tr.transportRules.allowedKeywords.length > 0,
        `${fid}/${tr.id} must define allowedKeywords`
      );
    }
  }
});

test('Step 4 T\u0027au: strict leaderTargets, anti-duplicate, Devilfish excludes Stealth/Kroot/Vespid, 11/12 merged slots & Deep Strike gating', () => {
  const baseline = getFactionConfig('tau').baseline;
  const uMap = unitMapFor(baseline);
  const roster = makeRoster('tau', ['tau-montka'], [
    { instanceId: 'coldstar-1', unitId: 'tau-coldstar', modelCount: 1 },
    { instanceId: 'fireblade-1', unitId: 'tau-fireblade', modelCount: 1 },
    { instanceId: 'ethereal-1', unitId: 'tau-ethereal', modelCount: 1 },
    { instanceId: 'darkstrider-1', unitId: 'tau-darkstrider', modelCount: 1 },
    { instanceId: 'breachers-1', unitId: 'tau-breachers', modelCount: 10 },
    { instanceId: 'breachers-2', unitId: 'tau-breachers', modelCount: 10 },
    { instanceId: 'crisis-1', unitId: 'tau-crisis-fireknife', modelCount: 3 },
    { instanceId: 'stealth-1', unitId: 'tau-stealth', modelCount: 3 },
    { instanceId: 'kroot-20', unitId: 'tau-kroot-carnivores', modelCount: 20 },
    { instanceId: 'vespid-1', unitId: 'tau-vespid', modelCount: 5 },
    { instanceId: 'devilfish-1', unitId: 'tau-devilfish', modelCount: 1 },
    { instanceId: 'shaper-flesh-1', unitId: 'tau-kroot-flesh-shaper', modelCount: 1 },
    { instanceId: 'shaper-flesh-2', unitId: 'tau-kroot-flesh-shaper', modelCount: 1 },
    { instanceId: 'shaper-trail-1', unitId: 'tau-kroot-trail-shaper', modelCount: 1 },
  ]);

  let units = buildLiveUnitsFromRoster(roster, baseline);

  // 1. Strict leaderTargets filtering
  const coldstarOpts = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'coldstar-1')!,
    units,
    uMap
  );
  assert.deepEqual(
    coldstarOpts.map((o) => o.bodyguard.instanceId),
    ['crisis-1']
  );

  const firebladeOpts = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'fireblade-1')!,
    units,
    uMap
  );
  assert.deepEqual(
    firebladeOpts.map((o) => o.bodyguard.instanceId),
    ['breachers-1', 'breachers-2']
  );

  // Darkstrider has no Pathfinders in roster -> empty eligible list
  const darkstriderOpts = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'darkstrider-1')!,
    units,
    uMap
  );
  assert.equal(darkstriderOpts.length, 0);

  // 2. Attach Fireblade to Breachers #1 -> Ethereal cannot also attach to Breachers #1
  units = applyLeaderAttachmentChange(units, 'fireblade-1', 'breachers-1', uMap, baseline, roster).units;
  const etherealOpts = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'ethereal-1')!,
    units,
    uMap
  );
  const b1Opt = etherealOpts.find((o) => o.bodyguard.instanceId === 'breachers-1')!;
  const b2Opt = etherealOpts.find((o) => o.bodyguard.instanceId === 'breachers-2')!;
  assert.equal(b1Opt.canAttach, false);
  assert.equal(b2Opt.canAttach, true);

  // 2b. 20-model Kroot Carnivores dual-leader: allows 2 distinct Kroot leaders, blocks duplicate datasheet name
  units = applyLeaderAttachmentChange(units, 'shaper-flesh-1', 'kroot-20', uMap, baseline, roster).units;
  const flesh2Opt = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'shaper-flesh-2')!,
    units,
    uMap
  )[0];
  assert.equal(flesh2Opt.canAttach, false);
  const trail1Opt = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'shaper-trail-1')!,
    units,
    uMap
  )[0];
  assert.equal(trail1Opt.canAttach, true);

  // 3. Devilfish excludes Stealth Battlesuits, Kroot, Vespid, Crisis
  for (const blockedId of ['stealth-1', 'kroot-20', 'vespid-1', 'crisis-1']) {
    const trOpts = getTransportOptionsForUnit(
      units.find((u) => u.instanceId === blockedId)!,
      units,
      uMap
    );
    assert.equal(trOpts.length, 0, `${blockedId} must NOT be eligible for Devilfish`);
  }

  // 4. Embark Breachers #1 (with attached Fireblade) into Devilfish -> 11/12 slots used & Fireblade synced!
  units = applyUnitEmbarkChange(units, 'breachers-1', 'devilfish-1', uMap).units;
  assert.equal(units.find((u) => u.instanceId === 'breachers-1')!.embarkedInInstanceId, 'devilfish-1');
  assert.equal(units.find((u) => u.instanceId === 'fireblade-1')!.embarkedInInstanceId, 'devilfish-1');
  const dfLoad = getTransportLoadState(
    units.find((u) => u.instanceId === 'devilfish-1')!,
    units,
    uMap
  );
  assert.equal(dfLoad.usedSlots, 11);
  assert.equal(dfLoad.capacity, 12);

  // Breachers #2 (10 slots) sees Devilfish disabled with capacity error (needs 10, remaining 1)
  const b2TrOpts = getTransportOptionsForUnit(
    units.find((u) => u.instanceId === 'breachers-2')!,
    units,
    uMap
  );
  assert.equal(b2TrOpts.length, 1);
  assert.equal(b2TrOpts[0].canFit, false);
  assert.ok(b2TrOpts[0].disabledReason?.includes('需 10 格'));
  assert.ok(b2TrOpts[0].disabledReason?.includes('剩 1 格'));

  // 5. Deep Strike gating
  assert.equal(
    evaluateDeepStrikeEligibility(
      units.find((u) => u.instanceId === 'crisis-1')!,
      units,
      uMap,
      baseline,
      roster
    ).eligible,
    true
  );
  assert.equal(
    evaluateDeepStrikeEligibility(
      units.find((u) => u.instanceId === 'breachers-2')!,
      units,
      uMap,
      baseline,
      roster
    ).eligible,
    false
  );
  assert.equal(
    evaluateDeepStrikeEligibility(
      units.find((u) => u.instanceId === 'stealth-1')!,
      units,
      uMap,
      baseline,
      roster
    ).eligible,
    false
  );
  // Coldstar attached to Crisis -> both sync to Deep Strike!
  units = applyLeaderAttachmentChange(units, 'coldstar-1', 'crisis-1', uMap, baseline, roster).units;
  units = applyUnitDeploymentStatusChange(units, 'crisis-1', 'deep-strike', uMap, baseline, roster).units;
  assert.equal(units.find((u) => u.instanceId === 'crisis-1')!.deploymentStatus, 'deep-strike');
  assert.equal(units.find((u) => u.instanceId === 'coldstar-1')!.deploymentStatus, 'deep-strike');
});

test('Step 4 Custodes: Allarus Captain leaderTargets, Aleya + Knight-Centura (Support), Rhino excludes Custodes, Orion Dreadnought 6-slot & Deep Strike gating', () => {
  const baseline = getFactionConfig('adeptus-custodes').baseline;
  const uMap = unitMapFor(baseline);
  const roster = makeRoster('adeptus-custodes', ['cust-shield-host'], [
    { instanceId: 'sc-allarus-1', unitId: 'cust-shield-captain-allarus', modelCount: 1 },
    { instanceId: 'centura-1', unitId: 'cust-knight-centura', modelCount: 1 },
    { instanceId: 'centura-2', unitId: 'cust-knight-centura', modelCount: 1 },
    { instanceId: 'aleya-1', unitId: 'cust-leg-aleya', modelCount: 1 },
    { instanceId: 'guard-1', unitId: 'cust-custodian-guard', modelCount: 5 },
    { instanceId: 'allarus-1', unitId: 'cust-allarus', modelCount: 3 },
    { instanceId: 'venatari-1', unitId: 'cust-venatari-lances', modelCount: 3 },
    { instanceId: 'prosecutors-1', unitId: 'cust-prosecutors', modelCount: 5 },
    { instanceId: 'rhino-1', unitId: 'cust-anathema-rhino', modelCount: 1 },
    { instanceId: 'coronus-1', unitId: 'cust-coronus-grav-carrier', modelCount: 1 },
    { instanceId: 'orion-1', unitId: 'cust-orion-dropship', modelCount: 1 },
    { instanceId: 'achillus-1', unitId: 'cust-contemptor-achillus', modelCount: 1 },
    { instanceId: 'galatus-1', unitId: 'cust-contemptor-galatus', modelCount: 1 },
  ]);

  let units = buildLiveUnitsFromRoster(roster, baseline);

  // 1. Allarus Shield-Captain ONLY sees Allarus (not Guard, Prosecutors, Rhino, Coronus)
  const scAllarusOpts = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'sc-allarus-1')!,
    units,
    uMap
  );
  assert.deepEqual(
    scAllarusOpts.map((o) => o.bodyguard.instanceId),
    ['allarus-1']
  );

  // 2. Aleya (Leader) + Knight-Centura (Support) CAN co-attach to Prosecutors, but 2nd Knight-Centura CANNOT
  units = applyLeaderAttachmentChange(units, 'aleya-1', 'prosecutors-1', uMap, baseline, roster).units;
  const c1Opt = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'centura-1')!,
    units,
    uMap
  )[0];
  assert.equal(c1Opt.canAttach, true);
  units = applyLeaderAttachmentChange(units, 'centura-1', 'prosecutors-1', uMap, baseline, roster).units;
  const c2Opt = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'centura-2')!,
    units,
    uMap
  )[0];
  assert.equal(c2Opt.canAttach, false);

  // 3. Anathema Psykana Rhino ONLY accepts Anathema Psykana Infantry (NEVER Guard/Allarus)
  const guardTrIds = getTransportOptionsForUnit(
    units.find((u) => u.instanceId === 'guard-1')!,
    units,
    uMap
  ).map((o) => o.transport.instanceId);
  assert.equal(guardTrIds.includes('rhino-1'), false);
  assert.equal(guardTrIds.includes('coronus-1'), true);
  assert.equal(guardTrIds.includes('orion-1'), true);

  const allarusTrIds = getTransportOptionsForUnit(
    units.find((u) => u.instanceId === 'allarus-1')!,
    units,
    uMap
  ).map((o) => o.transport.instanceId);
  assert.equal(allarusTrIds.includes('rhino-1'), false);

  // Venatari (JUMP PACK) excluded from Coronus, Orion, AND Rhino
  assert.equal(
    getTransportOptionsForUnit(units.find((u) => u.instanceId === 'venatari-1')!, units, uMap).length,
    0
  );

  // Prosecutors (with Aleya + Knight-Centura = 7 slots) ONLY eligible for Anathema Rhino (not Coronus/Orion)
  const prosTrOpts = getTransportOptionsForUnit(
    units.find((u) => u.instanceId === 'prosecutors-1')!,
    units,
    uMap
  );
  assert.deepEqual(
    prosTrOpts.map((o) => o.transport.instanceId),
    ['rhino-1']
  );
  assert.equal(prosTrOpts[0].neededSlots, 7);

  // 4. Orion takes 1 Dreadnought (6 slots) + Guard (5 slots) = 11/12, blocks 2nd Dreadnought
  units = applyUnitEmbarkChange(units, 'achillus-1', 'orion-1', uMap).units;
  units = applyUnitEmbarkChange(units, 'guard-1', 'orion-1', uMap).units;
  const orionLoad = getTransportLoadState(units.find((u) => u.instanceId === 'orion-1')!, units, uMap);
  assert.equal(orionLoad.usedSlots, 11);
  const galatusOpts = getTransportOptionsForUnit(
    units.find((u) => u.instanceId === 'galatus-1')!,
    units,
    uMap
  );
  assert.equal(galatusOpts[0].canFit, false);

  // 5. Deep Strike gating: Allarus ✅, Prosecutors ❌, Rhino ❌
  assert.equal(
    evaluateDeepStrikeEligibility(
      units.find((u) => u.instanceId === 'allarus-1')!,
      units,
      uMap,
      baseline,
      roster
    ).eligible,
    true
  );
  assert.equal(
    evaluateDeepStrikeEligibility(
      units.find((u) => u.instanceId === 'prosecutors-1')!,
      units,
      uMap,
      baseline,
      roster
    ).eligible,
    false
  );
  assert.equal(
    evaluateDeepStrikeEligibility(
      units.find((u) => u.instanceId === 'rhino-1')!,
      units,
      uMap,
      baseline,
      roster
    ).eligible,
    false
  );
});

test('Step 4 Orks: Warboss Mega Armour leaderTargets, 1 Leader + 1 Support & 20-Boyz dual-leader, Trukk 12-cap blocks 20 Boyz & Jump Pack & Ghaz, Mega Armour 2-slot, and Tellyporta Boss Deep Strike', () => {
  const baseline = getFactionConfig('orks').baseline;
  const uMap = unitMapFor(baseline);
  const roster = makeRoster('orks', ['orks-bully-boyz'], [
    {
      instanceId: 'warboss-1',
      unitId: 'ork-warboss',
      modelCount: 1,
      enhancementId: 'enh-ork-tellyporta-boss',
    },
    { instanceId: 'wb-mega-1', unitId: 'ork-warboss-mega-armour', modelCount: 1 },
    { instanceId: 'bigmek-1', unitId: 'ork-big-mek', modelCount: 1 },
    { instanceId: 'painboy-1', unitId: 'ork-painboy', modelCount: 1 },
    { instanceId: 'ghaz-1', unitId: 'ork-ghazghkull-thraka', modelCount: 1 },
    { instanceId: 'boyz-20', unitId: 'ork-boyz', modelCount: 20 },
    { instanceId: 'boyz-10', unitId: 'ork-boyz', modelCount: 10 },
    { instanceId: 'meganobz-6', unitId: 'ork-meganobz', modelCount: 6 },
    { instanceId: 'stormboyz-1', unitId: 'ork-stormboyz', modelCount: 5 },
    { instanceId: 'trukk-1', unitId: 'ork-trukk', modelCount: 1 },
    { instanceId: 'battlewagon-1', unitId: 'ork-battlewagon', modelCount: 1 },
    { instanceId: 'hunta-rig-1', unitId: 'ork-hunta-rig', modelCount: 1 },
  ]);

  let units = buildLiveUnitsFromRoster(roster, baseline);

  // 1. Warboss in Mega Armour ONLY sees Meganobz
  const wbMegaOpts = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'wb-mega-1')!,
    units,
    uMap
  );
  assert.deepEqual(
    wbMegaOpts.map((o) => o.bodyguard.instanceId),
    ['meganobz-6']
  );

  // 2. 10-man Boyz: Warboss + Painboy (Support) allowed, Big Mek (2nd regular Leader) blocked on 10-man, ALLOWED on 20-man!
  units = applyLeaderAttachmentChange(units, 'warboss-1', 'boyz-10', uMap, baseline, roster).units;
  const painboy10Opt = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'painboy-1')!,
    units,
    uMap
  ).find((o) => o.bodyguard.instanceId === 'boyz-10')!;
  assert.equal(painboy10Opt.canAttach, true);
  const bigMek10Opt = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'bigmek-1')!,
    units,
    uMap
  ).find((o) => o.bodyguard.instanceId === 'boyz-10')!;
  assert.equal(bigMek10Opt.canAttach, false);

  // Move Warboss to 20-man Boyz -> Big Mek CAN co-attach (20-man Boyz dual-leader rule with Warboss!)
  units = applyLeaderAttachmentChange(units, 'warboss-1', 'boyz-20', uMap, baseline, roster).units;
  const bigMek20Opt = getEligibleBodyguardOptions(
    units.find((u) => u.instanceId === 'bigmek-1')!,
    units,
    uMap
  ).find((o) => o.bodyguard.instanceId === 'boyz-20')!;
  assert.equal(bigMek20Opt.canAttach, true);

  // 3. Trukk (12 cap) blocks 20-man Boyz (needs 21 with Warboss > 12), blocks Stormboyz (JUMP PACK), blocks Ghazghkull
  const boyz20TrOpts = getTransportOptionsForUnit(
    units.find((u) => u.instanceId === 'boyz-20')!,
    units,
    uMap
  );
  // Hunta Rig excluded (requires BEAST SNAGGA), Trukk disabled (capacity), Battlewagon fits (21/22)!
  assert.equal(boyz20TrOpts.some((o) => o.transport.instanceId === 'hunta-rig-1'), false);
  const b20Trukk = boyz20TrOpts.find((o) => o.transport.instanceId === 'trukk-1')!;
  assert.equal(b20Trukk.canFit, false);
  assert.ok(b20Trukk.disabledReason?.includes('容量不足'));
  const b20Bw = boyz20TrOpts.find((o) => o.transport.instanceId === 'battlewagon-1')!;
  assert.equal(b20Bw.canFit, true);
  assert.equal(b20Bw.neededSlots, 21);

  // Stormboyz (JUMP PACK) excluded from Trukk, eligible for Battlewagon (5*2 = 10 slots)
  const stormTrOpts = getTransportOptionsForUnit(
    units.find((u) => u.instanceId === 'stormboyz-1')!,
    units,
    uMap
  );
  assert.deepEqual(
    stormTrOpts.map((o) => o.transport.instanceId),
    ['battlewagon-1']
  );
  assert.equal(stormTrOpts[0].neededSlots, 10);

  // Ghazghkull excluded from Trukk, takes 4 slots in Battlewagon
  const ghazTrOpts = getTransportOptionsForUnit(
    units.find((u) => u.instanceId === 'ghaz-1')!,
    units,
    uMap
  );
  assert.deepEqual(
    ghazTrOpts.map((o) => o.transport.instanceId),
    ['battlewagon-1']
  );
  assert.equal(ghazTrOpts[0].neededSlots, 4);

  // 6 Meganobz (12 slots) fits Trukk alone, but attaching Warboss in Mega Armour (+2 = 14 slots) auto-disembarks & blocks Trukk!
  units = applyUnitEmbarkChange(units, 'meganobz-6', 'trukk-1', uMap).units;
  assert.equal(units.find((u) => u.instanceId === 'meganobz-6')!.embarkedInInstanceId, 'trukk-1');
  const attachRes = applyLeaderAttachmentChange(
    units,
    'wb-mega-1',
    'meganobz-6',
    uMap,
    baseline,
    roster
  );
  units = attachRes.units;
  assert.equal(units.find((u) => u.instanceId === 'meganobz-6')!.embarkedInInstanceId, undefined);
  assert.ok(attachRes.noticeZh?.includes('容量不足'));

  // 4. Deep Strike gating: Boyz without Tellyporta Boss ❌, Boyz WITH Warboss (Tellyporta Boss) ✅, Stormboyz ✅!
  assert.equal(
    evaluateDeepStrikeEligibility(
      units.find((u) => u.instanceId === 'boyz-10')!,
      units,
      uMap,
      baseline,
      roster
    ).eligible,
    false
  );
  assert.equal(
    evaluateDeepStrikeEligibility(
      units.find((u) => u.instanceId === 'boyz-20')!,
      units,
      uMap,
      baseline,
      roster
    ).eligible,
    true
  );
  assert.equal(
    evaluateDeepStrikeEligibility(
      units.find((u) => u.instanceId === 'stormboyz-1')!,
      units,
      uMap,
      baseline,
      roster
    ).eligible,
    true
  );

  // Put Boyz-20 into Deep Strike (via Tellyporta Boss), then detach Warboss -> Boyz-20 auto-resets to 'board'!
  units = applyUnitDeploymentStatusChange(units, 'boyz-20', 'deep-strike', uMap, baseline, roster).units;
  assert.equal(units.find((u) => u.instanceId === 'boyz-20')!.deploymentStatus, 'deep-strike');
  assert.equal(units.find((u) => u.instanceId === 'warboss-1')!.deploymentStatus, 'deep-strike');
  const detachRes = applyLeaderAttachmentChange(units, 'warboss-1', undefined, uMap, baseline, roster);
  units = detachRes.units;
  assert.equal(units.find((u) => u.instanceId === 'boyz-20')!.deploymentStatus, 'board');
  assert.ok(detachRes.noticeZh?.includes('不再具備深打'));
});
