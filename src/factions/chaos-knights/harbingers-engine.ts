import type {
  ActiveBattleState,
  CkDreadId,
  HarbingersOfDreadState,
} from '../../types/schema.ts';

export interface CkDreadDef {
  id: CkDreadId;
  dieValue: number;
  nameZh: string;
  nameEn: string;
  isAura: boolean;
  effectZh: string;
}

/**
 * Official 11th Edition Chaos Knights Harbingers of Dread table (1-6).
 * Deathly Terror (9" Aura: enemy Ld -1) is always active passively from battle start.
 */
export const CK_DREAD_ABILITIES: CkDreadDef[] = [
  {
    id: 'despair',
    dieValue: 1,
    nameZh: '絕望',
    nameEn: 'Despair',
    isAura: true,
    effectZh: '光環（9"）：敵軍 Ld 再惡化 1（與致命恐懼疊加為 -2 Ld！）',
  },
  {
    id: 'doom',
    dieValue: 2,
    nameZh: '厄運',
    nameEn: 'Doom',
    isAura: false,
    effectZh: '全軍攻擊處於戰鬥震懾的敵軍時，致傷擲骰 +1！',
  },
  {
    id: 'darkness',
    dieValue: 3,
    nameZh: '黑暗',
    nameEn: 'Darkness',
    isAura: false,
    effectZh: '敵方從 12" 外射擊我方混沌騎士單位時，該單位擁有 [隱匿 Stealth]（遠程 BS -1，且依 v1.7 規則 24.18 令敵方 [無視掩體] 無效）！',
  },
  {
    id: 'dismay',
    dieValue: 4,
    nameZh: '沮喪',
    nameEn: 'Dismay',
    isAura: true,
    effectZh: '光環（9"）：對手震懾步驟中，只要低於起始兵力（掉 1 血/1 模）即須測震懾！',
  },
  {
    id: 'delirium',
    dieValue: 5,
    nameZh: '譫妄',
    nameEn: 'Delirium',
    isAura: true,
    effectZh: '光環（9"）：低於半數兵力的敵軍每次震懾失敗即承受 D3 致命傷！',
  },
  {
    id: 'dominion',
    dieValue: 6,
    nameZh: '支配',
    nameEn: 'Dominion',
    isAura: false,
    effectZh: '全軍模型所有光環 (Aura) 範圍額外 +3"（恐懼光環擴至 12"！）',
  },
];

export function createInitialHarbingersState(): HarbingersOfDreadState {
  return {
    activeDreadIds: [],
    resolvedRounds: [],
  };
}

export function isDreadActivationRound(round: number): boolean {
  return round === 1 || round === 2 || round === 4;
}

/**
 * Toggles a Dread ability manually (for manual 1-pick at R1/R2/R4 or Traitoris Lance R1 bonus pick).
 * Duplicates are never added; active Dread abilities persist until end of battle.
 */
export function toggleDreadAbility(
  battle: ActiveBattleState,
  dreadId: CkDreadId
): ActiveBattleState {
  const cur = battle.harbingersOfDread ?? createInitialHarbingersState();
  const exists = cur.activeDreadIds.includes(dreadId);
  const def = CK_DREAD_ABILITIES.find((d) => d.id === dreadId);
  const nextIds = exists
    ? cur.activeDreadIds.filter((id) => id !== dreadId)
    : [...cur.activeDreadIds, dreadId];
  const nextResolved =
    !exists && isDreadActivationRound(battle.round) && !cur.resolvedRounds.includes(battle.round)
      ? [...cur.resolvedRounds, battle.round]
      : cur.resolvedRounds;

  return {
    ...battle,
    harbingersOfDread: {
      ...cur,
      activeDreadIds: nextIds,
      resolvedRounds: nextResolved,
    },
    logs: [
      {
        id: `log-ck-dread-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: exists
          ? `🖤 R${battle.round} 取消恐懼能力：【${def?.nameZh ?? dreadId} (${def?.nameEn ?? ''})】`
          : `💀 R${battle.round} 啟動恐懼使者：【${def?.dieValue} ${def?.nameZh ?? dreadId} (${def?.nameEn ?? ''})】— 持續生效至終局！`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/**
 * Rolls 2D6 to randomly activate up to 2 Dread abilities (1-6).
 * Duplicate rolls or already-active abilities have no additional effect per official 11E rules.
 */
export function rollRandomDreadPair(
  battle: ActiveBattleState,
  die1?: number,
  die2?: number
): {
  rolls: [number, number];
  added: CkDreadDef[];
  nextBattle: ActiveBattleState;
} {
  const cur = battle.harbingersOfDread ?? createInitialHarbingersState();
  const r1 = die1 ?? Math.floor(Math.random() * 6) + 1;
  const r2 = die2 ?? Math.floor(Math.random() * 6) + 1;

  const pickedDefs = [CK_DREAD_ABILITIES[r1 - 1], CK_DREAD_ABILITIES[r2 - 1]];
  const nextSet = new Set<CkDreadId>(cur.activeDreadIds);
  const added: CkDreadDef[] = [];
  for (const def of pickedDefs) {
    if (!nextSet.has(def.id)) {
      nextSet.add(def.id);
      added.push(def);
    }
  }

  const nextResolved =
    isDreadActivationRound(battle.round) && !cur.resolvedRounds.includes(battle.round)
      ? [...cur.resolvedRounds, battle.round]
      : cur.resolvedRounds;

  const addedText =
    added.length > 0
      ? `新增：${added.map((a) => `${a.dieValue} ${a.nameZh}`).join(' ＋ ')}`
      : '擲出重複項（無額外疊加）';

  return {
    rolls: [r1, r2],
    added,
    nextBattle: {
      ...battle,
      harbingersOfDread: {
        ...cur,
        activeDreadIds: Array.from(nextSet),
        resolvedRounds: nextResolved,
        lastRandomRoll: [r1, r2],
      },
      logs: [
        {
          id: `log-ck-roll-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: `🎲 R${battle.round} 恐懼使者隨機 2D6（${r1} & ${r2}）→ ${addedText}！`,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}
