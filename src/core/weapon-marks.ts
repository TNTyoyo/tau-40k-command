/** 記住這個階段哪些武器已經結算過，避免同一把重複擲骰。只做記錄，不做規則判斷。 */

export interface MarkableWeapon {
  id: string;
  nameEn: string;
}

/** 同一把武器的不同模式（例如 " - standard"、" - supercharge"）算同一把。 */
function weaponKey(w: MarkableWeapon): string {
  return w.nameEn
    .toLowerCase()
    .replace(/\s+[-–—]\s+[^-–—]+$/, '')
    .replace(/\s*\((standard|overcharge|supercharge)\)$/, '')
    .trim();
}

/** 已打過的武器 id，包含它們的其他模式。 */
export function getResolvedIds(weapons: MarkableWeapon[], resolved: string[] = []): string[] {
  const keys = new Set(weapons.filter((w) => resolved.includes(w.id)).map(weaponKey));
  return weapons.filter((w) => keys.has(weaponKey(w))).map((w) => w.id);
}

export function countUnresolvedWeapons(weapons: MarkableWeapon[], resolved: string[] = []): number {
  const done = getResolvedIds(weapons, resolved);
  return new Set(weapons.filter((w) => !done.includes(w.id)).map(weaponKey)).size;
}

export function addResolvedWeapon(resolved: string[] = [], weaponId: string): string[] {
  return resolved.includes(weaponId) ? resolved : [...resolved, weaponId];
}

/** 開卡或換單位時的預選：射擊挑第一把沒打過的；近戰維持第一把（空字串）。 */
export function getDefaultWeaponId(
  mode: 'ranged' | 'melee',
  weapons: MarkableWeapon[],
  resolved: string[] = []
): string {
  if (mode === 'melee') return '';
  const done = getResolvedIds(weapons, resolved);
  return weapons.find((w) => !done.includes(w.id))?.id ?? '';
}
