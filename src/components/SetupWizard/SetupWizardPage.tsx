import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Dices,
  Flame,
  Gem,
  Link2,
  Map as MapIcon,
  Shield,
  Shuffle,
  Sparkles,
  Swords,
  Truck,
  Upload,
  Users,
  Zap,
} from 'lucide-react';
import {
  buildLiveUnitsFromRoster,
  calculateReservesStatus,
  getReservesOverflow,
} from '../../core/battle-engine.ts';
import { CORE_RULES, evaluateRoster } from '../../core/builder-engine.ts';
import {
  FACTION_GROUPS,
  getFactionCatalogByGroup,
  getFactionConfig,
  isFactionReady,
} from '../../core/faction-registry.ts';
import {
  applyLeaderAttachmentChange,
  applyOpeningFormation,
  applyUnitDeploymentStatusChange,
  applyUnitEmbarkChange,
  buildInstanceDisplayLabels,
  evaluateDeepStrikeEligibility,
  getAttachedUnitGroup,
  getEligibleBodyguardOptions,
  getTransportCapacity,
  getTransportLoadState,
  getTransportOptionsForUnit,
  isLeaderDatasheet,
  isSupportCharacter,
} from '../../core/formation-engine.ts';
import { getClosestReadyRoster, getReadyRoster, getReadyRosterSize, nameImportedRoster, type ReadyRosterSize } from '../../core/ready-rosters.ts';
import { decodeRosterShareCode } from '../../core/rosz-parser.ts';
import {
  FORCE_DISPOSITIONS,
  FORCE_DISPOSITION_MAP,
  getPrimaryMissionForPairing,
  getUnlockedDispositionsForRoster,
  MIRROR_PRIMARY_MISSION_IDS,
  MISSION_FAQ_V1_7_NOTES,
  PRIMARY_MISSION_BY_ID,
  TWIST_CARDS_11E,
} from '../../data/mission-deck-11e.ts';
import { roundsZh } from '../../core/mission-plain.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type {
  ArmyRoster,
  BattleLayoutId,
  BattleSizeId,
  ForceDispositionId,
  LiveUnitState,
} from '../../types/schema.ts';
import { QuickReserves } from './QuickReserves.tsx';
import { BattlefieldLayoutSvg } from './BattlefieldLayoutSvg.tsx';

const STEP_LABELS = [
  { num: 1, short: '軍表與方針', mobileShort: '軍表', title: '步驟 1｜雙方軍表與部隊方針 (Force Disposition)' },
  { num: 2, short: '任務與地圖', mobileShort: '地圖', title: '步驟 2｜方針配對 → 主要任務與地圖配置 (Layout A/B/C)' },
  { num: 3, short: '攻守與次要', mobileShort: '攻守', title: '步驟 3｜攻守方與次要任務模式' },
  { num: 4, short: '編組與部署', mobileShort: '部署', title: '步驟 4｜宣告戰鬥編組與輪流部署' },
  { num: 5, short: '先手與開戰', mobileShort: '先手', title: '步驟 5｜決定先後手與開局前技能 → 正式開戰' },
] as const;

function DispositionIcon({
  iconKey,
  className = 'w-3.5 h-3.5',
}: {
  iconKey: 'shield' | 'flame' | 'shuffle' | 'compass' | 'gem';
  className?: string;
}) {
  if (iconKey === 'flame') return <Flame className={className} />;
  if (iconKey === 'shuffle') return <Shuffle className={className} />;
  if (iconKey === 'compass') return <Compass className={className} />;
  if (iconKey === 'gem') return <Gem className={className} />;
  return <Shield className={className} />;
}

function readySizeForBattle(size: BattleSizeId): ReadyRosterSize {
  if (size === 'practice-500') return '500';
  return size === 'incursion' ? '1000' : '2000';
}

function rollOffPair(): { a: number; b: number; winner: 'A' | 'B' } {
  let a = 1;
  let b = 1;
  for (let i = 0; i < 20; i++) {
    a = Math.floor(Math.random() * 6) + 1;
    b = Math.floor(Math.random() * 6) + 1;
    if (a !== b) break;
  }
  if (a === b) a = a === 6 ? 5 : a + 1;
  return { a, b, winner: a > b ? 'A' : 'B' };
}

function collectPreBattleUnits(roster: ArmyRoster | null): {
  nameZh: string;
  tags: string[];
}[] {
  if (!roster) return [];
  const cfg = getFactionConfig(roster.factionId);
  const unitMap = new Map(cfg.baseline.units.map((u) => [u.id, u]));
  const enhMap = new Map(
    cfg.baseline.detachments.flatMap((d) => d.enhancements.map((e) => [e.id, e] as const))
  );
  const out: { nameZh: string; tags: string[] }[] = [];

  for (const ru of roster.units) {
    const ds = unitMap.get(ru.unitId);
    if (!ds) continue;
    const tags: string[] = [];
    for (const ab of ds.abilities) {
      const en = (ab.nameEn + ' ' + ab.textEn).toLowerCase();
      if (en.includes('scout') && !tags.includes('Scouts（先遣移動）')) {
        tags.push('Scouts（先遣移動）');
      }
      if (en.includes('infiltrat') && !tags.includes('Infiltrators（滲透部署）')) {
        tags.push('Infiltrators（滲透部署）');
      }
      if (en.includes('redeploy') && !tags.includes('Redeploy（重部署）')) {
        tags.push('Redeploy（重部署）');
      }
    }
    if (ds.preGameTags?.some((t) => /^scouts\b/i.test(t.trim())) && !tags.includes('Scouts（先遣移動）')) {
      tags.push('Scouts（先遣移動）');
    }
    if (ds.preGameTags?.some((t) => /^infiltrators\b/i.test(t.trim())) && !tags.includes('Infiltrators（滲透部署）')) {
      tags.push('Infiltrators（滲透部署）');
    }
    if (ru.enhancementId) {
      const enh = enhMap.get(ru.enhancementId);
      if (enh?.triggersRedeploy && !tags.includes('強化重部署')) {
        tags.push(`強化：${enh.nameZh ?? enh.nameEn}`);
      }
      if (enh && /scout|pre-battle|斥候/i.test(`${enh.textEn} ${enh.textZh ?? ''}`)) {
        tags.push(`開局前：${enh.nameZh ?? enh.nameEn}`);
      }
    }
    if (tags.length > 0) {
      out.push({ nameZh: ds.nameZh ?? ds.nameEn, tags });
    }
  }
  return out;
}

/**
 * 去改軍表、或朋友用這支手機組軍時，這一頁會關掉。先把答過的記著，回來不用重選。
 * 換了自己的陣營就當作新的一場；開打後清掉。
 */
interface SetupDraft {
  factionId: string;
  simplifiedGame: boolean;
  picked: { attacker?: boolean; first?: boolean; phones?: boolean };
  attacker: 'A' | 'B';
  rollAttacker: { a: number; b: number; winner: 'A' | 'B' } | null;
  firstTurn: 'A' | 'B';
  rollFirstTurn: { a: number; b: number; winner: 'A' | 'B' } | null;
  dualViewMode: 'own-phone' | 'single-phone';
}
const DRAFT_KEY = 'tau-setup-draft';
/** 只留在這個分頁，重新整理也還在；存不了就算了，頂多重選一次 */
const readDraft = (factionId: string): SetupDraft | null => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null') as SetupDraft | null;
    return saved?.factionId === factionId && saved.picked ? saved : null;
  } catch {
    return null;
  }
};
const writeDraft = (draft: SetupDraft | null) => {
  try {
    if (draft) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // 私密模式等情況
  }
};

export const SetupWizardPage: React.FC = () => {
  const {
    roster,
    opponentRoster,
    setOpponentRoster,
    setRosterDisposition,
    startFriendBuild,
    noviceMode,
    startDualPlayerBattle,
    setHudViewMode,
    showToast,
  } = useAppStore();

  // Set when this wizard was opened by a rematch: start from last game's formations
  const [lastFormation] = useState(() => useAppStore.getState().battle?.openingFormation);

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  // Beginners answer a few questions on one screen; the full 5-step flow stays one tap away
  const [flow, setFlow] = useState<'quick' | 'full'>(noviceMode ? 'quick' : 'full');
  const [draft] = useState(() => readDraft(roster.factionId));
  const [simplifiedGame, setSimplifiedGame] = useState(draft?.simplifiedGame ?? false);
  const [picked, setPicked] = useState<SetupDraft['picked']>(draft?.picked ?? {});
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [step, flow]);

  // Player A data
  const cfgA = useMemo(() => getFactionConfig(roster.factionId), [roster.factionId]);
  const summaryA = useMemo(
    () => evaluateRoster(roster, cfgA.baseline, cfgA.validators),
    [roster, cfgA]
  );
  const unlockedA = useMemo(
    () => getUnlockedDispositionsForRoster(roster, cfgA.baseline),
    [roster, cfgA]
  );
  const [dispA, setDispA] = useState<ForceDispositionId>(() => {
    if (roster.selectedDisposition && (unlockedA.length === 0 || unlockedA.includes(roster.selectedDisposition))) {
      return roster.selectedDisposition;
    }
    return unlockedA[0] ?? 'take-and-hold';
  });

  // Player B data (can be imported code, quick template, or manual opponent name)
  const [oppCodeInput, setOppCodeInput] = useState('');
  const [oppCodeError, setOppCodeError] = useState<string | null>(null);
  const [oppManualName, setOppManualName] = useState('對手陣營');
  const [oppTemplateFactionId, setOppTemplateFactionId] = useState<string>(() =>
    roster.factionId === 'space-marines' ? 'orks' : 'space-marines'
  );

  const cfgB = useMemo(
    () => (opponentRoster ? getFactionConfig(opponentRoster.factionId) : null),
    [opponentRoster]
  );
  const summaryB = useMemo(
    () =>
      opponentRoster && cfgB
        ? evaluateRoster(opponentRoster, cfgB.baseline, cfgB.validators)
        : null,
    [opponentRoster, cfgB]
  );
  const unlockedB = useMemo(
    () => (opponentRoster && cfgB ? getUnlockedDispositionsForRoster(opponentRoster, cfgB.baseline) : []),
    [opponentRoster, cfgB]
  );

  const [dispB, setDispB] = useState<ForceDispositionId>(() => {
    if (opponentRoster?.selectedDisposition) return opponentRoster.selectedDisposition;
    return unlockedB[0] ?? 'purge-the-foe';
  });

  // Step 2: Layout & optional Twist
  const [layout, setLayout] = useState<BattleLayoutId>('A');
  const [twistEnabled, setTwistEnabled] = useState<boolean>(false);
  const [twistId, setTwistId] = useState<string>(TWIST_CARDS_11E[0].id);
  const [mirroredMissionId, setMirroredMissionId] = useState<string>(MIRROR_PRIMARY_MISSION_IDS[0]);

  // Step 3: Attacker/Defender & Secondary modes
  const [attacker, setAttacker] = useState<'A' | 'B'>(draft?.attacker ?? 'A');
  const [rollAttacker, setRollAttacker] = useState<SetupDraft['rollAttacker']>(draft?.rollAttacker ?? null);
  const [secondaryModeA, setSecondaryModeA] = useState<'tactical' | 'fixed'>('tactical');
  const [secondaryModeB, setSecondaryModeB] = useState<'tactical' | 'fixed'>('tactical');

  // Step 4: Battle Formations (Reserves, Transports, Leader Attachments)
  const [formationTab, setFormationTab] = useState<'A' | 'B'>('A');
  const [liveUnitsA, setLiveUnitsA] = useState<LiveUnitState[]>(() =>
    applyOpeningFormation(buildLiveUnitsFromRoster(roster, cfgA.baseline), lastFormation?.A)
  );
  useEffect(() => {
    setLiveUnitsA(applyOpeningFormation(buildLiveUnitsFromRoster(roster, cfgA.baseline), lastFormation?.A));
  }, [roster.factionId, roster.id, roster.updatedAt, cfgA.baseline, lastFormation]);
  const [liveUnitsB, setLiveUnitsB] = useState<LiveUnitState[]>(() =>
    opponentRoster && cfgB
      ? applyOpeningFormation(buildLiveUnitsFromRoster(opponentRoster, cfgB.baseline), lastFormation?.B)
      : []
  );
  const [deploymentChecked, setDeploymentChecked] = useState(false);
  const [redeployChecked, setRedeployChecked] = useState(false);

  // Step 5: First Turn & Pre-battle
  const [firstTurn, setFirstTurn] = useState<'A' | 'B'>(draft?.firstTurn ?? 'A');
  const [rollFirstTurn, setRollFirstTurn] = useState<SetupDraft['rollFirstTurn']>(draft?.rollFirstTurn ?? null);
  const [scoutsChecked, setScoutsChecked] = useState(false);
  const [dualViewMode, setDualViewMode] = useState<'own-phone' | 'single-phone'>(draft?.dualViewMode ?? 'own-phone');
  useEffect(() => {
    writeDraft({ factionId: roster.factionId, simplifiedGame, picked, attacker, rollAttacker, firstTurn, rollFirstTurn, dualViewMode });
  }, [roster.factionId, simplifiedGame, picked, attacker, rollAttacker, firstTurn, rollFirstTurn, dualViewMode]);

  // Effective dispositions (ensure valid if roster/detachments changed)
  const effectiveDispA: ForceDispositionId =
    unlockedA.length > 0 && !unlockedA.includes(dispA) ? unlockedA[0] : dispA;
  const effectiveDispB: ForceDispositionId =
    unlockedB.length > 0 && !unlockedB.includes(dispB) ? unlockedB[0] : dispB;

  const rawMissionA = getPrimaryMissionForPairing(effectiveDispA, effectiveDispB);
  const rawMissionB = getPrimaryMissionForPairing(effectiveDispB, effectiveDispA);
  const activeTwist = twistEnabled
    ? TWIST_CARDS_11E.find((t) => t.id === twistId) ?? TWIST_CARDS_11E[0]
    : null;

  const effectiveMissionA =
    activeTwist?.specialEffect === 'mirror-primary'
      ? PRIMARY_MISSION_BY_ID[mirroredMissionId] ?? rawMissionA
      : activeTwist?.specialEffect === 'swap-primaries'
        ? rawMissionB
        : rawMissionA;

  const effectiveMissionB =
    activeTwist?.specialEffect === 'mirror-primary'
      ? PRIMARY_MISSION_BY_ID[mirroredMissionId] ?? rawMissionB
      : activeTwist?.specialEffect === 'swap-primaries'
        ? rawMissionA
        : rawMissionB;

  const defender: 'A' | 'B' = attacker === 'A' ? 'B' : 'A';
  // Two phones both call their owner "player A", so spell out who is who
  const isOwnPhone = dualViewMode === 'own-phone';
  const labelA = `玩家 A${isOwnPhone ? '・我' : ''}（${cfgA.nameZh}）`;
  const labelB = opponentRoster && cfgB ? `玩家 B${isOwnPhone ? '・對手' : ''}（${cfgB.nameZh}）` : `玩家 B（${oppManualName || '對手'}）`;

  const applyOpponentRoster = (next: ArmyRoster) => {
    const nextCfg = getFactionConfig(next.factionId);
    setOpponentRoster(next);
    setLiveUnitsB(buildLiveUnitsFromRoster(next, nextCfg.baseline));
    const nextUnlocked = getUnlockedDispositionsForRoster(next, nextCfg.baseline);
    if (next.selectedDisposition && (nextUnlocked.length === 0 || nextUnlocked.includes(next.selectedDisposition))) {
      setDispB(next.selectedDisposition);
    } else if (nextUnlocked.length > 0) {
      setDispB(nextUnlocked[0]);
    }
  };

  const handleImportOpponentCode = () => {
    setOppCodeError(null);
    try {
      const parsed = nameImportedRoster(decodeRosterShareCode(oppCodeInput));
      applyOpponentRoster(parsed);
      setOppCodeInput('');
      const parsedCfg = getFactionConfig(parsed.factionId);
      showToast(`已匯入對手軍表：${parsedCfg.nameZh}「${parsed.name}」（${parsed.units.length} 隊）`, 'success');
    } catch (err) {
      setOppCodeError(err instanceof Error ? err.message : '軍表代碼無效');
    }
  };

  const handleLoadQuickTemplateB = (factionId: string, size: ReadyRosterSize) => {
    const cfg = getFactionConfig(factionId);
    applyOpponentRoster(
      // 簡單開局照實際分數找最接近的，不照規模
      flow === 'quick' ? getClosestReadyRoster(cfg, summaryA.totalPoints, roster.battleSize) : getReadyRoster(cfg, size)
    );
    // The quick start shows the chosen opponent in place, so a toast would only cover it
    if (flow === 'full') showToast(`已為玩家 B 載入 ${cfg.nameZh} ${size} 分範本軍表`, 'success');
  };

  const handleRollLayout = () => {
    const layouts: BattleLayoutId[] = ['A', 'B', 'C'];
    const picked = layouts[Math.floor(Math.random() * layouts.length)];
    setLayout(picked);
    showToast(`已隨機抽出戰場配置：Layout ${picked}`, 'info');
  };

  const handleRollTwist = () => {
    const picked = TWIST_CARDS_11E[Math.floor(Math.random() * TWIST_CARDS_11E.length)];
    setTwistEnabled(true);
    setTwistId(picked.id);
    showToast(`抽出戰局異變：${picked.nameZh} (${picked.nameEn})`, 'info');
  };

  const handleRollAttacker = () => {
    const res = rollOffPair();
    setRollAttacker(res);
    setAttacker(res.winner);
    showToast(
      `攻守方擲骰：玩家 A 擲出 ${res.a}、玩家 B 擲出 ${res.b} → ${res.winner === 'A' ? '玩家 A' : '玩家 B'} 勝出，可挑選進攻方或防守方`,
      'info'
    );
  };

  const handleRollFirstTurn = () => {
    const res = rollOffPair();
    setRollFirstTurn(res);
    setFirstTurn(res.winner);
    showToast(
      `先手擲骰：玩家 A 擲出 ${res.a}、玩家 B 擲出 ${res.b} → ${res.winner === 'A' ? '玩家 A' : '玩家 B'} 必須擔任先手！`,
      'success'
    );
  };

  const handleDeploymentStatusChange = (
    side: 'A' | 'B',
    instanceId: string,
    nextStatus: 'board' | 'strategic-reserves' | 'deep-strike'
  ) => {
    const setter = side === 'A' ? setLiveUnitsA : setLiveUnitsB;
    const fac = side === 'A' ? cfgA.baseline : cfgB?.baseline;
    const targetRoster = side === 'A' ? roster : opponentRoster;
    const uMap = new Map((fac?.units ?? []).map((u) => [u.id, u]));
    let notice: string | undefined;
    setter((prev) => {
      const res = applyUnitDeploymentStatusChange(prev, instanceId, nextStatus, uMap, fac, targetRoster);
      notice = res.noticeZh;
      return res.units;
    });
    if (notice) showToast(notice, 'info');
  };

  const handleEmbarkChange = (
    side: 'A' | 'B',
    instanceId: string,
    transportInstanceId: string | undefined
  ) => {
    const setter = side === 'A' ? setLiveUnitsA : setLiveUnitsB;
    const fac = side === 'A' ? cfgA.baseline : cfgB?.baseline;
    const uMap = new Map((fac?.units ?? []).map((u) => [u.id, u]));
    let notice: string | undefined;
    setter((prev) => {
      const res = applyUnitEmbarkChange(prev, instanceId, transportInstanceId, uMap);
      notice = res.noticeZh;
      return res.units;
    });
    if (notice) showToast(notice, 'info');
  };

  const handleLeaderAttachmentChange = (
    side: 'A' | 'B',
    leaderInstanceId: string,
    targetBodyguardInstanceId: string | undefined
  ) => {
    const setter = side === 'A' ? setLiveUnitsA : setLiveUnitsB;
    const fac = side === 'A' ? cfgA.baseline : cfgB?.baseline;
    const targetRoster = side === 'A' ? roster : opponentRoster;
    const uMap = new Map((fac?.units ?? []).map((u) => [u.id, u]));
    let notice: string | undefined;
    setter((prev) => {
      const res = applyLeaderAttachmentChange(
        prev,
        leaderInstanceId,
        targetBodyguardInstanceId,
        uMap,
        fac,
        targetRoster
      );
      notice = res.noticeZh;
      return res.units;
    });
    if (notice) showToast(notice, 'info');
  };

  const preBattleA = useMemo(() => collectPreBattleUnits(roster), [roster]);
  const preBattleB = useMemo(() => collectPreBattleUnits(opponentRoster), [opponentRoster]);

  /** 預備隊超過上限就不開打，帶玩家去改 */
  const stopForReserves = (): boolean => {
    const side = overflowA ? 'A' : overflowB ? 'B' : null;
    if (!side) return false;
    showToast(`${side === 'A' ? '你的' : '對手的'}${(overflowA ?? overflowB)!.textZh}`, 'warn');
    setFormationTab(side);
    if (flow === 'full') setStep(4);
    // 等第 4 步畫出來再捲過去
    window.setTimeout(() => {
      const spot = document.querySelector(flow === 'quick' ? `[data-testid="quick-reserves-${side}"]` : '[data-testid="reserves-limit"]');
      spot?.closest('[data-testid="quick-reserves-section"]')?.setAttribute('open', '');
      if (flow === 'quick') spot?.setAttribute('open', '');
      spot?.scrollIntoView({ block: flow === 'quick' ? 'start' : 'center', behavior: 'instant' as ScrollBehavior });
    }, 0);
    return true;
  };

  const handleLaunchBattle = () => {
    if (stopForReserves()) return;
    setRosterDisposition(effectiveDispA);
    startDualPlayerBattle({
      rosterA: { ...roster, selectedDisposition: effectiveDispA },
      rosterB: opponentRoster ? { ...opponentRoster, selectedDisposition: effectiveDispB } : null,
      opponentNameFallback: oppManualName.trim() || '對手陣營',
      missionSetup: {
        missionDeck: 'chapter-approved-2026-27',
        dispositionA: effectiveDispA,
        dispositionB: effectiveDispB,
        primaryMissionIdA: rawMissionA.id,
        primaryMissionIdB: rawMissionB.id,
        layout,
        twistEnabled,
        ...(twistEnabled ? { twistId } : {}),
        ...(twistEnabled && activeTwist?.specialEffect === 'mirror-primary'
          ? { mirroredMissionId }
          : {}),
        attacker,
        defender,
        firstTurn,
        rollAttackerA: rollAttacker?.a,
        rollAttackerB: rollAttacker?.b,
        rollFirstTurnA: rollFirstTurn?.a,
        rollFirstTurnB: rollFirstTurn?.b,
        deploymentChecked,
        redeployChecked,
        scoutsChecked,
      },
      secondaryModeA,
      secondaryModeB,
      liveUnitsA,
      liveUnitsB: opponentRoster ? liveUnitsB : undefined,
      dualViewMode: opponentRoster ? dualViewMode : 'own-phone',
      simplifiedGame: flow === 'quick' && simplifiedGame,
    });
    writeDraft(null);
    if (flow === 'quick') setHudViewMode('guided');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    showToast(
      opponentRoster && dualViewMode === 'single-phone' && firstTurn === 'B'
        ? `對手先動，所以畫面先顯示${cfgB?.nameZh ?? '對手'}的部隊；換你時會自動換回來`
        : '開打！上方可隨時查部隊、對手和地圖',
      'success'
    );
  };

  // Reserves calculations for Step 4
  const pointsLimitA = CORE_RULES.battleSizes[roster.battleSize].pointsLimit;
  const reservesA = calculateReservesStatus(liveUnitsA, pointsLimitA);
  const pointsLimitB = opponentRoster
    ? CORE_RULES.battleSizes[opponentRoster.battleSize].pointsLimit
    : pointsLimitA;
  const reservesB = calculateReservesStatus(liveUnitsB, pointsLimitB);
  const overflowA = getReservesOverflow(liveUnitsA, pointsLimitA);
  const overflowB = opponentRoster ? getReservesOverflow(liveUnitsB, pointsLimitB) : null;

  const activeFormUnits = formationTab === 'A' ? liveUnitsA : liveUnitsB;
  const activeFormFaction = formationTab === 'A' ? cfgA.baseline : cfgB?.baseline;
  const activeFormRoster = formationTab === 'A' ? roster : opponentRoster;
  const activeFormReserves = formationTab === 'A' ? reservesA : reservesB;
  const activeFormUnitMap = useMemo(
    () => new Map((activeFormFaction?.units ?? []).map((u) => [u.id, u])),
    [activeFormFaction]
  );
  const activeDisplayLabels = useMemo(
    () => buildInstanceDisplayLabels(activeFormUnits),
    [activeFormUnits]
  );

  if (flow === 'quick') {
    const size = readySizeForBattle(roster.battleSize);
    const missing = [
      !opponentRoster && { zh: '選對手', at: 'quick-ask-opponent' },
      !picked.phones && { zh: '選幾支手機', at: 'quick-ask-phones' },
      !picked.attacker && { zh: '決定進攻方', at: 'quick-ask-sides' },
      !picked.first && { zh: '決定先手', at: 'quick-ask-sides' },
    ].filter((m) => m !== false);
    // 還缺答案時按鈕也要有反應：直接帶到那一題
    const goToMissing = () => {
      const question = document.getElementById(missing[0].at);
      question?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      showToast(`還沒${missing[0].zh}，就在這一題`, 'warn');
    };
    const offBoardCount = [...liveUnitsA, ...liveUnitsB].filter((u) => u.deploymentStatus !== 'board' && !u.embarkedInInstanceId).length;
    const pointsGap = summaryB ? summaryA.totalPoints - summaryB.totalPoints : 0;
    const isReadyOpponent = Boolean(opponentRoster && cfgB && getReadyRosterSize(cfgB, opponentRoster));
    const closerOpponent = isReadyOpponent && cfgB ? getClosestReadyRoster(cfgB, summaryA.totalPoints, roster.battleSize) : null;
    const canGetCloser = Boolean(
      closerOpponent && (closerOpponent.id !== opponentRoster?.id || closerOpponent.battleSize !== opponentRoster.battleSize)
    );
    const isGapBig = Math.abs(pointsGap) > summaryA.sizeRules.pointsLimit * 0.1;
    const nameA = cfgA.nameZh;
    const nameB = cfgB?.nameZh ?? '對手';
    const sameName = nameA === nameB;
    const choiceClass = (on: boolean) =>
      `min-h-[48px] px-2 rounded-xl border text-sm font-bold cursor-pointer transition ${
        on
          ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
          : 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-main)]'
      }`;
    const sidePicker = (value: 'A' | 'B' | null, onPick: (side: 'A' | 'B') => void, testId: string) => (
      <div className="grid grid-cols-2 gap-2">
        {(['A', 'B'] as const).map((side) => (
          <button
            key={side}
            type="button"
            aria-pressed={value === side}
            data-testid={`${testId}-${side}`}
            onClick={() => onPick(side)}
            className={choiceClass(value === side)}
          >
            {side === 'A' ? `我（${nameA}）` : sameName ? `對手（也是${nameB}）` : nameB === '對手' ? '對手' : `對手（${nameB}）`}
          </button>
        ))}
      </div>
    );
    const rollLine = (roll: { a: number; b: number; winner: 'A' | 'B' } | null, resultZh: string) =>
      roll && (
        <p role="status" data-testid="quick-roll-result" className="text-sm font-bold scroll-mb-40">
          🎲 我擲 {roll.a}、對手擲 {roll.b}：{roll.winner === 'A' ? '我' : '對手'}
          {resultZh}
        </p>
      );
    const cardClass = 'gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-4 space-y-2.5';
    return (
      <div className="space-y-3 max-w-lg mx-auto" data-testid="quick-start">
        <h1 className="text-xl font-black">開打前，回答幾題就好</h1>

        <label className={`${cardClass} flex items-start gap-3 space-y-0 cursor-pointer`}>
          <input
            type="checkbox"
            data-testid="quick-simplified"
            checked={simplifiedGame}
            onChange={(e) => setSimplifiedGame(e.target.checked)}
            className="mt-1 w-5 h-5 shrink-0"
          />
          <span className="text-sm">
            <b>第一次玩，先簡化</b>
            <span className="block text-xs text-[var(--text-muted)]">
              只玩移動、射擊、衝鋒、近戰和佔據點。CP、計謀、陣營與分遣隊規則、次要任務、戰鬥震懾先不玩。你選的分遣隊會留著，打到一半想加回來就用得到。
            </span>
          </span>
        </label>

        <section id="quick-ask-opponent" className={cardClass}>
          <h2 className="text-base font-black">1. 對手玩什麼？</h2>
          {opponentRoster && cfgB && summaryB ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 text-sm">
                <b>{cfgB.nameZh}</b>
                <span className="block text-xs text-[var(--text-muted)]">
                  {opponentRoster.name}・實際 {summaryB.totalPoints} 分
                </span>
              </div>
              <button
                type="button"
                data-testid="quick-change-opponent"
                onClick={() => {
                  setOpponentRoster(null);
                  setLiveUnitsB([]);
                }}
                className="min-h-[44px] px-3 text-sm underline underline-offset-4 cursor-pointer shrink-0"
              >
                換對手
              </button>
            </div>
          ) : (
            <>
              <select
                aria-label="選擇對手陣營"
                data-testid="quick-opponent-select"
                value=""
                onChange={(e) => handleLoadQuickTemplateB(e.target.value, size)}
                className="tac-input w-full min-h-[48px] px-3 text-sm font-bold"
              >
                <option value="" disabled>
                  選對手的陣營…
                </option>
                {FACTION_GROUPS.map((grp) => (
                  <optgroup key={grp.id} label={grp.nameZh}>
                    {getFactionCatalogByGroup(grp.id)
                      .filter((entry) => isFactionReady(entry.id))
                      .map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.nameZh} ({entry.nameEn})
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              <details>
                <summary className="min-h-[40px] py-2.5 text-sm font-bold cursor-pointer">
                  對手有傳軍表代碼？貼在這裡
                </summary>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={oppCodeInput}
                    onChange={(e) => {
                      setOppCodeInput(e.target.value);
                      setOppCodeError(null);
                    }}
                    placeholder="40K11E:..."
                    aria-label="對手軍表代碼輸入框"
                    className="flex-1 min-w-0 tac-input px-2.5 min-h-[44px] text-xs font-mono-hud"
                  />
                  <button
                    type="button"
                    onClick={handleImportOpponentCode}
                    disabled={!oppCodeInput.trim()}
                    className="min-h-[44px] px-3 rounded-xl gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-sm font-black disabled:opacity-40 cursor-pointer"
                  >
                    匯入代碼
                  </button>
                </div>
                {oppCodeError && <p className="pt-1 text-xs font-bold text-red-500">{oppCodeError}</p>}
              </details>
            </>
          )}
          {opponentRoster && opponentRoster.battleSize !== roster.battleSize && !isGapBig && (
            <p className="text-xs text-[var(--status-warn-text)] font-bold">
              你是 {summaryA.sizeRules.pointsLimit} 分，對手是 {summaryB?.sizeRules.pointsLimit} 分，最好先講好用一樣的規模。
            </p>
          )}
          {opponentRoster && isGapBig && (
            <p data-testid="quick-points-gap" className="text-xs text-[var(--status-warn-text)] font-bold leading-relaxed">
              {pointsGap < 0 ? '你' : '對手'}少 {Math.abs(pointsGap)} 分（{summaryA.totalPoints}：{summaryB?.totalPoints}），可以打，但會比較吃虧。
              {!canGetCloser && '想公平一點，少的那邊多加 1 隊，或讓朋友也組一隊。'}
            </p>
          )}
          {canGetCloser && closerOpponent && isGapBig && (
            <button
              type="button"
              data-testid="quick-closer-opponent"
              onClick={() => applyOpponentRoster(closerOpponent)}
              className="w-full min-h-[44px] rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)] text-sm font-bold cursor-pointer"
            >
              換成分數接近的軍隊
            </button>
          )}
          {opponentRoster && cfgB && isReadyOpponent && (
            <button
              type="button"
              data-testid="quick-friend-build"
              onClick={() => startFriendBuild(cfgB.id)}
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] px-3 text-sm font-bold cursor-pointer"
            >
              朋友想自己選？用這支手機組{cfgB.nameZh}
            </button>
          )}
          {opponentRoster && cfgB && !isReadyOpponent && (
            <>
              {summaryB && (!summaryB.isValid || summaryB.issues.some((i) => i.code === 'NO_WARLORD')) && (
                <p data-testid="quick-opponent-unfinished" className="text-xs text-[var(--status-warn-text)] font-bold leading-relaxed">
                  {cfgB.nameZh}這份還沒組好（例如缺角色或超過分數），先組完再開打比較公平。
                </p>
              )}
              <button
                type="button"
                data-testid="quick-friend-resume"
                onClick={() => startFriendBuild(cfgB.id, true)}
                className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] px-3 text-sm font-bold cursor-pointer"
              >
                繼續改{cfgB.nameZh}這份軍表
              </button>
            </>
          )}
        </section>

        <section id="quick-ask-phones" className={cardClass}>
          <h2 className="text-base font-black">2. 用幾支手機記錄？</h2>
          <div className="grid grid-cols-2 gap-2">
            {(['own-phone', 'single-phone'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={Boolean(picked.phones) && dualViewMode === m}
                data-testid={`quick-${m}`}
                onClick={() => {
                  setDualViewMode(m);
                  setPicked((v) => ({ ...v, phones: true }));
                }}
                className={choiceClass(Boolean(picked.phones) && dualViewMode === m)}
              >
                {m === 'own-phone' ? '各用自己的' : '共用這一支'}
              </button>
            ))}
          </div>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            兩支手機不會同步，血量和分數要各記一次。老手帶新手，共用一支比較省事。
          </p>
        </section>

        <section id="quick-ask-sides" className={cardClass}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-black">3. 誰進攻、誰先動？</h2>
            <button
              type="button"
              data-testid="quick-roll"
              onClick={() => {
                const atk = rollOffPair();
                const first = rollOffPair();
                setRollAttacker(atk);
                setAttacker(atk.winner);
                setRollFirstTurn(first);
                setFirstTurn(first.winner);
                setPicked((v) => ({ ...v, attacker: true, first: true }));
                // 橫放手機時底部按鈕列會蓋住第二行結果；看得到就不捲（nearest）
                requestAnimationFrame(() =>
                  [...document.querySelectorAll('#quick-ask-sides [data-testid="quick-roll-result"]')]
                    .pop()
                    ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
                );
              }}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Dices className="w-4 h-4" />
              幫我們擲骰
            </button>
          </div>
          <p className="text-xs text-[var(--text-muted)]">進攻方：決定你在地圖的哪一邊</p>
          {sidePicker(
            picked.attacker ? attacker : null,
            (side) => {
              setAttacker(side);
              setRollAttacker(null);
              setPicked((v) => ({ ...v, attacker: true }));
            },
            'quick-attacker'
          )}
          {rollLine(rollAttacker, '當進攻方')}
          <p className="text-xs text-[var(--text-muted)]">先手：誰先開始第 1 輪</p>
          {sidePicker(
            picked.first ? firstTurn : null,
            (side) => {
              setFirstTurn(side);
              setRollFirstTurn(null);
              setPicked((v) => ({ ...v, first: true }));
            },
            'quick-first'
          )}
          {rollLine(rollFirstTurn, '先手')}
          {picked.phones && isOwnPhone && (
            <p className="text-xs font-bold">只用一支手機擲骰，另一支照著選一樣的陣營。</p>
          )}
        </section>

        <details className={cardClass} data-testid="quick-map-section">
          <summary className="min-h-[44px] flex items-center justify-between gap-2 cursor-pointer">
            <h2 className="text-base font-black">4. 用哪張地圖？</h2>
            <span className="text-sm font-bold shrink-0">Layout {layout} ▾</span>
          </summary>
          <div className="grid grid-cols-3 gap-2">
            {(['A', 'B', 'C'] as const).map((lid) => (
              <button
                key={lid}
                type="button"
                aria-pressed={layout === lid}
                data-testid={`quick-layout-${lid}`}
                onClick={() => setLayout(lid)}
                className={choiceClass(layout === lid)}
              >
                Layout {lid}
              </button>
            ))}
          </div>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">比賽會指定，自己玩就用 A。</p>
          <details data-testid="quick-map">
            <summary className="min-h-[44px] py-2.5 text-sm font-bold cursor-pointer">看地圖，擺地形</summary>
            <BattlefieldLayoutSvg dispositions={[effectiveDispA, effectiveDispB]} layout={layout} />
          </details>
        </details>

        <details className={cardClass} data-testid="quick-reserves-section" open={Boolean(overflowA || overflowB) || undefined}>
          <summary className="min-h-[44px] flex items-center justify-between gap-2 cursor-pointer">
            <h2 className="text-base font-black">5. 有部隊先不上場嗎？</h2>
            <span className="text-sm font-bold shrink-0">{offBoardCount > 0 ? `${offBoardCount} 隊` : '全部上場'} ▾</span>
          </summary>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            沒有就跳過。預備隊從第 2 輪起進場，第一次玩建議全部放場上。
          </p>
          <QuickReserves
            owner="我"
            testId="quick-reserves-A"
            units={liveUnitsA}
            roster={roster}
            faction={cfgA.baseline}
            overText={overflowA?.textZh}
            onChange={(id, st) => handleDeploymentStatusChange('A', id, st)}
          />
          {liveUnitsB.length > 0 && (
            <QuickReserves
              owner="對手"
              testId="quick-reserves-B"
              units={liveUnitsB}
              roster={opponentRoster}
              faction={cfgB?.baseline}
              overText={overflowB?.textZh}
              onChange={(id, st) => handleDeploymentStatusChange('B', id, st)}
            />
          )}
        </details>

        <p className="text-xs text-[var(--text-muted)] text-center">
          任務已照雙方軍表配好。
          <button
            type="button"
            data-testid="quick-to-full"
            onClick={() => setFlow('full')}
            className="min-h-[44px] px-1 underline underline-offset-4 cursor-pointer"
          >
            想自己選任務、安排登車
          </button>
        </p>

        <div className="gd-bar guided-action-bar fixed bottom-[calc(67px+max(0.65rem,env(safe-area-inset-bottom)))] lg:bottom-0 left-0 right-0 z-30 border-t border-[var(--border-main)] bg-[var(--bg-surface)] px-4 py-2.5">
          {missing.length === 0 && (
            <p data-testid="quick-summary" className="max-w-lg mx-auto pb-1.5 text-center text-xs font-bold leading-snug">
              進攻方：{attacker === 'A' ? '我' : '對手'}・先手：{firstTurn === 'A' ? '我' : '對手'}・
              {simplifiedGame ? '簡化規則' : '完整規則'}
            </p>
          )}
          <button
            type="button"
            data-testid="quick-launch"
            onClick={missing.length > 0 ? goToMissing : handleLaunchBattle}
            className={`w-full max-w-lg mx-auto min-h-[52px] rounded-2xl gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black flex items-center justify-center gap-2 cursor-pointer ${missing.length > 0 ? 'opacity-60' : ''}`}
          >
            {missing.length > 0 ? `先${missing[0].zh}` : '開始對戰'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header + 5-Step Progress Stepper */}
      <section className="tac-card tac-card-accent dataslate-stripe dataslate-brackets p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-display font-bold uppercase tracking-wider text-[var(--faction-text)]">
              CHAPTER APPROVED 2026-27 · 11E 官方開戰流程
            </div>
            <h1 className="text-base sm:text-lg font-black text-[var(--text-main)]">
              {STEP_LABELS[step - 1].title}
            </h1>
          </div>
          <button
            type="button"
            data-testid="wizard-back-to-quick"
            onClick={() => setFlow('quick')}
            className="min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
            改用快速開始
          </button>
        </div>

        {/* 5-Step Stepper Pills */}
        <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="開戰流程步驟">
          {STEP_LABELS.map((s) => {
            const isActive = step === s.num;
            const isDone = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setStep(s.num)}
                className={`min-h-[44px] px-1.5 py-1.5 rounded-xl border text-center transition cursor-pointer relative overflow-hidden ${
                  isActive
                    ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)] font-black shadow-[0_0_12px_var(--faction-glow)]'
                    : isDone
                      ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-300 font-bold'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] font-semibold hover:border-[var(--border-strong)]'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--faction-primary)]"
                  />
                )}
                <div className="text-[11px] font-display font-bold tracking-wider leading-none">
                  {isDone ? '✓ DONE' : `0${s.num}`}
                </div>
                <div className="text-[11px] truncate mt-1">
                  <span className="sm:hidden">{s.mobileShort}</span>
                  <span className="hidden sm:inline">{s.short}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== STEP 1: ROSTERS & FORCE DISPOSITIONS ==================== */}
      {step === 1 && (() => {
        const formatFactionRosterTitle = (factionName: string, rosterName: string) =>
          rosterName.startsWith(factionName) ? rosterName : `${factionName} · ${rosterName}`;
        const battleSizeMismatch =
          Boolean(opponentRoster && cfgB && roster.battleSize !== opponentRoster.battleSize);
        const isSmallGame = roster.battleSize === 'practice-500';
        const targetOppSize = readySizeForBattle(roster.battleSize);
        const targetOppLabel = Number(targetOppSize).toLocaleString('en-US');
        const canQuickSyncOpp = Boolean(opponentRoster && cfgB);
        return (
        <div className="space-y-4">
          {battleSizeMismatch && opponentRoster && cfgB && (
            <div
              role="alert"
              className="rounded-xl border-2 border-amber-500/70 bg-amber-500/12 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs"
            >
              <div className="flex items-center gap-2 text-amber-300 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  雙方戰鬥規模不一致：我方為{' '}
                  <b className="font-mono-hud">{summaryA.sizeRules.pointsLimit} 分</b>，對手目前為{' '}
                  <b className="font-mono-hud">{summaryB?.sizeRules.pointsLimit} 分</b>。建議同步規模後再開始對戰！
                </span>
              </div>
              {canQuickSyncOpp && (
                <button
                  type="button"
                  onClick={() => handleLoadQuickTemplateB(opponentRoster.factionId, targetOppSize)}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-[var(--accent-gold)] text-[var(--bg-page)] font-black text-xs hover:brightness-110 cursor-pointer shrink-0"
                >
                  一鍵切換對手為 {targetOppLabel} 分範本
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Player A Card */}
          <div className="tac-card dataslate-stripe p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-md gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-[11px] font-black shrink-0">
                  玩家 A（我方）
                </span>
                <span className="text-sm font-black text-[var(--text-main)] break-words">
                  {formatFactionRosterTitle(cfgA.nameZh, roster.name)}
                </span>
              </div>
              {summaryA.remainingPoints < 0 ? (
                <span
                  data-testid="step1-player-a-overpoints"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-red-500/60 bg-red-500/15 text-red-400 text-xs font-mono-hud font-black shrink-0"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {summaryA.totalPoints} / {summaryA.sizeRules.pointsLimit} pts · 超分 +{Math.abs(summaryA.remainingPoints)}
                </span>
              ) : (
                <span className="text-xs font-mono-hud font-bold text-[var(--status-ok-text)] shrink-0">
                  {summaryA.totalPoints} / {summaryA.sizeRules.pointsLimit} pts
                </span>
              )}
            </div>

            <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                已選分遣隊：
                <b className="text-[var(--text-main)]">
                  {cfgA.baseline.detachments
                    .filter((d) => roster.selectedDetachmentIds.includes(d.id))
                    .map((d) => d.nameZh ?? d.nameEn)
                    .join(' + ') || '未選擇'}
                </b>
              </span>
              <span>
                · 軍表編制 <b className="text-[var(--text-main)]">{roster.units.length} 個單位</b>
              </span>
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-xs font-black text-[var(--text-main)]">
                選擇玩家 A 部隊方針 (Force Disposition)
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                11 版由已選分遣隊解鎖可用方針；雙方選定後將配對出各自專屬的主要任務。
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FORCE_DISPOSITIONS.map((d) => {
                  const unlocked = unlockedA.length === 0 || unlockedA.includes(d.id);
                  const selected = effectiveDispA === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        setDispA(d.id);
                        setRosterDisposition(d.id);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition ${
                        selected
                          ? d.activeClass
                          : unlocked
                            ? 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-main)] hover:border-[var(--border-strong)] cursor-pointer'
                            : 'border-[var(--border-main)] bg-[var(--bg-inset)]/40 text-[var(--text-muted)] opacity-45 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1.5 text-xs font-black">
                          <DispositionIcon iconKey={d.iconKey} />
                          {d.nameZh}
                        </span>
                        <span className="text-[11px] font-mono-hud opacity-80">{d.nameEn}</span>
                      </div>
                      <div className="text-[11px] opacity-80 mt-0.5">{d.shortRoleZh}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Player B Card */}
          <div className="tac-card border-l-[3px] border-l-red-500 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[11px] font-black shrink-0">
                  玩家 B（對手）
                </span>
                {opponentRoster && cfgB ? (
                  <span className="text-sm font-black text-[var(--text-main)] break-words">
                    {formatFactionRosterTitle(cfgB.nameZh, opponentRoster.name)}
                  </span>
                ) : (
                  <span className="text-sm font-bold text-[var(--text-muted)]">
                    尚未載入對手軍表
                  </span>
                )}
              </div>
              {opponentRoster && summaryB && (
                <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                  {summaryB.remainingPoints < 0 ? (
                    <span
                      data-testid="step1-player-b-overpoints"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-red-500/60 bg-red-500/15 text-red-400 text-xs font-mono-hud font-black shrink-0"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      {summaryB.totalPoints} / {summaryB.sizeRules.pointsLimit} pts · 超分 +{Math.abs(summaryB.remainingPoints)}
                    </span>
                  ) : (
                    <span className="text-xs font-mono-hud font-bold text-[var(--status-ok-text)]">
                      {summaryB.totalPoints} / {summaryB.sizeRules.pointsLimit} pts
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setOpponentRoster(null);
                      setLiveUnitsB([]);
                    }}
                    className="min-h-[44px] min-w-[44px] text-xs font-bold text-red-400 hover:underline cursor-pointer"
                  >
                    清除
                  </button>
                </div>
              )}
            </div>

            {/* Paste Opponent Roster Code */}
            <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-3 space-y-2.5">
              <div className="text-xs font-black text-[var(--text-main)] flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-[var(--faction-text)]" />
                貼上對手軍表代碼（40K11E:...）
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={oppCodeInput}
                  onChange={(e) => {
                    setOppCodeInput(e.target.value);
                    setOppCodeError(null);
                  }}
                  placeholder="貼上對手複製的 40K11E:... 代碼"
                  aria-label="對手軍表代碼輸入框"
                  className="flex-1 min-w-0 tac-input px-2.5 py-2 text-xs font-mono-hud"
                />
                <button
                  type="button"
                  onClick={handleImportOpponentCode}
                  disabled={!oppCodeInput.trim()}
                  className="min-h-[44px] px-3 py-1.5 rounded-lg gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] font-black text-xs disabled:opacity-40 cursor-pointer shrink-0 hover:brightness-110 transition"
                >
                  匯入代碼
                </button>
              </div>
              {oppCodeError && (
                <div className="text-xs font-bold text-red-400">{oppCodeError}</div>
              )}

              {/* Grouped Dropdown + 2 Load Buttons (replaces 58-button wall) */}
              <div className="pt-2.5 border-t border-[var(--border-main)] space-y-2">
                <div className="text-xs font-bold text-[var(--text-muted)]">
                  或選取陣營快速載入對手範本（29 陣營 · 零重複）：
                </div>
                <select
                  aria-label="選擇對手陣營範本"
                  data-testid="opp-template-faction-select"
                  value={oppTemplateFactionId}
                  onChange={(e) => setOppTemplateFactionId(e.target.value)}
                  className="tac-input w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm font-bold"
                >
                  {FACTION_GROUPS.map((grp) => {
                    const readyInGroup = getFactionCatalogByGroup(grp.id).filter((e) =>
                      isFactionReady(e.id)
                    );
                    if (readyInGroup.length === 0) return null;
                    return (
                      <optgroup key={grp.id} label={`${grp.nameZh} (${grp.nameEn})`}>
                        {readyInGroup.map((entry) => (
                          <option key={entry.id} value={entry.id}>
                            {entry.nameZh} ({entry.nameEn})
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="opp-load-1000-btn"
                    onClick={() =>
                      handleLoadQuickTemplateB(oppTemplateFactionId, isSmallGame ? '500' : '1000')
                    }
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--faction-primary)] text-xs font-black text-[var(--text-main)] cursor-pointer transition"
                  >
                    {isSmallGame ? '載入 500 分' : '載入 1,000 分'}
                  </button>
                  <button
                    type="button"
                    data-testid="opp-load-2000-btn"
                    onClick={() => handleLoadQuickTemplateB(oppTemplateFactionId, '2000')}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--faction-primary)] text-xs font-black text-[var(--text-main)] cursor-pointer transition"
                  >
                    載入 2,000 分
                  </button>
                </div>
              </div>
            </div>

            {/* Optional Manual Opponent Name when no roster loaded */}
            {!opponentRoster && (
              <div className="flex items-center gap-2">
                <label className="text-xs text-[var(--text-muted)] shrink-0">或手動填寫對手陣營：</label>
                <input
                  type="text"
                  value={oppManualName}
                  onChange={(e) => setOppManualName(e.target.value)}
                  className="flex-1 tac-input px-2.5 py-1.5 text-xs"
                  placeholder="例：星際戰士 / 歐克蠻人"
                />
              </div>
            )}

            {/* Player B Force Disposition */}
            <div className="space-y-2 pt-1">
              <div className="text-xs font-black text-[var(--text-main)]">
                選擇玩家 B 部隊方針 (Force Disposition)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FORCE_DISPOSITIONS.map((d) => {
                  const unlocked = unlockedB.length === 0 || unlockedB.includes(d.id);
                  const selected = effectiveDispB === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => setDispB(d.id)}
                      className={`p-2.5 rounded-xl border text-left transition ${
                        selected
                          ? d.activeClass
                          : unlocked
                            ? 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-main)] hover:border-[var(--border-strong)] cursor-pointer'
                            : 'border-[var(--border-main)] bg-[var(--bg-inset)]/40 text-[var(--text-muted)] opacity-40 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1.5 text-xs font-black">
                          <DispositionIcon iconKey={d.iconKey} />
                          {d.nameZh}
                        </span>
                        <span className="text-[11px] font-mono-hud opacity-80">{d.nameEn}</span>
                      </div>
                      <div className="text-[11px] opacity-80 mt-0.5">{d.shortRoleZh}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        </div>
        );
      })()}

      {/* ==================== STEP 2: PRIMARY MISSIONS & LAYOUT A/B/C ==================== */}
      {step === 2 && (
        <div className="space-y-4">
          {/* Pairing Banner + Asymmetric Primary Missions */}
          <div className="tac-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap text-xs font-black">
                <span className={`px-2.5 py-1 rounded-lg border ${FORCE_DISPOSITION_MAP[effectiveDispA].badgeClass}`}>
                  A：{FORCE_DISPOSITION_MAP[effectiveDispA].nameZh}
                </span>
                <span className="text-[var(--text-muted)]">VS</span>
                <span className={`px-2.5 py-1 rounded-lg border ${FORCE_DISPOSITION_MAP[effectiveDispB].badgeClass}`}>
                  B：{FORCE_DISPOSITION_MAP[effectiveDispB].nameZh}
                </span>
              </div>
              <span className="text-[11px] font-mono-hud text-[var(--text-muted)]">
                11E 主線上限 45 VP · 每輪最高 15 VP
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { label: labelA, mission: effectiveMissionA, accent: 'text-[var(--accent-gold)]' },
                { label: labelB, mission: effectiveMissionB, accent: 'text-[var(--accent-cyan)]' },
              ].map((side, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-3.5 space-y-2"
                >
                  <div className="text-[11px] font-bold text-[var(--text-muted)]">
                    {side.label} 專屬主要任務
                  </div>
                  <div className={`text-base font-black ${side.accent}`}>
                    {side.mission.nameZh}{' '}
                    <span className="text-xs font-mono-hud text-[var(--text-muted)]">
                      ({side.mission.nameEn})
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">{side.mission.summaryZh}</p>
                  <ul className="space-y-1 text-xs text-[var(--text-main)] list-disc pl-4">
                    {side.mission.scoringBulletsZh.map((b, bi) => (
                      <li key={bi}>{roundsZh(b)}</li>
                    ))}
                  </ul>
                  {side.mission.actionZh && (
                    <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-main)] px-2.5 py-1.5 text-[11px] text-[var(--accent-cyan)]">
                      {side.mission.actionZh}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Battlefield Layout A / B / C + Optional Twist */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 tac-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-black text-[var(--text-main)] flex items-center gap-1.5">
                  <MapIcon className="w-4 h-4 text-[var(--accent-gold)]" />
                  選擇戰場佈局（Layout A / B / C）
                </div>
                <button
                  type="button"
                  onClick={handleRollLayout}
                  className="min-h-[44px] px-3 py-1 rounded-lg border border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5" />
                  隨機抽配置
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['A', 'B', 'C'] as const).map((lid) => {
                  const active = layout === lid;
                  return (
                    <button
                      key={lid}
                      type="button"
                      onClick={() => setLayout(lid)}
                      className={`min-h-[44px] p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                          : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-main)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="text-xs font-black">Layout {lid}</div>
                    </button>
                  );
                })}
              </div>

              <BattlefieldLayoutSvg
                dispositions={[effectiveDispA, effectiveDispB]}
                layout={layout}
              />
              <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-[11px] space-y-1">
                <div className="font-black text-amber-300">v1.7 任務牌組 FAQ 備忘</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[var(--text-main)]">
                  {MISSION_FAQ_V1_7_NOTES.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Optional Twist Panel (Default OFF in Novice Mode) */}
            <div className="lg:col-span-4 tac-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-black text-[var(--text-main)] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  戰局異變 (Twist)
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={twistEnabled}
                    onChange={(e) => setTwistEnabled(e.target.checked)}
                    className="w-4 h-4 accent-purple-500"
                  />
                  {twistEnabled ? '已啟用' : '關閉'}
                </label>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {noviceMode
                  ? '新手模式預設關閉，讓對局聚焦核心規則；若雙方想增加變化可手動開啟。'
                  : '11 版選用規則：雙方同意後可挑選或隨機抽取 1 張異變卡改變戰場規則。'}
              </p>

              {twistEnabled && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleRollTwist}
                    className="w-full min-h-[44px] rounded-xl border border-purple-400/50 bg-purple-500/15 text-purple-300 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Dices className="w-3.5 h-3.5" />
                    隨機抽取 1 張異變卡
                  </button>
                  <div className="space-y-1.5">
                    {TWIST_CARDS_11E.map((tw) => {
                      const active = twistId === tw.id;
                      return (
                        <button
                          key={tw.id}
                          type="button"
                          onClick={() => setTwistId(tw.id)}
                          className={`w-full p-2.5 rounded-xl border text-left transition cursor-pointer ${
                            active
                              ? 'border-purple-400 bg-purple-500/20 text-[var(--text-main)]'
                              : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          <div className="text-xs font-black">
                            {tw.nameZh}{' '}
                            <span className="text-[11px] font-mono-hud opacity-75">({tw.nameEn})</span>
                          </div>
                          <div className="text-[11px] mt-0.5 leading-snug">{tw.effectZh}</div>
                        </button>
                      );
                    })}
                  </div>

                  {activeTwist?.specialEffect === 'mirror-primary' && (
                    <div className="pt-2 border-t border-[var(--border-main)] space-y-1.5">
                      <label className="text-[11px] font-bold text-purple-300 block">
                        選擇鏡像世界共用主要任務：
                      </label>
                      <select
                        value={mirroredMissionId}
                        onChange={(e) => setMirroredMissionId(e.target.value)}
                        className="w-full tac-input px-2.5 py-2 text-xs font-bold"
                      >
                        {MIRROR_PRIMARY_MISSION_IDS.map((mid) => {
                          const m = PRIMARY_MISSION_BY_ID[mid];
                          return (
                            <option key={mid} value={mid}>
                              {m.nameZh} ({m.nameEn})
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== STEP 3: ATTACKER/DEFENDER & SECONDARY MODE ==================== */}
      {step === 3 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Attacker vs Defender */}
          <div className="tac-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-[var(--text-main)]">
                決定進攻方 (Attacker) / 防守方 (Defender)
              </h2>
              <button
                type="button"
                onClick={handleRollAttacker}
                className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-[var(--accent-gold)] text-[var(--bg-page)] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Dices className="w-4 h-4" />
                一鍵擲骰拼點
              </button>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              官方 11 版規則：雙方拼 D6，<b>勝者決定誰是進攻方、誰是防守方</b>。防守方將先部署第 1 支單位，重部署技能由進攻方優先結算。
            </p>

            {rollAttacker && (
              <div className="rounded-xl border border-[var(--accent-gold)]/45 bg-[var(--accent-gold-bg)] px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                <span>
                  擲骰結果：玩家 A 擲出 <b className="font-mono-hud text-sm">{rollAttacker.a}</b> vs 玩家 B 擲出{' '}
                  <b className="font-mono-hud text-sm">{rollAttacker.b}</b>
                </span>
                <span className="font-black text-[var(--accent-gold)]">
                  {rollAttacker.winner === 'A' ? '玩家 A 勝出挑選' : '玩家 B 勝出挑選'}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setAttacker('A')}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  attacker === 'A'
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--text-main)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
                }`}
              >
                <div className="text-xs font-black text-[var(--accent-gold)]">
                  {labelA} ＝ 進攻方
                </div>
                <div className="text-[11px] mt-1">
                  {labelB} ＝ 防守方（先部署第 1 隊）
                </div>
              </button>
              <button
                type="button"
                onClick={() => setAttacker('B')}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  attacker === 'B'
                    ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--text-main)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
                }`}
              >
                <div className="text-xs font-black text-[var(--accent-cyan)]">
                  {labelB} ＝ 進攻方
                </div>
                <div className="text-[11px] mt-1">
                  {labelA} ＝ 防守方（先部署第 1 隊）
                </div>
              </button>
            </div>
          </div>

          {/* Secondary Mission Mode (Tactical vs Fixed) */}
          <div className="tac-card p-4 space-y-3">
            <h2 className="text-sm font-black text-[var(--text-main)]">
              雙方選擇次要任務模式（11E 上限 45 VP · 每輪 15 VP）
            </h2>
            <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-3 text-xs text-[var(--text-muted)] space-y-1">
              <div>
                <b className="text-[var(--accent-cyan)]">戰術任務 (Tactical)</b>：每回合指揮階段開始抽 2 張（11 版改動：未得分卡片可保留至下回合，回合結束可棄卡換 1 CP）。新手首推！
              </div>
              <div>
                <b className="text-[var(--accent-gold)]">固定任務 (Fixed)</b>：開局固定 2 張卡片貫穿整場，不可棄卡，單張最高 20 VP。
              </div>
            </div>

            {[
              { side: 'A' as const, label: labelA, mode: secondaryModeA, setMode: setSecondaryModeA },
              { side: 'B' as const, label: labelB, mode: secondaryModeB, setMode: setSecondaryModeB },
            ].map((row) => (
              <div
                key={row.side}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3"
              >
                <span className="text-xs font-black text-[var(--text-main)]">{row.label}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => row.setMode('tactical')}
                    className={`min-h-[44px] px-3 py-1 rounded-lg border text-xs font-black cursor-pointer ${
                      row.mode === 'tactical'
                        ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
                    }`}
                  >
                    戰術 Tactical（推薦）
                  </button>
                  <button
                    type="button"
                    onClick={() => row.setMode('fixed')}
                    className={`min-h-[44px] px-3 py-1 rounded-lg border text-xs font-black cursor-pointer ${
                      row.mode === 'fixed'
                        ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
                    }`}
                  >
                    固定 Fixed
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== STEP 4: BATTLE FORMATIONS & DEPLOYMENT ==================== */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="tac-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-black text-[var(--text-main)]">
                  宣告戰鬥編組（運輸載具登車 / 策略預備隊 50% 上限）
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  11 版規則：領袖附掛原則上於組軍階段決定（此處可最後確認）；請標記開局放入預備隊或搭乘載具的單位。
                </p>
              </div>
              {opponentRoster && (
                <div className="max-w-full inline-flex flex-wrap rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-1">
                  <button
                    type="button"
                    onClick={() => setFormationTab('A')}
                    className={`min-h-[44px] px-3 py-1 rounded-lg text-xs font-black cursor-pointer ${
                      formationTab === 'A'
                        ? 'bg-[var(--accent-gold)] text-[var(--bg-page)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    玩家 A（{cfgA.nameZh}）
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormationTab('B')}
                    className={`min-h-[44px] px-3 py-1 rounded-lg text-xs font-black cursor-pointer ${
                      formationTab === 'B'
                        ? 'bg-[var(--accent-cyan)] text-[var(--bg-page)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    玩家 B（{cfgB?.nameZh}）
                  </button>
                </div>
              )}
            </div>

            {/* Reserves 50% Limit Indicator */}
            <div
              data-testid="reserves-limit"
              className={`rounded-xl border px-3.5 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
                activeFormReserves.totalExceeded
                  ? 'border-red-500/60 bg-red-500/12 text-red-300'
                  : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {activeFormReserves.totalExceeded && <AlertTriangle className="w-4 h-4 text-red-400" />}
                總預備隊（含策略預備＋深打）：
                <b className="font-mono-hud text-[var(--text-main)]">
                  {activeFormReserves.totalReservesPoints} / {activeFormReserves.totalReservesCap} pts（50% 上限）
                </b>
              </span>
              {activeFormReserves.totalExceeded && (
                <span className="font-black text-red-300">至少再改 {(formationTab === 'A' ? overflowA : overflowB)?.bringBack} 隊回場上</span>
              )}
            </div>

            {/* Unit Formation Rows */}
            <div className="space-y-2">
              {activeFormUnits.map((lu) => {
                const ds = activeFormUnitMap.get(lu.unitId);
                const displayName = activeDisplayLabels.get(lu.instanceId) ?? lu.nameZh;
                const isLeader = isLeaderDatasheet(ds);
                const isSupport = isSupportCharacter(ds);
                const isTransport = getTransportCapacity(lu, ds) > 0;
                const transportLoad = isTransport
                  ? getTransportLoadState(lu, activeFormUnits, activeFormUnitMap)
                  : null;

                const attachedLeaders = !lu.attachedToInstanceId
                  ? getAttachedUnitGroup(lu, activeFormUnits).slice(1)
                  : [];
                const attachedBodyguard = lu.attachedToInstanceId
                  ? activeFormUnits.find((u) => u.instanceId === lu.attachedToInstanceId)
                  : undefined;
                const attachedBgLabel = attachedBodyguard
                  ? activeDisplayLabels.get(attachedBodyguard.instanceId) ?? attachedBodyguard.nameZh
                  : undefined;

                const eligibleBodyguards = isLeader
                  ? getEligibleBodyguardOptions(
                      lu,
                      activeFormUnits,
                      activeFormUnitMap,
                      activeDisplayLabels
                    )
                  : [];

                const transportOptions =
                  !lu.attachedToInstanceId && lu.deploymentStatus === 'board'
                    ? getTransportOptionsForUnit(
                        lu,
                        activeFormUnits,
                        activeFormUnitMap,
                        activeDisplayLabels
                      )
                    : [];

                const dsCheck = !lu.attachedToInstanceId
                  ? evaluateDeepStrikeEligibility(
                      lu,
                      activeFormUnits,
                      activeFormUnitMap,
                      activeFormFaction,
                      activeFormRoster
                    )
                  : { eligible: false };

                const deploymentButtons: Array<
                  readonly ['board' | 'strategic-reserves' | 'deep-strike', string]
                > = [
                  ['board', '場上'],
                  ['strategic-reserves', '策略預備'],
                  ...(dsCheck.eligible ? ([['deep-strike', '深打']] as const) : []),
                ];

                const syncStatusText = (() => {
                  if (!attachedBodyguard) return '';
                  if (attachedBodyguard.embarkedInInstanceId) {
                    const trLabel =
                      activeDisplayLabels.get(attachedBodyguard.embarkedInInstanceId) ?? '運輸載具';
                    return `登車：${trLabel}`;
                  }
                  if (attachedBodyguard.deploymentStatus === 'deep-strike') return '深打';
                  if (attachedBodyguard.deploymentStatus === 'strategic-reserves') return '策略預備';
                  return '場上';
                })();

                return (
                  <div
                    key={lu.instanceId}
                    data-formation-unit-id={lu.unitId}
                    className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-black text-[var(--text-main)]">{displayName}</span>
                        <span className="text-[11px] font-mono-hud text-[var(--text-muted)]">
                          ×{lu.maxModels} · {lu.points} pts
                        </span>
                        {isSupport && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-[11px] font-bold">
                            支援 Support
                          </span>
                        )}
                        {transportLoad && (
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono-hud text-[11px] font-bold ${
                              transportLoad.usedSlots >= transportLoad.capacity
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : transportLoad.usedSlots > 0
                                  ? 'bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/35'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-main)]'
                            }`}
                          >
                            <Truck className="w-3 h-3" />
                            已載 {transportLoad.usedSlots} / {transportLoad.capacity} 格
                          </span>
                        )}
                      </div>

                      {transportLoad?.summaryZh && (
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {transportLoad.summaryZh}
                        </div>
                      )}

                      {attachedLeaders.length > 0 && (
                        <div className="text-[11px] text-[var(--accent-cyan)] flex flex-wrap items-center gap-1">
                          <Link2 className="w-3 h-3 shrink-0" />
                          <span>
                            附掛領袖：
                            {attachedLeaders
                              .map((l) => activeDisplayLabels.get(l.instanceId) ?? l.nameZh)
                              .join('、')}
                            （合編共{' '}
                            {lu.maxModels +
                              attachedLeaders.reduce((sum, l) => sum + l.maxModels, 0)}{' '}
                            模）
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 max-w-full flex flex-wrap items-center gap-1.5">
                      {/* Attached Leader follows Bodyguard deployment automatically */}
                      {attachedBodyguard ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--accent-cyan)]/35 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-[11px] font-bold">
                          <Link2 className="w-3 h-3 shrink-0" />
                          隨「{attachedBgLabel}」部署（{syncStatusText}）
                        </span>
                      ) : (
                        <>
                          {/* Deployment Status Buttons (Deep Strike shown ONLY when eligible) */}
                          {deploymentButtons.map(([st, lbl]) => (
                            <button
                              key={st}
                              type="button"
                              title={st === 'deep-strike' ? dsCheck.sourceNoteZh : undefined}
                              onClick={() =>
                                handleDeploymentStatusChange(formationTab, lu.instanceId, st)
                              }
                              className={`min-h-[44px] px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                lu.deploymentStatus === st
                                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                                  : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                              }`}
                            >
                              {st === 'deep-strike' && dsCheck.sourceNoteZh ? `✨ ${lbl}` : lbl}
                            </button>
                          ))}

                          {/* Transport Embarkation: hidden if unit matches zero eligible board transports */}
                          {transportOptions.length > 0 && lu.deploymentStatus === 'board' && (
                            <select
                              value={lu.embarkedInInstanceId ?? ''}
                              onChange={(e) =>
                                handleEmbarkChange(
                                  formationTab,
                                  lu.instanceId,
                                  e.target.value || undefined
                                )
                              }
                              aria-label={`${displayName} 登車選擇`}
                              className="tac-input min-h-[44px] min-w-0 max-w-full px-2 py-1 text-[11px]"
                            >
                              <option value="">徒步部署</option>
                              {transportOptions.map((opt) => (
                                <option
                                  key={opt.transport.instanceId}
                                  value={opt.transport.instanceId}
                                  disabled={!opt.canFit}
                                >
                                  {opt.canFit
                                    ? `登車：${opt.displayName}（已載 ${opt.usedSlots} / ${opt.capacity} 格）`
                                    : `登車：${opt.displayName} — ${opt.disabledReason}`}
                                </option>
                              ))}
                            </select>
                          )}
                        </>
                      )}

                      {/* Leader Attachment: strictly filtered by 11e leaderTargets + anti-duplicate */}
                      {isLeader &&
                        (eligibleBodyguards.length > 0 ? (
                          <select
                            value={lu.attachedToInstanceId ?? ''}
                            onChange={(e) =>
                              handleLeaderAttachmentChange(
                                formationTab,
                                lu.instanceId,
                                e.target.value || undefined
                              )
                            }
                            aria-label={`${displayName} 附掛單位`}
                            className="tac-input min-h-[44px] min-w-0 max-w-full px-2 py-1 text-[11px]"
                          >
                            <option value="">獨立行動</option>
                            {eligibleBodyguards.map((opt) => (
                              <option
                                key={opt.bodyguard.instanceId}
                                value={opt.bodyguard.instanceId}
                                disabled={!opt.canAttach}
                              >
                                {opt.canAttach
                                  ? `附掛：${opt.displayName}`
                                  : `附掛：${opt.displayName}（${opt.disabledReason}）`}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="px-2 py-1 rounded-lg border border-[var(--border-main)] bg-[var(--bg-surface)] text-[11px] text-[var(--text-muted)]">
                            獨立行動（無可附掛小隊）
                          </span>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Alternating Deployment & Redeploy Checklist */}
          <div className="tac-card p-4 space-y-2.5">
            <h3 className="text-sm font-black text-[var(--text-main)]">
              輪流部署與重部署檢查清單
            </h3>
            <label className="flex items-start gap-2.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={deploymentChecked}
                onChange={(e) => setDeploymentChecked(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-emerald-500"
              />
              <div>
                <div className="font-black text-[var(--text-main)]">
                  1. 雙方輪流放置場上單位（防守方先放第 1 隊）
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  本次由 <b className="text-[var(--accent-cyan)]">{defender === 'A' ? labelA : labelB}</b> 先行部署第 1 支單位，接著雙方輪流各放 1 隊至部署完畢（放入 TITANIC 單位則跳過下一次輪替）。
                </div>
              </div>
            </label>
            <label className="flex items-start gap-2.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={redeployChecked}
                onChange={(e) => setRedeployChecked(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-emerald-500"
              />
              <div>
                <div className="font-black text-[var(--text-main)]">
                  2. 結算重部署技能 (Redeploy) — 進攻方優先
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  若雙方有重部署強化或技能，由 <b className="text-[var(--accent-gold)]">{attacker === 'A' ? labelA : labelB}</b> 優先輪流結算（重部署回策略預備隊不計入 50% 上限）。
                </div>
              </div>
            </label>
          </div>
        </div>
      )}

      {/* ==================== STEP 5: FIRST TURN, PRE-BATTLE & LAUNCH ==================== */}
      {step === 5 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* First Turn Roll-Off */}
            <div className="tac-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[var(--text-main)]">
                  決定先後手 (Determine First Turn)
                </h2>
                <button
                  type="button"
                  onClick={handleRollFirstTurn}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-[var(--accent-gold)] text-[var(--bg-page)] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Dices className="w-4 h-4" />
                  一鍵擲骰決定先手
                </button>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                官方 11 版規則：雙方拼 D6，<b>勝者必須擔任先手（First Turn）</b>，不可讓先。
              </p>

              {rollFirstTurn && (
                <div className="rounded-xl border border-[var(--accent-gold)]/45 bg-[var(--accent-gold-bg)] px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                  <span>
                    擲骰結果：玩家 A 擲出 <b className="font-mono-hud text-sm">{rollFirstTurn.a}</b> vs 玩家 B 擲出{' '}
                    <b className="font-mono-hud text-sm">{rollFirstTurn.b}</b>
                  </span>
                  <span className="font-black text-[var(--accent-gold)]">
                    {rollFirstTurn.winner === 'A' ? '玩家 A 先手' : '玩家 B 先手'}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setFirstTurn('A')}
                  className={`p-3 rounded-xl border text-center transition cursor-pointer ${
                    firstTurn === 'A'
                      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] font-black'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] font-bold'
                  }`}
                >
                  <div className="text-xs">{labelA}</div>
                  <div className="text-[11px] mt-0.5">擔任先手 (First Turn)</div>
                </button>
                <button
                  type="button"
                  onClick={() => setFirstTurn('B')}
                  className={`p-3 rounded-xl border text-center transition cursor-pointer ${
                    firstTurn === 'B'
                      ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-black'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] font-bold'
                  }`}
                >
                  <div className="text-xs">{labelB}</div>
                  <div className="text-[11px] mt-0.5">擔任先手 (First Turn)</div>
                </button>
              </div>
            </div>

            {/* Pre-Battle Rules (Scouts / Infiltrators) */}
            <div className="tac-card p-4 space-y-3">
              <h2 className="text-sm font-black text-[var(--text-main)]">
                開局前技能結算 (Scouts / Pre-battle)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                由 <b className="text-[var(--accent-gold)]">{firstTurn === 'A' ? labelA : labelB}</b>（先手）優先輪流執行 Scouts 先遣移動（須距敵軍 &gt;8"）。
              </p>

              <div className="space-y-2 text-xs">
                {[
                  { label: labelA, items: preBattleA, isFirst: firstTurn === 'A' },
                  { label: labelB, items: preBattleB, isFirst: firstTurn === 'B' },
                ]
                  .sort((x, y) => Number(y.isFirst) - Number(x.isFirst))
                  .map((group, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-[var(--text-main)]">{group.label}</span>
                        <span className="text-[11px] font-mono-hud text-[var(--accent-gold)]">
                          {group.isFirst ? '① 先結算' : '② 後結算'}
                        </span>
                      </div>
                      {group.items.length === 0 ? (
                        <div className="text-[11px] text-[var(--text-muted)]">無 Scouts／開局前技能單位</div>
                      ) : (
                        group.items.map((it, i) => (
                          <div key={i} className="text-[11px] text-[var(--text-main)]">
                            • <b>{it.nameZh}</b>：{it.tags.join('、')}
                          </div>
                        ))
                      )}
                    </div>
                  ))}
              </div>

              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={scoutsChecked}
                  onChange={(e) => setScoutsChecked(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500"
                />
                雙方已完成所有開局前移動與技能結算
              </label>
            </div>
          </div>

          {/* Device Mode Choice (When both rosters loaded) + Launch CTA */}
          <div className="tac-card tac-card-accent p-4 space-y-3">
            {opponentRoster && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-main)]">
                <div className="text-xs">
                  <div className="font-black text-[var(--text-main)] flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[var(--accent-cyan)]" />
                    選擇對戰操作模式（雙軍表已載入）
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    兩者皆可隨時查閱「對手部隊活卡」並可在實戰頁頂部改成共用一支手機。
                  </div>
                </div>
                <div className="max-w-full inline-flex flex-wrap rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-1">
                  <button
                    type="button"
                    onClick={() => setDualViewMode('own-phone')}
                    className={`min-h-[44px] px-3 py-1 rounded-lg text-xs font-black cursor-pointer ${
                      dualViewMode === 'own-phone'
                        ? 'bg-[var(--accent-gold)] text-[var(--bg-page)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    各自手機對戰（預設）
                  </button>
                  <button
                    type="button"
                    onClick={() => setDualViewMode('single-phone')}
                    className={`min-h-[44px] px-3 py-1 rounded-lg text-xs font-black cursor-pointer ${
                      dualViewMode === 'single-phone'
                        ? 'bg-[var(--accent-cyan)] text-[var(--bg-page)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    單手機雙人帶打
                  </button>
                </div>
              </div>
            )}

            <div className="text-xs text-[var(--text-muted)] space-y-0.5">
              <div>
                主線任務：<b className="text-[var(--accent-gold)]">{effectiveMissionA.nameZh}</b> vs{' '}
                <b className="text-[var(--accent-cyan)]">{effectiveMissionB.nameZh}</b> · Layout {layout}
              </div>
              <div>
                進攻方：<b>{attacker === 'A' ? labelA : labelB}</b> · 先手：
                <b className="text-[var(--accent-gold)]">{firstTurn === 'A' ? labelA : labelB}</b>
              </div>
              {opponentRoster && isOwnPhone && (
                <div className="font-bold text-[var(--text-main)]">
                  開打前先跟對手的手機核對：進攻方和先手的「陣營」要一樣。
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Step Navigation Footer */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4 | 5) : 1))}
          disabled={step === 1}
          className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-main)] disabled:opacity-35 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          上一步
        </button>

        <div className="text-xs font-mono-hud text-[var(--text-muted)]">
          步驟 {step} / 5
        </div>

        {step < 5 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s < 5 ? ((s + 1) as 1 | 2 | 3 | 4 | 5) : 5))}
            className="min-h-[42px] px-5 py-2 rounded-xl gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-xs font-black hover:brightness-110 transition inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            下一步：{(STEP_LABELS as readonly { short: string }[])[step]?.short ?? '下一步'}
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleLaunchBattle}
            className="min-h-[46px] px-6 py-2.5 rounded-xl gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-sm font-black hover:brightness-110 transition inline-flex items-center gap-2 cursor-pointer shadow-lg"
          >
            <Swords className="w-4 h-4" />
            正式進入 Round 1
          </button>
        )}
      </div>
    </div>
  );
};
