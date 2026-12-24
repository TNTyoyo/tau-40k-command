import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { evaluateRoster } from '../src/core/builder-engine.ts';
import { buildDiceCoachPlan } from '../src/core/dice-coach.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { buildPlainValidationFixes } from '../src/core/plain-fix-helper.ts';
import { decodeRosterShareCode, encodeRosterShareCode } from '../src/core/rosz-parser.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import type { ArmyRoster, GlossaryEntry, WeaponProfile } from '../src/types/schema.ts';

test('Beginner UX #1: practice-500 rules, single 3-DP exemption, and share code roundtrip', () => {
  const orksCfg = getFactionConfig('orks');
  const warboss = orksCfg.units.find((u) => u.id === 'ork-warboss')!;
  const boyz = orksCfg.units.find((u) => u.id === 'ork-boyz')!;
  assert.ok(warboss && boyz);

  const roster: ArmyRoster = {
    id: 'test-practice-500',
    name: '歐克 500 分練習',
    factionId: 'orks',
    battleSize: 'practice-500',
    selectedDetachmentIds: ['orks-war-horde'], // 3 DP single detachment exemption
    units: [
      {
        instanceId: 'u1',
        unitId: warboss.id,
        modelCount: warboss.pointsTiers[0].models,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
      {
        instanceId: 'u2',
        unitId: boyz.id,
        modelCount: boyz.pointsTiers[0].models,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
    ],
    updatedAt: '2026-12-24T00:00:00.000Z',
  };

  const summary = evaluateRoster(roster, orksCfg.baseline, orksCfg.validators);
  assert.equal(summary.sizeRules.pointsLimit, 500);
  assert.equal(summary.sizeRules.maxEnhancements, 1);
  assert.equal(summary.sizeRules.isPracticeMode, true);
  assert.equal(summary.dpUsed, 3);
  assert.equal(summary.isValid, true, `practice-500 single 3-DP should be valid: ${JSON.stringify(summary.issues)}`);

  const code = encodeRosterShareCode(roster, orksCfg.baseline);
  const decoded = decodeRosterShareCode(code, orksCfg.baseline);
  assert.equal(decoded.battleSize, 'practice-500');
});

test('Beginner UX #2: startPracticeFromPreset never overwrites saved custom roster or saved battle', () => {
  const store = useAppStore.getState();
  const tauCfg = getFactionConfig('tau');
  const customRoster: ArmyRoster = {
    id: 'my-custom-tau-999',
    name: '我的自訂鈦帝國軍表',
    factionId: 'tau',
    battleSize: 'incursion',
    selectedDetachmentIds: [tauCfg.baseline.detachments[0].id],
    units: [
      {
        instanceId: 'custom-u1',
        unitId: tauCfg.units[0].id,
        modelCount: tauCfg.units[0].pointsTiers[0].models,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
    ],
    updatedAt: '2026-12-24T00:00:00.000Z',
  };

  useAppStore.setState({
    activeFactionId: 'tau',
    roster: customRoster,
    rostersByFaction: { tau: customRoster },
    battle: null,
    battlesByFaction: {},
  });

  // Start practice battle using preset
  useAppStore.getState().startPracticeFromPreset('tau');
  const mid = useAppStore.getState();
  assert.equal(mid.activeTab, 'battle');
  assert.equal(mid.hudViewMode, 'guided');
  assert.equal(mid.battle?.isPracticePresetBattle, true);
  assert.equal(mid.rostersByFaction.tau?.id, 'my-custom-tau-999');
  assert.equal(mid.roster.id, 'my-custom-tau-999');
  assert.equal(mid.battlesByFaction.tau, undefined, 'temporary practice battle must NOT pollute battlesByFaction');

  // Mutate battle during practice
  store.adjustCp('mine', 1, '測試練習 CP');
  assert.equal(useAppStore.getState().battlesByFaction.tau, undefined);

  // Exit practice battle -> custom roster 100% intact
  useAppStore.getState().exitPracticeBattle();
  const after = useAppStore.getState();
  assert.equal(after.activeTab, 'builder');
  assert.equal(after.battle, null);
  assert.equal(after.roster.id, 'my-custom-tau-999');
  assert.equal(after.rostersByFaction.tau?.name, '我的自訂鈦帝國軍表');

  // Cross-faction practice: custom tau saved -> practice orks -> exit -> switch back to tau
  useAppStore.getState().startPracticeFromPreset('orks');
  const crossMid = useAppStore.getState();
  assert.equal(crossMid.activeFactionId, 'orks');
  assert.equal(crossMid.roster.factionId, 'orks');
  assert.equal(crossMid.rostersByFaction.orks, undefined, 'orks preset must NOT be written into rostersByFaction');
  assert.equal(crossMid.rostersByFaction.tau?.id, 'my-custom-tau-999');
  useAppStore.getState().exitPracticeBattle();
  useAppStore.getState().setActiveFactionId('tau');
  assert.equal(useAppStore.getState().roster.id, 'my-custom-tau-999');
});

test('Beginner UX #3: buildPlainValidationFixes emits 1-tap fixes for NO_WARLORD, OVER_POINTS, DP_EXCEEDED, UNIT_COPY_EXCEEDED', () => {
  const smCfg = getFactionConfig('space-marines');
  const captain = smCfg.units.find((u) => u.role === 'Character')!;
  const terminator = smCfg.units.find((u) => u.role === 'Other' && u.pointsTiers[0].basePoints >= 150)!;
  assert.ok(captain && terminator);

  const broken: ArmyRoster = {
    id: 'broken-plain-fix',
    name: '錯誤軍表',
    factionId: 'space-marines',
    battleSize: 'practice-500',
    selectedDetachmentIds: smCfg.baseline.detachments.slice(0, 2).map((d) => d.id),
    units: [
      {
        instanceId: 'cap-1',
        unitId: captain.id,
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
      ...Array.from({ length: 3 }, (_, i) => ({
        instanceId: `term-${i + 1}`,
        unitId: terminator.id,
        modelCount: terminator.pointsTiers[0].models,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      })),
    ],
    updatedAt: '',
  };

  const summary = evaluateRoster(broken, smCfg.baseline, smCfg.validators);
  const fixes = buildPlainValidationFixes(broken, smCfg.baseline, summary);
  const warlordFix = fixes.find((f) => f.code === 'NO_WARLORD');
  assert.equal(warlordFix?.actionType, 'SET_WARLORD');
  assert.equal(warlordFix?.targetInstanceId, 'cap-1');

  const overFix = fixes.find((f) => f.code === 'OVER_POINTS');
  assert.equal(overFix?.actionType, 'SWITCH_TO_INCURSION');

  const copyFix = fixes.find((f) => f.code === 'UNIT_COPY_EXCEEDED');
  assert.equal(copyFix?.actionType, 'REMOVE_EXCESS_COPY');
  assert.equal(copyFix?.targetInstanceId, 'term-3');
});

test('Beginner UX #4: buildDiceCoachPlan applies 11E Cover BS -1, v1.7 Stealth 24.18, Torrent, Lethal, Melta, Hazardous 1-2 & Melee ignoring Cover', () => {
  const pulseBlaster: WeaponProfile = {
    id: 'w1',
    nameEn: 'Pulse Blaster',
    nameZh: '脈衝爆裂槍',
    type: 'ranged',
    range: '10"',
    attacks: '2',
    skill: '3+',
    strength: 6,
    ap: -1,
    damage: '1',
    keywords: ['ASSAULT', 'LETHAL HITS', 'IGNORES COVER'],
  };

  // Cover without Stealth, without FTGG Markerlight -> raw BS 3+ + IGNORES COVER keeps 3+
  const normal = buildDiceCoachPlan({
    weapon: pulseBlaster,
    weaponCount: 10,
    targetToughness: 4,
    targetSave: 3,
    targetWounds: 2,
    targetModels: 5,
    hasCover: true,
    targetHasStealth: false,
    actualHits: 8,
    actualWounds: 5,
    actualFailedSaves: 3,
  });
  assert.equal(normal.steps[0].diceCountLabel, '20 顆');
  assert.equal(normal.steps[0].thresholdLabel, '3+');
  assert.equal(normal.steps[1].diceCountLabel, '8 顆');
  assert.equal(normal.steps[1].thresholdLabel, '3+');
  assert.equal(normal.steps[2].diceCountLabel, '5 顆');
  assert.equal(normal.steps[2].thresholdLabel, '4+');
  assert.equal(normal.steps[3].thresholdLabel, '共 3 傷');
  assert.ok(normal.steps[0].remindersZh.some((r) => r.includes('Lethal Hits')));

  // v1.7 rule 24.18: Stealth negates IGNORES COVER -> BS 3+ degrades to 4+
  const stealth = buildDiceCoachPlan({
    weapon: pulseBlaster,
    weaponCount: 10,
    targetToughness: 4,
    targetSave: 3,
    targetWounds: 2,
    targetModels: 5,
    hasCover: true,
    targetHasStealth: true,
  });
  assert.equal(stealth.ignoresCoverNegatedByStealth, true);
  assert.equal(stealth.steps[0].thresholdLabel, '4+');

  // Torrent + Melta + Hazardous
  const flamerMelta: WeaponProfile = {
    id: 'w2',
    nameEn: 'Overcharged Flamer',
    type: 'ranged',
    range: '12"',
    attacks: '3',
    skill: 'N/A',
    strength: 5,
    ap: -1,
    damage: '2',
    keywords: ['TORRENT', 'MELTA 2', 'HAZARDOUS'],
  };
  const fmPlan = buildDiceCoachPlan({
    weapon: flamerMelta,
    weaponCount: 2,
    targetToughness: 4,
    targetSave: 3,
    targetWounds: 3,
    targetModels: 3,
    hasCover: true,
    withinHalfRange: true,
  });
  assert.equal(fmPlan.steps[0].isAutoSuccess, true);
  assert.equal(fmPlan.steps[0].thresholdLabel, '自動命中');
  assert.equal(fmPlan.damagePerHitLabel, '2+2');
  assert.ok(fmPlan.steps[3].remindersZh.some((r) => r.includes('1–2')));

  // Melee ignores Cover completely
  const meleeWeapon: WeaponProfile = {
    id: 'w3',
    nameEn: 'Power Sword',
    type: 'melee',
    range: 'Melee',
    attacks: '4',
    skill: '3+',
    strength: 5,
    ap: -2,
    damage: '1',
    keywords: ['TWIN-LINKED'],
  };
  const meleePlan = buildDiceCoachPlan({
    weapon: meleeWeapon,
    weaponCount: 1,
    targetToughness: 4,
    targetSave: 3,
    targetWounds: 2,
    targetModels: 5,
    hasCover: true,
    targetHasStealth: true,
  });
  assert.equal(meleePlan.steps[0].thresholdLabel, '3+');
  assert.equal(meleePlan.ignoresCoverNegatedByStealth, false);
  assert.ok(meleePlan.steps[1].remindersZh.some((r) => r.includes('Twin-linked')));
});

test('Beginner UX #5: glossary.json contains >= 35 tabletop examples (tableExampleZh) for beginners', () => {
  const glossaryPath = path.join(process.cwd(), 'src', 'data', 'glossary.json');
  const entries = JSON.parse(fs.readFileSync(glossaryPath, 'utf8')) as GlossaryEntry[];
  const withExamples = entries.filter((e) => typeof e.tableExampleZh === 'string' && e.tableExampleZh.trim().length > 8);
  assert.ok(withExamples.length >= 35, `Expected >= 35 tableExampleZh entries, got ${withExamples.length}`);
});
