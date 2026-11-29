import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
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
import { useAppStore } from '../../store/useAppStore.ts';
import type { SpottedTargetProfile } from '../../types/schema.ts';
import {
  DEFAULT_TARGET_PROFILE,
  evaluateGuidedUnitComparisons,
  evaluateObserverCandidates,
  FTGG_TARGET_PRESETS,
  validateSpottedTargetInput,
} from './ftgg-engine.ts';

/**
 * P2 Signature Feature: T'au Empire 3-Step Shooting Wizard (For the Greater Good)
 * Step 1: Manually select Observer unit (with strict Battle-shocked / hasShot / Fortification blocks)
 * Step 2: Define visible Spotted enemy target (max once per phase per enemy)
 * Step 3: List Guided units with before/after expected damage delta & hit rate %
 */
export const FtggWidget: React.FC = () => {
  const { battle, roster, addFtggSpot, removeFtggSpot, clearFtggState, updateLiveUnit } =
    useAppStore();

  // Strictly manual selection — never auto-select an observer
  const [selectedObserverId, setSelectedObserverId] = useState<string>('');
  const [activePresetId, setActivePresetId] = useState<string>(FTGG_TARGET_PRESETS[0].id);
  const [enemyName, setEnemyName] = useState<string>(FTGG_TARGET_PRESETS[0].defaultName);
  const [targetVisible, setTargetVisible] = useState<boolean>(true);
  const [targetProfile, setTargetProfile] = useState<SpottedTargetProfile>(DEFAULT_TARGET_PROFILE);
  const [activeSpotId, setActiveSpotId] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const eligibleCount = observerCandidates.filter((c) => c.eligible).length;
  const activeDetIds = battle.selectedDetachmentIds;
  const montkaActive = activeDetIds.includes('tau-montka') && battle.round <= 3;
  const kauyonActive = activeDetIds.includes('tau-kauyon') && battle.round >= 3;

  const handleApplyPreset = (presetId: string) => {
    const preset = FTGG_TARGET_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setTargetProfile({ ...preset.profile });
    setEnemyName(preset.defaultName);
    setErrorMsg(null);
  };

  const handleConfirmSpot = (e: React.FormEvent) => {
    e.preventDefault();
    const activePreset = FTGG_TARGET_PRESETS.find((p) => p.id === activePresetId);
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
      grantsRerollOnes: selectedCandidate.isStealthForwardObserver,
      isPathfinderSelfUpload: selectedCandidate.isPathfinderTargetUploaded,
      targetVisible,
      targetProfile: { ...targetProfile },
    });

    setErrorMsg(null);
    setSelectedObserverId('');
    setEnemyName('');
    setActiveSpotId('');
  };

  return (
    <section
      aria-label="鈦帝國三步驟射擊精靈"
      className="tac-card tac-card-accent p-4 space-y-4 border-[var(--accent-cyan)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-main)] pb-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2">
            <Crosshair className="w-5 h-5 text-[var(--accent-cyan)] shrink-0" />
            <h3 className="font-hud text-sm sm:text-base font-black tracking-wide text-[var(--accent-cyan)]">
              鈦帝國射擊精靈 // 為了上上善道（第 {battle.round} 回合）
            </h3>
          </div>
          <ProvenanceBadge
            compact
            rulesetVersion="11e"
            source="第 11 版社群整理文本"
            updatedAt="2026-11-29"
            pendingNote="觀測單位標記後仍可射擊（條文推論，待官方確認）"
          />
        </div>

        {battle.ftgg.spottedTargets.length > 0 && (
          <button
            type="button"
            onClick={() => {
              clearFtggState();
              setActiveSpotId('');
            }}
            className="text-xs px-2.5 py-1.5 rounded border border-[var(--border-main)] text-[var(--text-muted)] hover:text-red-400 cursor-pointer shrink-0"
          >
            清除本階段標記
          </button>
        )}
      </div>

      {/* Important Pending Confirmation Notice + Active Detachment Buffs */}
      <div className="rounded-lg border border-amber-400/50 bg-amber-500/10 p-2.5 text-xs text-amber-200 flex items-start gap-2">
        <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
        <div>
          <strong className="text-amber-300">規則狀態提醒（待官方確認）：</strong>
          「觀測單位標記後仍可射擊」目前係由 11 版條文推論，正式 FAQ 公布前請與對手確認。系統不會替你自動選擇觀測單位，請依三步驟手動操作。
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        <span className="px-2 py-0.5 rounded bg-[var(--accent-cyan-bg)] border border-[var(--accent-cyan)]/50 text-[var(--accent-cyan)] font-bold">
          引導：BS 改善 1
        </span>
        <span className="px-2 py-0.5 rounded bg-[var(--bg-inset)] border border-[var(--border-main)] text-[var(--text-main)] font-semibold">
          MARKERLIGHT：[無視掩體]
        </span>
        {montkaActive && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--accent-gold-bg)] border border-[var(--accent-gold)] text-[var(--accent-gold)] font-bold">
            <Sparkles className="w-3 h-3" /> 蒙特卡 R1–3：引導 [致命命中]
          </span>
        )}
        {kauyonActive && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--accent-gold-bg)] border border-[var(--accent-gold)] text-[var(--accent-gold)] font-bold">
            <Sparkles className="w-3 h-3" /> 考雍 R3–5：引導 [連擊 1]
          </span>
        )}
      </div>

      {/* Step 1: Manual Observer Selection */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[var(--accent-cyan)] text-black font-mono-hud font-black text-xs flex items-center justify-center shrink-0">
              1
            </span>
            <span className="text-sm font-black">
              步驟 ① 手動選擇觀測單位（可用 {eligibleCount}/{observerCandidates.length}）
            </span>
          </div>
          {selectedCandidate && (
            <span className="text-xs font-bold text-[var(--accent-gold)]">
              已選：{selectedCandidate.unit.nameZh}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {observerCandidates.map((cand) => {
            const isSelected = selectedObserverId === cand.unit.instanceId;
            return (
              <button
                key={cand.unit.instanceId}
                type="button"
                disabled={!cand.eligible}
                onClick={() => {
                  setSelectedObserverId(isSelected ? '' : cand.unit.instanceId);
                  setErrorMsg(null);
                }}
                className={`text-left rounded-lg border p-2.5 transition space-y-1 ${
                  !cand.eligible
                    ? 'border-red-500/40 bg-red-950/20 opacity-80 cursor-not-allowed'
                    : isSelected
                      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] ring-1 ring-[var(--accent-gold)] cursor-pointer'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--accent-cyan)] cursor-pointer'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-xs text-[var(--text-main)] truncate">
                    {cand.unit.nameZh}
                  </span>
                  {cand.eligible ? (
                    isSelected ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-black text-[var(--accent-gold)] shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 已選取
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-[var(--accent-cyan)] shrink-0">
                        可觀測
                      </span>
                    )
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-black text-red-400 shrink-0">
                      <Ban className="w-3.5 h-3.5" /> 禁止觀測
                    </span>
                  )}
                </div>

                {/* Special Observer Capabilities */}
                <div className="flex flex-wrap gap-1 text-[11px]">
                  {cand.hasMarkerlight && (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold">
                      ★ MARKERLIGHT [無視掩體]
                    </span>
                  )}
                  {cand.isStealthForwardObserver && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold">
                      前線觀測：引導重擲命中/致傷 1
                    </span>
                  )}
                  {cand.isPathfinderTargetUploaded && (
                    <span className="px-1.5 py-0.5 rounded bg-purple-500/15 border border-purple-400/40 text-purple-300 font-bold">
                      目標已上傳：自射 BS+1 ＋ 無視掩體
                    </span>
                  )}
                </div>

                {/* Explicit Block Reasons */}
                {!cand.eligible && (
                  <div className="text-[11px] text-red-300 font-semibold flex items-start gap-1 pt-0.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-400" />
                    <span>{cand.blockedReasons.join('；')}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Select / Configure Spotted Enemy Target */}
      <form onSubmit={handleConfirmSpot} className="space-y-2.5 border-t border-[var(--border-main)] pt-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-[var(--accent-cyan)] text-black font-mono-hud font-black text-xs flex items-center justify-center shrink-0">
            2
          </span>
          <span className="text-sm font-black">
            步驟 ② 選擇被標定目標（每敵方單位每階段限 1 次）
          </span>
        </div>

        {/* Quick Enemy Profile Presets */}
        <div className="flex flex-wrap gap-1.5">
          {FTGG_TARGET_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset.id)}
              className={`px-2 py-1 rounded border text-[11px] font-bold cursor-pointer transition ${
                activePresetId === preset.id
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                  : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
              }`}
            >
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
            placeholder="輸入敵方被標定單位名稱（例：敵方終結者小隊）"
            className="sm:col-span-6 tac-input px-3 py-2 text-xs font-bold"
          />

          <div className="sm:col-span-6 grid grid-cols-4 gap-1.5 text-xs">
            <label className="tac-inset px-2 py-1 flex flex-col">
              <span className="text-[10px] text-[var(--text-muted)]">韌性 T</span>
              <input
                type="number"
                min={1}
                max={16}
                value={targetProfile.toughness}
                onChange={(e) =>
                  setTargetProfile((p) => ({ ...p, toughness: Math.max(1, Number(e.target.value) || 4) }))
                }
                className="bg-transparent font-mono-hud font-black text-xs w-full outline-none"
              />
            </label>
            <label className="tac-inset px-2 py-1 flex flex-col">
              <span className="text-[10px] text-[var(--text-muted)]">甲豁 Sv+</span>
              <input
                type="number"
                min={2}
                max={7}
                value={targetProfile.save}
                onChange={(e) =>
                  setTargetProfile((p) => ({ ...p, save: Math.min(7, Math.max(2, Number(e.target.value) || 3)) }))
                }
                className="bg-transparent font-mono-hud font-black text-xs w-full outline-none"
              />
            </label>
            <label className="tac-inset px-2 py-1 flex flex-col">
              <span className="text-[10px] text-[var(--text-muted)]">無敵 Inv+</span>
              <input
                type="number"
                min={2}
                max={7}
                placeholder="無"
                value={targetProfile.invuln ?? ''}
                onChange={(e) => {
                  const v = e.target.value ? Math.min(6, Math.max(2, Number(e.target.value))) : undefined;
                  setTargetProfile((p) => ({ ...p, invuln: v }));
                }}
                className="bg-transparent font-mono-hud font-black text-xs w-full outline-none"
              />
            </label>
            <label className="tac-inset px-2 py-1 flex flex-col">
              <span className="text-[10px] text-[var(--text-muted)]">每模血 W</span>
              <input
                type="number"
                min={1}
                max={30}
                value={targetProfile.wounds}
                onChange={(e) =>
                  setTargetProfile((p) => ({ ...p, wounds: Math.max(1, Number(e.target.value) || 2) }))
                }
                className="bg-transparent font-mono-hud font-black text-xs w-full outline-none"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 text-xs">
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
              <span>已確認目標對觀測單位可見</span>
            </label>

            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={targetProfile.hasCover}
                onChange={(e) => setTargetProfile((p) => ({ ...p, hasCover: e.target.checked }))}
                className="accent-[var(--accent-gold)] w-4 h-4"
              />
              <span>目標有掩體（11版 -1 BS）</span>
            </label>
          </div>

          <button
            type="submit"
            className="touch-btn w-full sm:w-auto px-4 py-2 rounded bg-[var(--accent-cyan)] text-black font-black text-xs hover:brightness-110 transition cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <Eye className="w-4 h-4" /> 建立標記並計算引導收益
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/70 bg-red-500/15 p-2.5 text-xs text-red-300 font-bold flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </form>

      {/* Step 3: Active Spotted Targets + Guided Units Before/After Damage Comparison */}
      <div className="space-y-2.5 border-t border-[var(--border-main)] pt-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-[var(--accent-gold)] text-black font-mono-hud font-black text-xs flex items-center justify-center shrink-0">
            3
          </span>
          <span className="text-sm font-black">
            步驟 ③ 引導單位清單與標記前後預期傷害／命中率
          </span>
        </div>

        {battle.ftgg.spottedTargets.length === 0 ? (
          <div className="tac-inset p-3 text-xs text-[var(--text-muted)]">
            完成步驟 ① 與 ② 建立標定目標後，此處會立即列出所有可用引導單位（與探路者自標目標）在「標記前 vs 標記後」的命中率與預期傷害差值。
          </div>
        ) : (
          <div className="space-y-3">
            {/* Spotted Target Selector Pills */}
            <div className="flex flex-wrap gap-2">
              {battle.ftgg.spottedTargets.map((sp) => {
                const isActive = activeSpot?.id === sp.id;
                return (
                  <div
                    key={sp.id}
                    className={`rounded-lg border px-2.5 py-1.5 flex items-center gap-2 text-xs transition ${
                      isActive
                        ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveSpotId(sp.id)}
                      className="text-left cursor-pointer"
                    >
                      <div className="font-black text-[var(--accent-gold)] flex items-center gap-1">
                        <Target className="w-3.5 h-3.5" /> {sp.enemyName}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        觀測：{sp.observerNameZh}
                        {sp.hasMarkerlight ? ' · 無視掩體' : ''}
                        {sp.grantsRerollOnes ? ' · 重擲1' : ''}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFtggSpot(sp.id)}
                      className="p-1 rounded text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                      aria-label={`移除標記 ${sp.enemyName}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Guided Units Comparison Table/Cards */}
            {activeSpot && (
              <div className="space-y-2">
                <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-2">
                  <span>
                    目標設定：T{activeSpot.targetProfile?.toughness ?? DEFAULT_TARGET_PROFILE.toughness} / Sv
                    {activeSpot.targetProfile?.save ?? DEFAULT_TARGET_PROFILE.save}+
                    {activeSpot.targetProfile?.invuln ? ` / ${activeSpot.targetProfile.invuln}++` : ''} /{' '}
                    {activeSpot.targetProfile?.wounds ?? DEFAULT_TARGET_PROFILE.wounds}W
                    {(activeSpot.targetProfile?.hasCover ?? DEFAULT_TARGET_PROFILE.hasCover) ? '（有掩體）' : '（無掩體）'}
                  </span>
                </div>

                {guidedComparisons.length === 0 ? (
                  <div className="tac-inset p-3 text-xs text-[var(--text-muted)]">
                    場上目前沒有具遠程武器與「為了上上善道」規則的可引導友軍單位。
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {guidedComparisons.map((item) => (
                      <div
                        key={item.unit.instanceId}
                        className={`rounded-lg border p-3 space-y-2 ${
                          item.unit.hasShot
                            ? 'border-[var(--border-main)] bg-[var(--bg-inset)] opacity-65'
                            : 'border-[var(--accent-cyan)]/40 bg-[var(--bg-inset)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-black text-xs text-[var(--text-main)] flex flex-wrap items-center gap-1.5">
                              <span>{item.unit.nameZh}</span>
                              {item.isSelfTargetUploaded && (
                                <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/50 text-purple-300 text-[10px] font-black">
                                  探路者・目標已上傳
                                </span>
                              )}
                              {item.unit.hasShot && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 text-[10px]">
                                  本階段已射擊
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                              {item.weaponSummary}
                            </div>
                          </div>

                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-mono-hud font-black text-xs shrink-0">
                            <TrendingUp className="w-3.5 h-3.5" />
                            +{item.damageDelta} 傷
                            {item.damageGainPct > 0 ? ` (+${item.damageGainPct}%)` : ''}
                          </span>
                        </div>

                        {/* Hit rate & Expected Damage Before vs After */}
                        <div className="grid grid-cols-2 gap-2 text-xs font-mono-hud">
                          <div className="rounded bg-[var(--bg-surface)] border border-[var(--border-main)] p-2">
                            <div className="text-[10px] text-[var(--text-muted)]">命中率（前 → 後）</div>
                            <div className="font-black mt-0.5">
                              <span className="text-[var(--text-muted)]">{item.unmarkedHitRatePct}%</span>
                              <span className="mx-1 text-[var(--accent-cyan)]">→</span>
                              <span className="text-[var(--accent-cyan)]">{item.guidedHitRatePct}%</span>
                            </div>
                          </div>
                          <div className="rounded bg-[var(--bg-surface)] border border-[var(--border-main)] p-2">
                            <div className="text-[10px] text-[var(--text-muted)]">預期傷害（前 → 後）</div>
                            <div className="font-black mt-0.5">
                              <span className="text-[var(--text-muted)]">{item.unmarkedDamage}</span>
                              <span className="mx-1 text-[var(--accent-gold)]">→</span>
                              <span className="text-[var(--accent-gold)]">{item.guidedDamage} 傷</span>
                            </div>
                          </div>
                        </div>

                        {/* Buff Pills + Manual Shot Toggle */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <div className="flex flex-wrap gap-1">
                            {item.activeBuffLabels.map((lbl) => (
                              <span
                                key={lbl}
                                className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-main)] text-[10px] font-bold text-[var(--accent-cyan)]"
                              >
                                {lbl}
                              </span>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              updateLiveUnit(item.unit.instanceId, { hasShot: !item.unit.hasShot })
                            }
                            className={`px-2 py-1 rounded border text-[11px] font-bold cursor-pointer ${
                              item.unit.hasShot
                                ? 'border-[var(--border-main)] text-[var(--text-muted)]'
                                : 'border-[var(--accent-gold)]/70 bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                            }`}
                          >
                            {item.unit.hasShot ? '取消已射擊' : '標記已射擊'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
