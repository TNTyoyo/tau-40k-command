import type { UnitDatasheet, WeaponProfile } from '../types/schema.ts';
import { createDefaultRosterUnit } from './builder-engine.ts';
import { resolveUnitLoadout } from './wargear-engine.ts';

/** Average of a dice expression such as "D6+3", "2D3" or "4". */
function averageRoll(value: string | number): number {
  const m = String(value).toUpperCase().replace(/\s/g, '').match(/^(\d*)D(\d+)(?:\+(\d+))?$/);
  if (!m) return parseInt(String(value), 10) || 0;
  return (Number(m[1] || 1) * (Number(m[2]) + 1)) / 2 + Number(m[3] || 0);
}

/** Rough firepower of one weapon, only good for ranking a unit's own weapons against each other. */
export const estimateWeaponOutput = (w: WeaponProfile): number =>
  averageRoll(w.attacks) * averageRoll(w.damage) * Math.max(1, Number(w.strength) || 1);

const bestOutput = (weapons: WeaponProfile[]) => Math.max(0, ...weapons.map(estimateWeaponOutput));

const defaultLoadout = (unit: UnitDatasheet, factionId: string) =>
  resolveUnitLoadout(unit, createDefaultRosterUnit(unit), factionId);

/**
 * Whether the unit as it comes hits harder in melee, counting how many models carry each weapon.
 * A thunder hammer only the sergeant may swap to must not send a rifle squad charging in.
 */
function fightsBetterThanItShoots(loadout: ReturnType<typeof defaultLoadout>): boolean {
  const total = (list: { weapon: WeaponProfile; equippedCount: number }[]) =>
    Math.max(0, ...list.map((e) => estimateWeaponOutput(e.weapon) * e.equippedCount));
  return total(loadout.meleeWeapons) > total(loadout.rangedWeapons) * 2;
}

/** One plain sentence on what a unit is for, worked out only from its own datasheet numbers and keywords. */
export function describeUnitRoleZh(unit: UnitDatasheet, factionId: string): string {
  const has = (k: string) => unit.keywords.some((x) => x.toUpperCase() === k);
  const toughness = Number(unit.stats.t) || 0;
  const wounds = Number(unit.stats.w) || 0;
  const move = parseInt(unit.stats.m, 10) || 0;
  const farthest = (weapons: WeaponProfile[]) => Math.max(0, ...weapons.map((w) => parseInt(w.range, 10) || 0));
  const loadout = defaultLoadout(unit, factionId);
  // 選配的槍不算：沒換裝備就上場的人，手上沒有那把
  const carried = loadout.rangedWeapons.filter((e) => e.equippedCount > 0).map((e) => e.weapon);
  const reach = farthest(carried);
  const shoot = bestOutput(unit.rangedWeapons);
  const melee = bestOutput(unit.meleeWeapons);

  let what = '部隊';
  if (unit.isFortification || has('FORTIFICATION')) what = '固定工事';
  else if (has('AIRCRAFT')) what = '飛行器';
  else if (unit.role === 'Epic Hero' || unit.role === 'Character') what = '指揮角色';
  else if (unit.role === 'Battleline') what = '主力部隊';
  else if (has('TRANSPORT')) what = '運兵載具';
  else if (has('MONSTER')) what = '大型怪獸';
  else if (has('WALKER')) what = '步行機甲';
  else if (has('VEHICLE')) what = '載具';
  else if (has('MOUNTED')) what = '騎乘部隊';
  else if (has('BATTLESUIT')) what = '戰鬥服';
  else if (has('BEAST')) what = '獸群';
  else if (has('INFANTRY')) what = '步兵';

  let job = '不靠武器輸出，主要提供支援';
  if (shoot > 0 && carried.length === 0) {
    job = `${melee > 0 ? '只能近戰' : '不能射擊'}，加裝遠程武器後才能射（最遠 ${farthest(unit.rangedWeapons)}"）`;
  } else if (shoot > 0 && melee > 0) {
    if (shoot > melee * 2) job = `主要靠射擊，最遠 ${reach}"`;
    else if (melee > shoot * 2 && fightsBetterThanItShoots(loadout)) job = '主要靠衝上去近戰';
    else job = `能射也能打近戰，最遠射 ${reach}"`;
  } else if (shoot > 0) job = `只靠射擊，最遠 ${reach}"`;
  else if (melee > 0) job = '只能近戰，要靠近才有用';

  const traits = [
    unit.role === 'Battleline' ? '適合站據點拿分' : '',
    has('TRANSPORT') && what !== '運兵載具' ? '還能載部隊' : '',
    toughness >= 9 && wounds >= 9 ? '很耐打' : toughness <= 3 && wounds <= 1 ? '比較脆弱' : '',
    move >= 10 ? '跑得快' : move > 0 && move <= 5 ? '走得慢' : '',
  ].filter(Boolean);
  return `${what}：${[job, ...traits].join('，')}。`;
}
