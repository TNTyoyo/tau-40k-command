/** 記住這個階段哪些武器已經結算過，避免同一把重複擲骰。只做記錄，不做規則判斷。 */

export interface MarkableWeapon {
  id: string;
  nameEn: string;
  /** 這一隊拿著幾把；沒給就當一樣多。 */
  count?: number;
  keywords?: string[];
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

export const isPistol = (w: MarkableWeapon) =>
  Boolean(w.keywords?.some((k) => /^(PISTOL|CLOSE-QUARTERS)\b/i.test(k)));

/**
 * 11E 核心規則 24.07：怪獸和載具以外，同一個模型只能選「手槍（近距激戰）」或「其他槍」來打。
 * 打過其中一種後，只有人數顯示還有別的模型拿另一種時，才算還有武器沒打。
 */
export function getShootableWeapons<T extends MarkableWeapon>(
  weapons: T[],
  resolved: string[] = [],
  unit: { models: number; isBig: boolean }
): T[] {
  if (unit.isBig || resolved.length === 0) return weapons;
  const done = getResolvedIds(weapons, resolved);
  const carried = (list: T[]) =>
    [...new Map(list.map((w) => [weaponKey(w), w.count ?? 1])).values()].reduce((n, c) => n + c, 0);
  const pistols = weapons.filter(isPistol);
  const others = weapons.filter((w) => !isPistol(w));
  const fired = (list: T[]) => list.some((w) => done.includes(w.id));
  const drop = fired(others) ? (carried(others) >= unit.models ? pistols : []) : fired(pistols) && carried(pistols) >= unit.models ? others : [];
  return weapons.filter((w) => done.includes(w.id) || !drop.includes(w));
}

const isExtraAttacks = (w: MarkableWeapon) => Boolean(w.keywords?.some((k) => /^EXTRA ATTACKS\b/i.test(k)));

/**
 * 11E 核心規則 04.01、24.11：每個模型近戰只能選一把，寫著「額外攻擊」的可以加打。
 * 只在單一模型時判斷；整隊的武器分在不同模型手上，看不出誰打過。
 */
export function getFightableWeapons<T extends MarkableWeapon>(weapons: T[], resolved: string[] = [], models: number): T[] {
  if (models !== 1) return weapons;
  const done = getResolvedIds(weapons, resolved);
  const picked = weapons.some((w) => done.includes(w.id) && !isExtraAttacks(w));
  return picked ? weapons.filter((w) => done.includes(w.id) || isExtraAttacks(w)) : weapons;
}

/** 這個模型有好幾把近戰武器，但只能挑一把來打 */
export const mustPickOneMelee = (weapons: MarkableWeapon[], models: number): boolean =>
  models === 1 && new Set(weapons.filter((w) => !isExtraAttacks(w)).map(weaponKey)).size > 1;

/** 整場只能用一次的武器要玩家自己選，不先幫他選好 */
const isOneShot = (w: MarkableWeapon) => Boolean(w.keywords?.some((k) => /ONE[ -]SHOT/i.test(k)));
const isHazardous = (w: MarkableWeapon) => Boolean(w.keywords?.some((k) => /^HAZARDOUS\b/i.test(k)));

/**
 * 開卡或換單位時的預選：射擊挑沒打過的主武器（手槍排最後，同類裡拿的人最多的優先，
 * 一樣多就照資料順序）；同一把有多種模式時不預選 HAZARDOUS（危險）那種。
 * 近戰維持第一把（空字串）。只決定預選哪一把，選單照樣能改。
 */
export function getDefaultWeaponId(
  mode: 'ranged' | 'melee',
  weapons: MarkableWeapon[],
  resolved: string[] = []
): string {
  if (mode === 'melee') return '';
  const done = getResolvedIds(weapons, resolved);
  const best = weapons
    .filter((w) => !done.includes(w.id))
    .sort((a, b) => Number(isOneShot(a)) - Number(isOneShot(b)) || Number(isPistol(a)) - Number(isPistol(b)) || (b.count ?? 1) - (a.count ?? 1));
  if (!best.length) return '';
  const sameGun = best.filter((w) => weaponKey(w) === weaponKey(best[0]));
  return (sameGun.find((w) => !isHazardous(w)) ?? best[0]).id;
}
