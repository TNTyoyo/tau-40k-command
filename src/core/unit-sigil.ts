export type UnitSigilId =
  | 'infantry'
  | 'vehicle'
  | 'monster'
  | 'mounted'
  | 'aircraft'
  | 'fortification'
  | 'beast';

/** Most specific first: an aircraft is also a VEHICLE, a walker with a rider is still a VEHICLE */
const BY_KEYWORD: [string, UnitSigilId][] = [
  ['AIRCRAFT', 'aircraft'],
  ['FORTIFICATION', 'fortification'],
  ['VEHICLE', 'vehicle'],
  ['MONSTER', 'monster'],
  ['MOUNTED', 'mounted'],
  ['INFANTRY', 'infantry'],
];

/** Which picture stands for this unit in lists. Beasts and swarms share the claw marks */
export function getUnitSigilId(keywords: string[]): UnitSigilId {
  const own = new Set(keywords.map((k) => k.toUpperCase()));
  return BY_KEYWORD.find(([k]) => own.has(k))?.[1] ?? 'beast';
}
