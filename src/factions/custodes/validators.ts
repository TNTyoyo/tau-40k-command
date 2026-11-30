import type { FactionRosterValidator } from '../../core/faction-config.ts';
import type { ValidationIssue } from '../../types/schema.ts';

export const NULL_MAIDEN_VIGIL_DETACHMENT_ID = 'cust-null-maiden-vigil';

/**
 * Adeptus Custodes Rule: Unique: Shield Host
 * An army cannot select more than one detachment carrying the [Shield Host] exclusive tag.
 */
export const validateUniqueShieldHost: FactionRosterValidator = ({ selectedDetachments }) => {
  const shieldHosts = selectedDetachments.filter((d) => d.exclusiveTag === 'Shield Host');
  if (shieldHosts.length > 1) {
    const names = shieldHosts.map((d) => d.nameZh ?? d.nameEn).join('、');
    return [
      {
        severity: 'error',
        code: 'CUSTODES_SHIELD_HOST_CONFLICT',
        messageZh: `盾衛軍團互斥 [Unique: Shield Host]：至多只能選擇 1 個 [Shield Host] 分遣隊，不可同時選擇 ${names}！`,
      },
    ];
  }
  return [];
};

/**
 * Adeptus Custodes Rule: Anathema Psykana Warlord Restriction
 * Models with the ANATHEMA PSYKANA keyword (in keywords or factionKeywords) cannot be selected as Warlord
 * unless the Null Maiden Vigil detachment is active in the roster.
 */
export const validateAnathemaPsykanaWarlord: FactionRosterValidator = ({ roster, unitMap }) => {
  const hasNullMaidenVigil = roster.selectedDetachmentIds.includes(NULL_MAIDEN_VIGIL_DETACHMENT_ID);
  if (hasNullMaidenVigil) return [];

  const issues: ValidationIssue[] = [];
  for (const ru of roster.units) {
    if (!ru.isWarlord) continue;
    const ds = unitMap.get(ru.unitId);
    if (!ds) continue;
    const allKws = [...ds.keywords, ...ds.factionKeywords].map((k) => k.toUpperCase());
    if (allKws.includes('ANATHEMA PSYKANA')) {
      issues.push({
        severity: 'error',
        code: 'ANATHEMA_PSYKANA_WARLORD_FORBIDDEN',
        messageZh: `靜默修女戰帥限制：「${ds.nameZh ?? ds.nameEn}」具備 [靜默修女] (ANATHEMA PSYKANA) 關鍵字，不可擔任戰帥（除非選用「靜默守望 Null Maiden Vigil」分遣隊）！`,
      });
    }
  }
  return issues;
};

/**
 * Adeptus Custodes Supreme Commander Rule:
 * If Trajann Valoris (or any unit with SUPREME COMMANDER) is included in the army, he must be the Warlord.
 */
export const validateTrajannSupremeCommander: FactionRosterValidator = ({ roster, unitMap }) => {
  let supremeName: string | null = null;
  let supremeIsWarlord = false;

  for (const ru of roster.units) {
    const ds = unitMap.get(ru.unitId);
    const isSupreme =
      ru.unitId === 'cust-trajann-valoris' ||
      Boolean(ds?.keywords.some((k) => k.toUpperCase() === 'SUPREME COMMANDER'));
    if (isSupreme) {
      supremeName = ds?.nameZh ?? ds?.nameEn ?? '圖拉真・瓦洛里斯 (Trajann Valoris)';
      if (ru.isWarlord) supremeIsWarlord = true;
    }
  }

  if (supremeName && !supremeIsWarlord) {
    return [
      {
        severity: 'error',
        code: 'SUPREME_COMMANDER_WARLORD',
        messageZh: `最高指揮官 (Supreme Commander) 規則：若軍隊包含「${supremeName}」，必須由其擔任戰帥 (Warlord)！`,
      },
    ];
  }
  return [];
};

export const CUSTODES_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  validateUniqueShieldHost,
  validateAnathemaPsykanaWarlord,
  validateTrajannSupremeCommander,
];
