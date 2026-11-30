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
 * Models with the ANATHEMA PSYKANA keyword cannot be selected as Warlord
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
    const isAnathema = ds.keywords.some((k) => k.toUpperCase() === 'ANATHEMA PSYKANA');
    if (isAnathema) {
      issues.push({
        severity: 'error',
        code: 'ANATHEMA_PSYKANA_WARLORD_FORBIDDEN',
        messageZh: `靜默修女戰帥限制：「${ds.nameZh ?? ds.nameEn}」具備 [靜默修女] (ANATHEMA PSYKANA) 關鍵字，不可擔任戰帥（除非選用「靜默守望 Null Maiden Vigil」分遣隊）！`,
      });
    }
  }
  return issues;
};

export const CUSTODES_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  validateUniqueShieldHost,
  validateAnathemaPsykanaWarlord,
];
