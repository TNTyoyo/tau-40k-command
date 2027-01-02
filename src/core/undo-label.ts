import { moveKindZh } from './move-kind.ts';
import { groupAttachedUnits } from './unit-groups.ts';
import type { ActiveBattleState, LiveUnitState, PhaseId } from '../types/schema.ts';
import type { ViewSpot } from './guided-spot.ts';
import { getOpponentLiveUnits } from './quick-targets.ts';
import { getSideLabels } from './side-labels.ts';
import { getTeachingStages } from './teaching-stages.ts';

const PHASE_ZH: Record<PhaseId, string> = {
  command: '指揮',
  movement: '移動',
  shooting: '射擊',
  charge: '衝鋒',
  fight: '近戰',
};

/** Resources that only one faction's battle panel can spend or switch. */
const FACTION_STATE_KEYS = [
  'ftgg',
  'katah',
  'waaagh',
  'combatDoctrines',
  'gateOfInfinity',
  'nurglesGift',
  'tyranidsShadow',
  'voiceOfCommand',
  'miracleDice',
  'blessingsOfKhorne',
  'cabalRituals',
  'battleFocus',
  'powerFromPain',
  'cultAmbush',
  'prioritisedEfficiency',
  'doctrinaImperatives',
  'thrillSeekers',
  'codeChivalric',
  'harbingersOfDread',
  'shadowOfChaos',
  'assignedAgents',
] as const satisfies readonly (keyof ActiveBattleState)[];

const factionRulesChanged = (prev: ActiveBattleState, next: ActiveBattleState): boolean =>
  FACTION_STATE_KEYS.some((k) => prev[k] !== next[k] && JSON.stringify(prev[k]) !== JSON.stringify(next[k]));

function woundsLeft(u: LiveUnitState): number {
  if (u.deploymentStatus === 'destroyed' || u.currentModels <= 0) return 0;
  return (u.currentModels - 1) * u.woundsPerModel + u.currentModelWounds;
}

function describeWounds(prev: LiveUnitState[], next: LiveUnitState[], side: string): string | null {
  const before = new Map(prev.map((u) => [u.instanceId, u]));
  const changed = next.filter((u) => {
    const old = before.get(u.instanceId);
    return old && woundsLeft(old) !== woundsLeft(u);
  });
  if (changed.length === 0) return null;
  if (changed.length > 1) return `${side} ${changed.length} 隊血量已更新`;
  const unit = changed[0];
  const delta = woundsLeft(unit) - woundsLeft(before.get(unit.instanceId)!);
  if (woundsLeft(unit) === 0) return `${side}「${unit.nameZh}」陣亡`;
  return `${side}「${unit.nameZh}」${delta < 0 ? '扣' : '回復'} ${Math.abs(delta)} 血`;
}

/**
 * Names the change when it is one that hurts to get wrong (turn, phase, CP, wounds, faction
 * resources), so it can be offered for undo. Anything else returns null.
 */
export function describeUndoableChange(prev: ActiveBattleState, next: ActiveBattleState): string | null {
  // Handing the phone over swaps every "mine" and "opponent" field without changing the game
  const side = getSideLabels(next);
  const sameView = (prev.viewingPlayer ?? 'A') === (next.viewingPlayer ?? 'A');
  if (prev.round !== next.round || (sameView && prev.activeTurn !== next.activeTurn)) {
    return `第 ${next.round} 輪：${next.activeTurn === 'mine' ? side.mine : side.opponent}回合`;
  }
  if (!sameView) return null;
  if (prev.phase !== next.phase) return `已切到${PHASE_ZH[next.phase]}階段`;
  // CP keeps counting while its rules are hidden, but nothing on screen may mention it yet
  if (getTeachingStages(next).cp) {
    if (prev.myCp !== next.myCp) return `${side.mine} CP ${prev.myCp} → ${next.myCp}`;
    if (prev.oppCp !== next.oppCp) return `${side.opponent} CP ${prev.oppCp} → ${next.oppCp}`;
  }

  const mine = describeWounds(prev.liveUnits, next.liveUnits, side.mine);
  if (mine) return mine;
  const theirs = describeWounds(getOpponentLiveUnits(prev), getOpponentLiveUnits(next), side.opponent);
  if (theirs) return theirs;

  return factionRulesChanged(prev, next) ? '已更新陣營規則' : null;
}

/** 會影響比分或擲骰、但不值得另外跳提示的標記；復原時才說 */
const UNIT_MARKS = [
  ['hasMoved', '已移動'],
  ['hasShot', '已射擊'],
  ['hasCharged', '衝到了'],
  ['chargeFailed', '沒衝到'],
  ['hasFought', '已近戰'],
  ['isBattleShocked', '戰鬥震懾'],
  ['hasPerformedAction', '已做任務動作'],
] as const satisfies readonly (readonly [keyof LiveUnitState, string])[];

const WHERE_ZH: Partial<Record<LiveUnitState['deploymentStatus'], string>> = {
  board: '上場',
  'strategic-reserves': '放進戰略預備隊',
  'deep-strike': '改成深打待命',
};

const SCORE_ZH = [
  ['myPrimary', 'mine', '主要分'],
  ['mySecondary', 'mine', '次要分'],
  ['oppPrimary', 'opponent', '主要分'],
  ['oppSecondary', 'opponent', '次要分'],
] as const;

/** 合隊算一隊，和畫面上的清單一致 */
const nameUnits = (units: LiveUnitState[], side: string) => {
  const groups = groupAttachedUnits(units);
  return `${side}「${groups[0].nameZh}」${groups.length > 1 ? `等 ${groups.length} 隊` : ''}`;
};

function describeMarks(prev: LiveUnitState[], next: LiveUnitState[], side: string): string | null {
  const before = new Map(prev.map((u) => [u.instanceId, u]));
  const pairs = next.flatMap((u) => {
    const old = before.get(u.instanceId);
    return old ? [{ old, now: u }] : [];
  });
  const walked = pairs.filter(({ old, now }) => old.moveKind !== now.moveKind);
  if (walked.length) {
    const [{ old, now }] = walked;
    const who = nameUnits(walked.map((p) => p.now), side);
    return now.moveKind ? `${who}標記「${moveKindZh(now.moveKind)}」` : `${who}取消「${moveKindZh(old.moveKind!)}」`;
  }
  for (const [key, zh] of UNIT_MARKS) {
    const changed = pairs.filter(({ old, now }) => Boolean(old[key]) !== Boolean(now[key])).map(({ now }) => now);
    if (changed.length) return `${nameUnits(changed, side)}${changed[0][key] ? '標記' : '取消'}「${zh}」`;
  }
  const moved = pairs.filter(({ old, now }) => old.deploymentStatus !== now.deploymentStatus).map(({ now }) => now);
  const where = moved.length ? WHERE_ZH[moved[0].deploymentStatus] : undefined;
  return where ? `${nameUnits(moved, side)}${where}` : null;
}

/** 輪到哪一位玩家，不管現在手機是給誰看 */
const turnOwner = (b: ActiveBattleState) => ((b.viewingPlayer ?? 'A') === 'A') === (b.activeTurn === 'mine');

/** 退回之後剩多少，寫法和部隊卡一樣；舊存檔少了血量欄位就不寫數字 */
function describeWoundsBack(back: LiveUnitState[], undone: LiveUnitState[], side: string): string | null {
  const now = new Map(undone.map((u) => [u.instanceId, u]));
  const changed = back.filter((u) => {
    const other = now.get(u.instanceId);
    return other && woundsLeft(other) !== woundsLeft(u);
  });
  if (changed.length === 0) return null;
  if (changed.length > 1) return `${side} ${changed.length} 隊的血量`;
  const [u] = changed;
  const who = `${side}「${u.nameZh}」`;
  if (woundsLeft(u) === 0) return `${who}回到陣亡`;
  if (!Number.isFinite(woundsLeft(u))) return `${who}的血量`;
  if (u.maxModels === 1) return `${who}回到剩 ${u.currentModelWounds} 血`;
  const hurt = u.currentModelWounds < u.woundsPerModel ? `，受傷的那個剩 ${u.currentModelWounds} 血` : '';
  return `${who}回到剩 ${u.currentModels} 個模型${hurt}`;
}

/**
 * 數字（CP、血量、分數）寫退回之後是多少，和畫面上看到的一樣；其他動作寫退掉了什麼。
 * 寫「CP 0 → 2」的話，玩家會以為現在是 2。
 */
function describeUndone(prev: ActiveBattleState, next: ActiveBattleState): string | null {
  const side = getSideLabels(next);
  if (!prev.isFinished && next.isFinished) return '結束對戰';
  if (prev.round !== next.round || turnOwner(prev) !== turnOwner(next)) {
    return `換到第 ${next.round} 輪${next.activeTurn === 'mine' ? side.mine : side.opponent}回合`;
  }
  // 共用手機換人看時，「我方」和「對手」整組對調，不能拿來比
  if ((prev.viewingPlayer ?? 'A') !== (next.viewingPlayer ?? 'A')) return null;
  if (prev.phase !== next.phase) return `切到${PHASE_ZH[next.phase]}階段`;
  if (getTeachingStages(next).cp) {
    const cp = [
      ...(prev.myCp !== next.myCp ? [`${side.mine} CP 回到 ${prev.myCp}`] : []),
      ...(prev.oppCp !== next.oppCp ? [`${side.opponent} CP 回到 ${prev.oppCp}`] : []),
    ];
    if (cp.length) return cp.join('、');
  }
  const wounds =
    describeWoundsBack(prev.liveUnits, next.liveUnits, side.mine) ??
    describeWoundsBack(getOpponentLiveUnits(prev), getOpponentLiveUnits(next), side.opponent);
  if (wounds) return wounds;
  if (factionRulesChanged(prev, next)) return '陣營規則的變更';

  for (const now of next.roundScores ?? []) {
    const old = prev.roundScores?.find((r) => r.round === now.round);
    const hit = old && SCORE_ZH.find(([key]) => old[key] !== now[key]);
    if (old && hit) return `第 ${now.round} 輪${side[hit[1]]}${hit[2]}回到 ${old[hit[0]]}`;
  }
  const marks =
    describeMarks(prev.liveUnits, next.liveUnits, side.mine) ??
    describeMarks(getOpponentLiveUnits(prev), getOpponentLiveUnits(next), side.opponent);
  if (marks) return marks;
  const cards = (b: ActiveBattleState) => JSON.stringify([b.activeSecondaries, b.secondaryDeckState]);
  return cards(prev) !== cards(next) ? '次要任務的變更' : null;
}

const UNDONE_ZH = '已復原上一步操作';

/** 按「復原」之後的提示：prev 是退回去的樣子，next 是按之前的樣子。說不出來就用通用的句子。 */
export function getUndoneMessage(prev: ActiveBattleState, next: ActiveBattleState): string {
  const what = describeUndone(prev, next);
  return what ? `已復原：${what}` : UNDONE_ZH;
}

/** 同上，但那一步只換了引導畫面（部署、近戰小步驟、計分頁），不在對戰存檔裡 */
export function getUndoneViewMessage(back: ViewSpot, now: ViewSpot): string {
  if (back.deploy) return '已復原：部署完成';
  if (now.deploy) return '已復原：回到部署';
  if (now.scoring) return '已復原：換到計分頁';
  return `已復原：換到近戰第 ${now.fight + 1} 步「${['全體集結', '交替作戰', '全體重整'][now.fight]}」`;
}
