import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition Adeptus Mechanicus Roster Validators:
 * 1. Supreme Commander: If Belisarius Cawl or Thulia Ghuld is included, one of them MUST be Warlord.
 * 2. Sydonian Sentinel: Sydonian Skatros can NEVER be your Warlord.
 */
export const ADMECH_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster }) => {
    const issues = [];
    const supreme = roster.units.filter(
      (u) => u.unitId === 'admech-belisarius-cawl' || u.unitId === 'admech-thulia-ghuld'
    );
    if (supreme.length > 0 && !supreme.some((u) => u.isWarlord)) {
      issues.push({
        severity: 'error' as const,
        code: 'ADMECH_SUPREME_COMMANDER_WARLORD',
        messageZh:
          '【最高統帥規則】軍表包含「貝利薩留斯・考爾」或「圖莉亞・古爾德」時，必須指定其中一人擔任戰帥 (WARLORD)！',
        unitInstanceId: supreme[0].instanceId,
      });
    }

    const skatrosWarlord = roster.units.find(
      (u) => u.unitId === 'admech-sydonian-skatros' && u.isWarlord
    );
    if (skatrosWarlord) {
      issues.push({
        severity: 'error' as const,
        code: 'ADMECH_SKATROS_CANNOT_BE_WARLORD',
        messageZh:
          '【西多尼亞哨兵 (Sydonian Sentinel)】「西多尼亞高蹺狙擊手 (Sydonian Skatros)」永遠不可被指定為你的戰帥 (WARLORD)！',
        unitInstanceId: skatrosWarlord.instanceId,
      });
    }

    return issues;
  },
];
