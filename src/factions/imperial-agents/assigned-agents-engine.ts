import type {
  ActiveBattleState,
  AssignedAgentsState,
  IaAtAllCostsMode,
  IaOrdoXenosTacticId,
} from '../../types/schema.ts';

export interface IaOrdoXenosTacticDef {
  id: IaOrdoXenosTacticId;
  nameZh: string;
  nameEn: string;
  effectZh: string;
}

export const IA_ORDO_XENOS_TACTICS: IaOrdoXenosTacticDef[] = [
  {
    id: 'furor',
    nameZh: '狂怒戰術',
    nameEn: 'Furor Tactics',
    effectZh: '本戰輪我方死亡守望單位武器獲得 [持續命中 1 (SUSTAINED HITS 1)]！',
  },
  {
    id: 'malleus',
    nameZh: '鐵鎚戰術',
    nameEn: 'Malleus Tactics',
    effectZh: '本戰輪我方死亡守望單位武器獲得 [致命命中 (LETHAL HITS)]！',
  },
  {
    id: 'purgatus',
    nameZh: '肅清戰術',
    nameEn: 'Purgatus Tactics',
    effectZh: '本戰輪我方死亡守望單位對 [角色] 暴擊獲得 [精準 (PRECISION)]！',
  },
];

export function createInitialAssignedAgentsState(): AssignedAgentsState {
  return {
    shadowAssignmentUsed: false,
    swappedAssassinNote: '',
    atAllCostsMode: 'eliminate',
    markedTargetLabel: '',
    activeOrdoXenosTactic: null,
    usedOrdoXenosTactics: [],
  };
}

/**
 * Toggles pre-game Shadow Assignment assassin replacement tracker and appends a battle log.
 */
export function toggleShadowAssignment(
  battle: ActiveBattleState,
  note?: string
): ActiveBattleState {
  const cur = battle.assignedAgents ?? createInitialAssignedAgentsState();
  const nextUsed = !cur.shadowAssignmentUsed;
  const next: AssignedAgentsState = {
    ...cur,
    shadowAssignmentUsed: nextUsed,
    swappedAssassinNote: note !== undefined ? note : cur.swappedAssassinNote,
  };

  return {
    ...battle,
    assignedAgents: next,
    logs: [
      {
        id: `log-ia-shadow-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `🗡️ 暗影指派 (Shadow Assignment)：${
          nextUsed
            ? `已於宣告編制前替換刺客${next.swappedAssassinNote ? `（${next.swappedAssassinNote}）` : ''}`
            : '已重置刺客替換標記'
        }`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/**
 * Updates the Shadow Assignment assassin swap note without toggling status.
 */
export function setShadowAssignmentNote(
  battle: ActiveBattleState,
  note: string
): ActiveBattleState {
  const cur = battle.assignedAgents ?? createInitialAssignedAgentsState();
  return {
    ...battle,
    assignedAgents: {
      ...cur,
      swappedAssassinNote: note,
    },
  };
}

/**
 * Switches Imperialis Fleet "At All Costs" mode between Eliminate (+1 Hit vs target) and Acquire (5++ / +1 OC / +1 Ld on objective).
 */
export function setAtAllCostsMode(
  battle: ActiveBattleState,
  mode: IaAtAllCostsMode
): ActiveBattleState {
  const cur = battle.assignedAgents ?? createInitialAssignedAgentsState();
  const modeZh =
    mode === 'eliminate'
      ? '殲滅目標 (Eliminate At All Costs · 對標記敵軍命中 +1)'
      : '奪取據點 (Acquire At All Costs · 據點上 5++ / +1 OC / +1 Ld)';

  return {
    ...battle,
    assignedAgents: {
      ...cur,
      atAllCostsMode: mode,
    },
    logs: [
      {
        id: `log-ia-aac-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `⚓ 不計代價 (At All Costs)：切換指令為【${modeZh}】`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/**
 * Updates the marked enemy unit or objective label for Imperialis Fleet At All Costs.
 */
export function setAtAllCostsTarget(
  battle: ActiveBattleState,
  label: string
): ActiveBattleState {
  const cur = battle.assignedAgents ?? createInitialAssignedAgentsState();
  return {
    ...battle,
    assignedAgents: {
      ...cur,
      markedTargetLabel: label,
    },
  };
}

/**
 * Activates a once-per-battle Ordo Xenos Deathwatch Mission Tactic (Furor / Malleus / Purgatus).
 */
export function activateOrdoXenosTactic(
  battle: ActiveBattleState,
  tacticId: IaOrdoXenosTacticId
): ActiveBattleState {
  const cur = battle.assignedAgents ?? createInitialAssignedAgentsState();
  const used = cur.usedOrdoXenosTactics ?? [];
  if (used.includes(tacticId)) return battle;
  const def = IA_ORDO_XENOS_TACTICS.find((t) => t.id === tacticId);

  return {
    ...battle,
    assignedAgents: {
      ...cur,
      activeOrdoXenosTactic: tacticId,
      usedOrdoXenosTactics: [...used, tacticId],
    },
    logs: [
      {
        id: `log-ia-ox-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `🛡️ 異形審判庭任務戰術：啟動【${def?.nameZh ?? tacticId} (${def?.nameEn ?? tacticId})】— ${def?.effectZh ?? ''}`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}
