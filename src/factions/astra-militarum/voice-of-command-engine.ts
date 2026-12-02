import type {
  ActiveBattleState,
  GuardOrderId,
  VoiceOfCommandState,
} from '../../types/schema.ts';

export interface GuardOrderMeta {
  id: GuardOrderId;
  nameEn: string;
  nameZh: string;
  shortZh: string;
  effectZh: string;
  badgeColor: string;
}

export const GUARD_ORDERS: GuardOrderMeta[] = [
  {
    id: 'move-move-move',
    nameEn: 'Move! Move! Move!',
    nameZh: '全速前進',
    shortZh: '+3" M',
    effectZh: '移動力 M +3"',
    badgeColor: '#84CC16',
  },
  {
    id: 'fix-bayonets',
    nameEn: 'Fix Bayonets!',
    nameZh: '上刺刀',
    shortZh: 'WS +1',
    effectZh: '近戰武器 WS 改善 1',
    badgeColor: '#F97316',
  },
  {
    id: 'take-aim',
    nameEn: 'Take Aim!',
    nameZh: '瞄準射擊',
    shortZh: 'BS +1',
    effectZh: '遠程武器 BS 改善 1',
    badgeColor: '#38BDF8',
  },
  {
    id: 'frfsrf',
    nameEn: 'First Rank, Fire! Second Rank, Fire!',
    nameZh: '第一排開火！第二排開火！',
    shortZh: '速射 +1 A',
    effectZh: '[速射] 武器攻擊次數 A +1',
    badgeColor: '#FACC15',
  },
  {
    id: 'take-cover',
    nameEn: 'Take Cover!',
    nameZh: '尋找掩護',
    shortZh: 'Sv +1 (上限 3+)',
    effectZh: '護甲豁免 Sv 改善 1（上限 3+）',
    badgeColor: '#22C55E',
  },
  {
    id: 'duty-and-honour',
    nameEn: 'Duty and Honour!',
    nameZh: '職責與榮譽',
    shortZh: 'Ld/OC +1',
    effectZh: '領導力 Ld 與據點控制 OC 各改善 1',
    badgeColor: '#C084FC',
  },
];

export const GUARD_ORDER_BY_ID: Record<GuardOrderId, GuardOrderMeta> = Object.fromEntries(
  GUARD_ORDERS.map((o) => [o.id, o])
) as Record<GuardOrderId, GuardOrderMeta>;

export function createInitialVoiceOfCommandState(): VoiceOfCommandState {
  return {
    activeOrders: {},
    lastClearedRound: 1,
  };
}

/**
 * Issues one of the 6 standard 11E Voice of Command Orders to an eligible non-Battle-shocked
 * Astra Militarum unit on the battlefield (max 1 active Order per unit; new replaces old).
 */
export function issueGuardOrder(
  battle: ActiveBattleState,
  instanceId: string,
  orderId: GuardOrderId
): { ok: boolean; nextBattle: ActiveBattleState; error?: string } {
  const target = battle.liveUnits.find((u) => u.instanceId === instanceId);
  if (!target) {
    return { ok: false, nextBattle: battle, error: '找不到指定的受令單位' };
  }
  if (target.deploymentStatus !== 'board' || target.currentModels <= 0) {
    return { ok: false, nextBattle: battle, error: '僅能對場上存活單位下達指揮號令！' };
  }
  if (target.isBattleShocked) {
    return {
      ok: false,
      nextBattle: battle,
      error: `「${target.nameZh}」目前處於戰鬥震懾狀態，依 11 版規則無法領取號令！`,
    };
  }

  const meta = GUARD_ORDER_BY_ID[orderId];
  const cur = battle.voiceOfCommand ?? createInitialVoiceOfCommandState();
  const prevId = cur.activeOrders[instanceId];
  const prevNote =
    prevId && prevId !== orderId ? `（覆蓋原號令「${GUARD_ORDER_BY_ID[prevId].nameZh}」）` : '';

  return {
    ok: true,
    nextBattle: {
      ...battle,
      voiceOfCommand: {
        ...cur,
        activeOrders: {
          ...cur.activeOrders,
          [instanceId]: orderId,
        },
      },
      logs: [
        {
          id: `log-am-order-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          message: `📢 指揮號令：對「${target.nameZh}」下達【${meta.nameZh} (${meta.shortZh})】${prevNote}`,
        },
        ...battle.logs,
      ],
    },
  };
}

export function clearGuardOrderForUnit(
  battle: ActiveBattleState,
  instanceId: string
): ActiveBattleState {
  const cur = battle.voiceOfCommand ?? createInitialVoiceOfCommandState();
  if (!cur.activeOrders[instanceId]) return battle;
  const nextOrders = { ...cur.activeOrders };
  delete nextOrders[instanceId];
  return {
    ...battle,
    voiceOfCommand: {
      ...cur,
      activeOrders: nextOrders,
    },
  };
}

/**
 * 11E Voice of Command expiry: all active Orders last until the start of your next Command phase.
 */
export function clearAllGuardOrdersOnMyCommandStart(
  state: VoiceOfCommandState | undefined,
  nextRound: number
): VoiceOfCommandState | undefined {
  if (!state) return undefined;
  return {
    activeOrders: {},
    lastClearedRound: nextRound,
  };
}

/**
 * Returns the currently active Guard Order for a unit (automatically returning undefined if the
 * unit is Battle-shocked or destroyed, per 11E Voice of Command rules).
 */
export function getEffectiveGuardOrder(
  battle: ActiveBattleState | null | undefined,
  instanceId: string
): GuardOrderMeta | undefined {
  if (!battle || battle.factionId !== 'astra-militarum') return undefined;
  const orderId = battle.voiceOfCommand?.activeOrders[instanceId];
  if (!orderId) return undefined;
  const unit = battle.liveUnits.find((u) => u.instanceId === instanceId);
  if (!unit || unit.deploymentStatus !== 'board' || unit.isBattleShocked) return undefined;
  return GUARD_ORDER_BY_ID[orderId];
}
