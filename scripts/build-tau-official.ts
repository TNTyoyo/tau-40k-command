import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { FactionBaselineData, FactionZhOverlay, UnitDatasheet } from '../src/types/schema.ts';
import { OFFICIAL_TAU_DETACHMENTS } from './tau-detachments-official.ts';
import { OFFICIAL_TAU_UNITS } from './tau-units-official.ts';
import { TAU_WARGEAR_ENRICHMENTS } from './tau-wargear-rules.ts';

const units: UnitDatasheet[] = [];
const overlayUnits: FactionZhOverlay['units'] = {};

for (const seed of OFFICIAL_TAU_UNITS) {
  const enrich = TAU_WARGEAR_ENRICHMENTS[seed.id];
  const mergedRanged = enrich?.replaceBaseRanged
    ? [...(enrich.extraRanged ?? [])]
    : [...seed.ranged, ...(enrich?.extraRanged ?? [])];
  const mergedMelee = [...seed.melee, ...(enrich?.extraMelee ?? [])];
  const maxCopies =
    seed.role === 'Epic Hero'
      ? 1
      : seed.role === 'Battleline' || seed.role === 'Dedicated Transport'
        ? 6
        : 3;

  units.push({
    id: seed.id,
    nameEn: seed.nameEn,
    role: seed.role,
    subRole: seed.subRole,
    isFortification: seed.isFortification,
    isLegends: seed.isLegends,
    maxCopies,
    pointsTiers: seed.tiers,
    stats: seed.stats,
    keywords: seed.keywords,
    factionKeywords: ["T'AU EMPIRE"],
    rangedWeapons: mergedRanged.map(({ nameZh: _zh, ...rest }) => rest),
    meleeWeapons: mergedMelee.map(({ nameZh: _zh, ...rest }) => rest),
    wargearOptions: enrich?.wargearOptions ?? seed.wargearOptions ?? [],
    droneRule: enrich?.droneRule,
    abilities: seed.abilities.map(({ textZh: _zh, ...rest }) => rest),
    leaderTargets: seed.leaderTargets,
    transportCapacity: seed.transportCapacity,
    oncePerBattleAbilities: seed.oncePerBattleAbilities,
    preGameTags: seed.preGameTags,
  });

  const weaponsZh: Record<string, string> = {};
  for (const w of [...mergedRanged, ...mergedMelee]) weaponsZh[w.id] = w.nameZh;

  const abilitiesZh: Record<string, string> = {};
  for (const ab of seed.abilities) abilitiesZh[ab.id] = ab.textZh;

  overlayUnits[seed.id] = {
    nameZh: seed.nameZh,
    weaponsZh,
    abilitiesZh,
  };
}

const baseline: FactionBaselineData = {
  factionId: 'tau',
  nameEn: "T'au Empire",
  isMockSample: false,
  dataVersion: '11e-MFM-v1.4-App-v2.8.1',
  lastSyncedAt: new Date().toISOString(),
  armyRuleNameEn: 'For the Greater Good',
  armyRuleTextEn:
    'At the start of your Shooting phase, select eligible Observer units (not Battle-shocked, not Fortifications) to Spot visible enemy units. Guided units targeting a Spotted unit improve Ballistic Skill by 1, and if the Observer has the MARKERLIGHT keyword, their ranged weapons also gain [IGNORES COVER].',
  droneGlobalNoteEn:
    'Drones are Wargear Tokens, NOT models: they do not count towards Starting Strength, Blast, coherency, or wound allocation.',
  detachments: OFFICIAL_TAU_DETACHMENTS.detachments,
  units,
};

const overlay: FactionZhOverlay = {
  factionId: 'tau',
  factionNameZh: '鈦帝國',
  armyRuleNameZh: '為了上上善道 (For the Greater Good)',
  armyRuleTextZh:
    '射擊階段開始時，指定未震懾的「觀測單位」標記可見敵軍。其餘「引導單位」射擊被標記目標時 BS 改善 1；若觀測單位具備 [MARKERLIGHT] 關鍵字，同時獲得 [無視掩體]。',
  droneGlobalNoteZh:
    '無人機為裝備標記物（Token），不算模型、不可分配傷害、不計入爆炸 [BLAST] 或起始人數。',
  detachments: OFFICIAL_TAU_DETACHMENTS.overlayDetachments,
  enhancements: OFFICIAL_TAU_DETACHMENTS.overlayEnhancements,
  stratagems: OFFICIAL_TAU_DETACHMENTS.overlayStratagems,
  units: overlayUnits,
};

const tauDir = resolve(process.cwd(), 'src/factions/tau');
writeFileSync(join(tauDir, 'tau_11e.json'), JSON.stringify(baseline, null, 2), 'utf-8');
writeFileSync(join(tauDir, 'zh-tw-overlay.json'), JSON.stringify(overlay, null, 2), 'utf-8');

const stdCount = units.filter((u) => !u.isLegends).length;
const legCount = units.filter((u) => u.isLegends).length;
console.log(
  `[build-tau-official] Generated ${units.length} units (${stdCount} standard + ${legCount} legends) and ${baseline.detachments.length} detachments.`
);
