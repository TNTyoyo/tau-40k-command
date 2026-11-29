import test from 'node:test';
import assert from 'node:assert/strict';
import metaWeeklyRaw from '../src/data/meta-weekly.json' with { type: 'json' };
import {
  createSampleDebriefReport,
  generatePostMatchDebrief,
} from '../src/core/debrief-engine.ts';
import { getFactionById } from '../src/core/faction-registry.ts';
import {
  analyzeRosterRoles,
  compareRosters,
  isPointsVersionOutdated,
} from '../src/core/roster-role-classifier.ts';
import { decodeRosterShareCode } from '../src/core/rosz-parser.ts';
import type { MetaWeeklyData } from '../src/types/schema.ts';

const tau = getFactionById('tau');
const metaData = metaWeeklyRaw as unknown as MetaWeeklyData;

test('P3 Meta Weekly JSON validates 6 T\u0027au reference lists, role classification, outdated points warning, and comparison', () => {
  assert.ok(metaData.lists.length >= 5 && metaData.lists.length <= 10);
  assert.ok(metaData.winrates.some((w) => w.faction.includes("T'au")));
  assert.ok(metaData.winrates.some((w) => w.games < (metaData.minSampleGames ?? 30)));

  let outdatedCount = 0;
  const decodedRosters = metaData.lists.map((entry) => {
    const roster = decodeRosterShareCode(entry.shareCode);
    assert.equal(roster.factionId, 'tau');
    assert.ok(roster.units.length >= 10);

    const roles = analyzeRosterRoles(roster, tau);
    assert.ok(roles.totalPoints > 1000);
    const sumRoles = roles.orderedBuckets.reduce((acc, b) => acc + b.points, 0);
    assert.equal(sumRoles, roles.totalPoints);
    assert.ok(roles.buckets.spotter.points > 0, `${entry.id} should have spotter points`);
    assert.ok(roles.buckets['guided-fire'].points > 0, `${entry.id} should have guided-fire points`);

    if (isPointsVersionOutdated(entry.pointsVersion, metaData.latestPointsVersion)) {
      outdatedCount += 1;
    }
    return roster;
  });

  assert.ok(outdatedCount >= 1, 'Should include at least one outdated pointsVersion list for warning check');

  const cmp = compareRosters(decodedRosters[0], decodedRosters[1], tau);
  assert.equal(cmp.pointsDelta, cmp.refPoints - cmp.myPoints);
  assert.ok(cmp.sharedUnits.length > 0);
  assert.ok(cmp.onlyInRef.length > 0 || cmp.onlyInMine.length > 0);
});

test('P4 Post-Match Debrief flags unused CP rounds, early observer loss, and missed FTGG spotting rounds', () => {
  const sample = createSampleDebriefReport();
  const advice = generatePostMatchDebrief(sample);

  assert.ok(
    advice.some((a) => a.titleZh.includes('第 2 回合沒用 CP')),
    'Should warn about Round 2 having 0 CP spent'
  );
  assert.ok(
    advice.some((a) => a.titleZh.includes('觀測者在第 3 回合就被消滅')),
    'Should warn about observer destroyed on Round 3'
  );
  assert.ok(
    advice.some((a) => a.titleZh.includes('有 2 回合沒做標記')),
    'Should warn about 2 rounds without FTGG marking'
  );
});
