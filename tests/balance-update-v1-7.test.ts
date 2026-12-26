import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { calculateQuickAttack11e } from '../src/core/math-engine.ts';
import coreRulesRaw from '../src/data/core-rules-11e.json' with { type: 'json' };
import glossaryRaw from '../src/data/glossary.json' with { type: 'json' };
import {
  MISSION_FAQ_V1_7_NOTES,
  PRIMARY_MISSION_BY_ID,
} from '../src/data/mission-deck-11e.ts';
import {
  SITE_RULESET_DISPLAY_VERSION,
  SITE_RULESET_UPDATED_AT,
} from '../src/data/ruleset-meta.ts';
import { AGILE_MANOEUVRE_MAP } from '../src/factions/aeldari/battle-focus-engine.ts';
import {
  CK_DREAD_ABILITIES,
  isDreadActivationRound,
} from '../src/factions/chaos-knights/harbingers-engine.ts';
import {
  fulfilCodeChivalricOath,
  rollRandomCodeChivalricOath,
  selectCodeChivalricDeed,
  selectCodeChivalricQuality,
} from '../src/factions/imperial-knights/code-chivalric-engine.ts';
import { createBattleFromRoster } from '../src/core/battle-engine.ts';
import type { ArmyRoster, WeaponProfile } from '../src/types/schema.ts';

const SAMPLE_PULSE_RIFLE: WeaponProfile = {
  id: 'test-pulse',
  nameEn: 'Pulse Rifle',
  type: 'ranged',
  range: '30"',
  attacks: '2',
  skill: '4+',
  strength: 5,
  ap: 0,
  damage: '1',
  keywords: ['RAPID FIRE 1'],
};

const SAMPLE_IGNORES_COVER_GUN: WeaponProfile = {
  id: 'test-smart-missile',
  nameEn: 'Smart Missile System',
  type: 'ranged',
  range: '30"',
  attacks: '3',
  skill: '4+',
  strength: 5,
  ap: 0,
  damage: '1',
  keywords: ['IGNORES COVER'],
};

const SAMPLE_MELEE_BLADE: WeaponProfile = {
  id: 'test-blade',
  nameEn: 'Power Sword',
  type: 'melee',
  range: 'Melee',
  attacks: '4',
  skill: '3+',
  strength: 5,
  ap: -2,
  damage: '1',
  keywords: ['IGNORES COVER'],
};

test('Balance Update v1.7 #1: Sitewide metadata, Core Rules (17.01, 18.05, 24.18, 24.35, Warlord CP, FAQs) & Glossary entries exist', () => {
  assert.equal(SITE_RULESET_DISPLAY_VERSION, '11E Core Rules & Balance Update v1.7 (2026-12-09)');
  assert.equal(SITE_RULESET_UPDATED_AT, '2026-12-09');
  assert.equal((coreRulesRaw as { version?: string }).version, SITE_RULESET_DISPLAY_VERSION);

  const byId = new Map((glossaryRaw as Array<{ id: string; [k: string]: unknown }>).map((e) => [e.id, e]));
  for (const requiredId of [
    'ignores-cover',
    'stealth',
    'transport',
    'enhancement-cap',
    'super-heavy-walker',
    'monster-vehicle-move-v1-7',
    'warlord-cp-v1-7',
    'strategic-tactical-commander-v1-7',
    'dense-tight-terrain-v1-7',
    'shock-disembark-v1-7',
    'fallback-desperate-escape-v1-7',
  ]) {
    assert.ok(byId.has(requiredId), `Missing v1.7 glossary entry: ${requiredId}`);
  }

  const ignCov = JSON.stringify(byId.get('ignores-cover'));
  assert.ok(ignCov.includes('24.18') && ignCov.includes('無效'));
  const shw = JSON.stringify(byId.get('super-heavy-walker'));
  assert.ok(shw.includes('D3 致命傷') && shw.includes('24.35'));
});

test('Balance Update v1.7 #2: Core Rule 24.18 ([IGNORES COVER] invalidated by target Stealth) in math-engine', () => {
  // 1. Markerlight + Cover WITHOUT Stealth -> Cover negated (BS stays 4+ -> guided 3+)
  const normalCover = calculateQuickAttack11e({
    weapon: SAMPLE_PULSE_RIFLE,
    weaponCount: 1,
    targetToughness: 4,
    targetSave: 3,
    targetWounds: 2,
    targetModels: 5,
    hasCover: true,
    targetHasStealth: false,
    isGuided: true,
    observerHasMarkerlight: true,
    withinHalfRange: false,
    moved3OrLess: false,
    rerollHits: 'none',
    rerollWounds: 'none',
  });
  assert.equal(normalCover.effectiveSkill, '3+');
  assert.equal(normalCover.ignoresCoverNegatedByStealth, false);

  // 2. Markerlight + Cover WITH Stealth -> [IGNORES COVER] invalidated, Cover (-1 BS) remains! (4+ guided -1 -> 3+, Cover +1 -> 4+)
  const stealthMarkerlight = calculateQuickAttack11e({
    weapon: SAMPLE_PULSE_RIFLE,
    weaponCount: 1,
    targetToughness: 4,
    targetSave: 3,
    targetWounds: 2,
    targetModels: 5,
    hasCover: true,
    targetHasStealth: true,
    isGuided: true,
    observerHasMarkerlight: true,
    withinHalfRange: false,
    moved3OrLess: false,
    rerollHits: 'none',
    rerollWounds: 'none',
    extraKeywords: ['IGNORES COVER'],
  });
  assert.equal(stealthMarkerlight.effectiveSkill, '4+');
  assert.equal(stealthMarkerlight.ignoresCoverNegatedByStealth, true);
  assert.ok(stealthMarkerlight.activeTags.some((t) => t.includes('24.18') && t.includes('無效')));

  // 3. Weapon-inherent [IGNORES COVER] WITHOUT Cover checkbox, WITH Stealth -> Stealth still grants -1 BS and blocks IGNORES COVER!
  const inherentVsStealth = calculateQuickAttack11e({
    weapon: SAMPLE_IGNORES_COVER_GUN,
    weaponCount: 1,
    targetToughness: 4,
    targetSave: 3,
    targetWounds: 2,
    targetModels: 5,
    hasCover: false,
    targetHasStealth: true,
    isGuided: false,
    observerHasMarkerlight: false,
    withinHalfRange: false,
    moved3OrLess: false,
    rerollHits: 'none',
    rerollWounds: 'none',
  });
  assert.equal(inherentVsStealth.effectiveSkill, '5+');
  assert.equal(inherentVsStealth.ignoresCoverNegatedByStealth, true);

  // 4. Melee attack with targetHasStealth -> Stealth does NOT affect melee!
  const meleeVsStealth = calculateQuickAttack11e({
    weapon: SAMPLE_MELEE_BLADE,
    weaponCount: 1,
    targetToughness: 4,
    targetSave: 3,
    targetWounds: 2,
    targetModels: 5,
    hasCover: true,
    targetHasStealth: true,
    isGuided: false,
    observerHasMarkerlight: false,
    withinHalfRange: false,
    moved3OrLess: false,
    rerollHits: 'none',
    rerollWounds: 'none',
  });
  assert.equal(meleeVsStealth.effectiveSkill, '3+');
  assert.equal(meleeVsStealth.ignoresCoverNegatedByStealth, false);
});

test('Balance Update v1.7 #3: Mission Deck Determined Acquisition, Punishment Aircraft FAQ, and 6" edge notes', () => {
  const detAcq = PRIMARY_MISSION_BY_ID['determined-acquisition'];
  assert.ok(detAcq.scoringBulletsZh.some((b) => /回合開始時還不屬於你的非自家本陣據點 → 2 VP/.test(b)));
  assert.ok(detAcq.scoringBulletsZh.some((b) => /^R2–R5.*非自家本陣據點 → 3 VP.*對手領土內.*\+3 VP/.test(b)));

  const pun = PRIMARY_MISSION_BY_ID['punishment'];
  assert.ok(
    `${pun.summaryZh} ${pun.scoringBulletsZh.join(' ')}`.includes('AIRCRAFT')
  );
  assert.ok(MISSION_FAQ_V1_7_NOTES.some((n) => n.includes('6" 邊緣地形布局')));
  assert.ok(MISSION_FAQ_V1_7_NOTES.some((n) => n.includes('Punishment 主線可譴責飛行器')));
});

test('Balance Update v1.7 #4: All 18 Faction Pack factions include unified Strategic Commander & Tactical Commander rules', () => {
  const factionPackIds = [
    'tau',
    'adepta-sororitas',
    'adeptus-mechanicus',
    'astra-militarum',
    'imperial-agents',
    'aeldari',
    'drukhari',
    'chaos-space-marines',
    'death-guard',
    'thousand-sons',
    'emperors-children',
    'chaos-daemons',
    'imperial-knights',
    'chaos-knights',
    'genestealer-cults',
    'grey-knights',
    'leagues-of-votann',
    'necrons',
  ];
  for (const fid of factionPackIds) {
    const cfg = getFactionConfig(fid);
    const rules = cfg.baseline.armyRules ?? [];
    const cmdRule = rules.find((r) => r.id.endsWith('-v1-7-commanders'));
    assert.ok(cmdRule, `${fid} must have v1.7 Strategic/Tactical Commander armyRule`);
    assert.ok(cmdRule.nameZh.includes('戰略指揮官') && cmdRule.nameZh.includes('戰術指揮官'));
    assert.ok(cmdRule.textZh.includes('僅當具備此能力之模型為你的戰帥'));
    assert.ok(cmdRule.textZh.includes('已陣亡則無法領取'));
    assert.ok(cmdRule.textZh.includes('核心計謀消耗 -1 CP'));
  }
});

test('Balance Update v1.7 #5: 5 HUD updates & 5 Stealth 12" outside errata verified', () => {
  // Chaos Knights R1/R2/R4 & Darkness 12"
  assert.equal(isDreadActivationRound(1), true);
  assert.equal(isDreadActivationRound(2), true);
  assert.equal(isDreadActivationRound(3), false);
  assert.equal(isDreadActivationRound(4), true);
  assert.equal(isDreadActivationRound(5), false);
  const darkness = CK_DREAD_ABILITIES.find((d) => d.id === 'darkness')!;
  assert.ok(darkness.effectZh.includes('12" 外'));

  // Imperial Knights +1 / +2 CP
  const ik = getFactionConfig('imperial-knights');
  const ikBattle = createBattleFromRoster(ik.defaultRoster, ik.baseline);
  const ikSworn = selectCodeChivalricQuality(selectCodeChivalricDeed(ikBattle, 'lay-low'), 'martial-valour');
  assert.equal(fulfilCodeChivalricOath(ikSworn).cpGained, 1);
  const ikRand = rollRandomCodeChivalricOath(ikBattle, 1, 1).nextBattle;
  assert.equal(fulfilCodeChivalricOath(ikRand).cpGained, 2);

  // Aeldari Star Engines +D6+1"
  const starEngines = AGILE_MANOEUVRE_MAP['star-engines'];
  assert.ok(starEngines.shortEffectZh.includes('+D6+1"'));
  assert.equal(starEngines.usesD6Roll, true);

  // GSC Cult Ambush R1 deploy + R3 non-destruction
  const gsc = getFactionConfig('genestealer-cults');
  assert.ok(gsc.baseline.armyRuleTextZh?.includes('第 1 回合即可從戰略預備隊部署'));
  assert.ok(gsc.baseline.armyRuleTextZh?.includes('第 3 輪結束不會被摧毀'));

  // 5 Stealth Auras 12"
  const admechShc = getFactionConfig('adeptus-mechanicus').detachments.find(
    (d) => d.id === 'admech-skitarii-hunter-cohort'
  )!;
  assert.ok(admechShc.ruleTextZh?.includes('12" 外'));
  const amRecon = getFactionConfig('astra-militarum').detachments.find(
    (d) => d.id === 'am-recon-element'
  )!;
  assert.ok(amRecon.ruleTextZh?.includes('12" 外'));
  const cdDp = getFactionConfig('chaos-daemons').units.find((u) => u.id === 'cd-daemon-prince')!;
  assert.ok(cdDp.abilities.some((a) => /超過 12".*隱匿/.test(a.textZh ?? '')));
  const tsDp = getFactionConfig('thousand-sons').units.find((u) => u.id === 'ts-daemon-prince')!;
  assert.ok(tsDp.abilities.some((a) => /超過 12".*隱匿/.test(a.textZh ?? '')));
  const smShrike = getFactionConfig('space-marines').units.find((u) => u.id === 'sm-kayvaan-shrike')!;
  assert.ok(smShrike.abilities.some((a) => (a.textZh ?? '').includes('隱匿') && (a.textZh ?? '').includes('偵測距離 -3"')));
});

test('Balance Update v1.7 #6: Key faction errata (DA, DW, SM, BT, Custodes, Ultramarines) & Upgrade/Enhancement mutex', () => {
  // 1. Dark Angels
  const da = getFactionConfig('dark-angels');
  const lion = da.units.find((u) => u.id === 'da-lion-eljonson')!;
  assert.equal(lion.stats.invuln, '4+');
  const shield = lion.abilities.find((a) => a.id === 'da-lion-shield')!;
  assert.ok(shield.textZh?.includes('3+ 無敵豁免') && shield.textZh?.includes('力量高於本單位耐力'));
  assert.ok(!shield.textEn.includes('permanent Feel No Pain 4+'));
  const belial = da.units.find((u) => u.id === 'da-belial')!;
  assert.ok(belial.leaderTargets?.includes('sm-terminator-assault-squad'));

  // 2. Deathwatch
  const dw = getFactionConfig('deathwatch');
  const vets = dw.units.find((u) => u.id === 'dw-deathwatch-veterans')!;
  const damnatus = vets.rangedWeapons.find((w) => w.id === 'dw-vet-combi-damnatus')!;
  const purgatus = vets.rangedWeapons.find((w) => w.id === 'dw-vet-combi-purgatus')!;
  assert.ok(damnatus.keywords.includes('MELTA 2'));
  assert.ok(!purgatus.keywords.some((k) => k.includes('MELTA')));
  const dwTerm = dw.units.find((u) => u.id === 'dw-terminator-squad')!;
  assert.equal(dwTerm.rangedWeapons.find((w) => w.id === 'dw-term-pc-s')!.strength, 7);
  assert.equal(dwTerm.rangedWeapons.find((w) => w.id === 'dw-term-pc-o')!.strength, 8);
  const talon = dw.units.find((u) => u.id === 'dw-talonstrike-kill-team')!;
  assert.ok(talon.keywords.includes('TACTICUS') && talon.keywords.includes('GRAVIS'));

  // 3. Space Marines
  const sm = getFactionConfig('space-marines');
  const lrc = sm.units.find((u) => u.id === 'sm-land-raider-crusader')!;
  assert.equal(lrc.rangedWeapons.find((w) => w.id === 'lrc-mm')?.damage, 'D3+2');
  const out = sm.units.find((u) => u.id === 'sm-outrider-squad')!;
  assert.equal(out.rangedWeapons.find((w) => w.id === 'out-tbr')?.skill, '3+');
  const chapBike = sm.units.find((u) => u.id === 'sm-chaplain-on-bike')!;
  assert.ok(chapBike.rangedWeapons.find((w) => w.id === 'chapb-tbr')?.keywords.includes('ASSAULT'));
  const aggr = sm.units.find((u) => u.id === 'sm-aggressor-squad')!;
  assert.equal(
    aggr.rangedWeapons
      .find((w) => w.id === 'agg-bsg')
      ?.keywords.some((k) => /CLOSE[- ]?RANGE|CLOSE[- ]?QUARTERS/i.test(k)),
    false
  );

  // 4. Black Templars
  const bt = getFactionConfig('black-templars');
  const grim = bt.units.find((u) => u.id === 'bt-chaplain-grimaldus')!;
  assert.ok(grim.abilities.some((a) => a.id === 'bt-grim-relics' && (a.textZh ?? '').includes('若仍有 Cenobyte Servitor')));

  // 5. Custodes
  const cust = getFactionConfig('adeptus-custodes');
  const lions = cust.detachments.find((d) => d.id === 'cust-lions-of-the-emperor')!;
  const unleash = lions.stratagems.find((s) => s.id === 'strat-cust-le-unleash-lions')!;
  assert.ok(unleash.effectZh?.includes('不可復用') && unleash.effectZh?.includes('起始兵力為 1'));

  // 6. Ultramarines non-UM Adeptus Astartes unit exclusion
  const um = getFactionConfig('ultramarines');
  const illegalUmRoster: ArmyRoster = {
    ...um.defaultRoster,
    units: [
      ...um.defaultRoster.units,
      {
        instanceId: 'illegal-rg',
        unitId: 'sm-kayvaan-shrike',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
    ],
  };
  const umEval = evaluateRoster(illegalUmRoster, um.baseline);
  assert.ok(
    umEval.issues.some((i) => i.code === 'UM_NO_OTHER_CHAPTER_UNITS' || i.code === 'FACTION_EXCLUDED_UNIT')
  );

  // 7. Upgrade + Enhancement FAQ mutual exclusion guard
  const tau = getFactionConfig('tau');
  const col = createDefaultRosterUnit(tau.units.find((u) => u.id === 'tau-coldstar')!);
  const badUpgradeEnh = {
    ...tau.defaultRoster,
    units: [
      {
        ...col,
        isWarlord: true,
        enhancementId: 'enh-mk-strike-swiftly',
        upgradeId: 'upg-some-upgrade',
      } as ReturnType<typeof createDefaultRosterUnit> & { upgradeId?: string },
    ],
  };
  const mutexEval = evaluateRoster(badUpgradeEnh, tau.baseline);
  assert.ok(mutexEval.issues.some((i) => i.code === 'UPGRADE_ENHANCEMENT_MUTEX'));
});
