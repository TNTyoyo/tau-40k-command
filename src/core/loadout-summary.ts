import type { RosterUnit, UnitDatasheet, WeaponProfile } from '../types/schema.ts';
import { createDefaultRosterUnit, resizeRosterUnit } from './builder-engine.ts';
import { estimateWeaponOutput } from './unit-role.ts';
import { resolveUnitLoadout, type ResolvedUnitLoadout } from './wargear-engine.ts';

const bare = (w: WeaponProfile) => (w.nameZh ?? w.nameEn).replace(/\s*[（(].*$/, '');

/** How many models carry each weapon by name; firing modes of one gun count once. */
function carriedByName(loadout: ResolvedUnitLoadout): Map<string, { count: number; output: number }> {
  const map = new Map<string, { count: number; output: number }>();
  for (const { weapon, equippedCount } of [...loadout.rangedWeapons, ...loadout.meleeWeapons]) {
    if (weapon.sourceNote || equippedCount <= 0) continue;
    const name = bare(weapon);
    const seen = map.get(name);
    map.set(name, {
      count: Math.max(seen?.count ?? 0, equippedCount),
      output: Math.max(seen?.output ?? 0, estimateWeaponOutput(weapon) * equippedCount),
    });
  }
  return map;
}

/** Wargear the player ticked that is no weapon: icons, shields, support systems. */
function chosenWargearZh(unit: UnitDatasheet, ru: RosterUnit): string[] {
  const picks = [ru.unitWideChoices, ...ru.modelSelections.map((m) => m.choices)];
  return unit.wargearOptions.flatMap((opt) =>
    opt.choices
      .filter((c) => c.id !== opt.defaultChoiceId && !c.addsWeaponIds?.length && !c.replacesWeaponIds?.length && !c.droneType)
      .filter((c) => picks.some((p) => p?.[opt.id] === c.id))
      .map((c) => (c.labelZh ?? c.labelEn).replace(/\s*[（(].*$/, ''))
  );
}

/**
 * One line for a closed unit card. Everything the player changed is always named, so a new power fist never
 * looks as if it was not saved; of the standard weapons only the two that matter most.
 */
export function describeLoadoutZh(
  unit: UnitDatasheet,
  rosterUnit: RosterUnit,
  loadout: ResolvedUnitLoadout,
  factionId: string
): string {
  const now = carriedByName(loadout);
  const standard = carriedByName(
    resolveUnitLoadout(unit, resizeRosterUnit(createDefaultRosterUnit(unit), unit, rosterUnit.modelCount), factionId)
  );
  const byOutput = [...now].sort((a, b) => b[1].output - a[1].output).map(([name]) => name);
  const changed = byOutput.filter((n) => !standard.has(n));
  const usual = byOutput.filter((n) => standard.has(n) && n !== '近戰武器').slice(0, 2);
  const label = (n: string) => {
    const { count } = now.get(n)!;
    return count > 1 && count !== rosterUnit.modelCount ? `${n} ×${count}` : n;
  };
  const names = [...changed, ...usual].map(label);
  return [...new Set([...(names.length > 0 ? names : byOutput.slice(0, 1)), ...chosenWargearZh(unit, rosterUnit)])].join('、');
}
