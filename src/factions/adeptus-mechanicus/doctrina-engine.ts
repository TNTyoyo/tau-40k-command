import type {
  ActiveBattleState,
  AdmechDoctrinaId,
  AdmechHaloOverrideId,
  DoctrinaImperativesState,
} from '../../types/schema.ts';

export interface AdmechDoctrinaDef {
  id: AdmechDoctrinaId;
  nameZh: string;
  nameEn: string;
  taglineZh: string;
  coreEffectZh: string;
  battlelineAuraZh: string;
}

export const ADMECH_DOCTRINAS: Record<AdmechDoctrinaId, AdmechDoctrinaDef> = {
  protector: {
    id: 'protector',
    nameZh: '護衛指令',
    nameEn: 'Protector Imperative',
    taglineZh: '遠程射擊強化 · 陣地防禦',
    coreEffectZh: '全軍遠程武器獲得 [重型 HEAVY]，且射擊命中 BS 全面改善 1（例 4+ → 3+，站定再 +1）！',
    battlelineAuraZh: '戰線單位本身或位於友軍戰線 6" 內：敵軍近戰攻擊此單位時命中 -1！',
  },
  conqueror: {
    id: 'conqueror',
    nameZh: '征服指令',
    nameEn: 'Conqueror Imperative',
    taglineZh: '全軍突進射擊 · 破甲突擊',
    coreEffectZh: '全軍遠程武器獲得 [突擊 ASSAULT]（突進照射！），且近戰命中 WS 全面改善 1！',
    battlelineAuraZh: '戰線單位本身或位於友軍戰線 6" 內：所有遠近攻擊穿甲 AP 額外改善 1！',
  },
};

export interface AdmechHaloOverrideDef {
  id: AdmechHaloOverrideId;
  nameZh: string;
  nameEn: string;
  shortEffectZh: string;
}

export const ADMECH_HALO_OVERRIDES: AdmechHaloOverrideDef[] = [
  { id: 'move', nameZh: '電動充能', nameEn: 'Electromotive Energisation', shortEffectZh: '+2" M' },
  { id: 'toughness', nameZh: '微致動強化', nameEn: 'Microactuator Bracing', shortEffectZh: '+1 T' },
  { id: 'advance-charge', nameZh: '掠食協議', nameEn: 'Predation Protocols', shortEffectZh: '突進可衝鋒' },
  { id: 'stealth', nameZh: '靜音伺服', nameEn: 'Muted Servomotors', shortEffectZh: '隱匿 Stealth' },
];

export function createInitialDoctrinaState(round = 1): DoctrinaImperativesState {
  return {
    activeImperative: 'protector',
    selectedRound: round,
  };
}

/**
 * Switches the army-wide Doctrina Imperative (free choice at start of each Battle Round, unlimited uses!).
 */
export function selectDoctrinaImperative(
  battle: ActiveBattleState,
  imperative: AdmechDoctrinaId
): ActiveBattleState {
  const cur = battle.doctrinaImperatives ?? createInitialDoctrinaState(battle.round);
  if (cur.activeImperative === imperative && cur.selectedRound === battle.round) {
    return battle;
  }
  const def = ADMECH_DOCTRINAS[imperative];
  return {
    ...battle,
    doctrinaImperatives: {
      ...cur,
      activeImperative: imperative,
      selectedRound: battle.round,
    },
    logs: [
      {
        id: `log-admech-doc-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `⚙️ R${battle.round} 切換教條指令：【${def.nameZh} (${def.nameEn})】— ${def.taglineZh}`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/**
 * Selects the active Haloscreed Battle Clade Override ability for HALO OVERRIDE units this round.
 */
export function selectHaloOverride(
  battle: ActiveBattleState,
  overrideId: AdmechHaloOverrideId
): ActiveBattleState {
  const cur = battle.doctrinaImperatives ?? createInitialDoctrinaState(battle.round);
  if (cur.activeHaloOverride === overrideId) return battle;
  const def = ADMECH_HALO_OVERRIDES.find((o) => o.id === overrideId);
  return {
    ...battle,
    doctrinaImperatives: {
      ...cur,
      activeHaloOverride: overrideId,
    },
    logs: [
      {
        id: `log-admech-halo-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `🔆 光環覆寫切換：【${def?.nameZh ?? overrideId} (${def?.shortEffectZh ?? ''})】`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}
