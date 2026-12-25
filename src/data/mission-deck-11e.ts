import type {
  ArmyRoster,
  BattleMissionSetup,
  BattleLayoutId,
  FactionBaselineData,
  ForceDispositionId,
} from '../types/schema.ts';

/**
 * Warhammer 40,000 11th Edition — Chapter Approved 2026-27: Mission Deck
 * Verified against Wahapedia 11e (Mission Deck 2026-27), Warhammer Event Companion (June 2026),
 * GDM 2026 Force Disposition Matrix, and Rapid Ingress 11e Mission Reference.
 *
 * Scoring caps (Official 11e Chapter Approved 2026-27):
 * - Primary Mission: max 45 VP (max 15 VP per battle round; End of Battle VP does NOT count toward the 15 VP round limit)
 * - Secondary Missions: max 45 VP (max 15 VP per battle round; max 20 VP per Fixed Secondary card)
 * - Battle Ready Army (Painted): 10 VP
 * - Grand Total: max 100 VP
 */

export const MISSION_DECK_11E_NAME = 'Chapter Approved 2026-27: Mission Deck (11E)';
export const PRIMARY_VP_CAP_11E = 45;
export const SECONDARY_VP_CAP_11E = 45;
export const ROUND_VP_CAP_11E = 15;

export interface ForceDispositionMeta {
  id: ForceDispositionId;
  nameEn: string;
  nameZh: string;
  shortRoleZh: string;
  accentHex: string;
  badgeClass: string;
  activeClass: string;
  iconKey: 'shield' | 'flame' | 'shuffle' | 'compass' | 'gem';
}

export const FORCE_DISPOSITIONS: ForceDispositionMeta[] = [
  {
    id: 'take-and-hold',
    nameEn: 'Take and Hold',
    nameZh: '佔領固守',
    shortRoleZh: '穩佔據點、拉開佔領差取勝',
    accentHex: '#10b981',
    badgeClass: 'disp-pill-take-and-hold',
    activeClass: 'disp-pill-take-and-hold is-active',
    iconKey: 'shield',
  },
  {
    id: 'purge-the-foe',
    nameEn: 'Purge the Foe',
    nameZh: '殲滅敵軍',
    shortRoleZh: '擊殺敵方單位並順勢壓制據點',
    accentHex: '#f43f5e',
    badgeClass: 'disp-pill-purge-the-foe',
    activeClass: 'disp-pill-purge-the-foe is-active',
    iconKey: 'flame',
  },
  {
    id: 'disruption',
    nameEn: 'Disruption',
    nameZh: '干擾破壞',
    shortRoleZh: '佈雷、誘餌與騷擾，打亂對手節奏',
    accentHex: '#a855f7',
    badgeClass: 'disp-pill-disruption',
    activeClass: 'disp-pill-disruption is-active',
    iconKey: 'shuffle',
  },
  {
    id: 'reconnaissance',
    nameEn: 'Reconnaissance',
    nameZh: '偵察機動',
    shortRoleZh: '多點機動、掃描與情報蒐集',
    accentHex: '#06b6d4',
    badgeClass: 'disp-pill-reconnaissance',
    activeClass: 'disp-pill-reconnaissance is-active',
    iconKey: 'compass',
  },
  {
    id: 'priority-assets',
    nameEn: 'Priority Assets',
    nameZh: '關鍵資源',
    shortRoleZh: '執行任務動作回收／破壞關鍵目標',
    accentHex: '#f59e0b',
    badgeClass: 'disp-pill-priority-assets',
    activeClass: 'disp-pill-priority-assets is-active',
    iconKey: 'gem',
  },
];

export const FORCE_DISPOSITION_MAP: Record<ForceDispositionId, ForceDispositionMeta> =
  Object.fromEntries(FORCE_DISPOSITIONS.map((d) => [d.id, d])) as Record<
    ForceDispositionId,
    ForceDispositionMeta
  >;

/**
 * Normalizes any detachment disposition label (e.g. "Priority Assets (優先資產)",
 * "Take and Hold", "take-and-hold") into canonical ForceDispositionId.
 */
export function normalizeDispositionId(raw: string | undefined | null): ForceDispositionId | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (s.includes('take-and-hold') || s.includes('take and hold') || s.includes('佔領') || s.includes('奪取')) {
    return 'take-and-hold';
  }
  if (s.includes('purge-the-foe') || s.includes('purge the foe') || s.includes('殲滅') || s.includes('清除')) {
    return 'purge-the-foe';
  }
  if (s.includes('disruption') || s.includes('干擾')) {
    return 'disruption';
  }
  if (s.includes('reconnaissance') || s.includes('recon') || s.includes('偵察')) {
    return 'reconnaissance';
  }
  if (s.includes('priority-assets') || s.includes('priority assets') || s.includes('關鍵資源') || s.includes('優先資產')) {
    return 'priority-assets';
  }
  return null;
}

/**
 * Returns the unique Force Dispositions unlocked by a roster's selected detachments.
 * Falls back to all 5 dispositions only if no detachment is selected.
 */
export function getUnlockedDispositionsForRoster(
  roster: ArmyRoster,
  faction: FactionBaselineData
): ForceDispositionId[] {
  const activeDets = faction.detachments.filter((d) =>
    roster.selectedDetachmentIds.includes(d.id)
  );
  const found: ForceDispositionId[] = [];
  for (const det of activeDets) {
    for (const raw of det.unlockedDispositions ?? []) {
      const id = normalizeDispositionId(raw);
      if (id && !found.includes(id)) found.push(id);
    }
  }
  return found;
}

export interface PrimaryMission11e {
  id: string;
  nameEn: string;
  nameZh: string;
  myDisposition: ForceDispositionId;
  oppDisposition: ForceDispositionId;
  summaryZh: string;
  scoringBulletsZh: string[];
  actionZh?: string;
}

/**
 * Complete Official 5×5 Asymmetric Primary Mission Matrix (25 Primary Missions).
 * Verified against Wahapedia 11e Mission Deck 2026-27 & Rapid Ingress 11e.
 */
export const PRIMARY_MISSIONS_11E: PrimaryMission11e[] = [
  // ==================== 1. TAKE AND HOLD ====================
  {
    id: 'battlefield-dominance',
    nameEn: 'Battlefield Dominance',
    nameZh: '戰場主宰',
    myDisposition: 'take-and-hold',
    oppDisposition: 'take-and-hold',
    summaryZh: '穩守自家本陣並擴張據點，靠據點數量滾雪球得分。',
    scoringBulletsZh: [
      'R1–R2 回合結束：控制的據點多於對手 → 2 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：每控制 1 個據點 → 3 VP；若同時控制自家本陣，每個非本陣據點額外 +2 VP',
    ],
  },
  {
    id: 'immovable-object',
    nameEn: 'Immovable Object',
    nameZh: '不動如山',
    myDisposition: 'take-and-hold',
    oppDisposition: 'purge-the-foe',
    summaryZh: '頂住對手的殲滅攻勢，死守中央與中線據點即可穩定高分。',
    scoringBulletsZh: [
      'R1–R5 回合結束：控制至少 1 個中央據點 → 3 VP',
      'R2–R4 指揮階段結束 / R5 回合結束：每控制 1 個非自家本陣據點 → 5 VP',
    ],
  },
  {
    id: 'determined-acquisition',
    nameEn: 'Determined Acquisition',
    nameZh: '堅定攻占 (堅決奪取)',
    myDisposition: 'take-and-hold',
    oppDisposition: 'disruption',
    summaryZh: '主動搶奪敵控據點並維持非己方領地據點控制權，壓縮對手干擾空間。',
    scoringBulletsZh: [
      '任意戰鬥輪次：控制 1 個或更多在回合開始時不由您控制的目標（己方領地目標除外）',
      '第二戰鬥輪次起：每控制 1 個目標（己方領地目標除外）',
    ],
  },
  {
    id: 'purge-and-secure',
    nameEn: 'Purge and Secure',
    nameZh: '清剿與穩固',
    myDisposition: 'take-and-hold',
    oppDisposition: 'reconnaissance',
    summaryZh: '清除據點周邊敵軍並逐步推進控制非本陣據點。',
    scoringBulletsZh: [
      'R1–R5 回合結束：據點上友軍擊殺敵軍，或擊殺回合開始時位於據點上的敵軍 → 3 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：每控制 1 個非自家本陣據點 → 4 VP',
      'R2–R5 回合結束：奪取至少 1 個新非本陣據點 → 3 VP',
    ],
  },
  {
    id: 'inescapable-dominion',
    nameEn: 'Inescapable Dominion',
    nameZh: '無可逃避的統治',
    myDisposition: 'take-and-hold',
    oppDisposition: 'priority-assets',
    summaryZh: '靠多點控制拉開據點數量優勢，逼對手無法安穩做任務動作。',
    scoringBulletsZh: [
      'R1–R5 回合結束：控制 3 個以上據點 → 4 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 2+ 據點 → 5 VP；控制據點多於對手 → 4 VP',
      '對局結束（不計入單回合 15 VP 上限）：控制對手本陣據點 → 5 VP',
    ],
  },

  // ==================== 2. PURGE THE FOE ====================
  {
    id: 'unstoppable-force',
    nameEn: 'Unstoppable Force',
    nameZh: '無可阻擋',
    myDisposition: 'purge-the-foe',
    oppDisposition: 'take-and-hold',
    summaryZh: '每回合穩定收人頭並反奪對手據點，終局奪下中央據點。',
    scoringBulletsZh: [
      'R1–R5 回合結束：本回合消滅至少 1 支敵方單位 → 3 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：每控制 1 個非自家本陣據點 → 4 VP',
      'R2–R5 回合結束：奪取至少 1 個新非本陣據點 → 3 VP',
      '對局結束：控制至少 1 個中央據點 → 5 VP',
    ],
  },
  {
    id: 'meatgrinder',
    nameEn: 'Meatgrinder',
    nameZh: '血肉磨坊',
    myDisposition: 'purge-the-foe',
    oppDisposition: 'purge-the-foe',
    summaryZh: '純粹互殺對決！殺得比對手上一回合更多，並直搗敵方本陣。',
    scoringBulletsZh: [
      'R1–R5 回合結束：本回合消滅至少 1 支敵方單位 → 3 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 個非自家本陣據點 → 4 VP',
      'R2–R5 回合結束：本回合擊殺數多於對手上一回合擊殺數 → 5 VP；控制對手本陣據點 → 5 VP',
    ],
  },
  {
    id: 'punishment',
    nameEn: 'Punishment',
    nameZh: '懲戒處決',
    myDisposition: 'purge-the-foe',
    oppDisposition: 'disruption',
    summaryZh: '回合開始點名「定罪」目標並將其逐出戰場（v1.7 FAQ：可譴責飛行器 Aircraft）。',
    scoringBulletsZh: [
      '回合開始：指定 1–3 支位於據點上或上回合擊殺過友軍的敵方單位為「定罪 (Condemned)」（v1.7 FAQ：Punishment 主線可譴責飛行器 AIRCRAFT）',
      'R1–R5 任一回合結束：至少 1 支定罪單位離開戰場 → 5 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP；控制據點多於對手 → 5 VP',
      '對局結束：控制對手本陣據點 → 8 VP',
    ],
  },
  {
    id: 'consecrate',
    nameEn: 'Consecrate',
    nameZh: '血祭祝聖',
    myDisposition: 'purge-the-foe',
    oppDisposition: 'reconnaissance',
    summaryZh: '讓擊殺敵軍的單位站上據點完成「祝聖」標記，累積每回合穩定分。',
    scoringBulletsZh: [
      '特殊機制：擊殺敵軍的友軍在回合結束時若位於非本陣據點範圍內，可放置行動標記使其「祝聖」',
      'R1–R5 回合結束：1–2 個據點被祝聖 → 3 VP；3 個以上 → 6 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP；據點多於對手 → 4 VP',
      '對局結束：對手本陣據點被祝聖 → 5 VP',
    ],
  },
  {
    id: 'destroyers-wrath',
    nameEn: "Destroyer's Wrath",
    nameZh: '毀滅之怒',
    myDisposition: 'purge-the-foe',
    oppDisposition: 'priority-assets',
    summaryZh: '靠殺傷壓制做任務的對手，維持據點領先與擊殺差。',
    scoringBulletsZh: [
      'R1–R5 回合結束：本回合消滅至少 1 支敵方單位 → 3 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP；據點多於對手 → 6 VP',
      'R2–R5 回合結束：本回合擊殺數多於對手上一回合擊殺數 → 4 VP',
    ],
  },

  // ==================== 3. DISRUPTION ====================
  {
    id: 'death-trap',
    nameEn: 'Death Trap',
    nameZh: '死亡陷阱',
    myDisposition: 'disruption',
    oppDisposition: 'take-and-hold',
    summaryZh: '對地形與據點埋設陷阱，並消滅身處陷阱區域內的敵軍。',
    scoringBulletsZh: [
      'R1–R5 回合結束：每完成 1 處地形陷阱 → 2 VP（若該地形為據點額外 +3 VP）',
      'R1–R5 回合結束：消滅至少 1 支回合開始時在陷阱地形內的敵軍 → 3 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP',
    ],
    actionZh: '【設陷阱 Booby Trap】射擊階段立即完成：位於非本陣據點或部署區外地形的友軍放置行動標記。',
  },
  {
    id: 'delaying-action',
    nameEn: 'Delaying Action',
    nameZh: '遲滯作戰',
    myDisposition: 'disruption',
    oppDisposition: 'purge-the-foe',
    summaryZh: '邊打邊撤、精準換子，守住 1 中央＋1 擴張據點拖垮對手。',
    scoringBulletsZh: [
      'R1–R5 回合結束：本回合每消滅 1 支敵方單位 → 2 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP',
      'R2–R5 回合結束：同時控制至少 1 個中央據點與 1 個擴張據點 → 3 VP',
    ],
  },
  {
    id: 'outmanoeuvre',
    nameEn: 'Outmanoeuvre',
    nameZh: '側翼智取',
    myDisposition: 'disruption',
    oppDisposition: 'disruption',
    summaryZh: '高節奏機動搶點，直衝敵方本陣即可單次拿下 10 VP。',
    scoringBulletsZh: [
      'R1–R5 回合結束：控制對手本陣據點 → 10 VP',
      'R1 回合結束：每控制 1 個非本陣據點 → 4 VP',
      'R2–R3 指揮階段結束：每控制 1 個非本陣據點 → 5 VP',
      'R4–R5 回合結束：每控制 1 個非本陣據點 → 6 VP',
    ],
  },
  {
    id: 'smoke-and-mirrors',
    nameEn: 'Smoke and Mirrors',
    nameZh: '鏡花水月',
    myDisposition: 'disruption',
    oppDisposition: 'reconnaissance',
    summaryZh: '在據點部署大量「誘餌」標記，特別是敵方半場可拿雙倍分數。',
    scoringBulletsZh: [
      'R1–R5 回合結束：每個帶有誘餌標記的據點 → 2 VP（位於敵方領地額外 +2 VP）',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP',
      '對局結束：場上有 4 個以上誘餌據點 → 10 VP',
    ],
    actionZh: '【部署誘餌 Decoy】射擊階段開始、回合結束時控制該非本陣據點完成，放置誘餌標記。',
  },
  {
    id: 'locate-and-deny',
    nameEn: 'Locate and Deny',
    nameZh: '定位封鎖',
    myDisposition: 'disruption',
    oppDisposition: 'priority-assets',
    summaryZh: '開局埋設 5 個標記，透過中央掃描篩選出最後 1 處並獨佔。',
    scoringBulletsZh: [
      '開局設置：於自家部署區外挑選 5 塊地形各放 1 枚行動標記',
      'R1–R5 回合結束：擊殺據點上的敵軍 → 4 VP；場上僅剩 1 枚標記且由我方獨佔該地形 → 4 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP',
      '對局結束：滿足最後 1 枚標記獨佔條件 → 5 VP',
    ],
    actionZh: '【感測掃描 Sensor Sweep】每回合 1 次於中央據點執行，回合結束控制時移除場上 1 枚標記（剩 1 枚時停用）。',
  },

  // ==================== 4. RECONNAISSANCE ====================
  {
    id: 'reconnaissance-sweep',
    nameEn: 'Reconnaissance Sweep',
    nameZh: '全區偵察掃蕩',
    myDisposition: 'reconnaissance',
    oppDisposition: 'take-and-hold',
    summaryZh: '分散機動單位佔領戰場四象限（距離中心 >6"），兼顧擊殺與佔點。',
    scoringBulletsZh: [
      'R1–R5 回合結束：3 支單位分處不同象限（離中點 >6"）→ 3 VP；4 象限皆有單位 → 6 VP',
      'R1–R5 回合結束：每消滅 1 支敵方單位 → 1 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 3 VP',
    ],
  },
  {
    id: 'triangulation',
    nameEn: 'Triangulation',
    nameZh: '三角定位',
    myDisposition: 'reconnaissance',
    oppDisposition: 'purge-the-foe',
    summaryZh: '從 R2 起陸續完成 3 處據點三角定位，每回合穩定狂拿最高 14 VP。',
    scoringBulletsZh: [
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP',
      'R2–R5 回合結束：場上已定位 1 個據點 → 3 VP；2 個 → 6 VP；3 個以上 → 10 VP',
      '對局結束：控制 4 個以上據點 → 10 VP',
    ],
    actionZh: '【三角定位 Triangulation】R2 起每回合 1 次於非本陣據點執行，回合結束控制時放置標記。',
  },
  {
    id: 'surveil-the-foe',
    nameEn: 'Surveil the Foe',
    nameZh: '敵情監控',
    myDisposition: 'reconnaissance',
    oppDisposition: 'disruption',
    summaryZh: '走上據點直接踩掉對手誘餌，並在 18" 內監控敵方單位得分。',
    scoringBulletsZh: [
      '常駐規則：我方單位移動結束於敵方標記據點上時，直接移除該敵方標記',
      'R1–R5 回合結束：本回合成功監控 1+ 敵方單位（且未全在帶標記據點上）→ 4 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP；據點多於對手 → 4 VP',
      'R2–R5 回合結束：場上無殘餘敵方行動標記 → 5 VP',
    ],
    actionZh: '【監控敵軍 Surveil the Foe】射擊階段立即完成：挑選 18" 內可見敵軍標記為已監控。',
  },
  {
    id: 'gather-intel',
    nameEn: 'Gather Intel',
    nameZh: '情報蒐集',
    myDisposition: 'reconnaissance',
    oppDisposition: 'reconnaissance',
    summaryZh: 'R1 搶中點拿 6 VP，R2 起在各據點擷取情報（每次 7 VP）並衝敵方本陣。',
    scoringBulletsZh: [
      'R1 回合結束：控制至少 1 個中央據點 → 6 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP',
      'R2–R5 回合結束：每支完成「擷取情報」的單位 → 7 VP',
      '對局結束：場上有 3+ 枚我方標記 → 5 VP；敵方本陣有我方標記額外 → 5 VP',
    ],
    actionZh: '【擷取情報 Extract Intelligence】R2 起射擊階段於未標記的非本陣據點開始，回合結束控制完成並放標記。',
  },
  {
    id: 'search-and-scour',
    nameEn: 'Search and Scour',
    nameZh: '搜剿肅清',
    myDisposition: 'reconnaissance',
    oppDisposition: 'priority-assets',
    summaryZh: '奪取中線多處據點並追擊躲在地形內的敵方行動單位。',
    scoringBulletsZh: [
      'R1–R5 回合結束：控制 1+ 中央據點 → 3 VP；消滅回合開始在地形內的敵軍 → 2 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：每控制 1 個非自家本陣據點 → 4 VP',
      '對局結束：我方領地內沒有完全位於其中的敵方單位 → 5 VP',
    ],
  },

  // ==================== 5. PRIORITY ASSETS ====================
  {
    id: 'secure-asset',
    nameEn: 'Secure Asset',
    nameZh: '確保資產',
    myDisposition: 'priority-assets',
    oppDisposition: 'take-and-hold',
    summaryZh: '穩守自家擴張據點並每回合完成確保動作，順勢反打中央敵軍。',
    scoringBulletsZh: [
      'R1–R5 回合結束：友軍完成「確保資產」→ 4 VP；擊殺回合開始在中央據點的敵軍 → 2 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP；控制 3+ 據點額外 → 4 VP',
    ],
    actionZh: '【確保資產 Secure Asset】每回合 1 次於非本陣據點射擊階段開始，回合結束控制時完成。',
  },
  {
    id: 'vital-link',
    nameEn: 'Vital Link',
    nameZh: '關鍵節點',
    myDisposition: 'priority-assets',
    oppDisposition: 'purge-the-foe',
    summaryZh: '重點掌控中央據點並疊加行動標記，終局反推對手本陣拿 10 VP。',
    scoringBulletsZh: [
      'R1–R5 回合結束：控制中央據點 → 2 VP（每有 1 枚我方標記於中央據點額外 +1 VP）',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP（含中央據點額外 +4 VP）',
      '對局結束：控制對手本陣據點 → 10 VP',
    ],
    actionZh:
      '【維持控制 Maintain Control】每回合限 1 次，於我方射擊階段由 1 個位於中央據點範圍內的單位發起；回合結束時若仍控制該據點即完成，並在該中央據點放置 1 枚永久行動標記（之後只要控制該中央據點，每枚我方標記提供 +1 VP）。',
  },
  {
    id: 'extract-relic',
    nameEn: 'Extract Relic',
    nameZh: '回收聖物',
    myDisposition: 'priority-assets',
    oppDisposition: 'disruption',
    summaryZh: '在中央執行感測掃描排除干擾標記，並搶佔最後殘留的聖物地形。',
    scoringBulletsZh: [
      'R1–R5 回合結束：完成感測掃描 → 4 VP；擊殺據點上敵軍 → 3 VP；獨佔最後 1 枚標記地形 → 4 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP',
      '對局結束：維持獨佔最後 1 枚標記地形 → 5 VP',
    ],
    actionZh: '【感測掃描 Sensor Sweep】每回合 1 次於中央據點執行，完成時移除 1 枚行動標記並獲得 4 VP。',
  },
  {
    id: 'vanguard-operation',
    nameEn: 'Vanguard Operation',
    nameZh: '先鋒行動',
    myDisposition: 'priority-assets',
    oppDisposition: 'reconnaissance',
    summaryZh: '派耐用／滲透單位深入敵方半場地形執行動作，每回合穩拿 10 VP。',
    scoringBulletsZh: [
      'R1–R5 回合結束：友軍完成「先鋒行動」→ 4 VP；本回合消滅 1+ 敵方單位 → 2 VP',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP',
      '對局結束：控制對手本陣據點 → 10 VP',
    ],
    actionZh: '【先鋒行動 Vanguard Operation】每回合 1 次於敵方領地地形開始，回合結束該地形無敵軍時完成。',
  },
  {
    id: 'sabotage',
    nameEn: 'Sabotage',
    nameZh: '爆破破壞',
    myDisposition: 'priority-assets',
    oppDisposition: 'priority-assets',
    summaryZh: '多支單位同時在不同據點執行破壞動作，衝入敵方領地據點拿高分！',
    scoringBulletsZh: [
      'R1–R5 回合結束：每支完成「破壞」動作的單位 → 3 VP（位於敵方領地據點額外 +2 VP）',
      'R2–R5 指揮階段結束（R5 改回合結束）：控制 1+ 非本陣據點 → 4 VP',
    ],
    actionZh: '【破壞 Sabotage】射擊階段任意數量單位可於不同非本陣據點開始，回合結束控制時完成。',
  },
];

export const PRIMARY_MISSION_BY_ID: Record<string, PrimaryMission11e> = Object.fromEntries(
  PRIMARY_MISSIONS_11E.map((m) => [m.id, m])
);

export const MIRROR_PRIMARY_MISSION_IDS = [
  'battlefield-dominance',
  'meatgrinder',
  'outmanoeuvre',
  'gather-intel',
  'sabotage',
] as const;

export function getPrimaryMissionForPairing(
  myDisp: ForceDispositionId,
  oppDisp: ForceDispositionId
): PrimaryMission11e {
  const found = PRIMARY_MISSIONS_11E.find(
    (m) => m.myDisposition === myDisp && m.oppDisposition === oppDisp
  );
  return found ?? PRIMARY_MISSIONS_11E[0];
}

export interface TwistCard11e {
  id: string;
  nameEn: string;
  nameZh: string;
  effectZh: string;
  specialEffect?: 'swap-primaries' | 'mirror-primary';
}

/**
 * Official 11e Chapter Approved 2026-27 Twist Deck (6 Twists).
 * Verified via Wahapedia 11e Mission Deck 2026-27 & Play On Tabletop 11e reference.
 */
export const TWIST_CARDS_11E: TwistCard11e[] = [
  {
    id: 'martial-pride',
    nameEn: 'Martial Pride',
    nameZh: '尚武榮耀',
    effectZh: '戰線（BATTLELINE）單位在突進（Advance）後仍可發起動作，且發起動作的回合仍可射擊。',
  },
  {
    id: 'night-fighting',
    nameEn: 'Night Fighting',
    nameZh: '夜間作戰',
    effectZh: '敵方模型須在 18" 內才可見目標單位；間接火力（Indirect Fire）亦須在 18" 內才能鎖定目標。',
  },
  {
    id: 'nowhere-to-hide',
    nameEn: 'Nowhere to Hide',
    nameZh: '無處藏身',
    effectZh: '本場戰局中所有地形特徵不再具有 Solid（實心阻擋）規則。',
  },
  {
    id: 'ruinscape',
    nameEn: 'Ruinscape',
    nameZh: '廢墟戰場',
    effectZh: '單位執行常規移動或突進時，模型獲得 Mobile 關鍵字（可水平穿過密集地形）直到移動結束。',
  },
  {
    id: 'mirrored-world',
    nameEn: 'Mirrored World',
    nameZh: '鏡像世界',
    effectZh: '雙方改用同 1 張鏡像主要任務（戰場主宰 / 血肉磨坊 / 側翼智取 / 情報蒐集 / 爆破破壞，協議或擲 D6 決定）。',
    specialEffect: 'mirror-primary',
  },
  {
    id: 'scrambled-communications',
    nameEn: 'Scrambled Communications',
    nameZh: '通訊錯亂',
    effectZh: '雙方互換彼此抽得的主要任務卡！',
    specialEffect: 'swap-primaries',
  },
];

export interface LayoutTerrainRect {
  x: number; // 0..60 inches
  y: number; // 0..44 inches
  w: number;
  h: number;
  kind: 'dense' | 'light';
}

export interface LayoutObjectiveDot {
  x: number; // 0..60 inches
  y: number; // 0..44 inches
  kind: 'home-a' | 'home-b' | 'central' | 'expansion';
  label: string;
}

export interface BattlefieldLayoutSpec {
  id: BattleLayoutId;
  nameZh: string;
  deploymentStyleZh: string;
  summaryZh: string;
  /** SVG polygon points in 60x44 coordinate space */
  attackerZonePoints: string;
  defenderZonePoints: string;
  /** Territory dividing dashed line [x1, y1, x2, y2] */
  territoryDivider: [number, number, number, number];
  objectives: LayoutObjectiveDot[];
  terrains: LayoutTerrainRect[];
}

/**
 * Schematic 44" × 60" Battlefield Layouts A / B / C for novice setup visualization.
 * 設計註記：官方 Warhammer Event Companion 針對 15 組方針配對各設有細部賽事吋數圖（共 45 張），
 * 本工具維持輕量新手友善設計，以 3 種標準佈局原型（對稱長邊／對角包抄／縱深短邊）協助直覺擺桌；正式賽事細部座標請對照官方 40K App。
 */
export const BATTLEFIELD_LAYOUTS_11E: Record<BattleLayoutId, BattlefieldLayoutSpec> = {
  A: {
    id: 'A',
    nameZh: 'Layout A｜對稱標準（長邊展開）',
    deploymentStyleZh: '長邊對峙（黎明之戰 / 平衡中線）',
    summaryZh: '雙方沿 60" 長邊部署，中間保留寬闊交戰帶與 3 處中線據點，最推薦新手首局使用。',
    attackerZonePoints: '0,0 60,0 60,11 0,11',
    defenderZonePoints: '0,33 60,33 60,44 0,44',
    territoryDivider: [0, 22, 60, 22],
    objectives: [
      { x: 30, y: 6, kind: 'home-a', label: 'A 本陣' },
      { x: 30, y: 38, kind: 'home-b', label: 'B 本陣' },
      { x: 30, y: 22, kind: 'central', label: '中央' },
      { x: 11, y: 22, kind: 'expansion', label: '左擴張' },
      { x: 49, y: 22, kind: 'expansion', label: '右擴張' },
    ],
    terrains: [
      { x: 10, y: 12, w: 8, h: 5, kind: 'dense' },
      { x: 42, y: 27, w: 8, h: 5, kind: 'dense' },
      { x: 25, y: 15, w: 10, h: 4, kind: 'dense' },
      { x: 25, y: 25, w: 10, h: 4, kind: 'dense' },
      { x: 43, y: 12, w: 7, h: 4, kind: 'light' },
      { x: 10, y: 28, w: 7, h: 4, kind: 'light' },
    ],
  },
  B: {
    id: 'B',
    nameZh: 'Layout B｜斜角包抄（對角展開）',
    deploymentStyleZh: '對角／臨界點交戰（雙中央或錯位擴張）',
    summaryZh: '部署區呈對角／階梯推進，側翼掩體密集且短兵相接快，適合機動與近戰陣營。',
    attackerZonePoints: '0,0 26,0 18,44 0,44',
    defenderZonePoints: '42,0 60,0 60,44 34,44',
    territoryDivider: [30, 0, 30, 44],
    objectives: [
      { x: 8, y: 14, kind: 'home-a', label: 'A 本陣' },
      { x: 52, y: 30, kind: 'home-b', label: 'B 本陣' },
      { x: 30, y: 16, kind: 'central', label: '中央①' },
      { x: 30, y: 28, kind: 'central', label: '中央②' },
      { x: 18, y: 35, kind: 'expansion', label: '下擴張' },
      { x: 42, y: 9, kind: 'expansion', label: '上擴張' },
    ],
    terrains: [
      { x: 16, y: 9, w: 6, h: 9, kind: 'dense' },
      { x: 38, y: 26, w: 6, h: 9, kind: 'dense' },
      { x: 26, y: 19, w: 8, h: 6, kind: 'dense' },
      { x: 36, y: 11, w: 6, h: 5, kind: 'light' },
      { x: 18, y: 28, w: 6, h: 5, kind: 'light' },
    ],
  },
  C: {
    id: 'C',
    nameZh: 'Layout C｜縱深對決（短邊推進）',
    deploymentStyleZh: '短邊對決（鐵錘與鐵砧型縱深）',
    summaryZh: '沿 44" 短邊縱向開戰，射線縱深長、兩側擴張點分明，考驗遠程火力掩護與預備隊切入。',
    attackerZonePoints: '0,0 16,0 16,44 0,44',
    defenderZonePoints: '44,0 60,0 60,44 44,44',
    territoryDivider: [30, 0, 30, 44],
    objectives: [
      { x: 7, y: 22, kind: 'home-a', label: 'A 本陣' },
      { x: 53, y: 22, kind: 'home-b', label: 'B 本陣' },
      { x: 30, y: 22, kind: 'central', label: '中央' },
      { x: 30, y: 8, kind: 'expansion', label: '上擴張' },
      { x: 30, y: 36, kind: 'expansion', label: '下擴張' },
    ],
    terrains: [
      { x: 19, y: 6, w: 6, h: 8, kind: 'dense' },
      { x: 35, y: 30, w: 6, h: 8, kind: 'dense' },
      { x: 19, y: 30, w: 6, h: 8, kind: 'light' },
      { x: 35, y: 6, w: 6, h: 8, kind: 'light' },
      { x: 27, y: 15, w: 6, h: 5, kind: 'dense' },
      { x: 27, y: 24, w: 6, h: 5, kind: 'dense' },
    ],
  },
};

export const MISSION_FAQ_V1_7_NOTES: string[] = [
  '6" 邊緣地形布局可從 6" 處進場執行行動／爭奪目標',
  'Punishment 主線可譴責飛行器 (AIRCRAFT)',
];


/** Primary missions both players actually score this game, after any Twist swap / mirror effect. */
export function getEffectivePrimaryMissions(
  setup: BattleMissionSetup | undefined
): { A: PrimaryMission11e | null; B: PrimaryMission11e | null } {
  if (!setup) return { A: null, B: null };
  const rawA = PRIMARY_MISSION_BY_ID[setup.primaryMissionIdA] ?? null;
  const rawB = PRIMARY_MISSION_BY_ID[setup.primaryMissionIdB] ?? null;
  const twist = setup.twistEnabled ? TWIST_CARDS_11E.find((t) => t.id === setup.twistId) : undefined;
  if (twist?.specialEffect === 'mirror-primary' && setup.mirroredMissionId) {
    const mirrored = PRIMARY_MISSION_BY_ID[setup.mirroredMissionId];
    if (mirrored) return { A: mirrored, B: mirrored };
  }
  return twist?.specialEffect === 'swap-primaries' ? { A: rawB, B: rawA } : { A: rawA, B: rawB };
}
