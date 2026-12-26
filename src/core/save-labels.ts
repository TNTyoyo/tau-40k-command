import type { ArmyRoster, LiveUnitState } from '../types/schema.ts';
import { getFactionConfig } from './faction-registry.ts';
import { getFeelNoPain } from './feel-no-pain.ts';
import { resolveUnitLoadout } from './wargear-engine.ts';

/** "護甲 3+・無敵 5+" for every unit, including wargear that changes the invulnerable save. */
export function getSaveLabels(
  units: LiveUnitState[],
  roster: ArmyRoster,
  factionId: string
): Record<string, string> {
  const datasheets = new Map(getFactionConfig(factionId).baseline.units.map((u) => [u.id, u]));
  const out: Record<string, string> = {};
  for (const u of units) {
    if (u.quickTarget) {
      out[u.instanceId] = `護甲 ${u.quickTarget.save}${u.quickTarget.invuln ? `・無敵 ${u.quickTarget.invuln}` : ''}`;
      continue;
    }
    const ds = datasheets.get(u.unitId);
    if (!ds) continue;
    const ru = roster.units.find((r) => r.instanceId === u.instanceId);
    const invuln = (ru ? resolveUnitLoadout(ds, ru, factionId).effectiveInvuln : undefined) ?? ds.stats.invuln;
    const parts = [`護甲 ${ds.stats.sv}`];
    if (invuln) {
      parts.push(`無敵 ${invuln}`);
    } else {
      if (ds.stats.invulnRanged) parts.push(`無敵 ${ds.stats.invulnRanged}（只擋射擊）`);
      if (ds.stats.invulnMelee) parts.push(`無敵 ${ds.stats.invulnMelee}（只擋近戰）`);
    }
    const fnp = getFeelNoPain(ds);
    if (fnp !== null) parts.push(`不知痛 ${fnp}+`);
    out[u.instanceId] = parts.join('・');
  }
  return out;
}
