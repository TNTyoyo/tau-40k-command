import type { ActiveBattleState, LiveUnitState, PhaseId, ReactionTiming, Stratagem } from '../types/schema.ts';
import { getRelevantStratagems } from './battle-engine.ts';
import { viewAsOtherPlayer, type StratagemUser } from './cast-stratagem.ts';
import { getFactionConfig } from './faction-registry.ts';
import { getReactionOptions, getStratagemBlockZh, RAPID_INGRESS_ID } from './reaction-bar.ts';
import { getSideLabels } from './side-labels.ts';
import { BASIC_REROLL_STRATAGEM_ID, filterTaughtStratagems, getTeachingStages } from './teaching-stages.ts';

export interface ReactionItem {
  id: string;
  nameZh: string;
  /** 計謀才有；部隊能力是 null */
  strat: Stratagem | null;
  /** 哪個部隊的能力 */
  unitsZh?: string;
  whenZh?: string;
  /** 程式看不出來、要玩家自己確認的條件 */
  checkZh: string;
  effectZh: string;
  /** 另外有地方按的，只說去哪裡 */
  goToZh?: string;
}

export interface DefenderReactions {
  /** 用的時候扣誰的指揮點 */
  by: StratagemUser;
  /** 共用手機時是陣營名，自己的手機是「你」 */
  ownerZh: string;
  /** null：還沒教指揮點數 */
  cp: number | null;
  items: ReactionItem[];
  /** 這階段本來有、但現在不能用的核心反應 */
  blocked: { nameZh: string; reasonZh: string }[];
  /** 沒有反應可用時的那句話 */
  emptyZh: string;
}

const CORE_GUIDE: Record<string, { whenZh: string; checkZh: string; goToZh?: string }> = {
  'core-overwatch': {
    whenZh: '等對手全部移動完再用。',
    checkZh: '這隊沒有貼著敵人，24" 內有看得到的敵人，而且對方沒有「不能被火力警戒」的能力。',
  },
  [RAPID_INGRESS_ID]: {
    whenZh: '等對手全部移動完再用。',
    checkZh: '要用的不是飛行器，而且整隊放得下：在戰場邊緣 6" 內，離所有敵人超過 8"。',
    goToZh: '在下面的預備隊清單按「進場」。',
  },
  'core-smokescreen': {
    whenZh: '對手射擊階段一開始就要用，開始射擊後就來不及。',
    checkZh: '對手還沒開始射擊。',
  },
  'core-heroic-intervention': {
    whenZh: '等對手全部衝鋒完再用。',
    checkZh: '這隊沒有貼著敵人，12" 內有敵人，而且那個敵人這階段衝鋒過。要衝沒衝鋒過的敵人，得多付 1 CP。',
  },
  'core-counter-offensive': {
    whenZh: '對手剛打完一隊之後用。',
    checkZh: '你選的部隊輪得到近戰：貼著敵人，或這回合衝鋒過，而且還沒打過。',
  },
  'core-epic-challenge': {
    whenZh: '你的角色剛被選來打的時候用。',
    checkZh: '這個角色現在正要打。',
  },
  [BASIC_REROLL_STRATAGEM_ID]: {
    whenZh: '你剛擲完一次命中、致傷、豁免或傷害，結果不理想時用。',
    checkZh: '那顆骰還沒重擲過，那隊沒有在震懾中，這階段也沒用過別的計謀。不知痛和戰鬥震懾的骰不能用它重擲。',
  },
};

/** 自己會擲骰的階段才提醒「指揮重擲」，不然每個階段都會列出來 */
const REROLL_PHASES: PhaseId[] = ['shooting', 'fight'];
const YOU_STILL_ROLL: PhaseId[] = ['shooting', 'fight'];

function rank(strat: Stratagem): number {
  if (strat.id === BASIC_REROLL_STRATAGEM_ID) return 5;
  if (strat.id === 'core-epic-challenge') return 4;
  if (!strat.detachmentId) return 0;
  return strat.turn === 'opponent' ? 2 : 3;
}
const ABILITY_RANK = 1;

function getAbilityReactions(view: ActiveBattleState, cpTaught: boolean): ReactionItem[] {
  const { baseline } = getFactionConfig(view.factionId);
  const datasheets = new Map(baseline.units.map((u) => [u.id, u]));
  const enhancements = new Map(baseline.detachments.flatMap((d) => d.enhancements).map((e) => [e.id, e]));
  const found = new Map<string, ReactionItem & { units: Set<string> }>();

  const add = (
    unit: LiveUnitState,
    source: { id: string; nameEn: string; nameZh?: string; textEn: string; textZh?: string; reaction?: ReactionTiming },
    prefixZh = ''
  ) => {
    const { reaction } = source;
    if (!reaction?.phases.includes(view.phase) || (reaction.usesStratagem && !cpTaught)) return;
    const inReserves = unit.deploymentStatus === 'strategic-reserves' || unit.deploymentStatus === 'deep-strike';
    if (reaction.fromReserves ? !inReserves : unit.deploymentStatus !== 'board' || unit.embarkedInInstanceId) return;
    const spent = (unit.usedOncePerBattle ?? []).some(
      (label) => label.includes(source.nameEn) || (source.nameZh && label.includes(source.nameZh))
    );
    if (spent) return;
    const key = `${source.nameEn}|${source.textEn}|${source.textZh}`;
    const item = found.get(key) ?? {
      id: source.id,
      nameZh: `${prefixZh}${source.nameZh ?? source.nameEn}`,
      strat: null,
      checkZh: '下面寫的時機、距離和次數。',
      effectZh: source.textZh ?? source.textEn,
      units: new Set<string>(),
    };
    item.units.add(unit.nameZh);
    found.set(key, item);
  };

  for (const unit of view.liveUnits) {
    if (unit.deploymentStatus === 'destroyed' || unit.currentModels <= 0) continue;
    datasheets.get(unit.unitId)?.abilities.forEach((a) => add(unit, a));
    const enhancement = unit.enhancementId ? enhancements.get(unit.enhancementId) : undefined;
    if (enhancement) add(unit, enhancement, '強化：');
  }
  return [...found.values()].map(({ units, ...item }) => ({ ...item, unitsZh: [...units].join('、') }));
}

/**
 * 防守的那一方現在能反應什麼。自己的手機只在對手回合有；共用手機兩個人都看同一個畫面，所以永遠有。
 * 只看目前的戰況，不存任何東西。
 */
export function getDefenderReactions(battle: ActiveBattleState): DefenderReactions | null {
  const shared = battle.dualViewMode === 'single-phone';
  const by: StratagemUser = battle.activeTurn === 'opponent' ? 'mine' : 'opponent';
  if (by === 'opponent' && !shared) return null;
  const view = by === 'mine' ? battle : viewAsOtherPlayer(battle);
  if (!view) return null;

  const { baseline } = getFactionConfig(view.factionId);
  const cpTaught = getTeachingStages(view).cp;
  const taught = filterTaughtStratagems(view, getRelevantStratagems(view, baseline)).filter(
    (s) => s.id !== BASIC_REROLL_STRATAGEM_ID || REROLL_PHASES.includes(view.phase)
  );
  const strats = taught
    .filter((s) => !getStratagemBlockZh(view, baseline, s))
    .map((strat) => ({
      order: rank(strat),
      item: {
        id: strat.id,
        nameZh: strat.nameZh ?? strat.nameEn,
        strat,
        effectZh: strat.effectZh ?? strat.effectEn,
        ...(CORE_GUIDE[strat.id] ?? {
          whenZh: strat.whenZh ?? strat.whenEn,
          checkZh: `時機到了，而且對象符合：${strat.targetZh ?? strat.targetEn}`,
        }),
      },
    }));
  const abilities = getAbilityReactions(view, cpTaught).map((item) => ({ order: ABILITY_RANK, item }));
  const taughtIds = new Set(taught.map((s) => s.id));
  const side = getSideLabels(battle);
  const ownerZh = shared ? (by === 'mine' ? side.mine : side.opponent) : '你';

  return {
    by,
    ownerZh,
    cp: cpTaught ? view.myCp : null,
    items: [...strats, ...abilities].sort((a, b) => a.order - b.order).map((x) => x.item),
    blocked: getReactionOptions(view, baseline)
      .filter((o) => o.blockedZh && taughtIds.has(o.strat.id))
      .map((o) => ({ nameZh: o.strat.nameZh ?? o.strat.nameEn, reasonZh: shared ? o.blockedZh!.replace(/你/g, ownerZh) : o.blockedZh! })),
    emptyZh: YOU_STILL_ROLL.includes(view.phase)
      ? `${shared ? ownerZh : '現在'}沒有可用的反應，被打中時照樣擲骰擋`
      : `${shared ? ownerZh : ''}這階段不用做事`,
  };
}
