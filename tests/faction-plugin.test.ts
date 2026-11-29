import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceBattlePhase,
  applyWoundDelta,
  calculateScoreTotals,
  createBattleFromRoster,
} from '../src/core/battle-engine.ts';
import { evaluateRoster } from '../src/core/builder-engine.ts';
import {
  getFactionById,
  getFactionPlugin,
  listAvailableFactions,
  registerFaction,
} from '../src/core/faction-registry.ts';
import { createFactionPluginSkeleton } from '../src/factions/_template/plugin-template.ts';
import type { ArmyRoster, FactionBaselineData, FactionZhOverlay } from '../src/types/schema.ts';

test('P5 T\u0027au faction data loads from data/factions/tau.json with ruleset_version 11e, zh-tw overlay, and plugin', () => {
  const tau = getFactionById('tau');
  assert.equal(tau.ruleset_version, '11e');
  assert.equal(tau.nameZh, '鈦帝國');

  const pathfinders = tau.units.find((u) => u.id === 'tau-pathfinders');
  assert.ok(pathfinders);
  assert.ok(pathfinders.pointsPendingNoteZh?.includes('85'));
  assert.ok(pathfinders.pointsPendingNoteZh?.includes('90'));

  const tauPlugin = getFactionPlugin('tau');
  assert.ok(tauPlugin);
  assert.equal(tauPlugin.rulesetVersion, '11e');
  assert.equal(typeof tauPlugin.synthesizeUnitExtras, 'function');
});

test('P5 Core engines run a newly registered second faction seamlessly via FactionPlugin + zh-tw overlay', () => {
  const mockBaseline: FactionBaselineData = {
    factionId: 'test-marines',
    ruleset_version: '11e',
    nameEn: 'Space Marines',
    isMockSample: true,
    dataVersion: '11e-test',
    lastSyncedAt: '2026-11-29T00:00:00Z',
    armyRuleNameEn: 'Oath of Moment',
    armyRuleTextEn: 'Select one enemy unit at the start of your Command phase.',
    detachments: [
      {
        id: 'sm-gladius',
        nameEn: 'Gladius Task Force',
        dpCost: 2,
        ruleName: 'Combat Doctrines',
        ruleText: 'Pick a doctrine once per battle.',
        unlockedDispositions: ['標準均衡態勢'],
        enhancements: [],
        stratagems: [],
      },
    ],
    units: [
      {
        id: 'sm-captain',
        nameEn: 'Captain',
        role: 'Character',
        maxCopies: 3,
        pointsTiers: [{ models: 1, basePoints: 80 }],
        stats: { m: '6"', t: 4, sv: '3+', invuln: '4+', w: 5, ld: '6+', oc: 1 },
        keywords: ['INFANTRY', 'CHARACTER'],
        factionKeywords: ['ADEPTUS ASTARTES'],
        rangedWeapons: [],
        meleeWeapons: [],
        wargearOptions: [],
        abilities: [],
      },
      {
        id: 'sm-intercessors',
        nameEn: 'Intercessor Squad',
        role: 'Battleline',
        maxCopies: 6,
        pointsTiers: [{ models: 5, basePoints: 80 }],
        stats: { m: '6"', t: 4, sv: '3+', w: 2, ld: '6+', oc: 2 },
        keywords: ['INFANTRY', 'BATTLELINE'],
        factionKeywords: ['ADEPTUS ASTARTES'],
        rangedWeapons: [],
        meleeWeapons: [],
        wargearOptions: [],
        abilities: [],
      },
    ],
  };

  const mockOverlay: FactionZhOverlay = {
    factionId: 'test-marines',
    factionNameZh: '星際戰士（擴充測試）',
    armyRuleNameZh: '時刻誓言',
    armyRuleTextZh: '指揮階段指定一個敵方單位。',
    droneGlobalNoteZh: '',
    detachments: {
      'sm-gladius': { nameZh: '短劍特遣隊' },
    },
    enhancements: {},
    stratagems: {},
    units: {
      'sm-captain': { nameZh: '連長' },
      'sm-intercessors': { nameZh: '仲裁者小隊' },
    },
  };

  const registered = registerFaction(
    mockBaseline,
    mockOverlay,
    createFactionPluginSkeleton('test-marines', '11e')
  );
  assert.equal(registered.nameZh, '星際戰士（擴充測試）');
  assert.equal(registered.units[0].nameZh, '連長');
  assert.ok(listAvailableFactions().some((f) => f.factionId === 'test-marines'));

  const smRoster: ArmyRoster = {
    id: 'r-sm',
    name: 'SM Test Force',
    factionId: 'test-marines',
    battleSize: 'incursion',
    selectedDetachmentIds: ['sm-gladius'],
    units: [
      {
        instanceId: 'sm-1',
        unitId: 'sm-captain',
        modelCount: 1,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
      {
        instanceId: 'sm-2',
        unitId: 'sm-intercessors',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
    ],
    updatedAt: '',
  };

  const summary = evaluateRoster(smRoster, registered);
  assert.equal(summary.totalPoints, 160);
  assert.equal(summary.isValid, true);

  const battle = createBattleFromRoster(smRoster, registered);
  assert.equal(battle.factionId, 'test-marines');
  assert.equal(battle.liveUnits[0].woundsPerModel, 5);

  const damaged = applyWoundDelta(battle.liveUnits[0], -2);
  assert.equal(damaged.currentModelWounds, 3);

  const nextPhase = advanceBattlePhase(battle);
  assert.equal(nextPhase.phase, 'movement');

  const scores = calculateScoreTotals(battle);
  assert.equal(scores.myTotal, 0);
});
