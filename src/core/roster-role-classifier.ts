import type {
  ArmyRoster,
  FactionBaselineData,
  RosterUnit,
  TacticalRoleId,
  UnitDatasheet,
} from '../types/schema.ts';
import { evaluateRoster, getActiveDetachments } from './builder-engine.ts';

export interface RoleBucketSummary {
  role: TacticalRoleId;
  labelZh: string;
  points: number;
  pct: number;
  unitCount: number;
  unitNames: string[];
}

export interface RosterRoleAnalysis {
  totalPoints: number;
  buckets: Record<TacticalRoleId, RoleBucketSummary>;
  orderedBuckets: RoleBucketSummary[];
}

export interface RosterComparisonResult {
  refName: string;
  myName: string;
  refPoints: number;
  myPoints: number;
  pointsDelta: number; // ref - my
  refDetachments: string[];
  myDetachments: string[];
  refRoles: RosterRoleAnalysis;
  myRoles: RosterRoleAnalysis;
  sharedUnits: { unitId: string; nameZh: string; refCount: number; myCount: number }[];
  onlyInRef: { unitId: string; nameZh: string; count: number }[];
  onlyInMine: { unitId: string; nameZh: string; count: number }[];
}

export const TACTICAL_ROLE_META: Record<
  TacticalRoleId,
  { labelZh: string; colorClass: string; barClass: string }
> = {
  spotter: {
    labelZh: '標記手',
    colorClass: 'text-sky-300',
    barClass: 'bg-sky-400',
  },
  'guided-fire': {
    labelZh: '引導火力',
    colorClass: 'text-amber-300',
    barClass: 'bg-amber-400',
  },
  objective: {
    labelZh: '據點',
    colorClass: 'text-emerald-300',
    barClass: 'bg-emerald-400',
  },
  mobility: {
    labelZh: '機動',
    colorClass: 'text-purple-300',
    barClass: 'bg-purple-400',
  },
};

const SPOTTER_IDS = new Set([
  'tau-stealth',
  'tau-pathfinders',
  'tau-firesight',
  'tau-darkstrider',
  'tau-tetras',
]);

const MOBILITY_IDS = new Set([
  'tau-devilfish',
  'tau-piranhas',
  'tau-vespid',
  'tau-kroot-hounds',
  'tau-kroot-farstalkers',
  'tau-kroot-lone-spear',
  'tau-sun-shark',
  'tau-razorshark',
  'tau-remora',
]);

const OBJECTIVE_IDS = new Set([
  'tau-ghostkeel',
  'tau-strike-team',
  'tau-kroot-carnivores',
  'tau-krootox-rampagers',
  'tau-krootox-riders',
  'tau-kroot-flesh-shaper',
  'tau-kroot-war-shaper',
  'tau-kroot-trail-shaper',
  'tau-ethereal',
  'tau-tidewall-shieldline',
  'tau-tidewall-gunrig',
  'tau-tidewall-droneport',
]);

/**
 * Classifies a unit into one of 4 practical T'au/40K tactical roles:
 * spotter (標記手), guided-fire (引導火力), objective (據點), mobility (機動).
 */
export function classifyUnitTacticalRole(
  ds: UnitDatasheet | undefined,
  ru: RosterUnit
): TacticalRoleId {
  if (!ds) return 'objective';
  if (SPOTTER_IDS.has(ds.id)) return 'spotter';
  if (MOBILITY_IDS.has(ds.id)) return 'mobility';
  if (OBJECTIVE_IDS.has(ds.id)) return 'objective';

  const upperKws = ds.keywords.map((k) => k.toUpperCase());
  if (ds.role === 'Dedicated Transport') return 'mobility';
  if (
    upperKws.includes('BATTLESUIT') ||
    upperKws.includes('VEHICLE') ||
    upperKws.includes('TITANIC') ||
    ds.id === 'tau-breachers' ||
    ds.id === 'tau-fireblade'
  ) {
    return 'guided-fire';
  }
  if (upperKws.includes('MARKERLIGHT') || ru.selectedDrones.includes('marker')) {
    return 'spotter';
  }
  if (ds.role === 'Battleline' || ds.stats.oc >= 2) {
    return 'objective';
  }
  const moveInches = parseInt(ds.stats.m, 10);
  if (upperKws.includes('AIRCRAFT') || (Number.isFinite(moveInches) && moveInches >= 10)) {
    return 'mobility';
  }
  return 'guided-fire';
}

export function analyzeRosterRoles(
  roster: ArmyRoster,
  faction: FactionBaselineData
): RosterRoleAnalysis {
  const summary = evaluateRoster(roster, faction);
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));

  const order: TacticalRoleId[] = ['spotter', 'guided-fire', 'objective', 'mobility'];
  const buckets = {} as Record<TacticalRoleId, RoleBucketSummary>;
  for (const role of order) {
    buckets[role] = {
      role,
      labelZh: TACTICAL_ROLE_META[role].labelZh,
      points: 0,
      pct: 0,
      unitCount: 0,
      unitNames: [],
    };
  }

  for (const ru of roster.units) {
    const ds = unitMap.get(ru.unitId);
    const role = classifyUnitTacticalRole(ds, ru);
    const pts = summary.unitPricing[ru.instanceId]?.totalPoints ?? 0;
    buckets[role].points += pts;
    buckets[role].unitCount += 1;
    buckets[role].unitNames.push(ds?.nameZh ?? ds?.nameEn ?? ru.unitId);
  }

  const totalPoints = summary.totalPoints;
  for (const role of order) {
    buckets[role].pct = totalPoints > 0 ? Math.round((buckets[role].points / totalPoints) * 100) : 0;
  }

  return {
    totalPoints,
    buckets,
    orderedBuckets: order.map((r) => buckets[r]),
  };
}

export function isPointsVersionOutdated(
  listPointsVersion: string,
  latestPointsVersion: string
): boolean {
  if (!listPointsVersion || !latestPointsVersion) return false;
  return listPointsVersion.trim() < latestPointsVersion.trim();
}

export function compareRosters(
  refRoster: ArmyRoster,
  myRoster: ArmyRoster,
  faction: FactionBaselineData
): RosterComparisonResult {
  const refRoles = analyzeRosterRoles(refRoster, faction);
  const myRoles = analyzeRosterRoles(myRoster, faction);
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));

  const countUnits = (r: ArmyRoster) => {
    const map = new Map<string, number>();
    for (const u of r.units) {
      map.set(u.unitId, (map.get(u.unitId) ?? 0) + 1);
    }
    return map;
  };

  const refCounts = countUnits(refRoster);
  const myCounts = countUnits(myRoster);
  const allIds = new Set([...refCounts.keys(), ...myCounts.keys()]);

  const sharedUnits: RosterComparisonResult['sharedUnits'] = [];
  const onlyInRef: RosterComparisonResult['onlyInRef'] = [];
  const onlyInMine: RosterComparisonResult['onlyInMine'] = [];

  for (const id of allIds) {
    const ds = unitMap.get(id);
    const nameZh = ds?.nameZh ?? ds?.nameEn ?? id;
    const rc = refCounts.get(id) ?? 0;
    const mc = myCounts.get(id) ?? 0;
    if (rc > 0 && mc > 0) {
      sharedUnits.push({ unitId: id, nameZh, refCount: rc, myCount: mc });
    } else if (rc > 0) {
      onlyInRef.push({ unitId: id, nameZh, count: rc });
    } else if (mc > 0) {
      onlyInMine.push({ unitId: id, nameZh, count: mc });
    }
  }

  return {
    refName: refRoster.name,
    myName: myRoster.name,
    refPoints: refRoles.totalPoints,
    myPoints: myRoles.totalPoints,
    pointsDelta: refRoles.totalPoints - myRoles.totalPoints,
    refDetachments: getActiveDetachments(refRoster, faction).map((d) =>
      d.nameZh && d.nameZh !== d.nameEn ? `${d.nameZh} (${d.nameEn})` : d.nameEn
    ),
    myDetachments: getActiveDetachments(myRoster, faction).map((d) =>
      d.nameZh && d.nameZh !== d.nameEn ? `${d.nameZh} (${d.nameEn})` : d.nameEn
    ),
    refRoles,
    myRoles,
    sharedUnits,
    onlyInRef,
    onlyInMine,
  };
}
