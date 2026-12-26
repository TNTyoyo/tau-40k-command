import type {
  ActiveBattleState,
  CodeChivalricState,
  IkDeedId,
  IkQualityId,
} from '../../types/schema.ts';

export interface IkDeedDef {
  id: IkDeedId;
  d6Range: string;
  nameZh: string;
  nameEn: string;
  conditionZh: string;
}

export interface IkQualityDef {
  id: IkQualityId;
  d6Range: string;
  nameZh: string;
  nameEn: string;
  effectZh: string;
}

export const IK_DEEDS: IkDeedDef[] = [
  {
    id: 'lay-low',
    d6Range: '1–2',
    nameZh: '擊倒暴君',
    nameEn: 'Lay Low the Tyrant',
    conditionZh: '開局指定敵方 1 名 [角色 CHARACTER]，該角色遭擊殺的回合結束即達成！',
  },
  {
    id: 'reclaim',
    d6Range: '3–4',
    nameZh: '收復疆土',
    nameEn: 'Reclaim the Realm',
    conditionZh: '在對手回合結束時，我方控制的據點數量多於對手即達成！',
  },
  {
    id: 'reap-tally',
    d6Range: '5–6',
    nameZh: '斬獲戰功',
    nameEn: 'Reap a Great Tally',
    conditionZh: '該戰輪結束時，本戰輪殲滅敵軍單位數大於當前戰輪數（如 R1 殲滅 2+ 隊）即達成！',
  },
];

export const IK_QUALITIES: IkQualityDef[] = [
  {
    id: 'martial-valour',
    d6Range: '1–2',
    nameZh: '武勇卓絕',
    nameEn: 'Martial Valour',
    effectZh: '每次射擊或近戰皆可重擲 1 顆命中骰 ＋ 重擲 1 顆致傷骰！',
  },
  {
    id: 'eager-challenge',
    d6Range: '3–4',
    nameZh: '渴望挑戰',
    nameEn: 'Eager for the Challenge',
    effectZh: '全軍移動 M +2"、突進擲骰 +1、衝鋒擲骰 +1！',
  },
  {
    id: 'unsullied-legacy',
    d6Range: '5–6',
    nameZh: '無瑕傳承',
    nameEn: 'Legacy Unsullied',
    effectZh: '全軍據點控制 OC +2、領導力 Ld 改善 1！',
  },
];

export function createInitialCodeChivalricState(): CodeChivalricState {
  return {
    wasRandomized: false,
    isHonoured: false,
    bonusCpAwarded: 0,
  };
}

/** The Oath is the player's own choice: nothing is picked for them, and the screen says what is missing. */
export const isOathChosen = (s: CodeChivalricState): boolean => Boolean(s.selectedDeed && s.selectedQuality);

export function selectCodeChivalricDeed(
  battle: ActiveBattleState,
  deed: IkDeedId
): ActiveBattleState {
  const cur = battle.codeChivalric ?? createInitialCodeChivalricState();
  return {
    ...battle,
    codeChivalric: {
      ...cur,
      selectedDeed: deed,
      wasRandomized: false,
    },
  };
}

export function selectCodeChivalricQuality(
  battle: ActiveBattleState,
  quality: IkQualityId
): ActiveBattleState {
  const cur = battle.codeChivalric ?? createInitialCodeChivalricState();
  return {
    ...battle,
    codeChivalric: {
      ...cur,
      selectedQuality: quality,
      wasRandomized: false,
    },
  };
}

export function rollRandomCodeChivalricOath(
  battle: ActiveBattleState,
  rollDeed?: number,
  rollQuality?: number
): { deed: IkDeedDef; quality: IkQualityDef; nextBattle: ActiveBattleState } {
  const cur = battle.codeChivalric ?? createInitialCodeChivalricState();
  const d1 = rollDeed ?? Math.floor(Math.random() * 6) + 1;
  const d2 = rollQuality ?? Math.floor(Math.random() * 6) + 1;
  const deed = IK_DEEDS[d1 <= 2 ? 0 : d1 <= 4 ? 1 : 2];
  const quality = IK_QUALITIES[d2 <= 2 ? 0 : d2 <= 4 ? 1 : 2];

  return {
    deed,
    quality,
    nextBattle: {
      ...battle,
      codeChivalric: {
        ...cur,
        selectedDeed: deed.id,
        selectedQuality: quality.id,
        wasRandomized: true,
      },
      logs: [
        {
          id: `log-ik-roll-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: `🎲 騎士法典隨機誓言：功績【${deed.nameZh} (D6=${d1})】＋ 美德【${quality.nameZh} (D6=${d2})】（達標可獲 +2 CP！）`,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}

/**
 * Marks the Imperial Knights Oath as fulfilled -> Honoured state + awards +1 CP (+2 CP if randomized),
 * exempt from the 1 extra CP per battle round limit (11E Balance Update v1.7).
 */
export function fulfilCodeChivalricOath(
  battle: ActiveBattleState
): { cpGained: number; nextBattle: ActiveBattleState } {
  const cur = battle.codeChivalric ?? createInitialCodeChivalricState();
  if (cur.isHonoured || !isOathChosen(cur)) {
    return { cpGained: 0, nextBattle: battle };
  }
  const cpGained = cur.wasRandomized ? 2 : 1;
  const deedDef = IK_DEEDS.find((d) => d.id === cur.selectedDeed);
  return {
    cpGained,
    nextBattle: {
      ...battle,
      myCp: battle.myCp + cpGained,
      codeChivalric: {
        ...cur,
        isHonoured: true,
        honouredRound: battle.round,
        bonusCpAwarded: cpGained,
      },
      logs: [
        {
          id: `log-ik-honour-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: `🏆 R${battle.round} 達成騎士誓言【${deedDef?.nameZh ?? cur.selectedDeed}】！全軍進入【榮耀狀態 Honoured】並立即獲得 +${cpGained} CP（不受每輪 +1 CP 上限限制）！`,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}
