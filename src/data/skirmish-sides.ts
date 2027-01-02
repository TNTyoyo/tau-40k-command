import { getFactionConfig } from '../core/faction-registry.ts';
import type { FigureKind } from '../core/tabletop.ts';
import type { SkirmishSetup, SkirmishUnit, SkirmishWeapon } from '../core/skirmish.ts';
import type { WeaponProfile } from '../types/schema.ts';

interface UnitRef {
  factionId: string;
  unitId: string;
  models: number;
  fig: FigureKind;
  rangedId?: string;
  meleeId: string;
  role: SkirmishUnit['role'];
}

const REFS = {
  marineShoot: { factionId: 'space-marines', unitId: 'sm-intercessor-squad', models: 5, fig: 'armor', rangedId: 'int-br', meleeId: 'int-ccw', role: 'shoot' },
  marineFight: { factionId: 'space-marines', unitId: 'sm-assault-intercessor-squad', models: 5, fig: 'armor', meleeId: 'aint-cs', role: 'fight' },
  chaosShoot: { factionId: 'chaos-space-marines', unitId: 'csm-legionaries', models: 5, fig: 'spiky', rangedId: 'csm-w-leg-bolter', meleeId: 'csm-legionaries-close-combat-weapon', role: 'shoot' },
  chaosFight: { factionId: 'chaos-space-marines', unitId: 'csm-legionaries', models: 5, fig: 'spiky', meleeId: 'csm-w-leg-chainsword', role: 'fight' },
  bugShoot: { factionId: 'tyranids', unitId: 'tyr-termagants', models: 10, fig: 'bug', rangedId: 'tyr-w-fleshborer', meleeId: 'tyr-w-gaunt-claws', role: 'shoot' },
  bugFight: { factionId: 'tyranids', unitId: 'tyr-hormagaunts', models: 10, fig: 'bug', meleeId: 'tyr-w-horma-talons', role: 'fight' },
  tauShoot: { factionId: 'tau', unitId: 'tau-strike-team', models: 10, fig: 'scout', rangedId: 'w-st-carbine', meleeId: 'w-st-ccw', role: 'shoot' },
  tauFight: { factionId: 'tau', unitId: 'tau-kroot-carnivores', models: 10, fig: 'scout', rangedId: 'w-kc-rifle', meleeId: 'w-kc-blade', role: 'fight' },
} satisfies Record<string, UnitRef>;

export interface SkirmishMatch {
  id: string;
  hookZh: string;
  introZh: string;
  me: [UnitRef, UnitRef];
  foeId: string;
  foe: [UnitRef, UnitRef];
  setup?: SkirmishSetup;
}

/** 三場都是差不多分數的對打；每人控制力都是 2，所以可以說「比人數」 */
export const SKIRMISH_MATCHES: SkirmishMatch[] = [
  {
    id: 'space-marines',
    hookZh: '重裝超級戰士',
    introZh: '一隊開槍、一隊拿鏈鋸劍。人少，但每個都很耐打。',
    me: [REFS.marineShoot, REFS.marineFight],
    foeId: 'chaos-space-marines',
    foe: [REFS.chaosShoot, REFS.chaosFight],
  },
  {
    id: 'tau',
    hookZh: '高科技槍兵',
    introZh: '整排槍加上會肉搏的外星傭兵，要擋住先衝過來的蟲群。',
    me: [REFS.tauShoot, REFS.tauFight],
    foeId: 'tyranids',
    foe: [REFS.bugShoot, REFS.bugFight],
    // 先開槍的話幾乎不會輸，所以讓蟲群先動，也很少走錯
    setup: { foeFirst: true, foeSlips: 0.1 },
  },
  {
    id: 'tyranids',
    hookZh: '吞噬星球的蟲海',
    introZh: '跑得快、數量多，近戰的刀蟲一回合能衝很遠。',
    me: [REFS.bugShoot, REFS.bugFight],
    foeId: 'tau',
    foe: [REFS.tauShoot, REFS.tauFight],
  },
];

const toWeapon = (w: WeaponProfile): SkirmishWeapon => ({
  nameZh: w.nameZh ?? w.nameEn,
  range: parseInt(w.range, 10) || 0,
  attacks: parseInt(w.attacks, 10),
  rapidFire: Number(w.keywords?.map((k) => k.match(/^RAPID FIRE (\d+)$/)?.[1]).find(Boolean) ?? 0),
  skill: parseInt(w.skill, 10),
  strength: w.strength,
  ap: w.ap,
});

export function buildSkirmishUnit(ref: UnitRef): SkirmishUnit {
  const cfg = getFactionConfig(ref.factionId);
  const unit = cfg.baseline.units.find((u) => u.id === ref.unitId);
  const ranged = ref.rangedId ? unit?.rangedWeapons?.find((w) => w.id === ref.rangedId) : undefined;
  const melee = unit?.meleeWeapons?.find((w) => w.id === ref.meleeId);
  if (!unit || !melee || (ref.rangedId && !ranged)) throw new Error(`小遭遇戰找不到 ${ref.unitId}`);
  return {
    factionId: cfg.id,
    factionZh: cfg.nameZh,
    unitZh: unit.nameZh ?? unit.nameEn,
    role: ref.role,
    fig: ref.fig,
    models: ref.models,
    woundsEach: unit.stats.w,
    move: parseInt(unit.stats.m, 10),
    toughness: unit.stats.t,
    save: parseInt(unit.stats.sv, 10),
    invuln: unit.stats.invuln ? parseInt(unit.stats.invuln, 10) : undefined,
    oc: Number(unit.stats.oc),
    ranged: ranged && toWeapon(ranged),
    melee: toWeapon(melee),
  };
}

export const getSkirmishUnits = (m: SkirmishMatch) => ({
  me: m.me.map(buildSkirmishUnit),
  foe: m.foe.map(buildSkirmishUnit),
});
