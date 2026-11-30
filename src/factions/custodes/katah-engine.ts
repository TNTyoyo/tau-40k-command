import type {
  ActiveBattleState,
  FactionBaselineData,
  KatahStanceId,
  LiveUnitState,
  MartialKatahState,
  PhaseId,
  UnitDatasheet,
} from '../../types/schema.ts';

export interface KatahStanceDef {
  id: KatahStanceId;
  nameZh: string;
  nameEn: string;
  phases: PhaseId[];
  turn: 'mine' | 'opponent' | 'either';
  timingZh: string;
  shortEffectZh: string;
  fullEffectZh: string;
}

export const MARTIAL_KATAH_STANCES: KatahStanceDef[] = [
  {
    id: 'conservai',
    nameZh: '保守型態',
    nameEn: 'Conservai',
    phases: ['command'],
    turn: 'mine',
    timingZh: '我方指揮階段',
    shortEffectZh: '接戰／震懾可執行動作，動作不阻止射擊',
    fullEffectZh: '直到回合結束，接戰或震懾不阻止執行動作，且執行動作不阻止射擊。',
  },
  {
    id: 'calistus',
    nameZh: '卡利斯圖斯',
    nameEn: 'Calistus',
    phases: ['movement'],
    turn: 'mine',
    timingZh: '我方移動階段（選定移動時）',
    shortEffectZh: '移動／突進／撤退可穿越所有模型',
    fullEffectZh: '一般移動／突進／撤退時可穿越所有類型的模型。',
  },
  {
    id: 'salvus',
    nameZh: '薩爾武斯',
    nameEn: 'Salvus',
    phases: ['shooting'],
    turn: 'mine',
    timingZh: '我方射擊階段（選定射擊時）',
    shortEffectZh: '無視對 BS、命中與致傷的所有修正',
    fullEffectZh: '無視對 BS、命中擲骰與致傷擲骰的所有修正。',
  },
  {
    id: 'dacatarai',
    nameZh: '達卡塔萊',
    nameEn: 'Dacatarai',
    phases: ['fight'],
    turn: 'either',
    timingZh: '近戰階段開始時',
    shortEffectZh: '近戰對非怪獸／載具重擲命中 1',
    fullEffectZh: '近戰攻擊非 MONSTER / VEHICLE 敵軍時，重擲命中擲骰 1。',
  },
  {
    id: 'kaptaris',
    nameZh: '卡普塔里斯',
    nameEn: 'Kaptaris',
    phases: ['fight'],
    turn: 'either',
    timingZh: '近戰階段開始時',
    shortEffectZh: '以本單位為目標的近戰命中 -1',
    fullEffectZh: '以本單位為目標的近戰攻擊命中擲骰 -1。',
  },
  {
    id: 'rendax',
    nameZh: '倫達克斯',
    nameEn: 'Rendax',
    phases: ['fight'],
    turn: 'either',
    timingZh: '近戰階段（選定搏鬥時）',
    shortEffectZh: '近戰武器獲 [Lethal Hits: Monster/Vehicle]',
    fullEffectZh: '近戰武器獲得 [Lethal Hits: Monster/Vehicle]。',
  },
];

export interface FavouredKatahBonus {
  detachmentId: string;
  detachmentNameZh: string;
  stanceId: KatahStanceId;
  bonusZh: string;
}

export const FAVOURED_KATAH_BY_DETACHMENT: Record<string, FavouredKatahBonus> = {
  'cust-aquilan-shield': {
    detachmentId: 'cust-aquilan-shield',
    detachmentNameZh: '天鷹盾衛',
    stanceId: 'salvus',
    bonusZh: '偏好武藝額外效果：遠程武器射程 +6"',
  },
  'cust-dread-host': {
    detachmentId: 'cust-dread-host',
    detachmentNameZh: '恐懼軍團',
    stanceId: 'dacatarai',
    bonusZh: '偏好武藝額外效果：接戰敵軍聚攏／重整距離 -2"',
  },
  'cust-emperors-chosen': {
    detachmentId: 'cust-emperors-chosen',
    detachmentNameZh: '帝皇選民',
    stanceId: 'rendax',
    bonusZh: '偏好武藝額外效果：選 1 支接戰怪獸／載具擲 D6（1–2 受 1 MW、3–5 受 D3、6 受 3）',
  },
  'cust-emissaries-imperatus': {
    detachmentId: 'cust-emissaries-imperatus',
    detachmentNameZh: '帝國使節',
    stanceId: 'conservai',
    bonusZh: '偏好武藝額外效果：突進／撤退不阻止執行動作',
  },
  'cust-shadowkeepers': {
    detachmentId: 'cust-shadowkeepers',
    detachmentNameZh: '暗影看守',
    stanceId: 'kaptaris',
    bonusZh: '偏好武藝額外效果：指定 1 支接戰敵軍進行 -1 修正之士氣震懾測試',
  },
  'cust-solar-watch': {
    detachmentId: 'cust-solar-watch',
    detachmentNameZh: '太陽守望',
    stanceId: 'calistus',
    bonusZh: '偏好武藝額外效果：本單位移動力 M +2"',
  },
};

export function getStancesForPhase(
  phase: PhaseId,
  activeTurn: 'mine' | 'opponent'
): KatahStanceDef[] {
  return MARTIAL_KATAH_STANCES.filter(
    (st) => st.phases.includes(phase) && (st.turn === 'either' || st.turn === activeTurn)
  );
}

export function getFavouredKatahForDetachments(
  selectedDetachmentIds: string[]
): FavouredKatahBonus[] {
  const bonuses: FavouredKatahBonus[] = [];
  for (const id of selectedDetachmentIds) {
    const found = FAVOURED_KATAH_BY_DETACHMENT[id];
    if (found) bonuses.push(found);
  }
  return bonuses;
}

/**
 * Checks whether a live unit has the Martial Ka'tah ability:
 * In 11th Edition Codex, ADEPTUS CUSTODES INFANTRY, MOUNTED, and WALKER (Dreadnoughts) have Martial Ka'tah;
 * ANATHEMA PSYKANA and non-WALKER vehicles (Grav-Tanks, Aircraft, Land Raider) do NOT.
 */
export function isKatahEligibleUnit(lu: LiveUnitState, ds?: UnitDatasheet): boolean {
  if (lu.deploymentStatus === 'destroyed') return false;
  if (!ds) return true;
  const upperKws = [...ds.keywords, ...ds.factionKeywords].map((k) => k.toUpperCase());
  if (!upperKws.includes('ADEPTUS CUSTODES') || upperKws.includes('ANATHEMA PSYKANA')) {
    return false;
  }
  if (upperKws.includes('VEHICLE') && !upperKws.includes('WALKER')) {
    return false;
  }
  return true;
}

export function createInitialKatahState(
  liveUnits: LiveUnitState[],
  faction: FactionBaselineData,
  resetKey = 'R1-mine'
): MartialKatahState {
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const readiedUnitIds = liveUnits
    .filter((lu) => isKatahEligibleUnit(lu, unitMap.get(lu.unitId)))
    .map((lu) => lu.instanceId);

  return {
    readiedUnitIds,
    usedByUnitId: {},
    superhumanFocusUsedRoundByUnitId: {},
    lastResetKey: resetKey,
  };
}

export function readyAllKatahUnits(
  battle: ActiveBattleState,
  faction: FactionBaselineData,
  appendLog = true
): ActiveBattleState {
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const readiedUnitIds = battle.liveUnits
    .filter((lu) => isKatahEligibleUnit(lu, unitMap.get(lu.unitId)))
    .map((lu) => lu.instanceId);
  const resetKey = `R${battle.round}-${battle.activeTurn}`;

  const nextKatah: MartialKatahState = {
    readiedUnitIds,
    usedByUnitId: {},
    superhumanFocusUsedRoundByUnitId: battle.katah?.superhumanFocusUsedRoundByUnitId ?? {},
    lastResetKey: resetKey,
  };

  if (!appendLog) {
    return { ...battle, katah: nextKatah };
  }

  return {
    ...battle,
    katah: nextKatah,
    logs: [
      {
        id: `log-katah-ready-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `武藝型態重設：全軍 ${readiedUnitIds.length} 支禁軍單位進入「就緒 (Readied)」狀態`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

export function activateKatahStance(
  battle: ActiveBattleState,
  unitInstanceId: string,
  stanceId: KatahStanceId,
  faction: FactionBaselineData
): { ok: boolean; error?: string; nextBattle: ActiveBattleState } {
  const unit = battle.liveUnits.find((u) => u.instanceId === unitInstanceId);
  if (!unit) return { ok: false, error: '找不到指定單位', nextBattle: battle };
  const stance = MARTIAL_KATAH_STANCES.find((s) => s.id === stanceId);
  if (!stance) return { ok: false, error: '未知的武藝型態', nextBattle: battle };

  const curKatah = battle.katah ?? createInitialKatahState(battle.liveUnits, faction);
  if (!curKatah.readiedUnitIds.includes(unitInstanceId)) {
    return {
      ok: false,
      error: `「${unit.nameZh}」目前非就緒狀態（請先發動「超人專注」或等待下回合指揮階段重設）`,
      nextBattle: battle,
    };
  }

  const favoured = getFavouredKatahForDetachments(battle.selectedDetachmentIds).find(
    (f) => f.stanceId === stanceId
  );

  const nextKatah: MartialKatahState = {
    ...curKatah,
    readiedUnitIds: curKatah.readiedUnitIds.filter((id) => id !== unitInstanceId),
    usedByUnitId: {
      ...curKatah.usedByUnitId,
      [unitInstanceId]: {
        stanceId,
        stanceNameZh: stance.nameZh,
        phase: battle.phase,
        round: battle.round,
        favouredActive: Boolean(favoured),
      },
    },
  };

  const logMsg = `武藝型態：「${unit.nameZh}」發動【${stance.nameZh} (${stance.nameEn})】${
    favoured ? ` ★觸發${favoured.detachmentNameZh}偏好武藝` : ''
  }（消耗就緒）`;

  return {
    ok: true,
    nextBattle: {
      ...battle,
      katah: nextKatah,
      logs: [
        {
          id: `log-katah-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: logMsg,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}

/**
 * Re-readies a single non-readied unit, optionally enforcing Superhuman Focus (1 CP, once per battle round per unit).
 */
export function reReadyKatahUnit(
  battle: ActiveBattleState,
  unitInstanceId: string,
  faction: FactionBaselineData,
  mode: 'superhuman-focus' | 'manual'
): { ok: boolean; error?: string; nextBattle: ActiveBattleState } {
  const unit = battle.liveUnits.find((u) => u.instanceId === unitInstanceId);
  if (!unit) return { ok: false, error: '找不到指定單位', nextBattle: battle };

  const curKatah = battle.katah ?? createInitialKatahState(battle.liveUnits, faction);
  if (curKatah.readiedUnitIds.includes(unitInstanceId)) {
    return { ok: false, error: `「${unit.nameZh}」目前已經處於就緒狀態`, nextBattle: battle };
  }

  if (mode === 'superhuman-focus') {
    if (battle.myCp < 1) {
      return { ok: false, error: 'CP 不足（超人專注需要 1 CP）', nextBattle: battle };
    }
    const lastUsedRound = curKatah.superhumanFocusUsedRoundByUnitId[unitInstanceId];
    if (lastUsedRound === battle.round) {
      return {
        ok: false,
        error: `「${unit.nameZh}」本戰輪已使用過「超人專注」（每戰輪每單位限 1 次）`,
        nextBattle: battle,
      };
    }
  }

  const nextUsed = { ...curKatah.usedByUnitId };
  delete nextUsed[unitInstanceId];

  const nextCp = mode === 'superhuman-focus' ? Math.max(0, battle.myCp - 1) : battle.myCp;
  const nextKatah: MartialKatahState = {
    ...curKatah,
    readiedUnitIds: [...curKatah.readiedUnitIds, unitInstanceId],
    usedByUnitId: nextUsed,
    superhumanFocusUsedRoundByUnitId:
      mode === 'superhuman-focus'
        ? { ...curKatah.superhumanFocusUsedRoundByUnitId, [unitInstanceId]: battle.round }
        : curKatah.superhumanFocusUsedRoundByUnitId,
  };

  const reason =
    mode === 'superhuman-focus'
      ? `發動「超人專注 (Superhuman Focus)」→ ${unit.nameZh} 重新進入就緒`
      : `手動重設「${unit.nameZh}」武藝就緒狀態`;

  return {
    ok: true,
    nextBattle: {
      ...battle,
      myCp: nextCp,
      katah: nextKatah,
      cpLedger:
        mode === 'superhuman-focus'
          ? [
              {
                id: `cp-sf-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
                round: battle.round,
                phase: battle.phase,
                delta: -1,
                reason,
                balanceAfter: nextCp,
              },
              ...battle.cpLedger,
            ]
          : battle.cpLedger,
      logs: [
        {
          id: `log-sf-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: mode === 'superhuman-focus' ? `${reason} (-1 CP)` : reason,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}
