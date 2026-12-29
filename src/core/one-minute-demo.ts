import { getWoundRollNeeded } from './math-engine.ts';
import type { FactionConfig } from './faction-config.ts';

/**
 * 「1 分鐘體驗」的引擎：兩小隊搶一個據點，手機代擲所有骰子。
 * 只用到三次擲骰（命中、致傷、豁免）、掩體和據點人數；不讀寫玩家的軍表或對戰。
 */

export interface DemoSquad {
  factionId: string;
  factionZh: string;
  unitZh: string;
  weaponZh: string;
  models: number;
  wounds: number;
  toughness: number;
  /** 豁免、無敵豁免都是「擲 N 以上」 */
  save: number;
  invuln?: number;
  attacks: number;
  /** 速射：目標在射程一半以內時，每人多幾發。這張桌子一律夠近 */
  rapidFire: number;
  hit: number;
  strength: number;
  ap: number;
  /** 每個模型的據點控制力 */
  oc: number;
}

export interface DemoSquadRef {
  unitId: string;
  weaponId: string;
  models: number;
}

export function buildDemoSquad(cfg: FactionConfig, ref: DemoSquadRef): DemoSquad {
  const unit = cfg.baseline.units.find((u) => u.id === ref.unitId);
  const weapon = unit?.rangedWeapons?.find((w) => w.id === ref.weaponId);
  if (!unit || !weapon) throw new Error(`1 分鐘體驗找不到 ${ref.unitId}／${ref.weaponId}`);
  return {
    factionId: cfg.id,
    factionZh: cfg.nameZh,
    unitZh: unit.nameZh ?? unit.nameEn,
    weaponZh: weapon.nameZh ?? weapon.nameEn,
    models: ref.models,
    wounds: unit.stats.w,
    toughness: unit.stats.t,
    save: parseInt(unit.stats.sv, 10),
    invuln: unit.stats.invuln ? parseInt(unit.stats.invuln, 10) : undefined,
    attacks: parseInt(weapon.attacks, 10),
    rapidFire: Number(weapon.keywords?.map((k) => k.match(/^RAPID FIRE (\d+)$/)?.[1]).find(Boolean) ?? 0),
    hit: parseInt(weapon.skill, 10),
    strength: weapon.strength,
    ap: weapon.ap,
    oc: Number(unit.stats.oc),
  };
}

export type DemoSpot = 'objective' | 'ruins';
/** 下一個要做的動作 */
export type DemoStep = 'place' | 'hit' | 'wound' | 'save' | 'foe' | 'my-save' | 'volley' | 'result';

export interface DemoRoll {
  labelZh: string;
  values: number[];
  need: number;
  successes: number;
  /** 第幾顆是用指揮重擲換過的 */
  rerolled?: number;
}

export interface DemoState {
  me: DemoSquad;
  foe: DemoSquad;
  spot: DemoSpot | null;
  step: DemoStep;
  myWounds: number;
  foeWounds: number;
  /** 帶到下一次擲骰的顆數 */
  pending: number;
  rolls: DemoRoll[];
  /** 剛才那一下打倒幾個（顯示用） */
  fallen: { side: 'me' | 'foe'; models: number } | null;
}

/** 每個人擲幾顆 */
export const shotsEach = (squad: DemoSquad) => squad.attacks + squad.rapidFire;

export type Rng = () => number;

export const modelsLeft = (squad: DemoSquad, wounds: number) => Math.ceil(wounds / squad.wounds);
export const myModels = (s: DemoState) => modelsLeft(s.me, s.myWounds);
export const foeModels = (s: DemoState) => modelsLeft(s.foe, s.foeWounds);

/** 躲在廢墟裡（有掩體）時，對手的命中難 1 點 */
export const hitNeeded = (shooter: DemoSquad, targetInCover: boolean) =>
  Math.min(6, shooter.hit + (targetInCover ? 1 : 0));
export const woundNeeded = (shooter: DemoSquad, target: DemoSquad) =>
  getWoundRollNeeded(shooter.strength, target.toughness);
export const saveNeeded = (shooter: DemoSquad, target: DemoSquad) =>
  Math.max(2, Math.min(target.save - shooter.ap, target.invuln ?? 7));

export function startDemo(me: DemoSquad, foe: DemoSquad): DemoState {
  return {
    me,
    foe,
    spot: null,
    step: 'place',
    myWounds: me.models * me.wounds,
    foeWounds: foe.models * foe.wounds,
    pending: 0,
    rolls: [],
    fallen: null,
  };
}

function roll(labelZh: string, count: number, need: number, rng: Rng): DemoRoll {
  const values = Array.from({ length: count }, () => 1 + Math.floor(rng() * 6));
  return { labelZh, values, need, successes: values.filter((v) => v >= need).length };
}

/** 每顆沒擋下的骰子扣 1 血（兩邊的武器傷害都是 1） */
function applyHits(s: DemoState, side: 'me' | 'foe', unsaved: number): Partial<DemoState> {
  const before = side === 'me' ? myModels(s) : foeModels(s);
  const wounds = Math.max(0, (side === 'me' ? s.myWounds : s.foeWounds) - unsaved);
  const after = modelsLeft(side === 'me' ? s.me : s.foe, wounds);
  return {
    [side === 'me' ? 'myWounds' : 'foeWounds']: wounds,
    fallen: { side, models: before - after },
  };
}

export function chooseSpot(s: DemoState, spot: DemoSpot): DemoState {
  return s.step === 'place' ? { ...s, spot, step: 'hit' } : s;
}

/** 第二輪可以從廢墟走上據點；一次移動就到得了 */
export function moveUp(s: DemoState): DemoState {
  return s.step === 'volley' && s.spot === 'ruins' ? { ...s, spot: 'objective' } : s;
}

/** 做完目前這一步。沒有骰子可以往下帶時，直接跳到還有事可做的步驟。 */
export function advanceDemo(s: DemoState, rng: Rng = Math.random): DemoState {
  switch (s.step) {
    case 'hit': {
      const r = roll('命中', myModels(s) * shotsEach(s.me), hitNeeded(s.me, false), rng);
      return { ...s, rolls: [r], pending: r.successes, fallen: null, step: r.successes ? 'wound' : 'foe' };
    }
    case 'wound': {
      const r = roll('致傷', s.pending, woundNeeded(s.me, s.foe), rng);
      return { ...s, rolls: [r], pending: r.successes, step: r.successes ? 'save' : 'foe' };
    }
    case 'save': {
      const r = roll('對手的護甲', s.pending, saveNeeded(s.me, s.foe), rng);
      const next = { ...s, ...applyHits(s, 'foe', r.values.length - r.successes), rolls: [r], pending: 0 };
      return { ...next, step: next.foeWounds > 0 ? 'foe' : 'result' };
    }
    case 'foe': {
      const hits = roll('對手命中', foeModels(s) * shotsEach(s.foe), hitNeeded(s.foe, s.spot === 'ruins'), rng);
      const wounds = roll('對手致傷', hits.successes, woundNeeded(s.foe, s.me), rng);
      return {
        ...s,
        rolls: hits.successes ? [hits, wounds] : [hits],
        pending: wounds.successes,
        fallen: null,
        step: wounds.successes ? 'my-save' : 'volley',
      };
    }
    case 'my-save': {
      const r = roll('你的護甲', s.pending, saveNeeded(s.foe, s.me), rng);
      const next = { ...s, ...applyHits(s, 'me', r.values.length - r.successes), rolls: [r], pending: 0 };
      return { ...next, step: next.myWounds > 0 ? 'volley' : 'result' };
    }
    case 'volley': {
      const hits = roll('命中', myModels(s) * shotsEach(s.me), hitNeeded(s.me, false), rng);
      const wounds = roll('致傷', hits.successes, woundNeeded(s.me, s.foe), rng);
      const saves = roll('對手的護甲', wounds.successes, saveNeeded(s.me, s.foe), rng);
      return {
        ...s,
        ...applyHits(s, 'foe', saves.values.length - saves.successes),
        rolls: [hits, wounds, saves].filter((r) => r.values.length > 0),
        pending: 0,
        step: 'result',
      };
    }
    default:
      return s;
  }
}

export type DemoOutcome = 'win' | 'lose' | 'tie';

/** 據點上雙方的控制力加總，高的人拿下；躲在廢墟裡的人不算在據點上 */
export function getDemoOutcome(s: DemoState): { mine: number; theirs: number; outcome: DemoOutcome } {
  const mine = s.spot === 'objective' ? myModels(s) * s.me.oc : 0;
  const theirs = foeModels(s) * s.foe.oc;
  return { mine, theirs, outcome: mine > theirs ? 'win' : mine < theirs ? 'lose' : 'tie' };
}
