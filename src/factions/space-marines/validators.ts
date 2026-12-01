import type { FactionRosterValidator } from '../../core/faction-config.ts';
import type { ValidationIssue } from '../../types/schema.ts';

const CHAPTER_FACTION_KEYWORDS = new Set([
  'ULTRAMARINES',
  'IMPERIAL FISTS',
  'IRON HANDS',
  'SALAMANDERS',
  'RAVEN GUARD',
  'WHITE SCARS',
  'BLOOD ANGELS',
  'DARK ANGELS',
  'SPACE WOLVES',
  'BLACK TEMPLARS',
  'DEATHWATCH',
]);

const CHAPTER_ZH_MAP: Record<string, string> = {
  ULTRAMARINES: '極限戰士',
  'IMPERIAL FISTS': '帝國之拳',
  'IRON HANDS': '鋼鐵之手',
  SALAMANDERS: '火蜥蜴',
  'RAVEN GUARD': '暗鴉守衛',
  'WHITE SCARS': '白色疤痕',
  'BLOOD ANGELS': '聖血天使',
  'DARK ANGELS': '暗黑天使',
  'SPACE WOLVES': '太空野狼',
  'BLACK TEMPLARS': '黑色聖殿',
  DEATHWATCH: '死亡守望',
};

/**
 * 11th Edition Codex: Space Marines faction validators:
 * 1. Space Marine Chapters rule: cannot mix units from more than one Chapter keyword in the same army.
 * 2. Company Heroes rule: must include at least one CAPTAIN or CHAPTER MASTER in the roster.
 * 3. Detachment Enhancement eligibility restrictions (Captain / Ancient / Apothecary Biologis / Armour family).
 */
export const SPACE_MARINES_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap, selectedDetachments }) => {
    const issues: ValidationIssue[] = [];
    const enhMap = new Map(
      selectedDetachments.flatMap((d) => d.enhancements.map((e) => [e.id, e] as const))
    );

    const chaptersPresent = new Map<string, string[]>();
    let hasCompanyHeroes = false;
    let hasCaptainOrChapterMaster = false;

    for (const ru of roster.units) {
      const ds = unitMap.get(ru.unitId);
      if (!ds) continue;

      const kws = new Set(
        [...ds.keywords, ...ds.factionKeywords].map((k) => k.trim().toUpperCase())
      );

      for (const fkw of ds.factionKeywords) {
        const up = fkw.trim().toUpperCase();
        if (CHAPTER_FACTION_KEYWORDS.has(up)) {
          const list = chaptersPresent.get(up) ?? [];
          list.push(ds.nameZh ?? ds.nameEn);
          chaptersPresent.set(up, list);
        }
      }

      if (ds.id === 'sm-company-heroes') hasCompanyHeroes = true;
      if (kws.has('CAPTAIN') || kws.has('CHAPTER MASTER')) {
        hasCaptainOrChapterMaster = true;
      }

      if (ru.enhancementId) {
        const enh = enhMap.get(ru.enhancementId);
        if (!enh) continue;
        const unitLabel = ds.nameZh ?? ds.nameEn;
        const enhLabel = enh.nameZh ?? enh.nameEn;

        switch (enh.id) {
          case 'enh-sm-adept-of-the-codex':
          case 'enh-sm-tactical-insight':
          case 'enh-sm-damocles-uplink':
            if (!kws.has('CAPTAIN')) {
              issues.push({
                severity: 'error',
                code: 'SM_ENHANCEMENT_RESTRICTION',
                messageZh: `強化「${enhLabel}」僅限 [連長 (CAPTAIN)] 模型裝備（目前裝於 ${unitLabel}）。`,
              });
            }
            break;
          case 'enh-sm-standard-emperor-ascendant':
            if (!kws.has('ANCIENT')) {
              issues.push({
                severity: 'error',
                code: 'SM_ENHANCEMENT_RESTRICTION',
                messageZh: `強化「${enhLabel}」僅限 [旗手 (ANCIENT)] 模型裝備（目前裝於 ${unitLabel}）。`,
              });
            }
            break;
          case 'enh-sm-narthecis-gauntlet':
            if (ds.id !== 'sm-apothecary-biologis') {
              issues.push({
                severity: 'error',
                code: 'SM_ENHANCEMENT_RESTRICTION',
                messageZh: `強化「${enhLabel}」僅限 [生物藥劑師 (APOTHECARY BIOLOGIS)] 裝備（目前裝於 ${unitLabel}）。`,
              });
            }
            break;
          case 'enh-sm-champion-first-company':
          case 'enh-sm-corporeum-reliquary':
            if (!kws.has('TERMINATOR')) {
              issues.push({
                severity: 'error',
                code: 'SM_ENHANCEMENT_RESTRICTION',
                messageZh: `強化「${enhLabel}」僅限 [終結者 (TERMINATOR)] 角色裝備（目前裝於 ${unitLabel}）。`,
              });
            }
            break;
          case 'enh-sm-martial-paragon':
          case 'enh-sm-spearpoint-war-leader':
          case 'enh-sm-tempered-in-battle':
          case 'enh-sm-cyber-familiar':
            if (!kws.has('TACTICUS')) {
              issues.push({
                severity: 'error',
                code: 'SM_ENHANCEMENT_RESTRICTION',
                messageZh: `強化「${enhLabel}」僅限 [戰術甲 (TACTICUS)] 角色裝備（目前裝於 ${unitLabel}）。`,
              });
            }
            break;
          case 'enh-sm-shadow-venator':
          case 'enh-sm-shock-venator':
          case 'enh-sm-execute-and-redeploy':
          case 'enh-sm-seal-of-shrouding':
            if (!kws.has('PHOBOS')) {
              issues.push({
                severity: 'error',
                code: 'SM_ENHANCEMENT_RESTRICTION',
                messageZh: `強化「${enhLabel}」僅限 [恐懼甲 (PHOBOS)] 角色裝備（目前裝於 ${unitLabel}）。`,
              });
            }
            break;
          case 'enh-sm-indefatigable-fortitude':
          case 'enh-sm-relentless-advance':
            if (!kws.has('GRAVIS')) {
              issues.push({
                severity: 'error',
                code: 'SM_ENHANCEMENT_RESTRICTION',
                messageZh: `強化「${enhLabel}」僅限 [重甲 (GRAVIS)] 角色裝備（目前裝於 ${unitLabel}）。`,
              });
            }
            break;
          case 'enh-sm-linebreaker-onslaught':
            if (!kws.has('INFANTRY')) {
              issues.push({
                severity: 'error',
                code: 'SM_ENHANCEMENT_RESTRICTION',
                messageZh: `強化「${enhLabel}」僅限 [步兵 (INFANTRY)] 角色裝備（目前裝於 ${unitLabel}）。`,
              });
            }
            break;
        }
      }
    }

    if (chaptersPresent.size > 1) {
      const chapterList = Array.from(chaptersPresent.keys())
        .map((c) => CHAPTER_ZH_MAP[c] ?? c)
        .join('、');
      issues.push({
        severity: 'error',
        code: 'SM_MIXED_CHAPTERS',
        messageZh: `星際戰士戰團限制：同一支軍表不可混搭超過一個戰團的專屬單位（目前混含：${chapterList}）！`,
      });
    }

    if (hasCompanyHeroes && !hasCaptainOrChapterMaster) {
      issues.push({
        severity: 'error',
        code: 'SM_COMPANY_HEROES_NEEDS_CAPTAIN',
        messageZh: '「連隊英雄 (Company Heroes)」編入軍表時，必須至少包含 1 名連長 (CAPTAIN) 或戰團長 (CHAPTER MASTER) 帶領！',
      });
    }

    return issues;
  },
];
