import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { runSitewideFactionAudit } from '../scripts/audit-factions.ts';
import { canUnitDeepStrike } from '../src/core/builder-engine.ts';
import {
  createSampleDebriefReport,
  generatePostMatchDebrief,
} from '../src/core/debrief-engine.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { hasIntrinsicDeepStrike } from '../src/core/formation-engine.ts';
import { GLOSSARY_ENTRIES } from '../src/core/glossary-dict.ts';
import coreRules11e from '../src/data/core-rules-11e.json' with { type: 'json' };
import metaWeeklyRaw from '../src/data/meta-weekly.json' with { type: 'json' };
import { CD_GLOSSARY_TIPS } from '../src/factions/chaos-daemons/glossary-tips.ts';

test('P2 #1: Canonical preGameTags across all 29 factions and EC Deep Strike engine recognition', () => {
  const ec = getFactionConfig('emperors-children').baseline;
  for (const id of [
    'ec-fulgrim',
    'ec-keeper-of-secrets',
    'ec-shalaxi-helbane',
    'ec-daemonettes',
    'ec-fiends',
  ]) {
    const unit = ec.units.find((u) => u.id === id);
    assert.ok(unit, `Expected ${id} in Emperor's Children`);
    assert.equal(hasIntrinsicDeepStrike(unit), true, `${id} must pass hasIntrinsicDeepStrike()`);
    assert.equal(canUnitDeepStrike(unit), true, `${id} must pass canUnitDeepStrike()`);
  }

  const allowed = new Set(['Deep Strike', 'Scouts', 'Infiltrators']);
  for (const entry of FACTION_CATALOG) {
    const cfg = getFactionConfig(entry.id);
    for (const unit of cfg.baseline.units) {
      for (const tag of unit.preGameTags ?? []) {
        assert.ok(
          allowed.has(tag),
          `${entry.id}:${unit.id} has non-canonical preGameTag "${tag}"`
        );
      }
    }
  }
});

test('P2 #2: Zero generic Deep Strike 9-inch leaks across 29 factions & Chaos Daemons tip uses 8"', () => {
  for (const entry of FACTION_CATALOG) {
    const cfg = getFactionConfig(entry.id);
    for (const unit of cfg.baseline.units) {
      for (const ab of unit.abilities) {
        if (ab.nameEn.trim().toLowerCase() === 'deep strike') {
          assert.equal(
            /9"/.test(ab.textEn),
            false,
            `${entry.id}:${unit.id} Deep Strike textEn still contains 9": ${ab.textEn}`
          );
          assert.equal(
            /9"/.test(ab.textZh ?? ''),
            false,
            `${entry.id}:${unit.id} Deep Strike textZh still contains 9": ${ab.textZh}`
          );
        }
      }
    }
  }

  assert.ok(CD_GLOSSARY_TIPS['deep-strike'].includes('8"'));
  assert.equal(CD_GLOSSARY_TIPS['deep-strike'].includes('9"'), false);
});

test('P2 #3: Shared UI, core rules, and non-T\'au post-match debrief contain zero T\'au text leaks', () => {
  const insane = coreRules11e.coreStratagems.find((s) => s.id === 'core-insane-bravery');
  assert.ok(insane);
  assert.equal(insane.effectZh.includes('FTGG'), false);
  assert.ok(insane.effectZh.includes('目標控制 (OC)'));

  const smAdvice = generatePostMatchDebrief({
    id: 'sm-low-primary',
    finishedAt: '2026-12-16T00:00:00Z',
    rosterId: 'r-sm',
    rosterName: '極限戰士試驗軍表',
    factionId: 'space-marines',
    factionName: '星際戰士',
    opponentFaction: 'Orks',
    missionName: 'Linchpin',
    myTotalVp: 35,
    oppTotalVp: 65,
    result: 'LOSS',
    roundsPlayed: 4,
    cpSpentByRound: { 1: 2, 2: 2, 3: 2, 4: 1 },
    stratagemsUsed: [],
    observerCasualties: [],
    ftggSpotsByRound: {},
    roundScores: [
      { round: 1, myPrimary: 0, mySecondary: 4, oppPrimary: 5, oppSecondary: 4 },
      { round: 2, myPrimary: 5, mySecondary: 5, oppPrimary: 15, oppSecondary: 6 },
      { round: 3, myPrimary: 5, mySecondary: 5, oppPrimary: 15, oppSecondary: 6 },
      { round: 4, myPrimary: 5, mySecondary: 6, oppPrimary: 15, oppSecondary: 5 },
    ],
    keyLogs: [],
  });
  const lowPrimaryAdvice = smAdvice.find((a) => a.id === 'score-low-primary');
  assert.ok(lowPrimaryAdvice);
  assert.equal(/魔鬼魚|幽靈龍骨|克魯特/.test(lowPrimaryAdvice.detailZh), false);

  const tauAdvice = generatePostMatchDebrief(createSampleDebriefReport());
  assert.ok(tauAdvice.some((a) => a.id === 'ftgg-missed-rounds'));

  const hudSrc = fs.readFileSync('src/components/BattleHUD/BattleHudPage.tsx', 'utf8');
  assert.equal(hudSrc.includes('武藝／FTGG'), false);
  const cardSrc = fs.readFileSync('src/components/Builder/UnitConfigCard.tsx', 'utf8');
  assert.ok(cardSrc.includes('datasheet.droneRule'));
  const metaSrc = fs.readFileSync('src/components/Meta/MetaPage.tsx', 'utf8');
  assert.ok(metaSrc.includes('已完成 11 版上線'));
  const tutSrc = fs.readFileSync('src/components/Tutorial/TutorialPage.tsx', 'utf8');
  assert.ok(tutSrc.includes("activeFactionId === 'tau'"));
});

test('P2 #4: Clean CK/IK stale armyRule fields, complete faction metadata, and MFM v1.6 / Meta terminology', () => {
  for (const entry of FACTION_CATALOG) {
    const f = getFactionConfig(entry.id).baseline;
    const raw = f as unknown as Record<string, unknown>;
    assert.equal(
      ('armyRuleName' in raw && 'armyRuleNameEn' in raw) ||
        ('armyRuleText' in raw && 'armyRuleTextEn' in raw),
      false,
      `${entry.id} must not carry stale duplicate armyRuleName / armyRuleText`
    );
    assert.ok(f.updatedAt?.trim(), `${entry.id} missing top-level updatedAt`);
    assert.ok(f.sourceLabel?.trim(), `${entry.id} missing top-level sourceLabel`);
  }

  const byFaction = new Map(metaWeeklyRaw.winrates.map((w) => [w.faction, w]));
  assert.equal(byFaction.get('Aeldari')?.factionZh, '艾達靈族');
  assert.equal(byFaction.get('Adeptus Custodes')?.factionZh, '帝皇禁軍');
  assert.equal(byFaction.get('Imperial Agents')?.factionZh, '帝國特勤');
  assert.equal(byFaction.get("T'au Empire")?.codexVersion, '11E Faction Pack / MFM v1.6');
  assert.equal(
    metaWeeklyRaw.winrates.some((w) => /MFM v1\.4|11e Index/i.test(w.codexVersion)),
    false
  );

  assert.equal(
    GLOSSARY_ENTRIES.some((e) => /MFM v1\.4/i.test(e.sourceLabel ?? '')),
    false,
    'glossary.json must not reference MFM v1.4 in sourceLabel'
  );
});

test('P2 #5: Zero Simplified Chinese characters & hardened sitewide 29-faction audit passes with 0 errors', () => {
  const strictSimpOnly =
    /[战击伤队护灵卫国师兽军计谋装术备剑枪弹骑龙恶隐无损毁灭阵营轮阶择换标点规词条选给将从与为产发动变处实对导应开当总据时来样检残气满热独环现电疗稳简类线终经结续维编缩网义书乱亚仅们众优会传体侦侧]/;

  const p2ModifiedCodeFiles = [
    'src/core/formation-engine.ts',
    'src/core/builder-engine.ts',
    'src/core/debrief-engine.ts',
    'src/components/SetupWizard/SetupWizardPage.tsx',
    'src/components/BattleHUD/BattleHudPage.tsx',
    'src/components/Builder/UnitConfigCard.tsx',
    'src/components/Meta/MetaPage.tsx',
    'src/components/Tutorial/TutorialPage.tsx',
    'src/factions/chaos-daemons/glossary-tips.ts',
    'src/data/core-rules-11e.json',
    'src/data/meta-weekly.json',
    'src/data/glossary.json',
  ];

  for (const p of p2ModifiedCodeFiles) {
    const content = fs.readFileSync(p, 'utf8');
    const match = content.match(strictSimpOnly);
    assert.equal(match, null, `Found Simplified Chinese character "${match?.[0]}" in ${p}`);
  }

  for (const entry of FACTION_CATALOG) {
    const jsonStr = JSON.stringify(getFactionConfig(entry.id).baseline);
    const match = jsonStr.match(strictSimpOnly);
    assert.equal(match, null, `Found Simplified Chinese character "${match?.[0]}" in ${entry.id}`);
  }

  const report = runSitewideFactionAudit();
  assert.equal(
    report.totalErrors,
    0,
    `Hardened sitewide audit failed:\n${report.findings.map((f) => `[${f.factionId}] ${f.message}`).join('\n')}`
  );
});
