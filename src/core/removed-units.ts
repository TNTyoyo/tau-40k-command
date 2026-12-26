import type { ArmyRoster, FactionBaselineData, RosterUnit } from '../types/schema.ts';
import { createDefaultRosterUnit } from './builder-engine.ts';
import { setLeaderAttachment } from './roster-attachments.ts';

/** 從軍表移除的一隊，連同原本的位置和帶隊關係，讓玩家可以救回來。 */
export interface RemovedUnit {
  factionId: string;
  index: number;
  unit: RosterUnit;
  /** 他原本帶的那一隊 */
  ledUnitId?: string;
  /** 原本帶著他的角色 */
  leaderIds: string[];
}

export function describeRemovedUnit(roster: ArmyRoster, instanceId: string): RemovedUnit | null {
  const index = roster.units.findIndex((u) => u.instanceId === instanceId);
  if (index < 0) return null;
  const links = roster.leaderAttachments ?? {};
  return {
    factionId: roster.factionId,
    index,
    unit: roster.units[index],
    ledUnitId: links[instanceId],
    leaderIds: Object.keys(links).filter((id) => links[id] === instanceId),
  };
}

/** 玩家改過人數、武器、強化或帶隊，重新勾選也換不回來 */
export function wasCustomised(removed: RemovedUnit, faction: FactionBaselineData): boolean {
  if (removed.ledUnitId || removed.leaderIds.length > 0) return true;
  const sheet = faction.units.find((u) => u.id === removed.unit.unitId);
  if (!sheet) return true;
  const { instanceId: _a, isWarlord: _b, ...mine } = removed.unit;
  const { instanceId: _c, isWarlord: _d, ...plain } = createDefaultRosterUnit(sheet);
  const text = (u: typeof mine) => JSON.stringify([u.modelCount, u.enhancementId ?? null, u.unitWideChoices, u.modelSelections, u.selectedDrones]);
  return text(mine) !== text(plain);
}

export function putBackUnit(roster: ArmyRoster, faction: FactionBaselineData, removed: RemovedUnit): ArmyRoster {
  const { unit } = removed;
  if (roster.factionId !== removed.factionId || roster.units.some((u) => u.instanceId === unit.instanceId)) return roster;
  const units = [...roster.units];
  // 移除之後可能已經指定了別的戰帥
  units.splice(removed.index, 0, { ...unit, isWarlord: unit.isWarlord && !roster.units.some((u) => u.isWarlord) });
  let next: ArmyRoster = { ...roster, units };
  const links: [string, string][] = [
    ...(removed.ledUnitId ? [[unit.instanceId, removed.ledUnitId] as [string, string]] : []),
    ...removed.leaderIds.map((id) => [id, unit.instanceId] as [string, string]),
  ];
  for (const [leader, led] of links) {
    const present = units.some((u) => u.instanceId === leader) && units.some((u) => u.instanceId === led);
    if (present && !next.leaderAttachments?.[leader]) next = setLeaderAttachment(next, faction, leader, led);
  }
  return next;
}
