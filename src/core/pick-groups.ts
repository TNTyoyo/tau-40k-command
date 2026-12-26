import type { UnitDatasheet } from '../types/schema.ts';

export type PickGroupId = 'character' | 'battleline' | 'infantry' | 'mounted' | 'vehicle' | 'monster' | 'fortification';

export const PICK_GROUPS: { id: PickGroupId; labelZh: string; noteZh: string }[] = [
  { id: 'battleline', labelZh: '戰線', noteZh: '軍隊的主力小兵' },
  { id: 'character', labelZh: '角色', noteZh: '帶隊的英雄，每支軍隊至少要 1 位' },
  { id: 'infantry', labelZh: '其他步兵', noteZh: '走路的小隊' },
  { id: 'mounted', labelZh: '騎乘與野獸', noteZh: '機車、坐騎和獸群' },
  { id: 'vehicle', labelZh: '載具', noteZh: '坦克、機甲和運輸車' },
  { id: 'monster', labelZh: '怪獸', noteZh: '一隻就很大的生物' },
  { id: 'fortification', labelZh: '工事', noteZh: '不會動的建築' },
];

export function getPickGroupId(unit: Pick<UnitDatasheet, 'role' | 'keywords'>): PickGroupId {
  if (unit.role === 'Character' || unit.role === 'Epic Hero') return 'character';
  if (unit.role === 'Battleline') return 'battleline';
  const has = (k: string) => unit.keywords.some((x) => x.trim().toUpperCase() === k);
  if (unit.role === 'Fortification' || has('FORTIFICATION')) return 'fortification';
  if (has('MONSTER')) return 'monster';
  if (has('VEHICLE')) return 'vehicle';
  if (has('MOUNTED') || has('BEAST') || has('SWARM')) return 'mounted';
  return 'infantry';
}

/** Every unit lands in exactly one group; empty groups are left out. */
export function groupPickUnits<U extends Pick<UnitDatasheet, 'role' | 'keywords'>>(units: U[]) {
  return PICK_GROUPS.map((g) => ({ ...g, units: units.filter((u) => getPickGroupId(u) === g.id) })).filter(
    (g) => g.units.length > 0
  );
}

/** Rows shown before "再看 N 種"; units already in the army are never hidden behind it. */
export const PICK_PAGE = 8;

export function pickPage<U extends { id: string }>(units: U[], pinned: ReadonlySet<string>): U[] {
  // One or two left over are not worth a button
  if (units.length <= PICK_PAGE + 2) return units;
  return units.filter((u, i) => i < PICK_PAGE || pinned.has(u.id));
}
