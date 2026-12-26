import type { UnitDatasheet } from '../types/schema.ts';

/** 單位自己的「不知痛 X+」（每點傷害都能擋）；只對致命傷害等特定情況有效的不算。沒有就回傳 null。 */
export function getFeelNoPain(ds: Pick<UnitDatasheet, 'abilities'> | undefined): number | null {
  for (const a of ds?.abilities ?? []) {
    const m = a.nameEn.match(/^Feel No Pain (\d)\+$/i);
    if (m) return Number(m[1]);
  }
  return null;
}

/** 傷害固定 1 點時：擋下幾點，就少幾顆傷害 */
export function removeIgnoredWounds(damagePerAttack: number[], ignored: number): number[] {
  let left = ignored;
  return damagePerAttack.map((d) => {
    const cut = Math.min(d, left);
    left -= cut;
    return d - cut;
  });
}
