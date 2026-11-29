/**
 * T'au Empire 11th Edition Automated Data Sync Pipeline
 *
 * Usage:
 *   npm run sync:tau                           # Fetch from GitHub BSData/wh40k-11e raw URLs
 *   npm run sync:tau -- --local ./data-raw     # Parse local .cat/.gst and Wahapedia CSV files
 *
 * Non-destructive guarantee:
 *   - Writes normalized English baseline to src/factions/tau/tau_11e.json
 *   - NEVER overwrites existing translations in src/factions/tau/zh-tw-overlay.json
 *   - Outputs src/factions/tau/diff-report.json marking new or hash-changed entries needing translation
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import type {
  FactionBaselineData,
  FactionZhOverlay,
  UnitDatasheet,
  UnitRole,
  WeaponProfile,
} from '../src/types/schema.ts';

const BSDATA_RAW_BASE = 'https://raw.githubusercontent.com/BSData/wh40k-11e/main';
const TAU_CAT_FILENAME = "Xenos - T'au Empire.cat";

export interface DiffReportItem {
  section: 'unit' | 'detachment' | 'enhancement' | 'stratagem';
  id: string;
  nameEn: string;
  reason: 'missing-zh' | 'source-hash-changed';
  newHash: string;
  previousHash?: string;
}

export interface SyncDiffReport {
  generatedAt: string;
  dataVersion: string;
  pendingCount: number;
  items: DiffReportItem[];
}

export function hashText(input: string): string {
  return createHash('sha256').update(input.trim()).digest('hex').slice(0, 12);
}

export function computeDiffReport(
  baseline: FactionBaselineData,
  overlay: FactionZhOverlay
): SyncDiffReport {
  const items: DiffReportItem[] = [];

  for (const det of baseline.detachments) {
    const h = hashText(`${det.nameEn}|${det.ruleName}|${det.ruleText}`);
    const existing = overlay.detachments[det.id];
    if (!existing?.nameZh) {
      items.push({ section: 'detachment', id: det.id, nameEn: det.nameEn, reason: 'missing-zh', newHash: h });
    } else if (existing.sourceHash && existing.sourceHash !== h) {
      items.push({
        section: 'detachment',
        id: det.id,
        nameEn: det.nameEn,
        reason: 'source-hash-changed',
        newHash: h,
        previousHash: existing.sourceHash,
      });
    }

    for (const enh of det.enhancements) {
      const eh = hashText(`${enh.nameEn}|${enh.points}|${enh.textEn}`);
      const exEnh = overlay.enhancements[enh.id];
      if (!exEnh?.nameZh) {
        items.push({ section: 'enhancement', id: enh.id, nameEn: enh.nameEn, reason: 'missing-zh', newHash: eh });
      } else if (exEnh.sourceHash && exEnh.sourceHash !== eh) {
        items.push({
          section: 'enhancement',
          id: enh.id,
          nameEn: enh.nameEn,
          reason: 'source-hash-changed',
          newHash: eh,
          previousHash: exEnh.sourceHash,
        });
      }
    }

    for (const st of det.stratagems) {
      const sh = hashText(`${st.nameEn}|${st.cp}|${st.effectEn}`);
      const exSt = overlay.stratagems[st.id];
      if (!exSt?.nameZh) {
        items.push({ section: 'stratagem', id: st.id, nameEn: st.nameEn, reason: 'missing-zh', newHash: sh });
      } else if (exSt.sourceHash && exSt.sourceHash !== sh) {
        items.push({
          section: 'stratagem',
          id: st.id,
          nameEn: st.nameEn,
          reason: 'source-hash-changed',
          newHash: sh,
          previousHash: exSt.sourceHash,
        });
      }
    }
  }

  for (const unit of baseline.units) {
    const uh = hashText(
      `${unit.nameEn}|${JSON.stringify(unit.stats)}|${JSON.stringify(unit.pointsTiers)}|${unit.abilities.map((a) => a.textEn).join(';')}`
    );
    const exU = overlay.units[unit.id];
    if (!exU?.nameZh) {
      items.push({ section: 'unit', id: unit.id, nameEn: unit.nameEn, reason: 'missing-zh', newHash: uh });
    } else if (exU.sourceHash && exU.sourceHash !== uh) {
      items.push({
        section: 'unit',
        id: unit.id,
        nameEn: unit.nameEn,
        reason: 'source-hash-changed',
        newHash: uh,
        previousHash: exU.sourceHash,
      });
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    dataVersion: baseline.dataVersion,
    pendingCount: items.length,
    items,
  };
}

function asArray<T>(val: T | T[] | undefined): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function mapCategoryToRole(categories: string[]): UnitRole {
  const upper = categories.map((c) => c.toUpperCase());
  if (upper.some((c) => c.includes('EPIC HERO'))) return 'Epic Hero';
  if (upper.some((c) => c.includes('CHARACTER'))) return 'Character';
  if (upper.some((c) => c.includes('BATTLELINE'))) return 'Battleline';
  if (upper.some((c) => c.includes('DEDICATED TRANSPORT'))) return 'Dedicated Transport';
  return 'Other';
}

export function parseBSDataTauCatalogue(xmlText: string): UnitDatasheet[] {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    textNodeName: '#text',
  });
  const doc = parser.parse(xmlText) as { catalogue?: Record<string, unknown> };
  const root = doc.catalogue;
  if (!root) throw new Error('Invalid BSData .cat XML: missing <catalogue> root.');

  const entries = asArray<Record<string, unknown>>(
    (root.sharedSelectionEntries as { selectionEntry?: unknown })?.selectionEntry as Record<string, unknown>[]
  );

  const units: UnitDatasheet[] = [];

  for (const entry of entries) {
    const type = String(entry['@_type'] ?? '').toLowerCase();
    if (type !== 'unit' && type !== 'model') continue;
    if (String(entry['@_hidden'] ?? 'false') === 'true') continue;

    const nameEn = String(entry['@_name'] ?? 'Unknown Unit');
    const id = `tau-${nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const costs = asArray<Record<string, unknown>>(
      (entry.costs as { cost?: unknown })?.cost as Record<string, unknown>[]
    );
    const ptsNode = costs.find((c) => String(c['@_name'] ?? '').toLowerCase().includes('pt'));
    const basePoints = ptsNode ? Math.round(parseFloat(String(ptsNode['@_value'] ?? '0')) || 0) : 0;

    const catLinks = asArray<Record<string, unknown>>(
      (entry.categoryLinks as { categoryLink?: unknown })?.categoryLink as Record<string, unknown>[]
    );
    const keywords = catLinks.map((c) => String(c['@_name'] ?? '').toUpperCase()).filter(Boolean);
    const role = mapCategoryToRole(keywords);

    const profiles = asArray<Record<string, unknown>>(
      (entry.profiles as { profile?: unknown })?.profile as Record<string, unknown>[]
    );
    const stats: UnitDatasheet['stats'] = { m: '6"', t: 4, sv: '4+', w: 2, ld: '7+', oc: 1 };
    const rangedWeapons: WeaponProfile[] = [];
    const meleeWeapons: WeaponProfile[] = [];

    for (const p of profiles) {
      const typeName = String(p['@_typeName'] ?? '').toLowerCase();
      const chars = asArray<Record<string, unknown>>(
        (p.characteristics as { characteristic?: unknown })?.characteristic as Record<string, unknown>[]
      );
      const getChar = (names: string[]): string | undefined => {
        const hit = chars.find((c) => names.includes(String(c['@_name'] ?? '').toLowerCase()));
        return hit ? String(hit['#text'] ?? hit['@_value'] ?? '').trim() : undefined;
      };

      if (typeName === 'unit' || typeName === 'model') {
        stats.m = getChar(['m']) ?? stats.m;
        stats.t = parseInt(getChar(['t']) ?? '4', 10) || 4;
        stats.sv = getChar(['sv']) ?? stats.sv;
        const inv = getChar(['insv', 'inv', 'invulnerable save']);
        if (inv && inv !== '-') stats.invuln = inv;
        stats.w = parseInt(getChar(['w']) ?? '2', 10) || 2;
        stats.ld = getChar(['ld']) ?? stats.ld;
        stats.oc = parseInt(getChar(['oc']) ?? '1', 10) || 1;
      } else if (typeName.includes('weapon')) {
        const isMelee = typeName.includes('melee');
        const wName = String(p['@_name'] ?? 'Weapon');
        const kwText = getChar(['keywords', 'abilities']) ?? '';
        const wp: WeaponProfile = {
          id: `${id}-w-${rangedWeapons.length + meleeWeapons.length}`,
          nameEn: wName,
          type: isMelee ? 'melee' : 'ranged',
          range: getChar(['range']) ?? (isMelee ? 'Melee' : '18"'),
          attacks: getChar(['a', 'attacks']) ?? '1',
          skill: getChar(['bs', 'ws']) ?? '4+',
          strength: parseInt(getChar(['s', 'strength']) ?? '5', 10) || 5,
          ap: parseInt(getChar(['ap']) ?? '0', 10) || 0,
          damage: getChar(['d', 'damage']) ?? '1',
          keywords: kwText && kwText !== '-' ? kwText.split(',').map((s) => s.trim().toUpperCase()) : [],
        };
        if (isMelee) meleeWeapons.push(wp);
        else rangedWeapons.push(wp);
      }
    }

    units.push({
      id,
      nameEn,
      role,
      maxCopies: role === 'Epic Hero' ? 1 : role === 'Battleline' || role === 'Dedicated Transport' ? 6 : 3,
      pointsTiers: [{ models: 1, basePoints }],
      stats,
      keywords,
      factionKeywords: ["T'AU EMPIRE"],
      rangedWeapons,
      meleeWeapons,
      wargearOptions: [],
      abilities: [],
    });
  }

  return units;
}

async function runCli() {
  const args = process.argv.slice(2);
  const localIdx = args.indexOf('--local');
  const localDir = localIdx >= 0 ? resolve(args[localIdx + 1] ?? './data-raw') : null;

  const tauDir = resolve(process.cwd(), 'src/factions/tau');
  const baselinePath = join(tauDir, 'tau_11e.json');
  const overlayPath = join(tauDir, 'zh-tw-overlay.json');
  const diffPath = join(tauDir, 'diff-report.json');

  const currentBaseline = JSON.parse(readFileSync(baselinePath, 'utf-8')) as FactionBaselineData;
  const overlay = JSON.parse(readFileSync(overlayPath, 'utf-8')) as FactionZhOverlay;

  let catXml: string | null = null;

  if (localDir && existsSync(join(localDir, TAU_CAT_FILENAME))) {
    console.log(`[sync-tau] Reading local BSData catalogue from ${join(localDir, TAU_CAT_FILENAME)}`);
    catXml = readFileSync(join(localDir, TAU_CAT_FILENAME), 'utf-8');
  } else {
    const url = `${BSDATA_RAW_BASE}/${encodeURIComponent(TAU_CAT_FILENAME)}`;
    console.log(`[sync-tau] Attempting to fetch ${url} ...`);
    try {
      const res = await fetch(url);
      if (res.ok) {
        catXml = await res.text();
        console.log('[sync-tau] Downloaded live BSData/wh40k-11e catalogue successfully.');
      } else {
        console.warn(`[sync-tau] Remote returned HTTP ${res.status}; keeping existing baseline and refreshing diff report.`);
      }
    } catch {
      console.warn('[sync-tau] Network unavailable; preserving existing baseline and generating diff-report.json.');
    }
  }

  let nextBaseline = currentBaseline;
  if (catXml) {
    const parsedUnits = parseBSDataTauCatalogue(catXml);
    if (parsedUnits.length > 0) {
      nextBaseline = {
        ...currentBaseline,
        isMockSample: false,
        dataVersion: `11e-bsdata-${new Date().toISOString().slice(0, 10)}`,
        lastSyncedAt: new Date().toISOString(),
        units: parsedUnits,
      };
      writeFileSync(baselinePath, JSON.stringify(nextBaseline, null, 2), 'utf-8');
      console.log(`[sync-tau] Wrote ${parsedUnits.length} units to ${baselinePath}`);
    }
  }

  const diffReport = computeDiffReport(nextBaseline, overlay);
  writeFileSync(diffPath, JSON.stringify(diffReport, null, 2), 'utf-8');
  console.log(`[sync-tau] Wrote diff report (${diffReport.pendingCount} pending translations) to ${diffPath}`);
}

// Run CLI only when executed directly
if (process.argv[1]?.endsWith('sync-tau-data.ts')) {
  runCli().catch((err) => {
    console.error('[sync-tau] Fatal error:', err);
    process.exit(1);
  });
}
