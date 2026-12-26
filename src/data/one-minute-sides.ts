import { buildDemoSquad, type DemoSquad, type DemoSquadRef } from '../core/one-minute-demo.ts';
import type { FigureKind } from '../core/tabletop.ts';
import { getFactionConfig } from '../core/faction-registry.ts';

export interface OneMinuteSide {
  id: string;
  /** 給沒聽過 40K 的人看的稱呼 */
  hookZh: string;
  introZh: string;
  me: DemoSquadRef;
  foeId: string;
  foe: DemoSquadRef;
}

const MARINES: Omit<DemoSquadRef, 'models'> = { unitId: 'sm-intercessor-squad', weaponId: 'int-br' };
const GAUNTS: Omit<DemoSquadRef, 'models'> = { unitId: 'tyr-termagants', weaponId: 'tyr-w-fleshborer' };

const CHAOS: Omit<DemoSquadRef, 'models'> = { unitId: 'csm-legionaries', weaponId: 'csm-w-leg-bolter' };

/**
 * 「1 分鐘體驗」可以選的三邊。桌上的距離都在射程一半以內，所以帶「速射」的槍會多 1 發，
 * 畫面有說；武器沒有其他要另外算的能力。各陣營自己的特殊能力沒有算進來，結束時會講。
 */
export const ONE_MINUTE_SIDES: OneMinuteSide[] = [
  {
    id: 'space-marines',
    hookZh: '重裝超級戰士',
    introZh: '人很少，但每個都穿著厚重的動力裝甲，很難打倒。',
    me: { ...MARINES, models: 5 },
    foeId: 'chaos-space-marines',
    foe: { ...CHAOS, models: 5 },
  },
  {
    id: 'tyranids',
    hookZh: '吞噬星球的蟲海',
    introZh: '單隻一碰就倒，可是數量多到對手打不完。',
    me: { ...GAUNTS, models: 10 },
    foeId: 'chaos-space-marines',
    foe: { ...CHAOS, models: 5 },
  },
  {
    id: 'tau',
    hookZh: '高科技槍兵',
    introZh: '不愛近身肉搏，靠整排步槍解決對手。',
    me: { unitId: 'tau-strike-team', weaponId: 'w-st-carbine', models: 10 },
    foeId: 'space-marines',
    foe: { ...MARINES, models: 5 },
  },
];

export const getOneMinuteSquads = (side: OneMinuteSide): { me: DemoSquad; foe: DemoSquad } => ({
  me: buildDemoSquad(getFactionConfig(side.id), side.me),
  foe: buildDemoSquad(getFactionConfig(side.foeId), side.foe),
});

const FIGURES: Record<string, FigureKind> = {
  'space-marines': 'armor',
  'chaos-space-marines': 'spiky',
  tyranids: 'bug',
  tau: 'scout',
};

export const getOneMinuteFigures = (squads: { me: DemoSquad; foe: DemoSquad }): { me: FigureKind; foe: FigureKind } => ({
  me: FIGURES[squads.me.factionId],
  foe: FIGURES[squads.foe.factionId],
});
