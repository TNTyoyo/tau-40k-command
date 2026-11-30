import type { FactionRosterValidator } from '../../core/faction-config.ts';
import type { ValidationIssue } from '../../types/schema.ts';

/**
 * Orks Supreme Commander Rule (11th Edition Codex):
 * If Ghazghkull Thraka (or any unit with SUPREME COMMANDER) is in the army, he must be the Warlord.
 */
export const validateGhazghkullSupremeCommander: FactionRosterValidator = ({
  roster,
  unitMap,
}) => {
  let supremeName: string | null = null;
  let supremeIsWarlord = false;

  for (const ru of roster.units) {
    const ds = unitMap.get(ru.unitId);
    const isSupreme =
      ru.unitId === 'ork-ghazghkull-thraka' ||
      Boolean(ds?.keywords.some((k) => k.toUpperCase() === 'SUPREME COMMANDER'));
    if (isSupreme) {
      supremeName = ds?.nameZh ?? ds?.nameEn ?? '加茲庫爾・斯拉卡 (Ghazghkull Thraka)';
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

/**
 * Orks Enhancement Bearer Keyword Restrictions (11th Edition Codex):
 * Verifies keyword-specific character enhancements (e.g., WARBOSS only, PSYKER only,
 * BIG MEK only, MEGA ARMOUR only, BEAST SNAGGA only, DEFFKILLA WARTRIKE only, etc.).
 */
export const validateOrksEnhancementRestrictions: FactionRosterValidator = ({
  roster,
  unitMap,
  faction,
}) => {
  const enhMap = new Map(
    faction.detachments.flatMap((d) => d.enhancements.map((e) => [e.id, e] as const))
  );
  const issues: ValidationIssue[] = [];

  for (const ru of roster.units) {
    if (!ru.enhancementId) continue;
    const enh = enhMap.get(ru.enhancementId);
    const ds = unitMap.get(ru.unitId);
    if (!enh || !ds || enh.isUpgrade) continue;

    const kws = new Set([...ds.keywords, ...ds.factionKeywords].map((k) => k.toUpperCase()));
    const unitLabel = ds.nameZh ?? ds.nameEn;
    const enhLabel = enh.nameZh ?? enh.nameEn;

    let failReason: string | null = null;
    switch (enh.id) {
      case 'enh-ork-ferocious-showoff':
        if (!kws.has('INFANTRY')) failReason = '僅限具備 [步兵] (INFANTRY) 之歐克角色';
        break;
      case 'enh-ork-tellyporta-boss':
        if (!kws.has('MEGA ARMOUR')) failReason = '僅限具備 [兆甲] (MEGA ARMOUR) 之角色';
        break;
      case 'enh-ork-supa-glowy':
        if (!kws.has('INFANTRY') || ds.id === 'ork-weirdboy')
          failReason = '僅限非怪小子 (WEIRDBOY) 之歐克 [步兵] 角色';
        break;
      case 'enh-ork-targetin-squigs':
        if (!kws.has('BIG MEK') && !kws.has('WARBOSS') && ds.id !== 'ork-bigboss')
          failReason = '僅限大技霸 (BIG MEK)、大頭目 (BIGBOSS) 或戰爭老大 (WARBOSS)';
        break;
      case 'enh-ork-kill-kommanda':
      case 'enh-ork-kaptins-hat':
        if (!kws.has('INFANTRY') || (!kws.has('BIG MEK') && !kws.has('WARBOSS')))
          failReason = '僅限大技霸 (BIG MEK) 或戰爭老大 (WARBOSS) 之 [步兵] 模型';
        break;
      case 'enh-ork-from-da-drops':
        if (ds.id !== 'ork-beastboss-squigosaur')
          failReason = '僅限騎乘史奎格龍野獸老大 (Beastboss on Squigosaur)';
        break;
      case 'enh-ork-glory-hog':
        if (!kws.has('BEAST SNAGGA')) failReason = '僅限具備 [野獸獵手] (BEAST SNAGGA) 之角色';
        break;
      case 'enh-ork-mekwaaagh-mastermind':
      case 'enh-ork-dreadherder':
        if (!kws.has('BIG MEK')) failReason = '僅限具備 [大技霸] (BIG MEK) 之角色';
        break;
      case 'enh-ork-cybork-boosta':
        if (!kws.has('BIG MEK') && ds.id !== 'ork-mek')
          failReason = '僅限技霸 (MEK) 或大技霸 (BIG MEK)';
        break;
      case 'enh-ork-competitive-streak':
        if (ds.id !== 'ork-deffkilla-wartrike')
          failReason = '僅限殺戮三輪戰車 (Deffkilla Wartrike)';
        break;
      case 'enh-ork-proper-killy':
      case 'enh-ork-blitzboss':
      case 'enh-ork-gobshot-thunderbuss':
      case 'enh-ork-surly-squiggoth':
      case 'enh-ork-brutal-kunnin':
      case 'enh-ork-morgogs-cap':
        if (!kws.has('WARBOSS')) failReason = '僅限具備 [戰爭老大] (WARBOSS) 之角色';
        break;
      case 'enh-ork-da-krunch':
      case 'enh-ork-eadbanger':
      case 'enh-ork-warphead':
        if (!kws.has('PSYKER')) failReason = '僅限具備 [靈能者] (PSYKER) 之歐克角色';
        break;
      default:
        break;
    }

    if (failReason) {
      issues.push({
        severity: 'error',
        code: 'ORKS_ENHANCEMENT_RESTRICTION',
        messageZh: `強化資格不符：「${unitLabel}」無法裝備「${enhLabel}」（${failReason}）。`,
      });
    }
  }

  return issues;
};

export const ORKS_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  validateGhazghkullSupremeCommander,
  validateOrksEnhancementRestrictions,
];
