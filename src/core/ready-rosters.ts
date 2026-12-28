import { PRACTICE_500_UNIT_IDS } from '../data/practice-500-lists.ts';
import type { ArmyRoster, RosterUnit } from '../types/schema.ts';
import { createDefaultRosterUnit, evaluateRoster } from './builder-engine.ts';
import { FACTION_CATALOG } from './faction-catalog.ts';
import type { FactionConfig } from './faction-config.ts';
import { attachUnattachedSupports } from './roster-attachments.ts';

export type ReadyRosterSize = '500' | '1000' | '2000';

/** Practice games start against Space Marines; the marine chapters practise against T'au. */
export function getDefaultPracticeOpponentId(factionId: string): string {
  const isMarine = FACTION_CATALOG.find((f) => f.id === factionId)?.group === 'space-marines';
  return isMarine ? 'tau' : 'space-marines';
}

const OWN_ROSTER_NAME = '我的模型軍表';

/** A list someone sent still carries the name their app gave it; "mine" would be wrong on this phone. */
export const nameImportedRoster = (roster: ArmyRoster): ArmyRoster =>
  roster.name.endsWith(OWN_ROSTER_NAME)
    ? { ...roster, name: `${roster.name.slice(0, -OWN_ROSTER_NAME.length)}匯入的軍表` }
    : roster;

/** Blank 1,000-point list: every faction starts here until the player picks units or a ready-made army. */
export function createEmptyRoster(cfg: FactionConfig): ArmyRoster {
  const detachment =
    cfg.baseline.detachments.find((d) => d.id === cfg.openingDetachmentId) ??
    cfg.baseline.detachments.find((d) => d.dpCost <= 2) ?? cfg.baseline.detachments[0];
  return {
    id: `owned-${cfg.id}-${Date.now()}`,
    name: `${cfg.nameZh}・${OWN_ROSTER_NAME}`,
    factionId: cfg.id,
    battleSize: 'incursion',
    selectedDetachmentIds: detachment ? [detachment.id] : [],
    units: [],
    updatedAt: new Date().toISOString(),
  };
}

function buildPractice500Roster(cfg: FactionConfig): ArmyRoster | null {
  const ids = PRACTICE_500_UNIT_IDS[cfg.id];
  const base = cfg.starter1000Roster;
  if (!ids || !base) return null;
  // Smallest squad first when the larger list holds the same unit in two sizes
  const pool = [...base.units].sort((a, b) => a.modelCount - b.modelCount);
  const units: RosterUnit[] = [];
  for (const [i, id] of ids.entries()) {
    const at = pool.findIndex((u) => u.unitId === id);
    const datasheet = cfg.baseline.units.find((u) => u.id === id);
    if (!datasheet) return null;
    const source = at >= 0 ? pool.splice(at, 1)[0] : createDefaultRosterUnit(datasheet);
    const unit: RosterUnit = { ...structuredClone(source), instanceId: `${cfg.id}-r500-${i + 1}` };
    delete unit.enhancementId;
    const isLeaderRole = datasheet.role === 'Character' || datasheet.role === 'Epic Hero';
    unit.isWarlord = isLeaderRole && !units.some((u) => u.isWarlord);
    units.push(unit);
  }
  return {
    id: `${cfg.id}-ready-500`,
    name: `${cfg.nameZh}・500 分入門軍表`,
    factionId: cfg.id,
    battleSize: 'practice-500',
    selectedDetachmentIds: [...base.selectedDetachmentIds],
    units,
    updatedAt: base.updatedAt,
  };
}

/** Fresh copy of a ready-made list; falls back to the nearest larger one when a size does not exist. */
export function getReadyRoster(cfg: FactionConfig, size: ReadyRosterSize): ArmyRoster {
  const small = size === '500' ? buildPractice500Roster(cfg) : null;
  const roster =
    small ?? structuredClone(size === '2000' ? cfg.defaultRoster : (cfg.starter1000Roster ?? cfg.defaultRoster));
  return attachUnattachedSupports(roster, cfg.baseline);
}

/**
 * 分數最接近 points 的現成軍表。沿用自己那邊的規模，才不會一個 1,000 分、一個 500 分。
 * 自選的軍表常常離上限很遠（例如 445 / 1,000），照規模配對手會一開始就輸一半。
 */
export function getClosestReadyRoster(
  cfg: FactionConfig,
  points: number,
  battleSize: ArmyRoster['battleSize']
): ArmyRoster {
  const candidates = (['500', '1000', '2000'] as const).map((size) => {
    const roster = getReadyRoster(cfg, size);
    return { roster, gap: Math.abs(evaluateRoster(roster, cfg.baseline, cfg.validators).totalPoints - points) };
  });
  const best = candidates.reduce((a, b) => (b.gap < a.gap ? b : a));
  return { ...best.roster, battleSize };
}

/** The ready-made size this list was loaded from, or null for the player's own list. */
export function getReadyRosterSize(cfg: FactionConfig, roster: ArmyRoster): ReadyRosterSize | null {
  if (roster.id === `${cfg.id}-ready-500`) return '500';
  if (cfg.starter1000Roster && roster.id === cfg.starter1000Roster.id) return '1000';
  return roster.id === cfg.defaultRoster.id ? '2000' : null;
}

/**
 * Older versions filled a new faction with a ready-made list by themselves. Those copies still carry
 * the list's own date, while a list the player loaded or edited has a newer one.
 */
export function isUntouchedAutoRoster(cfg: FactionConfig, roster: ArmyRoster): boolean {
  return [cfg.starter1000Roster, cfg.defaultRoster].some(
    (r) => r && r.id === roster.id && r.updatedAt === roster.updatedAt && r.units.length === roster.units.length
  );
}
