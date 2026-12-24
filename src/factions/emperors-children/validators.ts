import type { FactionRosterValidator } from '../../core/faction-config.ts';

const LEGIONS_OF_EXCESS_IDS = new Set([
  'ec-keeper-of-secrets',
  'ec-shalaxi-helbane',
  'ec-daemonettes',
  'ec-fiends',
  'ec-seekers',
]);

/**
 * 11th Edition Emperor's Children Roster Validators:
 * 1. Fulgrim Supreme Commander: if included, MUST be your Warlord.
 * 2. Pact of Excess / Carnival of Excess:
 *    - LEGIONS OF EXCESS Slaanesh Daemons require Carnival of Excess detachment.
 *    - Combined points cap: Incursion <= 500, Strike Force <= 1000, Onslaught <= 1500.
 *    - No LEGIONS OF EXCESS model can be your Warlord.
 */
export const EC_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap }) => {
    const issues = [];

    const fulgrim = roster.units.find((u) => u.unitId === 'ec-fulgrim');
    if (fulgrim && !fulgrim.isWarlord) {
      issues.push({
        severity: 'error' as const,
        code: 'EC_FULGRIM_MUST_BE_WARLORD',
        messageZh: '【最高統帥規則】「福格瑞姆 (Fulgrim)」編入軍表時必須指定為戰帥 (WARLORD)！',
        unitInstanceId: fulgrim.instanceId,
      });
    }

    const daemonUnits = roster.units.filter((u) => LEGIONS_OF_EXCESS_IDS.has(u.unitId));
    if (daemonUnits.length > 0) {
      const hasCarnival = roster.selectedDetachmentIds.includes('ec-carnival-of-excess');
      if (!hasCarnival) {
        issues.push({
          severity: 'error' as const,
          code: 'EC_DAEMONS_REQUIRE_CARNIVAL',
          messageZh:
            '【極樂契約 (Pact of Excess)】色孽惡魔盟軍 (LEGIONS OF EXCESS) 僅能於選用「極樂狂歡節 (Carnival of Excess)」分遣隊時編入！',
          unitInstanceId: daemonUnits[0].instanceId,
        });
      }

      const daemonWarlord = daemonUnits.find((u) => u.isWarlord);
      if (daemonWarlord) {
        issues.push({
          severity: 'error' as const,
          code: 'EC_DAEMON_CANNOT_BE_WARLORD',
          messageZh: '【極樂狂歡節限制】色孽惡魔盟軍 (LEGIONS OF EXCESS) 不可被指定為戰帥 (WARLORD)！',
          unitInstanceId: daemonWarlord.instanceId,
        });
      }

      const cap =
        roster.battleSize === 'practice-500'
          ? 250
          : roster.battleSize === 'incursion'
          ? 500
          : roster.battleSize === 'onslaught'
          ? 1500
          : 1000;
      let daemonPts = 0;
      for (const du of daemonUnits) {
        const ds = unitMap.get(du.unitId);
        const tier = ds?.pointsTiers.find((t) => t.models === du.modelCount) ?? ds?.pointsTiers[0];
        daemonPts += tier?.basePoints ?? 0;
      }
      if (daemonPts > cap) {
        issues.push({
          severity: 'error' as const,
          code: 'EC_DAEMONS_POINTS_CAP',
          messageZh: `【極樂狂歡節上限】色孽惡魔盟軍目前共 ${daemonPts} 分，超過本規模上限 ${cap} 分！`,
        });
      }
    }

    return issues;
  },
];
