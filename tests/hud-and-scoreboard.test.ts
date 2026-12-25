import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateScoreTotals,
  createBattleFromRoster,
  getMeleeSpecialistUnits,
} from '../src/core/battle-engine.ts';
import { CORE_RULES, createDefaultRosterUnit } from '../src/core/builder-engine.ts';
import { getFactionById } from '../src/core/faction-registry.ts';
import {
  getSecondaryObjectiveMeta,
  getTargetPresetsForOpponent,
  OPPONENT_FACTION_GROUPS,
} from '../src/data/battle-presets.ts';
import glossaryRaw from '../src/data/glossary.json' with { type: 'json' };
import type { ArmyRoster, GlossaryEntry } from '../src/types/schema.ts';

const tau = getFactionById('tau');
const glossary = glossaryRaw as unknown as GlossaryEntry[];

test('HUD Setup: Opponent faction groups link cleanly to signature FTGG target presets', () => {
  assert.equal(OPPONENT_FACTION_GROUPS.length, 3); // Imperium, Chaos, Xenos
  const orksPresets = getTargetPresetsForOpponent('歐克蠻人 (Orks)');
  assert.equal(orksPresets[0].id, 'ork-boyz');

  const custodesPresets = getTargetPresetsForOpponent('帝國禁軍 (Adeptus Custodes)');
  assert.equal(custodesPresets[0].id, 'custodes-guard');

  const customPresets = getTargetPresetsForOpponent('朋友自創軍團');
  assert.equal(customPresets[0].id, 'marine-infantry');
});

test('HUD Charge Smart-Skip: Detects melee specialists (Farsight / Kroot) vs pure shooting T\u0027au roster', () => {
  const coldstar = tau.units.find((u) => u.id === 'tau-coldstar')!;
  const breachers = tau.units.find((u) => u.id === 'tau-breachers')!;
  const farsight = tau.units.find((u) => u.id === 'tau-farsight')!;
  const kroot = tau.units.find((u) => u.id === 'tau-kroot-carnivores')!;

  const shootingRoster: ArmyRoster = {
    id: 'r-shoot',
    name: 'Pure Shooting',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-kauyon'],
    units: [
      { ...createDefaultRosterUnit(coldstar), isWarlord: true },
      createDefaultRosterUnit(breachers),
    ],
    updatedAt: '2026-11-29T00:00:00Z',
  };
  const bShoot = createBattleFromRoster(shootingRoster, tau);
  assert.equal(getMeleeSpecialistUnits(bShoot, tau).length, 0);

  const meleeRoster: ArmyRoster = {
    ...shootingRoster,
    units: [
      ...shootingRoster.units,
      createDefaultRosterUnit(farsight),
      createDefaultRosterUnit(kroot),
    ],
  };
  const bMelee = createBattleFromRoster(meleeRoster, tau);
  const specs = getMeleeSpecialistUnits(bMelee, tau);
  assert.equal(specs.length, 2);
});

test('Scoreboard Guardrails: Detects Primary (>45 CA 2026-27 / >50 legacy) and Secondary (>45 CA 2026-27 / >40 legacy) cap overflow and provides metadata for all secondary cards', () => {
  const coldstar = tau.units.find((u) => u.id === 'tau-coldstar')!;
  const battle = createBattleFromRoster(
    {
      id: 'r-score',
      name: 'Score Cap Test',
      factionId: 'tau',
      battleSize: 'strike-force',
      selectedDetachmentIds: ['tau-kauyon'],
      units: [{ ...createDefaultRosterUnit(coldstar), isWarlord: true }],
      updatedAt: '2026-11-29T00:00:00Z',
    },
    tau
  );

  // Rounds 2..5 score 15 primary each = 60 raw (>45), rounds 1..5 score 10 secondary each = 50 raw (>45)
  battle.roundScores = [
    { round: 1, myPrimary: 0, mySecondary: 10, oppPrimary: 0, oppSecondary: 5 },
    { round: 2, myPrimary: 15, mySecondary: 10, oppPrimary: 10, oppSecondary: 5 },
    { round: 3, myPrimary: 15, mySecondary: 10, oppPrimary: 10, oppSecondary: 5 },
    { round: 4, myPrimary: 15, mySecondary: 10, oppPrimary: 10, oppSecondary: 5 },
    { round: 5, myPrimary: 15, mySecondary: 10, oppPrimary: 10, oppSecondary: 5 },
  ];

  // Default 11E CA 2026-27 caps: 45 / 45
  const totals = calculateScoreTotals(battle);
  assert.equal(totals.myPrimary, 45);
  assert.equal(totals.myPrimaryRaw, 60);
  assert.equal(totals.myPrimaryOverflow, true);
  assert.equal(totals.mySecondary, 45);
  assert.equal(totals.mySecondaryRaw, 50);
  assert.equal(totals.mySecondaryOverflow, true);
  assert.equal(totals.oppPrimaryOverflow, false);

  // Legacy fallback caps when missionSetup is explicitly undefined: 50 / 40
  const legacyTotals = calculateScoreTotals({ ...battle, missionSetup: undefined });
  assert.equal(legacyTotals.myPrimary, 50);
  assert.equal(legacyTotals.mySecondary, 40);
  assert.equal(legacyTotals.myPrimaryOverflow, true);
  assert.equal(legacyTotals.mySecondaryOverflow, true);

  for (const secName of CORE_RULES.secondaryDeck) {
    const meta = getSecondaryObjectiveMeta(secName);
    assert.ok(meta, `Not in the catalog: ${secName}`);
    assert.ok(meta.conditionZh.length > 5, `Missing conditionZh for ${secName}`);
    assert.ok(meta.myTurnVp.length + meta.oppTurnVp.length > 0, `Missing VP for ${secName}`);
  }
});

test('Glossary FTGG typo check: uses 為了上上善道 / FTGG with zero 為了上善道 typo', () => {
  const ftgg = glossary.find((e) => e.id === 'ftgg');
  assert.ok(ftgg);
  assert.equal(ftgg.terms[0], '為了上上善道');
  assert.equal(ftgg.terms[1], 'FTGG');
  const rawStr = JSON.stringify(glossary);
  assert.equal(rawStr.includes('為了上善道'), false);
});
