import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { runSitewideFactionAudit } from '../scripts/audit-factions.ts';
import { createBattleFromRoster, getRelevantStratagems } from '../src/core/battle-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { normalizeDispositionId } from '../src/data/mission-deck-11e.ts';

function checkYourTurnStratagemVisible(
  factionId: string,
  detachmentId: string,
  phase: 'command' | 'movement' | 'shooting' | 'charge' | 'fight',
  expectedStratagemId: string
) {
  const cfg = getFactionConfig(factionId);
  const roster = {
    ...cfg.defaultRoster,
    selectedDetachmentIds: [detachmentId],
  };
  const battle = createBattleFromRoster(roster, cfg.baseline);
  const visible = getRelevantStratagems(
    { ...battle, activeTurn: 'mine', phase },
    cfg.baseline
  );
  assert.ok(
    visible.some((s) => s.id === expectedStratagemId),
    `Expected ${factionId}/${detachmentId} stratagem "${expectedStratagemId}" to be visible in my ${phase} phase`
  );
}

test('P0 #1: CSM, Death Guard, Tyranids & Necrons your-turn stratagems render in Battle HUD', () => {
  checkYourTurnStratagemVisible(
    'chaos-space-marines',
    'csm-veterans-of-the-long-war',
    'shooting',
    'csm-strat-let-the-galaxy-burn'
  );
  checkYourTurnStratagemVisible(
    'death-guard',
    'dg-virulent-vectorium',
    'command',
    'dg-strat-plaguesurge'
  );
  checkYourTurnStratagemVisible(
    'tyranids',
    'tyr-invasion-fleet',
    'command',
    'tyr-strat-predatory-imperative'
  );
  checkYourTurnStratagemVisible(
    'necrons',
    'nec-awakened-dynasty',
    'movement',
    'nec-strat-sudden-storm'
  );

  for (const fid of ['chaos-space-marines', 'death-guard', 'tyranids', 'necrons']) {
    const cfg = getFactionConfig(fid);
    for (const det of cfg.baseline.detachments) {
      for (const s of det.stratagems) {
        assert.notEqual(
          (s as unknown as { turn: string }).turn,
          'mine',
          `${fid}:${s.id} must use turn="your", not "mine"`
        );
      }
    }
  }
});

test('P0 #2: Chaos Daemons, Imperial Agents, Ultramarines, AdMech & EC normalize to standard schemas', () => {
  for (const fid of ['chaos-daemons', 'imperial-agents', 'ultramarines']) {
    const cfg = getFactionConfig(fid);
    const detsToCheck =
      fid === 'ultramarines'
        ? cfg.baseline.detachments.filter((d) => d.id === 'um-blade-of-ultramar')
        : cfg.baseline.detachments;

    assert.ok(detsToCheck.length > 0);
    for (const det of detsToCheck) {
      const rawDet = det as unknown as Record<string, unknown>;
      assert.equal('ruleSummaryZh' in rawDet, false, `${fid}:${det.id} must not have ruleSummaryZh`);
      assert.equal('ruleNameEn' in rawDet, false, `${fid}:${det.id} must not have ruleNameEn`);
      assert.ok(det.ruleName && det.ruleNameZh);
      assert.ok(det.ruleText && det.ruleTextZh);

      for (const enh of det.enhancements) {
        const rawEnh = enh as unknown as Record<string, unknown>;
        assert.equal('summaryZh' in rawEnh, false, `${fid}:${enh.id} must not have summaryZh`);
        assert.equal(enh.detachmentId, det.id);
        assert.ok(enh.textEn && enh.textZh);
      }

      for (const s of det.stratagems) {
        const rawStrat = s as unknown as Record<string, unknown>;
        assert.equal('cpCost' in rawStrat, false, `${fid}:${s.id} must not have cpCost`);
        assert.equal(s.detachmentId, det.id);
        assert.equal(typeof s.cp, 'number');
        assert.ok(Number.isFinite(s.cp) && s.cp >= 0);
        assert.ok(s.targetZh && /[\u4e00-\u9fff]/.test(s.targetZh), `${s.id} missing targetZh`);
        assert.ok(s.effectEn && s.effectEn.trim().length > 0, `${s.id} missing effectEn`);
      }
    }

    if (fid !== 'ultramarines') {
      for (const u of cfg.baseline.units) {
        assert.equal(typeof u.maxCopies, 'number', `${fid}:${u.id} missing numeric maxCopies`);
        assert.ok(Number.isInteger(u.maxCopies));
      }
    }
  }

  for (const fid of ['adeptus-mechanicus', 'emperors-children']) {
    const cfg = getFactionConfig(fid);
    for (const det of cfg.baseline.detachments) {
      const rawDet = det as unknown as Record<string, unknown>;
      assert.equal('ruleNameEn' in rawDet, false, `${fid}:${det.id} must not have ruleNameEn`);
      assert.equal('forceDispositions' in rawDet, false, `${fid}:${det.id} must not have forceDispositions`);
      assert.ok(det.ruleName && det.ruleNameZh);
    }
  }
});

test('P0 #3: Official 0-stratagem 1-DP detachments & Sanctified Orators disposition (MFM v1.7)', () => {
  const orks = getFactionConfig('orks').baseline;
  const bruteBosses = orks.detachments.find((d) => d.id === 'orks-brute-bosses');
  const wurrband = orks.detachments.find((d) => d.id === 'orks-wurrband');
  assert.equal(bruteBosses?.stratagems.length, 0);
  assert.equal(wurrband?.stratagems.length, 0);

  const as = getFactionConfig('adepta-sororitas').baseline;
  const sanctified = as.detachments.find((d) => d.id === 'as-sanctified-orators');
  assert.ok(sanctified);
  assert.equal(sanctified.stratagems.length, 0);
  assert.deepEqual(sanctified.unlockedDispositions, ['Disruption']); // MFM v1.7
  assert.equal(normalizeDispositionId(sanctified.unlockedDispositions[0]), 'disruption');
  assert.ok(!sanctified.ruleTextZh?.includes('3 個強化上限'));
});

test('P0 #4: Zero Simplified Chinese leaks in modified JSONs & sitewide hardened audit passes with 0 errors', () => {
  const strictSimpOnly =
    /[战击伤队护灵卫国师兽军计谋装术备剑枪弹骑龙恶隐无损毁灭阵营轮阶择换标点规词条选给将从与为产发动变处实对导应开当总据时来样检残气满热独环现电疗稳简类线终经结续维编缩网义书乱亚仅们众优会传体侦侧]/;

  const modifiedJsonPaths = [
    'src/factions/chaos-space-marines/chaos_space_marines_11e.json',
    'src/factions/death-guard/death_guard_11e.json',
    'src/factions/tyranids/tyranids_11e.json',
    'src/factions/necrons/necrons_11e.json',
    'src/factions/chaos-daemons/chaos_daemons_11e.json',
    'src/factions/imperial-agents/imperial_agents_11e.json',
    'src/factions/ultramarines/ultramarines_11e.json',
    'src/factions/adeptus-mechanicus/adeptus_mechanicus_11e.json',
    'src/factions/emperors-children/emperors_children_11e.json',
    'src/factions/adepta-sororitas/adepta_sororitas_11e.json',
  ];

  for (const p of modifiedJsonPaths) {
    const content = fs.readFileSync(p, 'utf8');
    const match = content.match(strictSimpOnly);
    assert.equal(match, null, `Found Simplified Chinese character "${match?.[0]}" in ${p}`);
  }

  const report = runSitewideFactionAudit();
  assert.equal(
    report.totalErrors,
    0,
    `Hardened sitewide audit failed:\n${report.findings.map((f) => `[${f.factionId}] ${f.message}`).join('\n')}`
  );
});
