import {
  bestCharge, bestShot, canReroll, controlAt, chargeChance, chargeNeed, chargeTargets, closest, currentSquad, expectFight, expectShots,
  fightTargets, getSkirmishOutcome, isWipeout, modelsOf, moveOptions, nodeOf, planShots, POINTS_PER_OBJECTIVE, saveNeed, shootTargets,
  SKIRMISH_ROUNDS, squadOf, woundNeed,
  type MoveOption, type MoveReason, type SkirmishEvent, type SkirmishSquad, type SkirmishState, type SquadId,
} from './skirmish.ts';
import { nodeNameZh, SKIRMISH_OBJECTIVES, type SkirmishNode } from '../data/skirmish-table.ts';

export const roleZh = (q: SkirmishSquad) => (q.role === 'shoot' ? '射擊隊' : '近戰隊');
export const squadZh = (q: SkirmishSquad) => `${q.side === 'me' ? '你的' : '對手'}${roleZh(q)}`;

export interface SkirmishChoice {
  /** 按下去要做的事 */
  action:
    | { kind: 'move'; id: SquadId; node: SkirmishNode | null }
    | { kind: 'shoot' | 'fight'; id: SquadId; target: SquadId }
    | { kind: 'charge'; id: SquadId; target: SquadId | null }
    | { kind: 'roll' | 'rest' | 'reroll' | 'accept' | 'foe' | 'next' };
  labelZh: string;
  noteZh?: string;
  /** 最推薦的那一個 */
  best?: boolean;
}

export interface SkirmishCopy {
  /** 現在是哪個階段 */
  stageZh: string;
  happenedZh?: string;
  nowZh: string;
  /** 教練的建議 */
  adviceZh?: string;
  choices: SkirmishChoice[];
}

const isObjective = (n: SkirmishNode | null) => SKIRMISH_OBJECTIVES.some((o) => o.id === n);

function placeZh(q: SkirmishSquad, node: SkirmishNode): string {
  if (q.side === 'me' || isObjective(node)) return nodeNameZh(node);
  return node === 'ruins' ? '他那邊的廢墟' : node === 'open' ? '他那邊的空地' : '他的後方';
}

function eventZh(s: SkirmishState, e: SkirmishEvent): string {
  switch (e.kind) {
    case 'moved':
      return `${e.moves.map(({ id, node, short }) => {
        const q = squadOf(s, id);
        return `${squadZh(q)}${node ? `${short ? '往' : '走到'}${placeZh(q, node)}${short ? '前進' : ''}` : '留在原地'}`;
      }).join('，')}。`;
    case 'charged': {
      const total = `${e.dice[0]}＋${e.dice[1]}＝${e.dice[0] + e.dice[1]}`;
      return `${squadZh(squadOf(s, e.from))}衝鋒，${e.rerolled ? '重擲出' : '擲出'} ${total}，要 ${e.need}：${e.ok ? '衝到了！' : '不夠遠，留在原地。'}`;
    }
    default: {
      const [from, to] = [squadZh(squadOf(s, e.from)), squadZh(squadOf(s, e.to))];
      if (e.left === 0) return `${from}把${to}全打倒了！`;
      // 一個人不只 1 滴血時，不說清楚會覺得扣的血和倒下的人數對不起來
      const each = squadOf(s, e.to).woundsEach;
      const why = e.lost > 0 && each > 1 ? `${to}扣 ${e.lost} 滴血，每人有 ${each} 滴：` : '';
      if (why) return e.killed ? `${why}倒下 ${e.killed} 個，還剩 ${e.left} 個。` : `${why}還沒有人倒下。`;
      return e.killed ? `${from}打倒${to} ${e.killed} 個，還剩 ${e.left} 個。` : `${from}沒有打倒任何人。`;
    }
  }
}

const MOVE_ADVICE: Record<MoveReason, (where: string) => string> = {
  take: (w) => `去${w}，那裡現在沒被你站住，站住就有分。`,
  hold: () => '留在原地，你已經站住這個據點了。',
  contest: (w) => `${w}，跟對手擠同一個據點，讓他拿不到分。`,
  charge: (w) => `${w}，等一下比較容易衝到敵人。`,
  shoot: (w) => `${w}，這裡打得到敵人。`,
  cover: (w) => `${w}，比較不會被打。`,
  closer: (w) => `${w}，這次走不到，先靠近一點。`,
  none: (w) => `${w}，現在去哪裡都差不多。`,
};

function moveNote(node: SkirmishNode | null, q: SkirmishSquad): string {
  if (!node) return isObjective(nodeOf(q)) ? '守住這個據點' : '這回合不走';
  if (isObjective(node)) return `站住就有 ${POINTS_PER_OBJECTIVE} 分`;
  return node === 'ruins' ? '比較難被打中' : node === 'open' ? '沒有東西擋' : '往回退';
}

/** 走得快的隊伍選項太多，只留最值得的幾個 */
const MAX_MOVES = 4;

function moveCopy(s: SkirmishState, q: SkirmishSquad): SkirmishCopy {
  const options = moveOptions(s, q);
  const shown = options.slice(0, MAX_MOVES);
  const stay = options.find((o) => !o.node)!;
  if (!shown.includes(stay)) shown[MAX_MOVES - 1] = stay;
  const best = options[0];
  const nameOf = (o: MoveOption) => (o.node ? `${o.short ? '往' : ''}${nodeNameZh(o.node)}` : '留在原地');
  return {
    stageZh: '移動',
    nowZh: `${squadZh(q)}要去哪？最多走 ${q.move} 吋。`,
    adviceZh: MOVE_ADVICE[best.reason](nameOf(best)),
    choices: shown.map((o) => ({
      action: { kind: 'move', id: q.id, node: o.node },
      labelZh: nameOf(o),
      noteZh: o.short ? `走 ${q.move} 吋，還沒到` : moveNote(o.node, q),
      best: o === best,
    })),
  };
}

const about = (n: number) => (n < 0.5 ? '平均打不倒人' : `平均打倒 ${Math.round(n)} 個`);

function shootCopy(s: SkirmishState, q: SkirmishSquad): SkirmishCopy {
  const best = bestShot(s, q);
  const targets = shootTargets(s, q);
  return {
    stageZh: '射擊',
    nowZh: `${squadZh(q)}開槍，射程 ${q.ranged!.range} 吋。${targets.length > 1 ? '要打誰？' : ''}`,
    adviceZh: targets.length > 1 ? `打${squadZh(best)}，效果比較好。` : undefined,
    choices: targets.map((t) => {
      const groups = planShots(s, q, t);
      const dice = groups.reduce((n, g) => n + g.dice, 0);
      const cover = groups.some((g) => g.cover) ? '，有掩體' : '';
      return {
        action: { kind: 'shoot', id: q.id, target: t.id },
        labelZh: `打${squadZh(t)}`,
        noteZh: `${dice} 顆骰，${groups.map((g) => g.need).join(' 或 ')} 以上打中${cover}。${about(expectShots(s, q, t))}`,
        best: t === best,
      };
    }),
  };
}

const percent = (n: number) => `${Math.round(n * 100)}%`;

function chargeCopy(s: SkirmishState, q: SkirmishSquad): SkirmishCopy {
  const best = bestCharge(s, q);
  return {
    stageZh: '衝鋒',
    nowZh: `${squadZh(q)}要衝過去近戰嗎？擲 2 顆骰加起來，夠遠就衝得到，而且先打。`,
    adviceZh: best
      ? `衝${squadZh(best)}，成功機會 ${percent(chargeChance(chargeNeed(q, best)))}。`
      : isObjective(nodeOf(q)) ? '先不要衝，守住據點比較划算。' : '先不要衝，現在划不來。',
    choices: [
      ...chargeTargets(s, q).map((t): SkirmishChoice => {
        const need = chargeNeed(q, t);
        return {
          action: { kind: 'charge', id: q.id, target: t.id },
          labelZh: `衝${squadZh(t)}`,
          noteZh: `距離 ${closest(q, t).gap.toFixed(1)} 吋，要擲 ${need} 以上（${percent(chargeChance(need))}）`,
          best: t === best,
        };
      }),
      { action: { kind: 'charge', id: q.id, target: null }, labelZh: '不衝', noteZh: '留在這裡', best: !best },
    ],
  };
}

function fightCopy(s: SkirmishState, q: SkirmishSquad): SkirmishCopy {
  const targets = fightTargets(s, q);
  return {
    stageZh: '近戰',
    nowZh: q.charged ? `${squadZh(q)}剛衝鋒，先打！` : `${squadZh(q)}和敵人貼在一起，換你打。`,
    choices: targets.map((t, i) => ({
      action: { kind: 'fight', id: q.id, target: t.id },
      labelZh: `打${squadZh(t)}`,
      noteZh: `${modelsOf(q) * q.melee.attacks} 顆骰，${q.melee.skill} 以上打中。${about(expectFight(q, t))}`,
      best: i === 0,
    })),
  };
}

const REROLL: SkirmishChoice = { action: { kind: 'reroll' }, labelZh: '指揮重擲', noteZh: '花 1 點，重擲 1 顆' };

function attackCopy(s: SkirmishState): SkirmishCopy {
  const a = s.attack!;
  const [from, to] = [squadOf(s, a.from), squadOf(s, a.to)];
  const weapon = a.melee ? from.melee : from.ranged!;
  const stageZh = a.melee ? '近戰' : '射擊';
  // 指揮點每回合都會再拿，這場用不完，擲得差就花
  const again = canReroll(s) ? [{ ...REROLL, best: true }] : [];
  const adviceZh = again.length ? '擲得比平均差，花 1 點指揮點重擲。' : undefined;
  const next = (labelZh: string): SkirmishChoice => ({ action: { kind: 'roll' }, labelZh, noteZh: again.length ? '不重擲' : undefined, best: !again.length });
  if (a.stage === 'apply') {
    return { stageZh, happenedZh: `${a.pending} 發沒擋下。`, nowZh: to.woundsEach > 1 ? `每一發扣 1 滴血，每人有 ${to.woundsEach} 滴。` : '每一發扣 1 滴血，扣到就倒下。', adviceZh, choices: [...again, next(`扣 ${a.pending} 滴血`)] };
  }
  if (a.pending === 0) {
    return { stageZh, happenedZh: a.stage === 'wound' ? '一發都沒打中。' : '沒有一發打得傷。', nowZh: '要重擲 1 顆，還是算了？', adviceZh, choices: [...again, next('算了')] };
  }
  if (a.stage === 'wound') {
    return {
      stageZh,
      happenedZh: `打中 ${a.pending} 發。`,
      nowZh: `打中不一定打得傷。再擲一次，要 ${woundNeed(weapon, to)} 以上。`,
      adviceZh,
      choices: [...again, next(`再擲 ${a.pending} 顆`), ...(again.length ? [] : [{ action: { kind: 'rest' as const }, labelZh: '一次擲完' }])],
    };
  }
  const need = saveNeed(weapon, to);
  const saveZh = need > 6 ? '這種武器他們擋不住' : `擲出 ${need} 以上就擋住`;
  return to.side === 'me'
    ? { stageZh, happenedZh: `${squadZh(from)}有 ${a.pending} 發打得傷你的${roleZh(to)}。`, nowZh: `換你擲護甲，${saveZh}。`, choices: [next(`擲護甲 ${a.pending} 顆`)] }
    : { stageZh, happenedZh: `${a.pending} 發打得傷。`, nowZh: `換對手擲護甲，${saveZh}。`, adviceZh, choices: [...again, next(`看對手擲 ${a.pending} 顆`)] };
}

/** 花了 1 點之後先講結果；沒過的時候不說，看起來像沒反應 */
function rerolledZh(s: SkirmishState): string {
  const row = s.rolls.find((r) => r.rerolled !== undefined);
  if (!row) return '';
  const value = row.values[row.rerolled!];
  return `重擲出 ${value}，${value >= row.need ? '過了！' : '還是沒過。'}`;
}

/** 有人拿 0 分時說原因：人數一樣、對手比較多、還是沒人站上去 */
function whyNoPointsZh(s: SkirmishState): string {
  const counts = SKIRMISH_OBJECTIVES.map((o) => ({ nameZh: o.nameZh, ...controlAt(s, o.at) }));
  const tied = counts.filter((c) => c.me > 0 && c.me === c.foe);
  if (tied.length) return `${tied.map((c) => c.nameZh).join('、')}兩邊人數一樣，那裡誰都沒分。`;
  if (s.gained!.me > 0) return '';
  const beaten = counts.find((c) => c.me > 0);
  return beaten ? `${beaten.nameZh}對手的人比較多，你沒分。` : '你沒有人站在據點上，所以沒分。';
}

const FOE_NOW = {
  move: ['輪到對手了。先看他怎麼走。', '看對手移動'],
  shoot: ['對手準備開槍。', '看對手開槍'],
  charge: ['對手想衝過來近戰！', '看對手衝鋒'],
  fight: ['換對手的隊伍打。', '看對手近戰'],
} as const;
const STAGE = { move: '移動', shoot: '射擊', charge: '衝鋒', fight: '近戰' } as const;

function endCopy(s: SkirmishState): SkirmishCopy {
  const outcome = getSkirmishOutcome(s);
  const wiped = isWipeout(s);
  return {
    stageZh: '結束',
    happenedZh: outcome === 'win' ? '你贏了！' : outcome === 'lose' ? '這場對手贏了' : '平手！',
    nowZh: wiped
      ? outcome === 'win' ? '對手的隊伍全倒下了，沒有人能再搶據點。' : '你的隊伍全倒下了。下次試試先躲廢墟，或讓對手先走過來。'
      : `${s.score.me} 比 ${s.score.foe}。${outcome === 'win' ? '贏在站住據點，不是打倒最多人。' : '分數來自據點，每一輪都要有人站著。'}`,
    choices: [],
  };
}

/** 這一刻畫面上要講的話和可以按的按鈕 */
export function getSkirmishCopy(s: SkirmishState): SkirmishCopy {
  if (s.phase === 'over') return endCopy(s);
  const happenedZh = s.event ? `${rerolledZh(s)}${eventZh(s, s.event)}` : undefined;
  if (s.phase === 'round-end') {
    const g = s.gained!;
    const last = s.round >= SKIRMISH_ROUNDS || isWipeout(s);
    return {
      stageZh: '算分',
      happenedZh,
      nowZh: `第 ${s.round} 輪結束，看誰站住據點，一個 ${POINTS_PER_OBJECTIVE} 分。你拿 ${g.me} 分，對手拿 ${g.foe} 分。${whyNoPointsZh(s)}`,
      choices: [{ action: { kind: 'next' }, labelZh: last ? '看結果' : `開始第 ${s.round + 1} 輪`, best: true }],
    };
  }
  if (s.attack) {
    const copy = attackCopy(s);
    return { ...copy, happenedZh: `${rerolledZh(s)}${copy.happenedZh}` };
  }
  if (s.charge) {
    const { dice, need } = s.charge;
    return {
      stageZh: '衝鋒',
      happenedZh: `擲出 ${dice[0]}＋${dice[1]}＝${dice[0] + dice[1]}，要 ${need} 才夠。`,
      nowZh: '差一點！衝鋒的指揮重擲是兩顆一起重擲。',
      choices: [{ ...REROLL, noteZh: '花 1 點，兩顆都重擲', best: true }, { action: { kind: 'accept' }, labelZh: '算了', noteZh: '留在原地' }],
    };
  }
  const q = currentSquad(s)!;
  if (q.side === 'foe') {
    const [usualZh, labelZh] = FOE_NOW[s.phase];
    const nowZh = s.round === 1 && s.turn === s.first && s.phase === 'move' ? '這場對手先動。先看他怎麼走。' : usualZh;
    return { stageZh: s.turn === 'foe' ? `對手${STAGE[s.phase]}` : STAGE[s.phase], happenedZh, nowZh, choices: [{ action: { kind: 'foe' }, labelZh, best: true }] };
  }
  const copy = { move: moveCopy, shoot: shootCopy, charge: chargeCopy, fight: fightCopy }[s.phase](s, q);
  return { ...copy, happenedZh };
}
