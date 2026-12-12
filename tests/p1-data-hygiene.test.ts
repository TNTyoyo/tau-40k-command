import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { runSitewideFactionAudit } from '../scripts/audit-factions.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { GLOSSARY_ENTRIES, findGlossaryEntry } from '../src/core/glossary-dict.ts';

test('P1 #1: Glossary has zero cross-entry term collisions and v1.7 Lion update', () => {
  const owners = new Map<string, Set<string>>();
  for (const entry of GLOSSARY_ENTRIES) {
    for (const term of entry.terms) {
      const normalized = term.trim().toLowerCase().replace(/^\[|\]$/g, '');
      if (!owners.has(normalized)) owners.set(normalized, new Set());
      owners.get(normalized)!.add(entry.id);
    }
  }

  const collisions: Array<{ term: string; entryIds: string[] }> = [];
  for (const [term, ids] of owners) {
    if (ids.size > 1) {
      collisions.push({ term, entryIds: [...ids] });
    }
  }
  assert.deepEqual(
    collisions,
    [],
    `Found cross-entry glossary collisions: ${JSON.stringify(collisions)}`
  );

  // Winner assertions for resolved collisions
  const shw = findGlossaryEntry('SUPER-HEAVY WALKER');
  assert.equal(shw?.id, 'super-heavy-walker');
  assert.ok(shw?.factionTips?.['imperial-knights']);
  assert.ok(shw?.factionTips?.['chaos-knights']);

  const cleave = findGlossaryEntry('CLEAVE');
  assert.equal(cleave?.id, 'cleave');
  assert.equal(
    GLOSSARY_ENTRIES.some((e) => e.id === 'cleave-weapon'),
    false,
    'Duplicate cleave-weapon entry must be removed'
  );
  assert.ok(cleave?.factionTips?.['adeptus-custodes']);
  assert.ok(cleave?.factionTips?.orks);

  const frame = findGlossaryEntry('FRAME');
  assert.equal(frame?.id, 'frame');
  assert.ok(frame?.factionTips?.tau);
  assert.ok(frame?.factionTips?.['grey-knights']);

  const keeper = findGlossaryEntry('KEEPER OF SECRETS');
  const shalaxi = findGlossaryEntry('SHALAXI HELBANE');
  assert.equal(keeper?.id, 'cd-daemonic-pact');
  assert.equal(shalaxi?.id, 'cd-daemonic-pact');
  assert.ok(keeper?.factionTips?.['emperors-children']);

  // Dark Angels Lion v1.7 glossary entry update
  const lion = GLOSSARY_ENTRIES.find((e) => e.id === 'da-primarch-of-the-first');
  assert.ok(lion);
  assert.equal(lion.updatedAt, '2026-12-09');
  assert.ok(lion.plainZh.includes('2+/4++'));
  assert.equal(lion.plainZh.includes('2+/3++'), false);
});

test('P1 #2: Balance Update v1.7 text leaks cleaned in CK, IK & Dark Angels configs', () => {
  const ckCfg = getFactionConfig('chaos-knights');
  assert.ok(ckCfg.hqSummaryZh?.includes('R1/R2/R4'));
  assert.equal(ckCfg.hqSummaryZh?.includes('R1/R3/R5'), false);
  assert.ok(ckCfg.phaseCoach?.movementNextCtaZh?.includes('R1/R2/R4'));
  assert.equal(ckCfg.phaseCoach?.movementNextCtaZh?.includes('R1/R3/R5'), false);
  const ckDefense = ckCfg.phaseCoach?.opponentDefenseReminders?.([], new Map());
  assert.ok(ckDefense?.some((r) => r.note.includes('12" 外')));
  assert.equal(
    ckDefense?.some((r) => r.note.includes('18" 外')),
    false
  );

  const ikCfg = getFactionConfig('imperial-knights');
  assert.ok(ikCfg.phaseCoach?.shootingChecklistStep2Zh?.includes('+1/+2 CP'));
  assert.equal(ikCfg.phaseCoach?.shootingChecklistStep2Zh?.includes('+2/+3 CP'), false);

  const daCfg = getFactionConfig('dark-angels');
  const daUnitMap = new Map(daCfg.baseline.units.map((u) => [u.id, u]));
  const daDefense = daCfg.phaseCoach?.opponentDefenseReminders?.(
    [
      {
        unitId: 'da-lion-eljonson',
      } as Parameters<NonNullable<NonNullable<typeof daCfg.phaseCoach>['opponentDefenseReminders']>>[0][number],
    ],
    daUnitMap
  );
  const lionNote = daDefense?.find((r) => r.unitName.includes('雄獅'))?.note ?? '';
  assert.ok(lionNote.includes('2+/4++'));
  assert.equal(lionNote.includes('2+/3++'), false);
});

test('P1 #3: All 29 factions use standard armyRules schema & chapter rules preserve full content', () => {
  const legacyKeys = [
    'summaryZh',
    'detailZh',
    'titleEn',
    'titleZh',
    'bulletsZh',
    'isChapterRule',
  ];

  for (const entry of FACTION_CATALOG.filter((e) => e.status === 'ready')) {
    const cfg = getFactionConfig(entry.id);
    for (const rule of cfg.baseline.armyRules ?? []) {
      const raw = rule as unknown as Record<string, unknown>;
      for (const lk of legacyKeys) {
        assert.equal(
          lk in raw,
          false,
          `${entry.id}:${rule.id} must not contain legacy field "${lk}"`
        );
      }
      assert.ok(rule.nameEn?.trim(), `${entry.id}:${rule.id} missing nameEn`);
      assert.ok(
        rule.nameZh && /[\u4e00-\u9fff]/.test(rule.nameZh),
        `${entry.id}:${rule.id} missing nameZh`
      );
      assert.ok(rule.textEn?.trim(), `${entry.id}:${rule.id} missing textEn`);
      assert.ok(
        rule.textZh && /[\u4e00-\u9fff]/.test(rule.textZh),
        `${entry.id}:${rule.id} missing textZh`
      );
    }
  }

  // Deathwatch Kill Teams multi-line rule preservation check
  const dw = getFactionConfig('deathwatch').baseline;
  const dwRule = dw.armyRules?.find((r) => r.id === 'dw-kill-teams-rule');
  assert.ok(dwRule);
  assert.equal(dwRule.nameZh, '殺戮小隊與混編裝甲規則');
  assert.ok(dwRule.textZh?.includes('KILL TEAM'));
  assert.ok(dwRule.textZh?.includes('【黑矛任務戰術聯動】'));
  assert.ok(dwRule.textZh?.includes('【混編登車防呆】'));
  assert.ok(dwRule.textZh?.includes('【外掛備註】'));
});

test('P1 #4: All Torrent weapons across all 29 factions use skill="N/A" and all skills follow valid format', () => {
  for (const entry of FACTION_CATALOG.filter((e) => e.status === 'ready')) {
    const cfg = getFactionConfig(entry.id);
    for (const u of cfg.baseline.units) {
      for (const w of [...u.rangedWeapons, ...u.meleeWeapons]) {
        assert.match(
          w.skill,
          /^(?:[2-6]\+|N\/A)$/,
          `${entry.id}:${u.id}:${w.id} has invalid skill "${w.skill}"`
        );
        const isTorrent = (w.keywords ?? []).some((k) => /torrent|洪流/i.test(k));
        if (isTorrent) {
          assert.equal(
            w.skill,
            'N/A',
            `${entry.id}:${u.id}:${w.id} (${w.nameEn}) has TORRENT and must use skill "N/A"`
          );
        }
      }
    }
  }

  const admech = getFactionConfig('adeptus-mechanicus').baseline;
  const manipulus = admech.units.find((u) => u.id === 'admech-tech-priest-manipulus');
  const transonic = manipulus?.rangedWeapons.find((w) => w.id === 'admech-w-tech-priest-manipulus-r2');
  assert.equal(transonic?.skill, 'N/A');

  const ec = getFactionConfig('emperors-children').baseline;
  const ecTerms = ec.units.find((u) => u.id === 'ec-chaos-terminators');
  const heavyFlamer = ecTerms?.rangedWeapons.find((w) => w.id === 'ec-w-chaos-terminators-r3');
  assert.equal(heavyFlamer?.skill, 'N/A');
});

test('P1 #5: Zero Simplified Chinese leaks in P1-modified files & hardened sitewide audit passes', () => {
  const strictSimpOnly =
    /[战击伤队护灵卫国师兽军计谋装术备剑枪弹骑龙恶隐无损毁灭阵营轮阶择换标点规词条选给将从与为产发动变处实对导应开当总据时来样检残气满热独环现电疗稳简类线终经结续维编缩网义书乱亚仅们众优会传体侦侧]/;

  const p1Files = [
    'src/data/glossary.json',
    'src/factions/chaos-knights/config.ts',
    'src/factions/imperial-knights/config.ts',
    'src/factions/dark-angels/config.ts',
    'src/factions/blood-angels/blood_angels_11e.json',
    'src/factions/dark-angels/dark_angels_11e.json',
    'src/factions/space-wolves/space_wolves_11e.json',
    'src/factions/black-templars/black_templars_11e.json',
    'src/factions/deathwatch/deathwatch_11e.json',
    'src/factions/ultramarines/ultramarines_11e.json',
    'src/factions/adeptus-mechanicus/adeptus_mechanicus_11e.json',
    'src/factions/emperors-children/emperors_children_11e.json',
  ];

  for (const p of p1Files) {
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
