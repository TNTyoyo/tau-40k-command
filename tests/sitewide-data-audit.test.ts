import assert from 'node:assert/strict';
import test from 'node:test';
import { runSitewideFactionAudit } from '../scripts/audit-factions.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import {
  getFavouredKatahForDetachments,
  isKatahEligibleUnit,
} from '../src/factions/custodes/katah-engine.ts';
import type { ArmyRoster, BattleUnitState } from '../src/types/schema.ts';

const custodesConfig = getFactionConfig('adeptus-custodes');
const custodes = custodesConfig.baseline;
const orksConfig = getFactionConfig('orks');
const orks = orksConfig.baseline;

test('Site-Wide Audit #1: Zero errors across all 4 factions (T\u0027au 43+19, Custodes 29+7, Orks 55+0, Space Marines 87+0)', () => {
  const report = runSitewideFactionAudit();
  assert.equal(
    report.totalErrors,
    0,
    `Expected 0 audit errors, got ${report.totalErrors}:\n${report.findings
      .map((f) => `[${f.factionId}] (${f.category}) ${f.message}`)
      .join('\n')}`
  );

  const byId = new Map(report.factions.map((f) => [f.factionId, f]));

  const tauSum = byId.get('tau')!;
  assert.equal(tauSum.nonLegendsUnits, 43);
  assert.equal(tauSum.legendsUnits, 19);
  assert.equal(tauSum.totalUnits, 62);
  assert.equal(tauSum.detachments, 7);
  assert.equal(tauSum.defaultRosterErrors, 0);
  assert.equal(tauSum.starter1000Errors, 0);

  const custSum = byId.get('adeptus-custodes')!;
  assert.equal(custSum.nonLegendsUnits, 29);
  assert.equal(custSum.legendsUnits, 7);
  assert.equal(custSum.totalUnits, 36);
  assert.equal(custSum.detachments, 13);
  assert.equal(custSum.defaultRosterErrors, 0);
  assert.equal(custSum.starter1000Errors, 0);

  const orksSum = byId.get('orks')!;
  assert.equal(orksSum.nonLegendsUnits, 55);
  assert.equal(orksSum.legendsUnits, 0);
  assert.equal(orksSum.totalUnits, 55);
  assert.equal(orksSum.detachments, 15);
  assert.equal(orksSum.defaultRosterErrors, 0);
  assert.equal(orksSum.starter1000Errors, 0);

  const smSum = byId.get('space-marines')!;
  assert.equal(smSum.nonLegendsUnits, 87);
  assert.equal(smSum.legendsUnits, 0);
  assert.equal(smSum.totalUnits, 87);
  assert.equal(smSum.detachments, 15);
  assert.equal(smSum.defaultRosterErrors, 0);
  assert.equal(smSum.starter1000Errors, 0);

  const baSum = byId.get('blood-angels')!;
  assert.equal(baSum.nonLegendsUnits, 83);
  assert.equal(baSum.legendsUnits, 0);
  assert.equal(baSum.totalUnits, 83);
  assert.equal(baSum.detachments, 18);
  assert.equal(baSum.defaultRosterErrors, 0);
  assert.equal(baSum.starter1000Errors, 0);

  const daSum = byId.get('dark-angels')!;
  assert.equal(daSum.nonLegendsUnits, 85);
  assert.equal(daSum.legendsUnits, 0);
  assert.equal(daSum.totalUnits, 85);
  assert.equal(daSum.detachments, 18);
  assert.equal(daSum.defaultRosterErrors, 0);
  assert.equal(daSum.starter1000Errors, 0);

  const swSum = byId.get('space-wolves')!;
  assert.equal(swSum.nonLegendsUnits, 88);
  assert.equal(swSum.legendsUnits, 0);
  assert.equal(swSum.totalUnits, 88);
  assert.equal(swSum.detachments, 18);
  assert.equal(swSum.defaultRosterErrors, 0);
  assert.equal(swSum.starter1000Errors, 0);

  const btSum = byId.get('black-templars')!;
  assert.equal(btSum.nonLegendsUnits, 75);
  assert.equal(btSum.legendsUnits, 0);
  assert.equal(btSum.totalUnits, 75);
  assert.equal(btSum.detachments, 18);
  assert.equal(btSum.defaultRosterErrors, 0);
  assert.equal(btSum.starter1000Errors, 0);

  const dwSum = byId.get('deathwatch')!;
  assert.equal(dwSum.nonLegendsUnits, 76);
  assert.equal(dwSum.legendsUnits, 0);
  assert.equal(dwSum.totalUnits, 76);
  assert.equal(dwSum.detachments, 16);
  assert.equal(dwSum.defaultRosterErrors, 0);
  assert.equal(dwSum.starter1000Errors, 0);

  const gkSum = byId.get('grey-knights')!;
  assert.equal(gkSum.nonLegendsUnits, 26);
  assert.equal(gkSum.legendsUnits, 0);
  assert.equal(gkSum.totalUnits, 26);
  assert.equal(gkSum.detachments, 9);
  assert.equal(gkSum.defaultRosterErrors, 0);
  assert.equal(gkSum.starter1000Errors, 0);

  const csmSum = byId.get('chaos-space-marines')!;
  assert.equal(csmSum.nonLegendsUnits, 54);
  assert.equal(csmSum.legendsUnits, 0);
  assert.equal(csmSum.totalUnits, 54);
  assert.equal(csmSum.detachments, 17);
  assert.equal(csmSum.defaultRosterErrors, 0);
  assert.equal(csmSum.starter1000Errors, 0);

  const dgSum = byId.get('death-guard')!;
  assert.equal(dgSum.nonLegendsUnits, 30);
  assert.equal(dgSum.legendsUnits, 0);
  assert.equal(dgSum.totalUnits, 30);
  assert.equal(dgSum.detachments, 9);
  assert.equal(dgSum.defaultRosterErrors, 0);
  assert.equal(dgSum.starter1000Errors, 0);
});

test('Site-Wide Audit #2: Orks Warboss, Meganobz & Boyz wargear options sync accurately with zero empty tables or ×10/×20 anomalies', () => {
  const unitById = new Map(orks.units.map((u) => [u.id, u]));

  // 1. Warboss: default Kustom Shoota + Kustom Choppa; swap melee -> Power Klaw
  const wbDs = unitById.get('ork-warboss')!;
  const wbDefault = createDefaultRosterUnit(wbDs);
  const wbDefLoadout = resolveUnitLoadout(wbDs, wbDefault, 'orks');
  assert.deepEqual(
    wbDefLoadout.rangedWeapons.map((w) => [w.weapon.id, w.equippedCount]),
    [['wb-kshoota', 1]]
  );
  assert.deepEqual(
    wbDefLoadout.meleeWeapons.map((w) => [w.weapon.id, w.equippedCount]),
    [['wb-kchoppa', 1]]
  );

  const wbKlaw = {
    ...wbDefault,
    unitWideChoices: {
      ...wbDefault.unitWideChoices,
      'ork-warboss-opt1': 'ork-warboss-opt1-1',
    },
  };
  const wbKlawLoadout = resolveUnitLoadout(wbDs, wbKlaw, 'orks');
  assert.deepEqual(
    wbKlawLoadout.meleeWeapons.map((w) => [w.weapon.id, w.equippedCount]),
    [['wb-pklaw', 1]]
  );

  // 2. Meganobz (6m): default Kustom Shoota x6 + Power Klaw x6; swap all -> Twin Killsaws (+30 pts)
  const mnDs = unitById.get('ork-meganobz')!;
  const mnBase = createDefaultRosterUnit(mnDs);
  const mn6 = {
    ...mnBase,
    modelCount: 6,
    modelSelections: Array.from({ length: 6 }, (_, i) => ({
      modelIndex: i + 1,
      label: `模型 #${i + 1}`,
      choices: { ...(mnBase.modelSelections[0]?.choices ?? {}) },
    })),
  };
  const mnDefLoadout = resolveUnitLoadout(mnDs, mn6, 'orks');
  assert.deepEqual(
    mnDefLoadout.rangedWeapons.map((w) => [w.weapon.id, w.equippedCount]),
    [
      ['mnobz-kshoota', 6],
      ['ork-meganobz-kustom-shoota-point-blank', 6],
    ]
  );
  assert.deepEqual(
    mnDefLoadout.meleeWeapons.map((w) => [w.weapon.id, w.equippedCount]),
    [['mnobz-pklaw', 6]]
  );

  const mnSaws = {
    ...mn6,
    modelSelections: mn6.modelSelections.map((m) => ({
      ...m,
      choices: { ...m.choices, 'ork-meganobz-opt3': 'ork-meganobz-opt3-1' },
    })),
  };
  const mnSawsLoadout = resolveUnitLoadout(mnDs, mnSaws, 'orks');
  assert.equal(mnSawsLoadout.rangedWeapons.length, 0);
  assert.deepEqual(
    mnSawsLoadout.meleeWeapons.map((w) => [w.weapon.id, w.equippedCount]),
    [['mnobz-tksaw', 6]]
  );
  assert.equal(mnSawsLoadout.wargearPoints, 30);

  // 3. Boyz (10m & 20m): Boss Nob Kustom Choppa x1 (never x10/x20); heavy weapons capped 1 per 10 models
  const boyzDs = unitById.get('ork-boyz')!;
  const boyz10 = createDefaultRosterUnit(boyzDs);
  const b10Def = resolveUnitLoadout(boyzDs, boyz10, 'orks');
  assert.deepEqual(
    b10Def.rangedWeapons.map((w) => [w.weapon.id, w.equippedCount]),
    [
      ['ork-boyz-kombi-skorcha-shoota', 1],
      ['ork-boyz-kombi-skorcha-skorcha', 1],
      ['boyz-shoota', 9],
      ['boyz-slugga', 9],
    ]
  );
  assert.deepEqual(
    b10Def.meleeWeapons.map((w) => [w.weapon.id, w.equippedCount]),
    [
      ['ork-boyz-kustom-choppa', 1],
      ['boyz-choppa', 9],
    ]
  );

  // Equip 1 Rokkit Launcha on trooper #2 in 10m squad -> Rokkit (Blasta+Busta) x1, Slugga x9, Choppa x8, Power Klaw x1
  const boyz10Rokkit = {
    ...boyz10,
    modelSelections: boyz10.modelSelections.map((m, idx) =>
      idx === 1 ? { ...m, choices: { ...m.choices, 'ork-boyz-opt5': 'ork-boyz-opt5-1' } } : m
    ),
  };
  const b10Rok = resolveUnitLoadout(boyzDs, boyz10Rokkit, 'orks');
  assert.equal(b10Rok.issues.length, 0);
  assert.equal(
    b10Rok.rangedWeapons.find((w) => w.weapon.id === 'boyz-rokkit-blasta')?.equippedCount,
    1
  );
  assert.equal(
    b10Rok.rangedWeapons.find((w) => w.weapon.id === 'boyz-rokkit-busta')?.equippedCount,
    1
  );
  assert.equal(b10Rok.rangedWeapons.find((w) => w.weapon.id === 'boyz-shoota')?.equippedCount, 8);
  assert.equal(b10Rok.rangedWeapons.find((w) => w.weapon.id === 'boyz-slugga')?.equippedCount, 9);

  // Equipping 2 Rokkits in a 10m squad must trigger WARGEAR_CHOICE_LIMIT
  const boyz10TwoRokkits = {
    ...boyz10,
    modelSelections: boyz10.modelSelections.map((m, idx) =>
      idx === 1 || idx === 2
        ? { ...m, choices: { ...m.choices, 'ork-boyz-opt5': 'ork-boyz-opt5-1' } }
        : m
    ),
  };
  const b10Bad = resolveUnitLoadout(boyzDs, boyz10TwoRokkits, 'orks');
  assert.ok(b10Bad.issues.some((i) => i.code === 'WARGEAR_CHOICE_LIMIT'));
});

test('Site-Wide Audit #3: Custodes 13 detachments (6 Shield Host + 7 specialist), 29+7 Legends separation, Leader targets & Walker Ka\u0027tah rules', () => {
  const shieldHostIds = custodes.detachments
    .filter((d) => d.exclusiveTag === 'Shield Host')
    .map((d) => d.id)
    .sort();
  assert.deepEqual(shieldHostIds, [
    'cust-aquilan-shield',
    'cust-dread-host',
    'cust-emissaries-imperatus',
    'cust-emperors-chosen',
    'cust-shadowkeepers',
    'cust-solar-watch',
  ]);

  const nonExclusiveDets = custodes.detachments.filter((d) => !d.exclusiveTag);
  assert.equal(nonExclusiveDets.length, 7);

  // Favoured Ka'tahs for the 2 newly added Shield Hosts
  assert.equal(getFavouredKatahForDetachments(['cust-shadowkeepers'])[0]?.stanceId, 'kaptaris');
  assert.equal(getFavouredKatahForDetachments(['cust-solar-watch'])[0]?.stanceId, 'calistus');

  // Strict Legends separation
  const legends = custodes.units.filter((u) => u.isLegends);
  const nonLegends = custodes.units.filter((u) => !u.isLegends);
  assert.equal(nonLegends.length, 29);
  assert.equal(legends.length, 7);
  for (const lu of legends) {
    assert.ok(lu.keywords.includes('LEGENDS'), `Legends unit ${lu.id} must carry LEGENDS keyword`);
  }

  // All 8 Characters have valid non-empty leaderTargets
  const chars = custodes.units.filter((u) => u.keywords.includes('CHARACTER'));
  assert.equal(chars.length, 8);
  const validIds = new Set(custodes.units.map((u) => u.id));
  for (const ch of chars) {
    assert.ok(
      ch.leaderTargets && ch.leaderTargets.length > 0,
      `Custodes Character ${ch.id} must define leaderTargets`
    );
    for (const tid of ch.leaderTargets) {
      assert.ok(validIds.has(tid), `Invalid leaderTarget ${tid} on ${ch.id}`);
    }
  }

  // Null Maiden Vigil grants BATTLELINE to Prosecutor Squad (4 copies legal at Strike Force)
  const unitById = new Map(custodes.units.map((u) => [u.id, u]));
  const kc = createDefaultRosterUnit(unitById.get('cust-knight-centura')!);
  kc.isWarlord = true;
  const fourProsecutors = [1, 2, 3, 4].map((i) => {
    const p = createDefaultRosterUnit(unitById.get('cust-prosecutors')!);
    p.instanceId = `pros-${i}`;
    return p;
  });
  const nmvRoster: ArmyRoster = {
    id: 'test-nmv-battleline',
    name: 'Null Maiden Vigil Battleline',
    factionId: 'adeptus-custodes',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['cust-null-maiden-vigil'],
    units: [kc, ...fourProsecutors],
    updatedAt: '',
  };
  const nmvEval = evaluateRoster(nmvRoster, custodes);
  assert.equal(nmvEval.isValid, true, JSON.stringify(nmvEval.issues));

  // Without Null Maiden Vigil, 4 Prosecutors exceed 3-copy limit
  const noNmvEval = evaluateRoster(
    { ...nmvRoster, selectedDetachmentIds: ['cust-guardians-of-the-throne'] },
    custodes
  );
  assert.ok(noNmvEval.issues.some((i) => i.code === 'UNIT_COPY_EXCEEDED'));

  // Martial Ka'tah eligibility: Walkers eligible, Grav-Tanks & Aircraft NOT eligible
  const makeLive = (unitId: string): BattleUnitState => ({
    instanceId: `live-${unitId}`,
    unitId,
    name: unitId,
    modelCount: 1,
    maxWoundsPerModel: 10,
    totalWoundsRemaining: 10,
    modelsAlive: 1,
    isDestroyed: false,
    isBattleShocked: false,
    hasMoved: false,
    hasShot: false,
    hasCharged: false,
    hasFought: false,
  });

  assert.equal(
    isKatahEligibleUnit(makeLive('cust-contemptor-achillus'), unitById.get('cust-contemptor-achillus')),
    true
  );
  assert.equal(
    isKatahEligibleUnit(makeLive('cust-telemon'), unitById.get('cust-telemon')),
    true
  );
  assert.equal(
    isKatahEligibleUnit(makeLive('cust-caladius-grav-tank'), unitById.get('cust-caladius-grav-tank')),
    false
  );
  assert.equal(
    isKatahEligibleUnit(makeLive('cust-ares-gunship'), unitById.get('cust-ares-gunship')),
    false
  );
});

test('Site-Wide Audit #4: Orks 15 detachments have zero Unique Tags and populated 11e rules (no TODO placeholders)', () => {
  assert.equal(orks.detachments.length, 15);
  for (const det of orks.detachments) {
    assert.equal(det.exclusiveTag, undefined, `${det.id} must not have an exclusiveTag`);
    assert.ok(
      det.ruleText && !det.ruleText.includes('TODO'),
      `${det.id} ruleText must not contain TODO`
    );
    assert.ok(
      !det.ruleTextZh || !det.ruleTextZh.includes('TODO'),
      `${det.id} ruleTextZh must not contain TODO`
    );
  }
});
