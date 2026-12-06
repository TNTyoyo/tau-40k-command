import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition Chaos Daemons Roster Validators:
 * - Be'lakor (Supreme Commander): must be your Warlord if included.
 * - Shadow Legion detachment restriction: cannot include any EPIC HERO other than Be'lakor, nor any DAEMON PRINCE units.
 */
export const CD_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap }) => {
    const issues = [];

    const belakor = roster.units.find((u) => u.unitId === 'cd-belakor');
    if (belakor && !belakor.isWarlord) {
      issues.push({
        severity: 'error' as const,
        code: 'CD_BELAKOR_MUST_BE_WARLORD',
        messageZh:
          "違規：黑暗領主「貝拉科 (Be'lakor)」具備最高統帥 (Supreme Commander) 規則，若編入軍表則必須設為戰帥 (Warlord)！",
      });
    }

    const isShadowLegion = roster.selectedDetachmentIds.includes('cd-shadow-legion');
    if (isShadowLegion) {
      for (const u of roster.units) {
        const ds = unitMap.get(u.unitId);
        if (!ds) continue;
        if (ds.role === 'Epic Hero' && ds.id !== 'cd-belakor') {
          issues.push({
            severity: 'error' as const,
            code: 'CD_SHADOW_LEGION_EPIC_HERO_FORBIDDEN',
            messageZh: `違規：「暗影軍團 (Shadow Legion)」分遣隊禁止編入除貝拉科以外的史詩英雄（已編入：${ds.nameZh}）！`,
          });
        }
        if (ds.id === 'cd-daemon-prince' || ds.id === 'cd-daemon-prince-wings') {
          issues.push({
            severity: 'error' as const,
            code: 'CD_SHADOW_LEGION_DAEMON_PRINCE_FORBIDDEN',
            messageZh: `違規：「暗影軍團 (Shadow Legion)」分遣隊禁止編入惡魔親王單位（已編入：${ds.nameZh}）！`,
          });
        }
      }
    }

    return issues;
  },
];
