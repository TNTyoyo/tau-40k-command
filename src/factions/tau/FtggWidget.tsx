import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Info,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { ProvenanceBadge } from '../../components/common/ProvenanceBadge.tsx';
import { getFactionById } from '../../core/faction-registry.ts';
import { KeywordPill } from '../../core/glossary-parser.tsx';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  DEFAULT_TARGET_PROFILE,
  evaluateGuidedUnitComparisons,
  evaluateObserverCandidates,
  hasFtggArmyRule,
} from './ftgg-engine.ts';

const QUICK_ENEMY_TARGETS = [
  { id: 'infantry', label: '敵方步兵' },
  { id: 'elite', label: '敵方菁英' },
  { id: 'vehicle', label: '敵方載具' },
  { id: 'character', label: '敵方角色' },
] as const;

/**
 * Redesigned T'au Empire FTGG Shooting Assistant:
 * - Step ①: Select enemy target (quick pills + optional custom input) & click Markerlight Observer.
 *   Non-Markerlight FTGG units stay visible with "無標記光" (disabled). Buttons NEVER jump on click;
 *   clicking an observing unit cancels its spot in place. Duplicate unit names get #1 / #2 suffixes.
 * - Active Spotted Targets: compact cards showing target, source, active buff pills, and delete button.
 * - Step ②: Guided friendly firing units showing tabletop BS thresholds (BS 4+ → 3+, 無視掩體, 重擲1).
 *   Clicking a friendly unit expands its compact inline weapon card (highlighting guided BS, separating
 *   mutually exclusive firing modes) with a "✓ 標記已射擊" toggle that logs directly to 實戰事件流.
 */
export const FtggWidget: React.FC = () => {
  const {
    battle,
    roster,
    addFtggSpot,
    removeFtggSpot,
    clearFtggState,
    recordGuidedShot,
    showToast,
    activeFx,
    triggerFactionFx,
  } = useAppStore();

  const [selectedQuickTarget, setSelectedQuickTarget] = useState<string>(QUICK_ENEMY_TARGETS[0].label);
  const [customTargetInput, setCustomTargetInput] = useState<string>('');
  const [activeSpotId, setActiveSpotId] = useState<string>('');
  const [expandedGuidedUnitId, setExpandedGuidedUnitId] = useState<string>('');
  const [showBlockedObservers, setShowBlockedObservers] = useState(false);

  const faction = useMemo(
    () => getFactionById(battle?.factionId ?? roster.factionId),
    [battle?.factionId, roster.factionId]
  );

  const observerCandidates = useMemo(() => {
    if (!battle) return [];
    return evaluateObserverCandidates(battle, roster, faction);
  }, [battle, roster, faction]);

  const activeSpot = useMemo(() => {
    if (!battle || battle.ftgg.spottedTargets.length === 0) return null;
    return (
      battle.ftgg.spottedTargets.find((s) => s.id === activeSpotId) ??
      battle.ftgg.spottedTargets[battle.ftgg.spottedTargets.length - 1]
    );
  }, [battle, activeSpotId]);

  const guidedUnits = useMemo(() => {
    if (!battle || !activeSpot) return [];
    return evaluateGuidedUnitComparisons(battle, roster, faction, activeSpot);
  }, [battle, roster, faction, activeSpot]);

  if (!battle || battle.factionId !== 'tau') return null;

  const spotByObserverId = new Map(
    battle.ftgg.spottedTargets.map((s) => [s.observerInstanceId, s])
  );

  // Split candidates:
  // - Visible in Step ① grid: on-board, alive, non-embarked, non-Battle-shocked, FTGG-capable units with ranged weapons
  //   (Markerlight units clickable; non-Markerlight units visible as "無標記光" disabled!)
  // - Collapsed in "已過濾不可觀測單位": Auxiliaries (Kroot/Vespid), Fortifications, Battle-shocked, Reserves, Embarked, weaponless
  const isStructurallyBlocked = (cand: (typeof observerCandidates)[number]): boolean => {
    if (!hasFtggArmyRule(cand.datasheet)) return true;
    const lu = cand.unit;
    if (lu.deploymentStatus !== 'board' || lu.currentModels <= 0) return true;
    if (lu.embarkedInInstanceId || lu.isBattleShocked || lu.hasPerformedAction) return true;
    if (lu.isFortification || cand.datasheet?.isFortification) return true;
    if (cand.blockedReasons.some((r) => r.includes('無射擊觀測資格'))) return true;
    return false;
  };

  const step1Observers = observerCandidates.filter((c) => !isStructurallyBlocked(c));
  const blockedObservers = observerCandidates.filter((c) => isStructurallyBlocked(c));
  const markerlightReadyCount = step1Observers.filter(
    (c) => c.hasMarkerlight && c.eligible
  ).length;

  const activeDetIds = battle.selectedDetachmentIds;
  const montkaActive = activeDetIds.includes('tau-montka') && battle.round <= 3;
  const kauyonActive = activeDetIds.includes('tau-kauyon') && battle.round >= 3;

  const buildBuffPillsForSpot = (spot: (typeof battle.ftgg.spottedTargets)[number]) => [
    'BS 改善 1',
    ...(spot.hasMarkerlight ? ['無視掩體'] : []),
    ...(spot.grantsRerollOnes ? ['重擲命中/致傷 1'] : []),
    ...(montkaActive ? ['致命命中'] : []),
    ...(kauyonActive ? ['連擊 1'] : []),
  ];

  // Resolve next target label from custom input or selected quick chip
  const resolveTargetName = (): string => {
    const custom = customTargetInput.trim();
    const base = custom || selectedQuickTarget;
    const existingNames = new Set(
      battle.ftgg.spottedTargets.map((s) => s.enemyName.trim().toLowerCase())
    );
    if (!existingNames.has(base.toLowerCase())) return base;
    let suffix = 2;
    while (existingNames.has(`${base} #${suffix}`.toLowerCase())) {
      suffix += 1;
    }
    return `${base} #${suffix}`;
  };

  // Step ① Click Observer: toggle observing in place (NEVER jumps position!)
  const handleObserverClick = (cand: (typeof observerCandidates)[number]) => {
    const existingSpot = spotByObserverId.get(cand.unit.instanceId);
    if (existingSpot) {
      removeFtggSpot(existingSpot.id);
      if (activeSpotId === existingSpot.id) setActiveSpotId('');
      showToast(`已取消「${cand.displayNameZh}」的觀測標記`, 'info');
      return;
    }
    if (!cand.hasMarkerlight || !cand.eligible) return;

    const label = resolveTargetName();
    addFtggSpot(cand.unit.instanceId, label, cand.hasMarkerlight, {
      observerDisplayNameZh: cand.displayNameZh,
      grantsRerollOnes: cand.isStealthForwardObserver,
      isPathfinderSelfUpload: cand.isPathfinderTargetUploaded,
      targetVisible: true,
      targetProfile: { ...DEFAULT_TARGET_PROFILE },
    });
    setCustomTargetInput('');
    setActiveSpotId('');
    triggerFactionFx({
      primitive: 'target-lock',
      primary: '#2DD4BF',
      secondary: '#E8872A',
      titleZh: `標記光鎖定：${label}`,
      subtitleEn: 'FOR THE GREATER GOOD',
    });
    showToast(`「${cand.displayNameZh}」已標記「${label}」`, 'success');
  };

  const expandedUnit =
    guidedUnits.find((g) => g.unit.instanceId === expandedGuidedUnitId) ?? null;

  const handleToggleUnitShot = (item: (typeof guidedUnits)[number]) => {
    if (!activeSpot) return;
    const nextFired = !item.unit.hasShot;
    const buffs = [
      item.bsSummaryZh,
      ...(activeSpot.hasMarkerlight || item.isSelfTargetUploaded ? ['無視掩體'] : []),
      ...(!item.isSelfTargetUploaded && activeSpot.grantsRerollOnes ? ['重擲命中/致傷 1'] : []),
      ...(montkaActive ? ['致命命中'] : []),
      ...(kauyonActive ? ['連擊 1'] : []),
    ].join(' · ');

    recordGuidedShot(item.unit.instanceId, {
      unitDisplayName: item.displayNameZh,
      targetName: activeSpot.enemyName,
      buffSummary: buffs,
      fired: nextFired,
    });
    showToast(
      nextFired
        ? `已記錄「${item.displayNameZh}」引導射擊「${activeSpot.enemyName}」`
        : `已取消「${item.displayNameZh}」已射擊狀態`,
      nextFired ? 'success' : 'info'
    );
  };

  return (
    <section
      aria-label="鈦帝國 FTGG 射擊引導面板"
      className="tac-card tac-card-accent p-3.5 sm:p-4 space-y-3.5 border-[var(--accent-cyan)]/50"
    >
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Crosshair className="w-5 h-5 text-[var(--accent-cyan)] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-[var(--accent-cyan)] leading-tight">
              為了上上善道（FTGG）標記與引導
            </h3>
            <div className="text-[11px] text-[var(--text-muted)]">
              ① 選敵軍目標＋點標記光觀測者 → ② 點友軍檢視改後 BS 開火並標記已射擊
            </div>
          </div>
        </div>

        {battle.ftgg.spottedTargets.length > 0 && (
          <button
            type="button"
            onClick={() => {
              clearFtggState();
              setActiveSpotId('');
              setExpandedGuidedUnitId('');
            }}
            className="px-2.5 py-1.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] text-xs font-bold text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
          >
            清空本階段標記
          </button>
        )}
      </div>

      {/* ================================================================
          STEP ①: Target Selection + Stable Observer Selector
         ================================================================ */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-black">
            <span className="w-5 h-5 rounded-full bg-[var(--accent-gold)] text-[var(--bg-page)] font-mono-hud text-[11px] flex items-center justify-center shrink-0">
              ①
            </span>
            <span>選敵軍目標，點標記光單位開標記</span>
          </div>
          <span className="text-[11px] font-mono-hud text-[var(--text-muted)]">
            標記光可用 {markerlightReadyCount} 隊
            {blockedObservers.length > 0 ? ` · 已過濾 ${blockedObservers.length} 隊` : ''}
          </span>
        </div>

        {/* Inline Enemy Target Quick Pills + Compact Custom Input */}
        <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-2.5 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-[var(--text-muted)] shrink-0">
              標記目標：
            </span>
            {QUICK_ENEMY_TARGETS.map((preset) => {
              const active = !customTargetInput.trim() && selectedQuickTarget === preset.label;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setSelectedQuickTarget(preset.label);
                    setCustomTargetInput('');
                  }}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            <input
              type="text"
              value={customTargetInput}
              onChange={(e) => setCustomTargetInput(e.target.value)}
              placeholder="自訂目標名稱（選填）..."
              aria-label="自訂敵軍目標名稱"
              className="tac-input px-2.5 py-1 text-xs flex-1 min-w-[140px] max-w-[220px]"
            />
          </div>
        </div>

        {/* Stable-Order Observer Grid (NO jumping on click; non-Markerlight visible & disabled) */}
        {step1Observers.length === 0 ? (
          <div className="tac-inset p-3 text-xs text-[var(--text-muted)] text-center">
            目前場上沒有具「為了上上善道」規則且可觀測的單位。
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="觀測單位清單">
            {step1Observers.map((cand) => {
              const activeSpotForObs = spotByObserverId.get(cand.unit.instanceId);
              const isObserving = Boolean(activeSpotForObs);
              const hasShot = cand.unit.hasShot;
              const canClick = isObserving || (cand.hasMarkerlight && cand.eligible);

              return (
                <button
                  key={cand.unit.instanceId}
                  type="button"
                  disabled={!canClick}
                  title={
                    isObserving
                      ? `觀測「${activeSpotForObs?.enemyName}」中（再點一次可取消）`
                      : !cand.hasMarkerlight
                        ? '無標記光（無法賦予無視掩體），已鎖定避免誤點'
                        : hasShot
                          ? '本階段已射擊，不可再擔任觀測者'
                          : `點擊以「${cand.displayNameZh}」標記「${customTargetInput.trim() || selectedQuickTarget}」`
                  }
                  onClick={() => handleObserverClick(cand)}
                  className={`rounded-xl border text-left transition inline-flex flex-wrap items-center gap-1 ${
                    isObserving
                      ? 'min-h-[36px] px-2.5 py-1 text-xs border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-black ring-1 ring-[var(--accent-cyan)]/40 cursor-pointer'
                      : !cand.hasMarkerlight
                        ? 'min-h-[28px] px-2 py-0.5 text-[11px] border-dashed border-[var(--border-main)] bg-[var(--bg-inset)]/60 text-[var(--text-muted)] opacity-55 cursor-not-allowed'
                        : hasShot
                          ? 'min-h-[32px] px-2 py-1 text-[11px] border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] opacity-50 cursor-not-allowed'
                          : 'min-h-[36px] px-2.5 py-1 text-xs border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--accent-gold)] font-bold cursor-pointer'
                  }`}
                >
                  {isObserving ? (
                    <Eye className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
                  ) : cand.hasMarkerlight ? (
                    <Target className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0" />
                  ) : (
                    <Ban className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                  )}
                  <span>{cand.displayNameZh}</span>

                  {isObserving ? (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--accent-cyan)] text-[var(--bg-page)] text-[10px] font-black">
                      👁 觀測中
                    </span>
                  ) : !cand.hasMarkerlight ? (
                    <span className="px-1 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-main)] text-[var(--text-muted)] text-[10px] font-semibold">
                      無標記光
                    </span>
                  ) : hasShot ? (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-muted)] text-[10px] font-semibold">
                      已射擊
                    </span>
                  ) : (
                    <>
                      <span className="px-1.5 py-0.5 rounded bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-[10px] font-bold">
                        標記光
                      </span>
                      {cand.isStealthForwardObserver && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] text-[10px] font-bold">
                          重擲1
                        </span>
                      )}
                      {cand.isPathfinderTargetUploaded && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold">
                          自標自射
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Collapsible Ineligible / Filtered Observers (Auxiliaries, Reserves, Embarked, etc.) */}
        {blockedObservers.length > 0 && (
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => setShowBlockedObservers((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
            >
              <Ban className="w-3 h-3 text-red-400 shrink-0" />
              <span>已過濾不可觀測單位 ({blockedObservers.length})</span>
              {showBlockedObservers ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
            {showBlockedObservers && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {blockedObservers.map((cand) => (
                  <span
                    key={cand.unit.instanceId}
                    title={cand.blockedReasons.join('；')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-main)] bg-[var(--bg-inset)] text-[11px] text-[var(--text-muted)] opacity-80"
                  >
                    <Ban className="w-3 h-3 text-red-400 shrink-0" />
                    <span className="font-semibold">{cand.displayNameZh}</span>
                    <span className="text-[10px] text-red-400">
                      ({cand.blockedReasons[0] ?? '不可觀測'})
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ================================================================
          ACTIVE SPOTTED TARGETS STATUS CARDS
         ================================================================ */}
      {battle.ftgg.spottedTargets.length > 0 && (
        <div className="space-y-1.5 pt-1 border-t border-[var(--border-main)]">
          <div className="text-[11px] font-black text-[var(--accent-gold)]">
            本階段已標記敵軍（{battle.ftgg.spottedTargets.length}）
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {battle.ftgg.spottedTargets.map((sp) => {
              const selected = activeSpot?.id === sp.id;
              const pills = buildBuffPillsForSpot(sp);
              return (
                <div
                  key={sp.id}
                  onClick={() => setActiveSpotId(sp.id)}
                  className={`rounded-xl border p-2.5 space-y-1.5 transition cursor-pointer ${
                    selected
                      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] ring-1 ring-[var(--accent-gold)]/40'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-black text-[var(--text-main)]">
                        <Target className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0" />
                        <span className="truncate">{sp.enemyName}</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        標記來源：<span className="font-bold text-[var(--accent-cyan)]">{sp.observerNameZh}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFtggSpot(sp.id);
                        if (activeSpotId === sp.id) setActiveSpotId('');
                      }}
                      aria-label={`移除標記 ${sp.enemyName}`}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {pills.map((pill) => (
                      <span
                        key={pill}
                        className="px-2 py-0.5 rounded-full bg-[var(--status-info-bg)] border border-[var(--status-info-border)] text-[var(--status-info-text)] text-[10px] font-black"
                      >
                        {pill}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================
          STEP ②: Guided Friendly Shooting (Tabletop BS Thresholds + Inline Weapon Card)
         ================================================================ */}
      <div className="space-y-2.5 border-t border-[var(--border-main)] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
          <div className="flex items-center gap-1.5 font-black">
            <span className="w-5 h-5 rounded-full bg-[var(--accent-cyan)] text-[var(--bg-page)] font-mono-hud text-[11px] flex items-center justify-center shrink-0">
              ②
            </span>
            <span>
              選擇引導開火的友軍
              {activeSpot ? `（目標：${activeSpot.enemyName}）` : ''}
            </span>
          </div>
          {activeSpot && (
            <span className="text-[11px] text-[var(--text-muted)]">
              點單位檢視改後 BS 武器表並標記已射擊
            </span>
          )}
        </div>

        {!activeSpot ? (
          <div className="tac-inset p-3 text-xs text-[var(--text-muted)] text-center">
            請先在步驟 ① 選敵軍目標並點選 1 支「標記光」觀測單位，即可在此查看各友軍引導後的實際 BS 門檻。
          </div>
        ) : guidedUnits.length === 0 ? (
          <div className="tac-inset p-3 text-xs text-[var(--text-muted)]">
            場上目前沒有具遠程武器與「為了上上善道」規則的可引導友軍單位。
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* Inline Compact Weapon Table pinned right above unit list when a unit is clicked (zero scroll on mobile!) */}
            {expandedUnit && (
              <div
                aria-label={`${expandedUnit.displayNameZh} 引導射擊武器表`}
                className="rounded-xl border-2 border-[var(--accent-gold)]/70 bg-[var(--bg-surface)] p-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-black text-[var(--accent-gold)] flex flex-wrap items-center gap-1.5">
                      <span>{expandedUnit.displayNameZh}</span>
                      <span className="text-xs font-mono-hud text-[var(--accent-cyan)]">
                        → {activeSpot.enemyName}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {expandedUnit.activeBuffLabels.map((lbl) => (
                        <span
                          key={lbl}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] text-[10px] font-bold"
                        >
                          <Sparkles className="w-2.5 h-2.5 shrink-0" /> {lbl}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleUnitShot(expandedUnit)}
                    className={`touch-btn px-3.5 py-2 rounded-xl font-black text-xs inline-flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                      expandedUnit.unit.hasShot
                        ? 'border border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-red-400'
                        : 'bg-[var(--accent-gold)] text-[var(--bg-page)] hover:brightness-110 shadow-sm'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {expandedUnit.unit.hasShot ? '取消已射擊' : '✓ 標記已射擊'}
                  </button>
                </div>

                {/* Compact Weapon Profiles Table (Highlights Guided BS; separates exclusive modes) */}
                <div className="overflow-x-auto rounded-lg border border-[var(--border-main)]">
                  <table className="w-full text-xs">
                    <thead className="bg-[var(--bg-inset)] font-mono-hud text-[var(--text-muted)]">
                      <tr>
                        <th className="p-2 text-left">遠程武器</th>
                        <th className="p-2 text-center">射程</th>
                        <th className="p-2 text-center">A</th>
                        <th className="p-2 text-center text-[var(--accent-cyan)]">引導 BS</th>
                        <th className="p-2 text-center">S</th>
                        <th className="p-2 text-center">AP</th>
                        <th className="p-2 text-center">D</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-main)]">
                      {expandedUnit.rangedWeapons.map((entry) => {
                        const w = entry.weapon;
                        const improved = entry.guidedBs !== entry.baseBs && entry.baseBs !== '自動';
                        return (
                          <tr key={`${entry.ownerLabel ?? 'u'}-${w.id}`}>
                            <td className="p-2">
                              <div className="flex flex-wrap items-center gap-1 font-bold">
                                <span>{w.nameZh ?? w.nameEn}</span>
                                <span className="font-mono-hud text-[11px] text-[var(--accent-cyan)]">
                                  ×{entry.count}
                                </span>
                                {entry.isAltProfile && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[10px] font-bold">
                                    擇一模式
                                  </span>
                                )}
                                {entry.ownerLabel && (
                                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg-inset)] text-[var(--text-muted)] text-[10px]">
                                    {entry.ownerLabel}
                                  </span>
                                )}
                              </div>
                              {w.keywords.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {w.keywords.map((kw) => (
                                    <KeywordPill key={kw} label={kw} />
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="p-2 text-center font-mono-hud whitespace-nowrap">{w.range}</td>
                            <td className="p-2 text-center font-mono-hud font-bold text-[var(--accent-gold)]">
                              {w.attacks}
                            </td>
                            <td className="p-2 text-center font-mono-hud whitespace-nowrap">
                              {improved ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--accent-cyan-bg)] border border-[var(--accent-cyan)]/45 text-[var(--accent-cyan)] font-black">
                                  <span className="line-through opacity-60 text-[10px]">
                                    {entry.baseBs}
                                  </span>
                                  <span>{entry.guidedBs}</span>
                                </span>
                              ) : (
                                <span className="font-bold text-[var(--accent-cyan)]">{entry.guidedBs}</span>
                              )}
                            </td>
                            <td className="p-2 text-center font-mono-hud">{w.strength}</td>
                            <td className="p-2 text-center font-mono-hud text-[var(--accent-cyan)]">{w.ap}</td>
                            <td className="p-2 text-center font-mono-hud font-bold">{w.damage}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Compact Friendly Unit Chips — Tabletop Thresholds (NO %!) */}
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="可引導友軍清單">
              {guidedUnits.map((item) => {
                const fired = item.unit.hasShot;
                const isExpanded = expandedGuidedUnitId === item.unit.instanceId;
                const hasIgnoresCover = Boolean(activeSpot.hasMarkerlight || item.isSelfTargetUploaded);

                return (
                  <button
                    key={item.unit.instanceId}
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedGuidedUnitId((prev) =>
                        prev === item.unit.instanceId ? '' : item.unit.instanceId
                      )
                    }
                    className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex flex-wrap items-center gap-1.5 transition cursor-pointer ${
                      isExpanded
                        ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] ring-1 ring-[var(--accent-gold)]/45'
                        : fired
                          ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] opacity-85'
                          : 'border-[var(--accent-cyan)]/45 bg-[var(--bg-inset)] text-[var(--text-main)] hover:border-[var(--accent-cyan)]'
                    }`}
                  >
                    {fired ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Crosshair className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
                    )}
                    <span>{item.displayNameZh}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded bg-black/25 font-mono-hud text-[10px] font-black text-[var(--accent-cyan)] ${
                        activeFx?.primitive === 'target-lock' ? 'fx-bs-shimmer' : ''
                      }`}
                    >
                      {item.bsSummaryZh}
                    </span>
                    {hasIgnoresCover && (
                      <span className="px-1 py-0.5 rounded bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-[10px] font-bold">
                        無視掩體
                      </span>
                    )}
                    {item.isSelfTargetUploaded && (
                      <span className="px-1 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold">
                        自標自射
                      </span>
                    )}
                    {fired && (
                      <span className="text-[10px] font-mono-hud font-black">已射 ✓</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Compact 11e Rules Note & Provenance Strip (NO expected damage calculator!) */}
      <div className="border-t border-[var(--border-main)] pt-2.5 space-y-1.5">
        <div className="rounded-xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-[11px] text-[var(--status-warn-text)] flex items-start gap-2">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            <strong>11 版條文提醒：</strong>
            「觀測單位標記後本階段仍可射擊」目前係由第 11 版社群整理條文推論，正式賽請以官方 FAQ 裁決為準。
          </span>
        </div>
        <ProvenanceBadge
          compact
          rulesetVersion="11e"
          source="第 11 版社群整理文本"
          updatedAt="2026-11-29"
          pendingNote="觀測單位標記後仍可射擊（待官方 FAQ 確認）"
        />
      </div>
    </section>
  );
};
