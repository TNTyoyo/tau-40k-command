import { fileURLToPath } from 'node:url';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import { listFactionConfigs } from '../src/core/faction-registry.ts';
import {
  findGlossaryEntry,
  formatKeywordZh,
  formatRoleZh,
} from '../src/core/glossary-dict.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import type { RosterUnit, UnitDatasheet } from '../src/types/schema.ts';

export interface AuditFinding {
  factionId: string;
  unitId?: string;
  unitName?: string;
  category:
    | 'invalid-unit-stats'
    | 'invalid-weapon-schema'
    | 'empty-weapon-list'
    | 'weapon-count-anomaly'
    | 'wargear-sync-error'
    | 'missing-translation'
    | 'missing-glossary'
    | 'invalid-leader-target'
    | 'detachment-schema-error'
    | 'starter-roster-error';
  message: string;
}

export interface FactionAuditSummary {
  factionId: string;
  nameZh: string;
  nameEn: string;
  nonLegendsUnits: number;
  legendsUnits: number;
  totalUnits: number;
  detachments: number;
  invalidStats: number;
  invalidWeapons: number;
  emptyWeaponLists: number;
  weaponCountAnomalies: number;
  wargearSyncErrors: number;
  brokenGlossaryLinks: number;
  missingTranslations: number;
  invalidLeaderTargets: number;
  defaultRosterPoints: number;
  defaultRosterLimit: number;
  defaultRosterErrors: number;
  starter1000Points: number | null;
  starter1000Limit: number | null;
  starter1000Errors: number;
  findings: AuditFinding[];
}

export interface SitewideAuditReport {
  factions: FactionAuditSummary[];
  totalErrors: number;
  findings: AuditFinding[];
}

function buildRosterUnitForTier(unit: UnitDatasheet, modelCount: number): RosterUnit {
  const base = createDefaultRosterUnit(unit);
  const defaultPerModelChoices = base.modelSelections[0]?.choices ?? {};
  const modelSelections = Array.from({ length: modelCount }, (_, idx) => {
    const existing = base.modelSelections[idx];
    if (existing) {
      return { ...existing, choices: { ...existing.choices } };
    }
    return {
      modelIndex: idx + 1,
      label: `模型 #${idx + 1}`,
      choices: { ...defaultPerModelChoices },
    };
  });
  return {
    ...base,
    modelCount,
    unitWideChoices: { ...base.unitWideChoices },
    modelSelections,
  };
}

/**
 * Uncontrolled specialist/leader/heavy weapon names that should never blindly multiply
 * by full squad modelCount (>= 3 models) without fixedCount or a wargearOption cap.
 */
const SUSPICIOUS_SQUAD_MULTIPLIED_WEAPON_RE =
  /\b(boss|nob|shas'ui|support turret|ds8|vexilla|breacha ram|wreckin' ball|big shoota|kustom mega-blasta|kustom shoota|power klaw|killsaw|kombi-weapon)\b/i;

/**
 * Units where every model legitimately carries a weapon matching the regex above
 * (e.g. Nobz / Meganobz units where every model is a Nob/Meganob).
 */
const SQUAD_WIDE_ELITE_WEAPON_EXEMPTIONS = new Set<string>([
  'ork-nobz',
  'ork-meganobz',
  'ork-flash-gitz',
  'ork-burna-boyz',
  'ork-lootas',
]);

export function runSitewideFactionAudit(): SitewideAuditReport {
  const configs = listFactionConfigs();
  const summaries: FactionAuditSummary[] = [];
  const allFindings: AuditFinding[] = [];

  for (const cfg of configs) {
    const faction = cfg.baseline;
    const fid = cfg.id;
    const findings: AuditFinding[] = [];
    const unitIdSet = new Set(faction.units.map((u) => u.id));

    let invalidStats = 0;
    let invalidWeapons = 0;
    let emptyWeaponLists = 0;
    let weaponCountAnomalies = 0;
    let wargearSyncErrors = 0;
    let brokenGlossaryLinks = 0;
    let missingTranslations = 0;
    let invalidLeaderTargets = 0;

    const record = (finding: AuditFinding) => {
      findings.push(finding);
      allFindings.push(finding);
      switch (finding.category) {
        case 'invalid-unit-stats':
          invalidStats += 1;
          break;
        case 'invalid-weapon-schema':
          invalidWeapons += 1;
          break;
        case 'empty-weapon-list':
          emptyWeaponLists += 1;
          break;
        case 'weapon-count-anomaly':
          weaponCountAnomalies += 1;
          break;
        case 'wargear-sync-error':
          wargearSyncErrors += 1;
          break;
        case 'missing-glossary':
          brokenGlossaryLinks += 1;
          break;
        case 'missing-translation':
          missingTranslations += 1;
          break;
        case 'invalid-leader-target':
          invalidLeaderTargets += 1;
          break;
      }
    };

    const checkedTranslation = new Set<string>();
    const checkedGlossary = new Set<string>();

    for (const unit of faction.units) {
      const unitName = unit.nameZh ?? unit.nameEn;

      // 0. Strict UnitStats schema validation (prevent undefined/blank M/T/Sv/W/Ld/OC)
      const st = unit.stats as unknown as Record<string, unknown> | undefined;
      if (!st || typeof st !== 'object') {
        record({
          factionId: fid,
          unitId: unit.id,
          unitName,
          category: 'invalid-unit-stats',
          message: `${unit.id} 缺少 stats 物件`,
        });
      } else {
        const strFields: Array<['m' | 'sv' | 'ld', string]> = [
          ['m', 'M'],
          ['sv', 'Sv'],
          ['ld', 'Ld'],
        ];
        for (const [k, label] of strFields) {
          if (typeof st[k] !== 'string' || String(st[k]).trim() === '') {
            record({
              factionId: fid,
              unitId: unit.id,
              unitName,
              category: 'invalid-unit-stats',
              message: `${unit.id} stats.${k} (${label}) 缺失或為空字串`,
            });
          }
        }
        const numFields: Array<['t' | 'w' | 'oc', string, number]> = [
          ['t', 'T', 1],
          ['w', 'W', 1],
          ['oc', 'OC', 0],
        ];
        for (const [k, label, minVal] of numFields) {
          const val = st[k];
          if (typeof val !== 'number' || !Number.isFinite(val) || val < minVal) {
            record({
              factionId: fid,
              unitId: unit.id,
              unitName,
              category: 'invalid-unit-stats',
              message: `${unit.id} stats.${k} (${label}) 數值無效：${String(val)}`,
            });
          }
        }
      }

      // 0.5. Strict WeaponProfile schema validation (unique id, valid type, non-empty A/BS/WS/S/AP/D)
      const seenWeaponIds = new Set<string>();
      const weaponGroups: Array<['ranged' | 'melee', typeof unit.rangedWeapons]> = [
        ['ranged', unit.rangedWeapons],
        ['melee', unit.meleeWeapons],
      ];
      for (const [expectedType, wList] of weaponGroups) {
        for (let wi = 0; wi < wList.length; wi++) {
          const w = wList[wi] as unknown as Record<string, unknown>;
          const wid = typeof w.id === 'string' ? w.id.trim() : '';
          if (!wid) {
            record({
              factionId: fid,
              unitId: unit.id,
              unitName,
              category: 'invalid-weapon-schema',
              message: `${unit.id} ${expectedType}[${wi}] (${String(w.nameEn ?? '?')}) 缺少 weapon.id`,
            });
          } else if (seenWeaponIds.has(wid)) {
            record({
              factionId: fid,
              unitId: unit.id,
              unitName,
              category: 'invalid-weapon-schema',
              message: `${unit.id} 武器 id="${wid}" 重複（將導致武器合併與數量倍增）`,
            });
          } else {
            seenWeaponIds.add(wid);
          }

          if (w.type !== expectedType) {
            record({
              factionId: fid,
              unitId: unit.id,
              unitName,
              category: 'invalid-weapon-schema',
              message: `${unit.id} 武器 "${String(w.nameEn ?? wid)}" type="${String(w.type)}" 與欄位不符（應為 "${expectedType}"）`,
            });
          }

          for (const fk of ['nameEn', 'range', 'attacks', 'skill', 'damage']) {
            if (typeof w[fk] !== 'string' || String(w[fk]).trim() === '') {
              record({
                factionId: fid,
                unitId: unit.id,
                unitName,
                category: 'invalid-weapon-schema',
                message: `${unit.id} 武器 "${String(w.nameEn ?? wid)}" 缺少 ${fk}`,
              });
            }
          }
          if (typeof w.strength !== 'number' || !Number.isFinite(w.strength) || w.strength < 0) {
            record({
              factionId: fid,
              unitId: unit.id,
              unitName,
              category: 'invalid-weapon-schema',
              message: `${unit.id} 武器 "${String(w.nameEn ?? wid)}" strength 無效：${String(w.strength)}`,
            });
          }
          if (typeof w.ap !== 'number' || !Number.isFinite(w.ap) || w.ap > 0) {
            record({
              factionId: fid,
              unitId: unit.id,
              unitName,
              category: 'invalid-weapon-schema',
              message: `${unit.id} 武器 "${String(w.nameEn ?? wid)}" ap 無效：${String(w.ap)}`,
            });
          }
        }
      }

      const allWeaponMap = new Map(
        [...unit.rangedWeapons, ...unit.meleeWeapons].map((w) => [w.id, w])
      );

      // Determine unique min & max tiers to audit
      const tierCounts = Array.from(
        new Set([
          unit.pointsTiers[0]?.models ?? 1,
          unit.pointsTiers[unit.pointsTiers.length - 1]?.models ?? 1,
        ])
      );

      // Option-controlled weapon IDs
      const optionControlledIds = new Set<string>();
      for (const opt of unit.wargearOptions) {
        for (const ch of opt.choices) {
          for (const wid of ch.addsWeaponIds ?? []) optionControlledIds.add(wid);
          for (const wid of ch.replacesWeaponIds ?? []) optionControlledIds.add(wid);
        }
      }

      // 1. Default loadout audit across min & max tiers
      const isIntentionallyWeaponlessFortification =
        Boolean(unit.isFortification) &&
        unit.rangedWeapons.length === 0 &&
        unit.meleeWeapons.length === 0;

      for (const modelCount of tierCounts) {
        const defaultRu = buildRosterUnitForTier(unit, modelCount);
        const res = resolveUnitLoadout(unit, defaultRu, fid);
        const totalWeapons = res.rangedWeapons.length + res.meleeWeapons.length;

        if (totalWeapons === 0 && !isIntentionallyWeaponlessFortification) {
          record({
            factionId: fid,
            unitId: unit.id,
            unitName,
            category: 'empty-weapon-list',
            message: `${unit.id} (${modelCount}m) 預設裝備解析結果為 0 把武器（空白武器表）`,
          });
        }

        if (res.issues.length > 0) {
          record({
            factionId: fid,
            unitId: unit.id,
            unitName,
            category: 'wargear-sync-error',
            message: `${unit.id} (${modelCount}m) 預設裝備產生違規警告：${res.issues.map((i) => i.code).join(', ')}`,
          });
        }

        const maxReasonableWeaponCount = Math.max(4, modelCount * 4);
        for (const entry of [...res.rangedWeapons, ...res.meleeWeapons]) {
          if (
            !Number.isFinite(entry.equippedCount) ||
            entry.equippedCount <= 0 ||
            entry.equippedCount > maxReasonableWeaponCount
          ) {
            record({
              factionId: fid,
              unitId: unit.id,
              unitName,
              category: 'weapon-count-anomaly',
              message: `${unit.id} (${modelCount}m) 武器 ${entry.weapon.id} 數量異常：×${entry.equippedCount}（合理上限 ${maxReasonableWeaponCount}）`,
            });
          }

          // Check uncontrolled specialist/leader weapon multiplied across multi-model squad
          if (
            modelCount >= 3 &&
            !optionControlledIds.has(entry.weapon.id) &&
            entry.weapon.fixedCount === undefined &&
            !SQUAD_WIDE_ELITE_WEAPON_EXEMPTIONS.has(unit.id) &&
            SUSPICIOUS_SQUAD_MULTIPLIED_WEAPON_RE.test(entry.weapon.nameEn) &&
            entry.equippedCount === modelCount
          ) {
            record({
              factionId: fid,
              unitId: unit.id,
              unitName,
              category: 'weapon-count-anomaly',
              message: `${unit.id} (${modelCount}m) 武器 "${entry.weapon.nameEn}" (${entry.weapon.id}) 未設 fixedCount/wargearOption 而被乘以整隊人數 ×${entry.equippedCount}`,
            });
          }
        }
      }

      // 2. Wargear Option & Choice exhaustive audit
      for (const opt of unit.wargearOptions) {
        const defaultChoiceExists = opt.choices.some((c) => c.id === opt.defaultChoiceId);
        if (!defaultChoiceExists) {
          record({
            factionId: fid,
            unitId: unit.id,
            unitName,
            category: 'wargear-sync-error',
            message: `${unit.id} 裝備選項 ${opt.id} 的 defaultChoiceId="${opt.defaultChoiceId}" 不存在`,
          });
        }

        for (const ch of opt.choices) {
          // Verify referenced weapon IDs exist on datasheet
          for (const wid of ch.addsWeaponIds ?? []) {
            if (!allWeaponMap.has(wid)) {
              record({
                factionId: fid,
                unitId: unit.id,
                unitName,
                category: 'wargear-sync-error',
                message: `${unit.id} 選項 ${opt.id}/${ch.id} 的 addsWeaponIds="${wid}" 不存在於單位武器表`,
              });
            }
          }
          for (const wid of ch.replacesWeaponIds ?? []) {
            if (!allWeaponMap.has(wid)) {
              record({
                factionId: fid,
                unitId: unit.id,
                unitName,
                category: 'wargear-sync-error',
                message: `${unit.id} 選項 ${opt.id}/${ch.id} 的 replacesWeaponIds="${wid}" 不存在於單位武器表`,
              });
            }
          }

          // Pick a valid modelCount that satisfies minUnitModels (prefer max tier to also test squad scaling)
          const eligibleTiers = unit.pointsTiers
            .map((t) => t.models)
            .filter((m) => !ch.minUnitModels || m >= ch.minUnitModels);
          const testModelCount =
            eligibleTiers[eligibleTiers.length - 1] ?? unit.pointsTiers[0]?.models ?? 1;

          const testRu = buildRosterUnitForTier(unit, testModelCount);
          if (opt.scope === 'unit-wide') {
            testRu.unitWideChoices[opt.id] = ch.id;
          } else if (opt.scope === 'shasui-only') {
            testRu.modelSelections[0].choices[opt.id] = ch.id;
          } else {
            const targetIdx = opt.excludeLeaderModel && testModelCount > 1 ? 1 : 0;
            testRu.modelSelections[targetIdx].choices[opt.id] = ch.id;
          }

          const res = resolveUnitLoadout(unit, testRu, fid);
          const allResolved = [...res.rangedWeapons, ...res.meleeWeapons];
          const resolvedById = new Map(allResolved.map((e) => [e.weapon.id, e.equippedCount]));

          if (allResolved.length === 0) {
            record({
              factionId: fid,
              unitId: unit.id,
              unitName,
              category: 'empty-weapon-list',
              message: `${unit.id} 切換選項 ${opt.id} → ${ch.id} (${testModelCount}m) 後武器表為空`,
            });
          }

          // Every weapon in addsWeaponIds must appear in resolved weapons
          for (const wid of ch.addsWeaponIds ?? []) {
            const count = resolvedById.get(wid) ?? 0;
            if (count <= 0) {
              record({
                factionId: fid,
                unitId: unit.id,
                unitName,
                category: 'wargear-sync-error',
                message: `${unit.id} 切換選項 ${opt.id} → ${ch.id} 後未同步裝備 "${wid}"`,
              });
            }

            // Single-model / capped weapon must not multiply to full squad size
            if (
              testModelCount >= 3 &&
              (opt.scope === 'shasui-only' ||
                (opt.scope === 'unit-wide' && !opt.applyToModelCount) ||
                (opt.scope === 'per-model' && (ch.maxInUnit === 1 || ch.maxPerNModels !== undefined)))
            ) {
              // Only flag if this weapon wasn't already carried by default by all other models
              const defaultRu = buildRosterUnitForTier(unit, testModelCount);
              const defaultRes = resolveUnitLoadout(unit, defaultRu, fid);
              const defaultCount =
                [...defaultRes.rangedWeapons, ...defaultRes.meleeWeapons].find(
                  (e) => e.weapon.id === wid
                )?.equippedCount ?? 0;
              if (defaultCount === 0 && count >= testModelCount) {
                record({
                  factionId: fid,
                  unitId: unit.id,
                  unitName,
                  category: 'weapon-count-anomaly',
                  message: `${unit.id} (${testModelCount}m) 切換限額裝備 ${opt.id}→${ch.id} 後武器 "${wid}" 錯誤倍增為 ×${count}`,
                });
              }
            }
          }
        }
      }

      // 3. Leader targets referential integrity
      for (const tid of unit.leaderTargets ?? []) {
        if (!unitIdSet.has(tid)) {
          record({
            factionId: fid,
            unitId: unit.id,
            unitName,
            category: 'invalid-leader-target',
            message: `${unit.id} 的 leaderTargets 包含無效單位 ID "${tid}"`,
          });
        }
      }

      // 4. Role, unit keyword, faction keyword & weapon keyword translation + glossary audit
      if (formatRoleZh(unit.role) === unit.role) {
        record({
          factionId: fid,
          unitId: unit.id,
          unitName,
          category: 'missing-translation',
          message: `${unit.id} 角色分類 "${unit.role}" 缺少中文翻譯`,
        });
      }

      const keywordsToCheck = [
        ...unit.keywords,
        ...unit.factionKeywords,
        ...unit.rangedWeapons.flatMap((w) => w.keywords),
        ...unit.meleeWeapons.flatMap((w) => w.keywords),
      ];
      for (const kw of keywordsToCheck) {
        const key = `${fid}::${kw}`;
        if (!checkedTranslation.has(key)) {
          checkedTranslation.add(key);
          const zh = formatKeywordZh(kw);
          if (!/[\u4e00-\u9fff]/.test(zh)) {
            record({
              factionId: fid,
              unitId: unit.id,
              unitName,
              category: 'missing-translation',
              message: `關鍵字 "${kw}" 翻譯為 "${zh}"（缺少繁體中文）`,
            });
          }
        }
        if (!checkedGlossary.has(key)) {
          checkedGlossary.add(key);
          if (!findGlossaryEntry(kw)) {
            record({
              factionId: fid,
              unitId: unit.id,
              unitName,
              category: 'missing-glossary',
              message: `關鍵字 "${kw}" 缺少名詞字典 Glossary 對應條目`,
            });
          }
        }
      }
    }

    // 4.5. Detachment schema integrity (prevent runtime crashes like missing unlockedDispositions)
    for (const det of faction.detachments) {
      if (!Array.isArray(det.unlockedDispositions) || det.unlockedDispositions.length === 0) {
        record({
          factionId: fid,
          category: 'detachment-schema-error',
          message: `分遣隊 ${det.id} (${det.nameZh ?? det.nameEn}) 缺少有效的 unlockedDispositions 陣列`,
        });
      }
    }

    // 5. Clean-localStorage defaultRoster (2,000 pts) & starter1000Roster (1,000 pts) legality
    const defEval = evaluateRoster(cfg.defaultRoster, faction);
    const defLimit = defEval.totalPoints + defEval.remainingPoints;
    const defErrors = defEval.issues.filter((i) => i.severity === 'error');
    if (!defEval.isValid || defErrors.length > 0 || defEval.totalPoints > defLimit) {
      record({
        factionId: fid,
        category: 'starter-roster-error',
        message: `2,000 分預設軍表不合規 (${defEval.totalPoints}/${defLimit} pts): ${defErrors.map((e) => `${e.code}:${e.messageZh}`).join(' | ')}`,
      });
    }

    let starter1000Points: number | null = null;
    let starter1000Limit: number | null = null;
    let starter1000Errors = 0;
    if (cfg.starter1000Roster) {
      const s1kEval = evaluateRoster(cfg.starter1000Roster, faction);
      const s1kLimit = s1kEval.totalPoints + s1kEval.remainingPoints;
      const s1kErrors = s1kEval.issues.filter((i) => i.severity === 'error');
      starter1000Points = s1kEval.totalPoints;
      starter1000Limit = s1kLimit;
      starter1000Errors = s1kErrors.length;
      if (!s1kEval.isValid || s1kErrors.length > 0 || s1kEval.totalPoints > s1kLimit) {
        record({
          factionId: fid,
          category: 'starter-roster-error',
          message: `1,000 分新手軍表不合規 (${s1kEval.totalPoints}/${s1kLimit} pts): ${s1kErrors.map((e) => `${e.code}:${e.messageZh}`).join(' | ')}`,
        });
      }
    }

    const legendsUnits = faction.units.filter((u) => Boolean(u.isLegends)).length;
    const nonLegendsUnits = faction.units.length - legendsUnits;

    summaries.push({
      factionId: fid,
      nameZh: cfg.nameZh,
      nameEn: cfg.nameEn,
      nonLegendsUnits,
      legendsUnits,
      totalUnits: faction.units.length,
      detachments: faction.detachments.length,
      invalidStats,
      invalidWeapons,
      emptyWeaponLists,
      weaponCountAnomalies,
      wargearSyncErrors,
      brokenGlossaryLinks,
      missingTranslations,
      invalidLeaderTargets,
      defaultRosterPoints: defEval.totalPoints,
      defaultRosterLimit: defLimit,
      defaultRosterErrors: defErrors.length,
      starter1000Points,
      starter1000Limit,
      starter1000Errors,
      findings,
    });
  }

  return {
    factions: summaries,
    totalErrors: allFindings.length,
    findings: allFindings,
  };
}

// CLI entrypoint
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const report = runSitewideFactionAudit();
  console.log('\n=== 40K對戰助手 11E 全站已上線陣營資料健康度自動化掃描 ===\n');
  console.table(
    report.factions.map((f) => ({
      陣營: `${f.nameZh} (${f.factionId})`,
      現行單位: f.nonLegendsUnits,
      傳奇單位: f.legendsUnits,
      總單位數: f.totalUnits,
      分遣隊: f.detachments,
      體質異常: f.invalidStats,
      武器異常: f.invalidWeapons,
      空白武器表: f.emptyWeaponLists,
      數量異常: f.weaponCountAnomalies,
      同步異常: f.wargearSyncErrors,
      詞彙斷鏈: f.brokenGlossaryLinks,
      缺中文譯: f.missingTranslations,
      '2000分範本': `${f.defaultRosterPoints}/${f.defaultRosterLimit} (err:${f.defaultRosterErrors})`,
      '1000分範本':
        f.starter1000Points !== null
          ? `${f.starter1000Points}/${f.starter1000Limit} (err:${f.starter1000Errors})`
          : '—',
    }))
  );

  if (report.totalErrors > 0) {
    console.error(`\n❌ 共發現 ${report.totalErrors} 項資料異常：\n`);
    for (const item of report.findings) {
      console.error(`  [${item.factionId}] (${item.category}) ${item.message}`);
    }
    process.exit(1);
  } else {
    console.log('\n✅ 全站所有陣營健康度掃描 100% 通過（0 體質異常 / 0 武器異常 / 0 空白武器表 / 0 數量異常 / 0 詞彙斷鏈 / 0 範本違規）！\n');
  }
}
