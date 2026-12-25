import type { ActiveBattleState, LiveUnitState, PhaseId } from '../types/schema.ts';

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
  const sameView = (prev.viewingPlayer ?? 'A') === (next.viewingPlayer ?? 'A');
  if (prev.round !== next.round || (sameView && prev.activeTurn !== next.activeTurn)) {
    return `第 ${next.round} 回合：${next.activeTurn === 'mine' ? '我方' : '對手'}回合`;
  }
  if (!sameView) return null;
  if (prev.phase !== next.phase) return `已切到${PHASE_ZH[next.phase]}階段`;
  if (prev.myCp !== next.myCp) return `我方 CP ${prev.myCp} → ${next.myCp}`;
  if (prev.oppCp !== next.oppCp) return `對手 CP ${prev.oppCp} → ${next.oppCp}`;

  const mine = describeWounds(prev.liveUnits, next.liveUnits, '我方');
  if (mine) return mine;
  const oppKey = (next.viewingPlayer ?? 'A') === 'A' ? 'B' : 'A';
  const prevOpp = prev.players?.[oppKey].liveUnits;
  const nextOpp = next.players?.[oppKey].liveUnits;
  const theirs = prevOpp && nextOpp ? describeWounds(prevOpp, nextOpp, '對手') : null;
  if (theirs) return theirs;

  const resourceChanged = FACTION_STATE_KEYS.some(
    (k) => prev[k] !== next[k] && JSON.stringify(prev[k]) !== JSON.stringify(next[k])
  );
  return resourceChanged ? '已更新陣營規則' : null;
}
