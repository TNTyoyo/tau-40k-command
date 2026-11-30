import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Info,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { ProvenanceBadge } from '../../components/common/ProvenanceBadge.tsx';
import { getFactionById } from '../../core/faction-registry.ts';
import { getTargetPresetsForOpponent } from '../../data/battle-presets.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { SpottedTargetProfile } from '../../types/schema.ts';
import {
  DEFAULT_TARGET_PROFILE,
  evaluateGuidedUnitComparisons,
  evaluateObserverCandidates,
  validateSpottedTargetInput,
} from './ftgg-engine.ts';

/**
 * Dual-Layer T'au Empire FTGG Shooting Assistant:
 * - Layer 1 (Default): Clean 2-step tabletop flow (① Pick Observer -> ② Tap Guided unit to fire & auto-mark hasShot)
 * - Layer 2 (Collapsible Drawer): Enemy toughness/save inputs, expected damage math, and 11e FAQ rules details
 */
export const FtggWidget: React.FC = () => {
  const {
    battle,
    roster,
    addFtggSpot,
    removeFtggSpot,
    clearFtggState,
    updateLiveUnit,
    toggleGuidedUnit,
  } = useAppStore();

  const opponentPresets = useMemo(
    () => getTargetPresetsForOpponent(battle?.opponentFaction ?? ''),
    [battle?.opponentFaction]
  );

  const [showDetails, setShowDetails] = useState(false);
  const [showBlockedObservers, setShowBlockedObservers] = useState(false);
  const [selectedObserverId, setSelectedObserverId] = useState<string>('');
  const [activePresetId, setActivePresetId] = useState<string>(opponentPresets[0].id);
  const [enemyName, setEnemyName] = useState<string>(opponentPresets[0].defaultName);
  const [targetVisible, setTargetVisible] = useState<boolean>(true);
  const [targetProfile, setTargetProfile] = useState<SpottedTargetProfile>(
    opponentPresets[0].profile
  );
  const [activeSpotId, setActiveSpotId] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync default enemy profile when opponent faction changes
  useEffect(() => {
    const top = opponentPresets[0];
    if (!top) return;
    setActivePresetId(top.id);
    setEnemyName(top.defaultName);
    setTargetProfile({ ...top.profile });
  }, [opponentPresets]);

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

  const guidedComparisons = useMemo(() => {
    if (!battle || !activeSpot) return [];
    return evaluateGuidedUnitComparisons(battle, roster, faction, activeSpot);
  }, [battle, roster, faction, activeSpot]);

  if (!battle || battle.factionId !== 'tau') return null;

  const selectedCandidate = observerCandidates.find(
    (c) => c.unit.instanceId === selectedObserverId
  );

  const activeSpotterIds = new Set(battle.ftgg.spottedTargets.map((s) => s.observerInstanceId));
  const primaryObservers = observerCandidates.filter(
    (c) => c.eligible || activeSpotterIds.has(c.unit.instanceId)
  );
  const blockedObservers = observerCandidates.filter(
    (c) => !c.eligible && !activeSpotterIds.has(c.unit.instanceId)
  );
  const eligibleCount = observerCandidates.filter((c) => c.eligible).length;
  const activeDetIds = battle.selectedDetachmentIds;
  const montkaActive = activeDetIds.includes('tau-montka') && battle.round <= 3;
  const kauyonActive = activeDetIds.includes('tau-kauyon') && battle.round >= 3;

  const handleApplyPreset = (presetId: string) => {
    const preset = opponentPresets.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setTargetProfile({ ...preset.profile });
    setEnemyName(preset.defaultName);
    setErrorMsg(null);
  };

  // Layer 1 Quick 1-Tap Observer Activation (strictly manual click!)
  const handleQuickObserverTap = (cand: (typeof observerCandidates)[number]) => {
    if (!cand.eligible) return;
    setSelectedObserverId(cand.unit.instanceId);
    setErrorMsg(null);

    // Build a unique enemy label based on opponent's signature preset so 1-tap works smoothly
    const baseName = opponentPresets[0]?.defaultName ?? '敵方目標';
    const existingNames = new Set(
      battle.ftgg.spottedTargets.map((s) => s.enemyName.trim().toLowerCase())
    );
    let label = baseName;
    let suffix = 2;
    while (existingNames.has(label.toLowerCase())) {
      label = `${baseName} #${suffix}`;
      suffix += 1;
    }

    addFtggSpot(cand.unit.instanceId, label, cand.hasMarkerlight, {
      observerDisplayNameZh: cand.displayNameZh,
      grantsRerollOnes: cand.isStealthForwardObserver,
      isPathfinderSelfUpload: cand.isPathfinderTargetUploaded,
      targetVisible: true,
      targetProfile: { ...(opponentPresets[0]?.profile ?? DEFAULT_TARGET_PROFILE) },
    });
    setActiveSpotId('');
  };

  // Layer 2 Detailed Custom Spot Submit
  const handleConfirmCustomSpot = (e: React.FormEvent) => {
    e.preventDefault();
    const activePreset = opponentPresets.find((p) => p.id === activePresetId) ?? opponentPresets[0];
    const resolvedEnemyName = enemyName.trim() || activePreset?.defaultName || '';
    const check = validateSpottedTargetInput(
      battle,
      selectedCandidate,
      resolvedEnemyName,
      targetVisible
    );
    if (!check.ok) {
      setErrorMsg(check.error);
      return;
    }
    if (!selectedCandidate) return;

    addFtggSpot(selectedCandidate.unit.instanceId, resolvedEnemyName, selectedCandidate.hasMarkerlight, {
      observerDisplayNameZh: selectedCandidate.displayNameZh,
      grantsRerollOnes: selectedCandidate.isStealthForwardObserver,
      isPathfinderSelfUpload: selectedCandidate.isPathfinderTargetUploaded,
      targetVisible,
      targetProfile: { ...targetProfile },
    });

    setErrorMsg(null);
    setSelectedObserverId('');
    setEnemyName(activePreset?.defaultName ?? '');
    setActiveSpotId('');
  };

  // Layer 1 Step ②: Tap Guided unit -> toggles Guided & automatically marks hasShot = true
  const handleQuickGuidedFire = (unitInstanceId: string, currentlyShot: boolean) => {
    const isAlreadyGuided = battle.ftgg.guidedUnitIds.includes(unitInstanceId);
    if (!currentlyShot) {
      if (!isAlreadyGuided) toggleGuidedUnit(unitInstanceId);
      updateLiveUnit(unitInstanceId, { hasShot: true });
    } else {
      if (isAlreadyGuided) toggleGuidedUnit(unitInstanceId);
      updateLiveUnit(unitInstanceId, { hasShot: false });
    }
  };

  // Buff summary chips for the currently active spot
  const activeBuffBadges = activeSpot
    ? [
        'BS 改善 +1',
        ...(activeSpot.hasMarkerlight ? ['無視掩體'] : []),
        ...(activeSpot.grantsRerollOnes ? ['重擲命中／致傷 1'] : []),
        ...(montkaActive ? ['致命命中'] : []),
        ...(kauyonActive ? ['連擊 1'] : []),
      ]
    : [];

  return (
    <section
      aria-label="鈦帝國射擊精靈"
      className="tac-card tac-card-accent p-4 space-y-3.5 border-[var(--accent-cyan)]/50"
    >
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Crosshair className="w-5 h-5 text-[var(--accent-cyan)] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-[var(--accent-cyan)] leading-tight">
              為了上上善道（FTGG）快速射擊引導
            </h3>
            <div className="text-[11px] text-[var(--text-muted)]">
              ① 選觀測隊開標記（已合併附掛領袖＋過濾無觀測資格單位）→ ② 點被引導單位開火
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {battle.ftgg.spottedTargets.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearFtggState();
                setSelectedObserverId('');
                setActiveSpotId('');
              }}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] text-xs font-bold text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
            >
              清空標記
            </button>
          )}
        </div>
      </div>

      {/* LAYER 1 — STEP ①: Compact Observer Selector Chips (Eligible & Active only) */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-black">
            <span className="w-5 h-5 rounded-full bg-[var(--accent-gold)] text-black font-mono-hud text-[11px] flex items-center justify-center shrink-0">
              1
            </span>
            <span>點選觀測單位（優先顯示標記光）</span>
          </div>
          <span className="text-[11px] font-mono-hud text-[var(--text-muted)]">
            可用 {eligibleCount} 隊{blockedObservers.length > 0 ? ` · 已過濾 ${blockedObservers.length} 隊` : ''}
          </span>
        </div>

        {primaryObservers.length === 0 ? (
          <div className="tac-inset p-3 text-xs text-[var(--text-muted)] text-center">
            目前場上沒有可擔任觀測者的單位（可能皆已射擊、戰慄、在運輸艇內或不具 FTGG 規則）。
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {primaryObservers.map((cand) => {
              const isActiveSpotter = activeSpotterIds.has(cand.unit.instanceId);
              const isSelected = selectedObserverId === cand.unit.instanceId;
              return (
                <button
                  key={cand.unit.instanceId}
                  type="button"
                  disabled={!cand.eligible}
                  title={
                    cand.eligible
                      ? cand.isDedicatedTransport && !cand.hasMarkerlight
                        ? '運輸艇可提供 BS+1，但不具標記光（無法無視掩體）'
                        : '點一下建立標記（開標記光）'
                      : '本階段已標記過目標'
                  }
                  onClick={() => handleQuickObserverTap(cand)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-left text-xs transition inline-flex flex-wrap items-center gap-1.5 ${
                    isActiveSpotter
                      ? 'border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold cursor-default'
                      : isSelected
                        ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] font-black cursor-pointer'
                        : cand.isDedicatedTransport && !cand.hasMarkerlight
                          ? 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:border-[var(--accent-gold)] font-semibold cursor-pointer'
                          : 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-main)] hover:border-[var(--accent-gold)] font-bold cursor-pointer'
                  }`}
                >
                  {isActiveSpotter ? (
                    <Eye className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
                  ) : (
                    <Target className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0" />
                  )}
                  <span>{cand.displayNameZh}</span>
                  {cand.hasMarkerlight && cand.eligible && (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-[10px] font-bold">
                      標記光
                    </span>
                  )}
                  {cand.isDedicatedTransport && !cand.hasMarkerlight && cand.eligible && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-bold">
                      運輸艇・無標記光
                    </span>
                  )}
                  {cand.isStealthForwardObserver && cand.eligible && (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] text-[10px] font-bold">
                      重擲1
                    </span>
                  )}
                  {isActiveSpotter && (
                    <span className="text-[10px] font-black">觀測中</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Collapsible Ineligible / Filtered Observers Notice */}
        {blockedObservers.length > 0 && (
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => setShowBlockedObservers((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
            >
              <Ban className="w-3 h-3 text-red-400 shrink-0" />
              <span>已過濾 {blockedObservers.length} 支不可觀測單位（點此查看原因）</span>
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
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-main)] bg-[var(--bg-inset)] text-[11px] text-[var(--text-muted)] opacity-80"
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

      {/* Active Spotted Targets Strip */}
      {battle.ftgg.spottedTargets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {battle.ftgg.spottedTargets.map((sp) => {
            const selected = activeSpot?.id === sp.id;
            return (
              <div
                key={sp.id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs ${
                  selected
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] font-bold'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveSpotId(sp.id)}
                  className="cursor-pointer inline-flex items-center gap-1"
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>
                    {sp.observerNameZh} → {sp.enemyName}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => removeFtggSpot(sp.id)}
                  aria-label={`移除標記 ${sp.enemyName}`}
                  className="text-[var(--text-muted)] hover:text-red-400 cursor-pointer pl-0.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* LAYER 1 — STEP ②: Quick Tap Guided Firing Units (auto-marks hasShot) */}
      <div className="space-y-2 border-t border-[var(--border-main)] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
          <div className="flex items-center gap-1.5 font-black">
            <span className="w-5 h-5 rounded-full bg-[var(--accent-cyan)] text-black font-mono-hud text-[11px] flex items-center justify-center shrink-0">
              2
            </span>
            <span>點選被引導開火的單位</span>
          </div>
          {activeBuffBadges.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {activeBuffBadges.map((b) => (
                <span
                  key={b}
                  className="px-2 py-0.5 rounded-full bg-[var(--status-info-bg)] border border-[var(--status-info-border)] text-[var(--status-info-text)] text-[10px] font-black"
                >
                  {b}
                </span>
              ))}
            </div>
          )}
        </div>

        {!activeSpot ? (
          <div className="tac-inset p-3 text-xs text-[var(--text-muted)] text-center">
            請先在上方步驟 ① 點選 1 支觀測單位，即可直接點選友軍進行引導射擊。
          </div>
        ) : guidedComparisons.length === 0 ? (
          <div className="tac-inset p-3 text-xs text-[var(--text-muted)]">
            場上目前沒有具遠程武器與「為了上上善道」規則的可引導友軍單位。
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {guidedComparisons.map((item) => {
              const fired = item.unit.hasShot;
              return (
                <button
                  key={item.unit.instanceId}
                  type="button"
                  onClick={() => handleQuickGuidedFire(item.unit.instanceId, fired)}
                  className={`min-h-[42px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    fired
                      ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                      : 'border-[var(--accent-cyan)]/50 bg-[var(--bg-inset)] text-[var(--text-main)] hover:border-[var(--accent-cyan)]'
                  }`}
                >
                  {fired ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Crosshair className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
                  )}
                  <span>{item.displayNameZh}</span>
                  {item.isSelfTargetUploaded && (
                    <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px]">
                      自標自射
                    </span>
                  )}
                  <span className="text-[10px] font-mono-hud opacity-80">
                    {fired ? '已射擊 ✓' : `命中 ${item.guidedHitRatePct}%`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* LAYER 2: Collapsible Damage Calculator, Custom Target Profile & 11e Rules Details */}
      <div className="border-t border-[var(--border-main)] pt-2.5">
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className="w-full touch-btn px-3 py-2 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--border-strong)] flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer transition"
        >
          <span className="inline-flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-[var(--accent-gold)]" />
            📊 {showDetails ? '收合傷害試算與規則細節' : '展開傷害試算與規則細節（敵軍體質 / 期望傷害 / 11版條文）'}
          </span>
          {showDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showDetails && (
          <div className="mt-3 space-y-4">
            {/* Custom Target Profile + Opponent-linked Presets */}
            <form onSubmit={handleConfirmCustomSpot} className="tac-inset p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                <span className="font-black text-[var(--accent-cyan)]">
                  自訂敵軍體質與標記（已依對手「{battle.opponentFaction || '未指定'}」排序）
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {opponentPresets.map((preset, idx) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.id)}
                    className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition ${
                      activePresetId === preset.id
                        ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                    }`}
                  >
                    {idx === 0 ? '★ ' : ''}
                    {preset.labelZh}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={enemyName}
                  onChange={(e) => {
                    setEnemyName(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="輸入敵方被標定單位名稱"
                  className="sm:col-span-6 tac-input px-3 py-2 text-xs font-bold"
                />
                <div className="sm:col-span-6 grid grid-cols-4 gap-1.5 text-xs">
                  <label className="rounded-lg border border-[var(--border-main)] bg-[var(--bg-surface)] px-2 py-1 flex flex-col">
                    <span className="text-[10px] text-[var(--text-muted)]">韌性 T</span>
                    <input
                      type="number"
                      min={1}
                      max={16}
                      value={targetProfile.toughness}
                      onChange={(e) =>
                        setTargetProfile((p) => ({
                          ...p,
                          toughness: Math.max(1, Number(e.target.value) || 4),
                        }))
                      }
                      className="bg-transparent font-mono-hud font-black text-xs w-full outline-none"
                    />
                  </label>
                  <label className="rounded-lg border border-[var(--border-main)] bg-[var(--bg-surface)] px-2 py-1 flex flex-col">
                    <span className="text-[10px] text-[var(--text-muted)]">甲豁 Sv+</span>
                    <input
                      type="number"
                      min={2}
                      max={7}
                      value={targetProfile.save}
                      onChange={(e) =>
                        setTargetProfile((p) => ({
                          ...p,
                          save: Math.min(7, Math.max(2, Number(e.target.value) || 3)),
                        }))
                      }
                      className="bg-transparent font-mono-hud font-black text-xs w-full outline-none"
                    />
                  </label>
                  <label className="rounded-lg border border-[var(--border-main)] bg-[var(--bg-surface)] px-2 py-1 flex flex-col">
                    <span className="text-[10px] text-[var(--text-muted)]">絕對 Inv+</span>
                    <input
                      type="number"
                      min={2}
                      max={7}
                      placeholder="無"
                      value={targetProfile.invuln ?? ''}
                      onChange={(e) => {
                        const v = e.target.value
                          ? Math.min(6, Math.max(2, Number(e.target.value)))
                          : undefined;
                        setTargetProfile((p) => ({ ...p, invuln: v }));
                      }}
                      className="bg-transparent font-mono-hud font-black text-xs w-full outline-none"
                    />
                  </label>
                  <label className="rounded-lg border border-[var(--border-main)] bg-[var(--bg-surface)] px-2 py-1 flex flex-col">
                    <span className="text-[10px] text-[var(--text-muted)]">每模血 W</span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={targetProfile.wounds}
                      onChange={(e) =>
                        setTargetProfile((p) => ({
                          ...p,
                          wounds: Math.max(1, Number(e.target.value) || 2),
                        }))
                      }
                      className="bg-transparent font-mono-hud font-black text-xs w-full outline-none"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={targetVisible}
                      onChange={(e) => {
                        setTargetVisible(e.target.checked);
                        setErrorMsg(null);
                      }}
                      className="accent-[var(--accent-cyan)] w-4 h-4"
                    />
                    <span>目標對觀測者可見</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={targetProfile.hasCover}
                      onChange={(e) =>
                        setTargetProfile((p) => ({ ...p, hasCover: e.target.checked }))
                      }
                      className="accent-[var(--accent-gold)] w-4 h-4"
                    />
                    <span>目標有掩體（11版 -1 BS）</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    aria-label="選擇自訂標記的觀測單位"
                    value={selectedObserverId}
                    onChange={(e) => setSelectedObserverId(e.target.value)}
                    className="tac-input px-2 py-1.5 text-xs font-bold"
                  >
                    <option value="">選擇觀測單位...</option>
                    {observerCandidates
                      .filter((c) => c.eligible)
                      .map((c) => (
                        <option key={c.unit.instanceId} value={c.unit.instanceId}>
                          {c.unit.nameZh}
                        </option>
                      ))}
                  </select>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-[var(--accent-cyan)] text-black font-black text-xs cursor-pointer inline-flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> 建立自訂標記
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-500/70 bg-red-500/15 p-2 text-xs text-red-400 font-bold flex items-start gap-1.5"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </form>

            {/* Detailed Before / After Expected Damage Comparison */}
            {activeSpot && guidedComparisons.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-black text-[var(--accent-gold)]">
                  標記前後預期傷害與命中率比較（目標：{activeSpot.enemyName}）
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {guidedComparisons.map((item) => (
                    <div
                      key={item.unit.instanceId}
                      className={`rounded-xl border p-3 space-y-2 text-xs ${
                        item.unit.hasShot
                          ? 'border-[var(--border-main)] bg-[var(--bg-inset)] opacity-70'
                          : 'border-[var(--accent-cyan)]/40 bg-[var(--bg-inset)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-black text-sm">{item.unit.nameZh}</div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate">
                            {item.weaponSummary}
                          </div>
                        </div>
                        <span className="font-mono-hud font-black text-[var(--status-ok-text)] shrink-0 inline-flex items-center gap-0.5">
                          <TrendingUp className="w-3.5 h-3.5" /> +{item.damageDelta.toFixed(1)}傷
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-center font-mono-hud">
                        <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-main)] p-1.5">
                          <div className="text-[10px] text-[var(--text-muted)]">命中率</div>
                          <div className="text-[11px] font-black text-[var(--accent-cyan)]">
                            {item.unmarkedHitRatePct}% → {item.guidedHitRatePct}%
                          </div>
                        </div>
                        <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-main)] p-1.5">
                          <div className="text-[10px] text-[var(--text-muted)]">預期傷害</div>
                          <div className="text-[11px] font-black text-[var(--accent-gold)]">
                            {item.unmarkedDamage.toFixed(1)} → {item.guidedDamage.toFixed(1)}
                          </div>
                        </div>
                        <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-main)] p-1.5">
                          <div className="text-[10px] text-[var(--text-muted)]">預期擊殺</div>
                          <div className="text-[11px] font-black">
                            {item.unmarkedKills.toFixed(1)} → {item.guidedKills.toFixed(1)}模
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {item.activeBuffLabels.map((lbl) => (
                          <span
                            key={lbl}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] text-[10px] font-bold"
                          >
                            <Sparkles className="w-2.5 h-2.5" /> {lbl}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 11th Edition Rules Provenance & Pending FAQ Note (moved neatly into drawer) */}
            <div className="space-y-2">
              <div className="rounded-xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-xs text-[var(--status-warn-text)] flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>條文提醒（待官方確認）：</strong>
                  「觀測單位標記後本階段仍可射擊」目前係由第 11 版社群整理條文推論，正式賽請以官方 FAQ 裁決為準。
                </span>
              </div>
              <ProvenanceBadge
                compact
                rulesetVersion="11e"
                source="第 11 版社群整理文本"
                updatedAt="2026-11-29"
                pendingNote="觀測單位標記後仍可射擊（條文推論，待官方確認）"
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
