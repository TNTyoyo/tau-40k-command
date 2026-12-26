import { buildDemoSquad, type DemoSquad, type DemoSquadRef } from '../core/one-minute-demo.ts';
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

/**
 * 「1 分鐘體驗」可以選的三邊。挑的武器在這個距離（約 14 吋）都沒有要另外算的能力，
 * 這樣畫面上的三次擲骰就是完整規則，不必省略。
 */
export const ONE_MINUTE_SIDES: OneMinuteSide[] = [
  {
    id: 'space-marines',
    hookZh: '重裝超級戰士',
    introZh: '人很少，但每個都穿著厚重的動力裝甲，很難打倒。',
    me: { ...MARINES, models: 5 },
    foeId: 'tyranids',
    foe: { ...GAUNTS, models: 10 },
  },
  {
    id: 'tyranids',
    hookZh: '吞噬星球的蟲海',
    introZh: '單隻一碰就倒，可是數量多到對手打不完。',
    me: { ...GAUNTS, models: 10 },
    foeId: 'space-marines',
    foe: { ...MARINES, models: 5 },
  },
  {
    id: 'tau',
    hookZh: '高科技槍兵',
    introZh: '不愛近身肉搏，靠整排步槍在遠處解決對手。',
    me: { unitId: 'tau-strike-team', weaponId: 'w-st-carbine', models: 10 },
    foeId: 'adepta-sororitas',
    foe: { unitId: 'as-battle-sisters-squad', weaponId: 'as-w-bss-bg', models: 10 },
  },
];

export const getOneMinuteSquads = (side: OneMinuteSide): { me: DemoSquad; foe: DemoSquad } => ({
  me: buildDemoSquad(getFactionConfig(side.id), side.me),
  foe: buildDemoSquad(getFactionConfig(side.foeId), side.foe),
});
