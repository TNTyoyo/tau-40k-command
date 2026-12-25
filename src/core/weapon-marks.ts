/** 記住這個階段哪些武器已經結算過，避免同一把重複擲骰。只做記錄，不做規則判斷。 */

export function countUnresolvedWeapons(weaponIds: string[], resolved: string[] = []): number {
  return weaponIds.filter((id) => !resolved.includes(id)).length;
}

export function addResolvedWeapon(resolved: string[] = [], weaponId: string): string[] {
  return resolved.includes(weaponId) ? resolved : [...resolved, weaponId];
}

/** 開卡或換單位時的預選：射擊挑第一把沒打過的；近戰維持第一把（空字串）。 */
export function getDefaultWeaponId(
  mode: 'ranged' | 'melee',
  weaponIds: string[],
  resolved: string[] = []
): string {
  if (mode === 'melee') return '';
  return weaponIds.find((id) => !resolved.includes(id)) ?? '';
}
