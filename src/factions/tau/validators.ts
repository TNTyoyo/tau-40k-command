import type { FactionRosterValidator } from '../../core/faction-config.ts';
import type { ValidationIssue } from '../../types/schema.ts';

/**
 * T'au Empire Faction Rule:
 * Commander Farsight and Ethereal units cannot be included in the same army.
 */
export const validateFarsightEtherealMutex: FactionRosterValidator = ({ roster, unitMap }) => {
  let hasFarsight = false;
  let hasEthereal = false;

  for (const ru of roster.units) {
    const ds = unitMap.get(ru.unitId);
    if (ru.unitId === 'tau-farsight' || ds?.nameEn.toLowerCase().includes('farsight')) {
      hasFarsight = true;
    }
    if (
      ru.unitId === 'tau-ethereal' ||
      ds?.keywords.some((k) => k.toUpperCase() === 'ETHEREAL')
    ) {
      hasEthereal = true;
    }
  }

  if (hasFarsight && hasEthereal) {
    return [
      {
        severity: 'error',
        code: 'FARSIGHT_ETHEREAL_CONFLICT',
        messageZh:
          '陣營編制衝突：不可同時包含「指揮官遠見 (Commander Farsight)」與「以太 (Ethereal)」單位！',
      },
    ];
  }
  return [];
};

/**
 * T'au Empire Supreme Commander Rule:
 * If Commander Shadowsun is included in the army, she must be the Warlord.
 */
export const validateShadowsunSupremeCommander: FactionRosterValidator = ({ roster }) => {
  let hasShadowsun = false;
  let shadowsunIsWarlord = false;

  for (const ru of roster.units) {
    if (ru.unitId === 'tau-shadowsun') {
      hasShadowsun = true;
      if (ru.isWarlord) shadowsunIsWarlord = true;
    }
  }

  const issues: ValidationIssue[] = [];
  if (hasShadowsun && !shadowsunIsWarlord) {
    issues.push({
      severity: 'error',
      code: 'SUPREME_COMMANDER_WARLORD',
      messageZh:
        '最高指揮官 (Supreme Commander) 規則：若軍隊包含「指揮官影陽 (Commander Shadowsun)」，必須由其擔任戰帥 (Warlord)！',
    });
  }
  return issues;
};

export const TAU_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  validateFarsightEtherealMutex,
  validateShadowsunSupremeCommander,
];
