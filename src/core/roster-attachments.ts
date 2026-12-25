import type { ArmyRoster, FactionBaselineData, LiveUnitState, UnitDatasheet } from '../types/schema.ts';
import {
  buildInstanceDisplayLabels,
  getEligibleBodyguardOptions,
  isLeaderDatasheet,
  isSupportCharacter,
} from './formation-engine.ts';

export interface LeadOption {
  instanceId: string;
  nameZh: string;
  canAttach: boolean;
  disabledReason?: string;
}

const datasheetMap = (faction: FactionBaselineData) => new Map(faction.units.map((u) => [u.id, u]));

/** The few live-unit fields the attachment rules read, so army building and battle share one rule set. */
function toFormationUnits(roster: ArmyRoster, unitMap: Map<string, UnitDatasheet>): LiveUnitState[] {
  return roster.units.map((ru) => {
    const ds = unitMap.get(ru.unitId);
    return {
      instanceId: ru.instanceId,
      unitId: ru.unitId,
      nameZh: ds?.nameZh ?? ds?.nameEn ?? ru.unitId,
      role: ds?.role ?? 'Other',
      maxModels: ru.modelCount,
      attachedToInstanceId: roster.leaderAttachments?.[ru.instanceId],
    } as LiveUnitState;
  });
}

/** Names with #1/#2 when the same unit is in the list more than once. */
export function getRosterUnitLabels(roster: ArmyRoster, faction: FactionBaselineData): Map<string, string> {
  return buildInstanceDisplayLabels(toFormationUnits(roster, datasheetMap(faction)));
}

/** Every selected unit this character could join, with the reason when it cannot join right now. */
export function getLeadOptions(
  roster: ArmyRoster,
  faction: FactionBaselineData,
  leaderInstanceId: string
): LeadOption[] {
  const unitMap = datasheetMap(faction);
  const units = toFormationUnits(roster, unitMap);
  const leader = units.find((u) => u.instanceId === leaderInstanceId);
  if (!leader) return [];
  return getEligibleBodyguardOptions(leader, units, unitMap).map((o) => ({
    instanceId: o.bodyguard.instanceId,
    nameZh: o.displayName,
    canAttach: o.canAttach,
    disabledReason: o.disabledReason,
  }));
}

/** Attaches the character to a unit, or detaches it. An illegal pairing leaves the list as it was. */
export function setLeaderAttachment(
  roster: ArmyRoster,
  faction: FactionBaselineData,
  leaderInstanceId: string,
  bodyguardInstanceId?: string
): ArmyRoster {
  const next = { ...(roster.leaderAttachments ?? {}) };
  if (!bodyguardInstanceId) {
    delete next[leaderInstanceId];
    return { ...roster, leaderAttachments: next };
  }
  const option = getLeadOptions(roster, faction, leaderInstanceId).find(
    (o) => o.instanceId === bodyguardInstanceId
  );
  if (!option?.canAttach) return roster;
  next[leaderInstanceId] = bodyguardInstanceId;
  return { ...roster, leaderAttachments: next };
}

/** Drops pairings that stopped being legal, e.g. a removed unit or a squad too small for two Leaders. */
export function pruneLeaderAttachments(roster: ArmyRoster, faction: FactionBaselineData): ArmyRoster {
  const current = Object.entries(roster.leaderAttachments ?? {});
  if (current.length === 0) return roster;
  let kept: ArmyRoster = { ...roster, leaderAttachments: {} };
  for (const [leaderId, bodyguardId] of current) {
    kept = setLeaderAttachment(kept, faction, leaderId, bodyguardId);
  }
  return Object.keys(kept.leaderAttachments ?? {}).length === current.length ? roster : kept;
}

/** Core Rules 25.04 / 19.01: a SUPPORT character may not take the field on its own. */
export function findUnattachedSupports(roster: ArmyRoster, faction: FactionBaselineData): string[] {
  const unitMap = datasheetMap(faction);
  return roster.units
    .filter((ru) => {
      const ds = unitMap.get(ru.unitId);
      return isLeaderDatasheet(ds) && isSupportCharacter(ds) && !roster.leaderAttachments?.[ru.instanceId];
    })
    .map((ru) => ru.instanceId);
}

/** Puts every unattached SUPPORT character with the first selected unit it may join. */
export function attachUnattachedSupports(roster: ArmyRoster, faction: FactionBaselineData): ArmyRoster {
  let next = roster;
  for (const instanceId of findUnattachedSupports(roster, faction)) {
    const target = getLeadOptions(next, faction, instanceId).find((o) => o.canAttach);
    if (target) next = setLeaderAttachment(next, faction, instanceId, target.instanceId);
  }
  return next;
}
