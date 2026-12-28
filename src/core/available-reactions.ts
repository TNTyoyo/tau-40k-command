import type { ActiveBattleState, LiveUnitState, PhaseId, ReactionTiming, Stratagem } from '../types/schema.ts';
import { getRelevantStratagems, isCommandCpClaimed } from './battle-engine.ts';
import { viewAsOtherPlayer, type StratagemUser } from './cast-stratagem.ts';
import { getFactionConfig } from './faction-registry.ts';
import { getReactionOptions, getStratagemBlockZh, RAPID_INGRESS_ID, usedThisPhase } from './reaction-bar.ts';
import { plainName } from './roll-reminders.ts';
import { getSideLabels } from './side-labels.ts';
import { BASIC_REROLL_STRATAGEM_ID, filterTaughtStratagems, getTeachingStages } from './teaching-stages.ts';

export interface ReactionItem {
  id: string;
  nameZh: string;
  /** 計謀才有；能力和規則是 null */
  strat: Stratagem | null;
  /** 不是計謀的，說是哪一種 */
  kindZh?: string;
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
  /** 要先發生某件事（多半是部隊陣亡或受致命傷）才用得到的，另外收起來 */
  later: ReactionItem[];
  /** 這階段已經付點數用掉的計謀：告訴玩家接著怎麼做 */
  used: { id: string; nameZh: string; stepsZh: string[] }[];
  /** 近戰：雙方都沒貼到敵人時該看什麼 */
  noteZh?: string;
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

/** 付完點數接著做什麼（核心規則 15.03、15.08–15.12）。陣營計謀直接顯示效果。 */
function getUsedSteps(strat: Stratagem, attackerZh: string): string[] {
  switch (strat.id) {
    case 'core-overwatch':
      return [
        '選 1 隊沒貼著敵人的遠程部隊，再選 24" 內看得到的 1 隊敵人。',
        '每把武器照攻擊次數擲骰。只有擲出 6 才命中，不能重擲，也不算暴擊。',
        `命中後照平常擲致傷，由${attackerZh}擲豁免。沒擋下的，在${attackerZh}的部隊扣血。`,
      ];
    case 'core-smokescreen':
      return ['選 1 隊有 SMOKE 的部隊。', '到這階段結束，射它的敵人都當作它有掩體，命中難 1 點。被它擋住、看不完整的隊友也一樣。'];
    case 'core-heroic-intervention':
      return [
        '選 1 隊沒貼著敵人、12" 內有敵人的部隊，擲 2D6 衝鋒。',
        '只能衝這階段衝鋒過的敵人。多付 1 CP 可以改衝 6" 內任何敵人，擲超過 6 算 6。',
        '距離夠，就移動到貼著敵人；不夠就留在原地。',
      ];
    case 'core-counter-offensive':
      return ['選 1 隊輪得到近戰的部隊。', '下一個就由它打，現在開始擲命中。'];
    case 'core-epic-challenge':
      return ['選這隊裡的 1 個角色。', '到這階段結束，它的近戰攻擊可以指定打對方帶隊的角色。'];
    case BASIC_REROLL_STRATAGEM_ID:
      return ['撿起要重擲的那 1 顆再擲一次，用新的結果。', '同一顆骰不能再重擲。'];
    default:
      return [strat.effectZh ?? strat.effectEn];
  }
}

/** 每個階段都掛著的陣營計謀，都是等某件事發生才用（部隊陣亡、受致命傷……） */
const isWaiting = (strat: Stratagem) => Boolean(strat.detachmentId) && strat.phases.length === 5;
const atPhaseEnd = (item: ReactionItem) => /(階段|回合)(即將)?結束/.test(`${item.whenZh ?? ''}${item.strat ? '' : item.effectZh}`);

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
      // 名字後面括號裡的速記（「敵進 8" 走 D6"」）下面都有完整說明，新手看了只會更亂
      nameZh: `${prefixZh}${(source.nameZh ?? source.nameEn).replace(/（[^）]*）$/, '')}`,
      strat: null,
      kindZh: prefixZh ? '強化' : '部隊能力',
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

/** 軍隊規則和分遣隊規則裡，對手回合用得到的 */
function getRuleReactions(view: ActiveBattleState): ReactionItem[] {
  const { baseline, phaseCoach } = getFactionConfig(view.factionId);
  const rule = (id: string, nameZh: string, effectZh: string, kindZh: string): ReactionItem => ({
    id, nameZh, strat: null, kindZh, checkZh: '下面寫的時機和對象。', effectZh,
  });
  return [
    ...(phaseCoach?.getReactions?.(view) ?? []).map((r) => ({ ...r, strat: null, kindZh: '陣營規則' })),
    ...(baseline.armyRules ?? [])
      .filter((r) => r.reaction?.phases.includes(view.phase))
      .map((r) => rule(r.id, r.nameZh, r.textZh, '陣營規則')),
    ...baseline.detachments
      .filter((d) => view.selectedDetachmentIds.includes(d.id) && d.ruleReaction?.phases.includes(view.phase))
      .map((d) => rule(d.id, `分遣隊「${plainName(d)}」`, d.ruleTextZh ?? d.ruleText ?? '', '分遣隊規則')),
  ];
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
  const stages = getTeachingStages(view);
  const cpTaught = stages.cp;
  const taught = filterTaughtStratagems(view, getRelevantStratagems(view, baseline)).filter(
    (s) => s.id !== BASIC_REROLL_STRATAGEM_ID || REROLL_PHASES.includes(view.phase)
  );
  const blocks = taught.map((strat) => ({ strat, why: getStratagemBlockZh(view, baseline, strat) }));
  const strats = blocks
    .filter((b) => !b.why)
    .map((b) => b.strat)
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
  const abilities = [...(stages.armyRules ? getRuleReactions(view) : []), ...getAbilityReactions(view, cpTaught)].map((item) => ({
    order: ABILITY_RANK,
    item,
  }));
  const taughtIds = new Set(taught.map((s) => s.id));
  const side = getSideLabels(battle);
  const ownerZh = shared ? (by === 'mine' ? side.mine : side.opponent) : '你';

  const attackerZh = shared ? (by === 'mine' ? side.opponent : side.mine) : '對手';
  const all = [...strats, ...abilities].sort((a, b) => a.order - b.order).map((x) => x.item);
  const later = all.filter((i) => i.strat && isWaiting(i.strat));
  const items = all.filter((i) => !later.includes(i));
  // 預備隊進場是在清單上按的，按完就到了，不用再說明
  const used = taught
    .filter((s) => s.id !== RAPID_INGRESS_ID && usedThisPhase(view, s))
    .map((s) => ({ id: s.id, nameZh: s.nameZh ?? s.nameEn, stepsZh: getUsedSteps(s, attackerZh) }));
  const shortOfCp = blocks.some((b) => b.why?.startsWith('CP 不足'));
  const who = shared ? ownerZh : '';
  const cpNoteZh = shortOfCp ? `（只剩 ${view.myCp} CP，不夠用計謀）` : '';
  const emptyZh = (() => {
    if (used.length > 0) return `${who}沒有別的反應可用${cpNoteZh}`;
    if (view.phase === 'command' && cpTaught && !isCommandCpClaimed(battle)) return '領完指揮點，再看要不要反應';
    if (YOU_STILL_ROLL.includes(view.phase)) {
      return `${who || '現在'}沒有可用的反應${cpNoteZh}，被打中時照樣擲骰擋${view.phase === 'fight' ? '，貼著敵人的也能還手' : ''}`;
    }
    return `${who}這階段不用做事${cpNoteZh}`;
  })();
  const endOnes = items.filter(atPhaseEnd).map((i) => `「${i.nameZh}」`);

  return {
    by,
    ownerZh,
    cp: cpTaught ? view.myCp : null,
    items,
    later,
    used,
    ...(view.phase === 'fight' &&
      items.length > 0 && {
        noteZh: endOnes.length > 0 ? `雙方都沒貼到敵人時，只看${endOnes.join('')}` : '雙方都沒貼到敵人，就不用管這些',
      }),
    blocked: getReactionOptions(view, baseline)
      .filter((o) => o.blockedZh && taughtIds.has(o.strat.id))
      .map((o) => ({ nameZh: o.strat.nameZh ?? o.strat.nameEn, reasonZh: shared ? o.blockedZh!.replace(/你/g, ownerZh) : o.blockedZh! })),
    emptyZh,
  };
}
