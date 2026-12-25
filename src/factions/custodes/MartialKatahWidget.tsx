import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Flame,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { KatahStanceId } from '../../types/schema.ts';
import {
  activateKatahStance,
  createInitialKatahState,
  getFavouredKatahForDetachments,
  getStancesForPhase,
  isKatahEligibleUnit,
  readyAllKatahUnits,
  reReadyKatahUnit,
} from './katah-engine.ts';

/**
 * Interactive Martial Ka'tah ArmyRuleWidget for Adeptus Custodes (11th Edition Codex).
 * - Auto-readies all eligible ADEPTUS CUSTODES units when entering My Command Phase.
 * - Filters stances dynamically by active phase & turn (Command/Movement/Shooting/Fight).
 * - Highlights Favoured Ka'tah bonuses from selected [Shield Host] detachments in gold.
 * - Tracks per-unit Readied vs Consumed state, logs activations, and supports Superhuman Focus (-1 CP) / manual re-ready.
 */
export const MartialKatahWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');

  const factionConfig = useMemo(() => getFactionConfig('adeptus-custodes'), []);
  const faction = factionConfig.baseline;
  const unitMap = useMemo(() => new Map(faction.units.map((u) => [u.id, u])), [faction.units]);

  const round = battle?.round ?? 1;
  const activeTurn = battle?.activeTurn ?? 'mine';
  const phase = battle?.phase ?? 'command';
  const lastResetKey = battle?.katah?.lastResetKey;
  const isCustodesBattle = battle?.factionId === 'adeptus-custodes';

  // Auto-ready all eligible Custodes units whenever entering My Turn Command Phase
  useEffect(() => {
    if (!isCustodesBattle) return;
    if (activeTurn !== 'mine' || phase !== 'command') return;
    const expectedKey = `R${round}-mine`;
    if (lastResetKey === expectedKey) return;

    updateBattleWithUndo((cur) => readyAllKatahUnits(cur, faction, true));
  }, [isCustodesBattle, activeTurn, phase, round, lastResetKey, updateBattleWithUndo, faction]);

  if (!battle || !isCustodesBattle) return null;

  const katah = battle.katah ?? createInitialKatahState(battle.liveUnits, faction);
  const eligibleUnits = battle.liveUnits.filter((lu) =>
    isKatahEligibleUnit(lu, unitMap.get(lu.unitId))
  );
  const readiedSet = new Set(katah.readiedUnitIds);
  const readiedCount = eligibleUnits.filter((u) => readiedSet.has(u.instanceId)).length;

  const phaseStances = getStancesForPhase(battle.phase, battle.activeTurn);
  const favouredList = getFavouredKatahForDetachments(battle.selectedDetachmentIds);
  const favouredMap = new Map(favouredList.map((f) => [f.stanceId, f]));

  const hasSuperhumanStrat =
    battle.selectedDetachmentIds.includes('cust-guardians-of-the-throne') ||
    battle.selectedDetachmentIds.includes('cust-emperors-chosen');

  const selectedUnit =
    eligibleUnits.find((u) => u.instanceId === selectedUnitId) ??
    eligibleUnits.find((u) => readiedSet.has(u.instanceId)) ??
    eligibleUnits[0];

  const selectedIsReadied = selectedUnit ? readiedSet.has(selectedUnit.instanceId) : false;

  const handleActivateStance = (stanceId: KatahStanceId) => {
    if (!selectedUnit) {
      showToast('請先點選 1 支就緒中的禁軍單位', 'warn');
      return;
    }
    const preview = activateKatahStance(battle, selectedUnit.instanceId, stanceId, faction);
    if (!preview.ok) {
      showToast(preview.error ?? '無法發動武藝型態', 'warn');
      return;
    }
    updateBattleWithUndo((cur) => {
      const res = activateKatahStance(cur, selectedUnit.instanceId, stanceId, faction);
      return res.ok ? res.nextBattle : cur;
    });
    const stanceDef = phaseStances.find((s) => s.id === stanceId);
    const fav = favouredMap.get(stanceId);
    triggerFactionFx({
      primitive: 'gold-flare',
      primary: '#F59E0B',
      secondary: '#DC2626',
      titleZh: `武藝型態：${stanceDef?.nameZh ?? stanceId}`,
      subtitleEn: "MARTIAL KA'TAH",
    });
    showToast(
      `「${selectedUnit.nameZh}」發動【${stanceDef?.nameZh ?? stanceId}】${
        fav ? '（觸發偏好武藝！）' : ''
      }`,
      'success'
    );
  };

  const handleReReady = (instanceId: string, mode: 'superhuman-focus' | 'manual') => {
    const check = reReadyKatahUnit(battle, instanceId, faction, mode);
    if (!check.ok) {
      showToast(check.error ?? '無法重設就緒狀態', 'warn');
      return;
    }
    updateBattleWithUndo((cur) => {
      const res = reReadyKatahUnit(cur, instanceId, faction, mode);
      return res.ok ? res.nextBattle : cur;
    });
    const u = eligibleUnits.find((x) => x.instanceId === instanceId);
    showToast(
      mode === 'superhuman-focus'
        ? `已發動「超人專注 (-1 CP)」→ ${u?.nameZh ?? '單位'} 重新就緒！`
        : `已手動重設「${u?.nameZh ?? '單位'}」為就緒狀態`,
      'success'
    );
  };

  const handleReadyAll = () => {
    updateBattleWithUndo((cur) => readyAllKatahUnits(cur, faction, true));
    showToast(`全軍 ${eligibleUnits.length} 支禁軍單位已重設為「就緒 (Readied)」`, 'success');
  };

  return (
    <section
      aria-label="帝皇禁軍武藝型態互動面板"
      className="tac-card tac-card-accent p-4 space-y-3.5 border-[#D4AF37]/60"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/50 text-[#D4AF37] flex items-center justify-center shrink-0">
            <Swords className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[var(--accent-gold)] leading-tight">
                武藝型態（Martial Ka&apos;tah）
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-[var(--accent-gold-bg)] border border-[var(--accent-gold)]/40 text-[var(--accent-gold)] font-mono-hud text-[11px] font-black">
                就緒 {readiedCount} / {eligibleUnits.length} 隊
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              我方指揮階段自動全軍就緒 · 選單位 → 選本階段武藝型態（消耗就緒）
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReadyAll}
          className="px-2.5 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] hover:border-[var(--accent-gold)] text-xs font-bold text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer transition"
          title="手動將所有存活禁軍單位重設為就緒狀態"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[var(--accent-gold)]" /> 全部重設就緒
        </button>
      </div>

      {/* Active Favoured Ka'tah Strip */}
      {favouredList.length > 0 && (
        <div className="rounded-xl border border-[#D4AF37]/55 bg-[#D4AF37]/10 px-3 py-2 text-xs flex flex-wrap items-center gap-2">
          <Crown className="w-4 h-4 text-[#D4AF37] shrink-0" />
          {favouredList.map((fav) => (
            <span key={fav.detachmentId} className="font-bold text-[var(--text-main)]">
              <span className="text-[var(--accent-gold)] font-black">
                {fav.detachmentNameZh} 偏好武藝：
              </span>
              {fav.bonusZh}
            </span>
          ))}
        </div>
      )}

      {/* Step 1: Custodes Unit Status Pills */}
      {eligibleUnits.length === 0 ? (
        <div className="tac-inset p-3 text-xs text-[var(--text-muted)] text-center">
          場上目前沒有具備「武藝型態 (Martial Ka&apos;tah)」能力的存活禁軍單位。
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-black inline-flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-[var(--accent-gold)] text-[var(--bg-page)] font-mono-hud text-[11px] flex items-center justify-center shrink-0">
                1
              </span>
              點選要發動或重設武藝的禁軍單位
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              {selectedUnit
                ? `已選：${selectedUnit.nameZh}（${selectedIsReadied ? '就緒' : '非就緒'}）`
                : '尚未選擇'}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {eligibleUnits.map((lu) => {
              const isReadied = readiedSet.has(lu.instanceId);
              const used = katah.usedByUnitId[lu.instanceId];
              const isSelected = selectedUnit?.instanceId === lu.instanceId;

              return (
                <button
                  key={lu.instanceId}
                  type="button"
                  onClick={() => setSelectedUnitId(lu.instanceId)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    isSelected
                      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] ring-1 ring-[var(--accent-gold)]/45'
                      : isReadied
                        ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] opacity-80'
                  }`}
                >
                  {isReadied ? (
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 opacity-70" />
                  )}
                  <span>{lu.nameZh}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono-hud font-black ${
                      isReadied
                        ? 'bg-[var(--accent-gold)] text-[var(--bg-page)]'
                        : 'bg-black/20 text-[var(--text-muted)]'
                    }`}
                  >
                    {isReadied ? '就緒' : used ? `已用 ${used.stanceNameZh}` : '非就緒'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 2: Phase-Contextual Stance Buttons */}
      <div className="space-y-2 border-t border-[var(--border-main)] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-black inline-flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-[var(--accent-cyan)] text-[var(--bg-page)] font-mono-hud text-[11px] flex items-center justify-center shrink-0">
              2
            </span>
            本階段可發動武藝型態
          </span>
          {selectedUnit && !selectedIsReadied && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={battle.myCp < 1}
                onClick={() => handleReReady(selectedUnit.instanceId, 'superhuman-focus')}
                className="px-2.5 py-1 rounded-lg border border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] font-black text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                title={
                  hasSuperhumanStrat
                    ? '消耗 1 CP 使本單位重新就緒（每戰輪每單位限 1 次）'
                    : '模擬發動超人專注計謀（-1 CP，每戰輪每單位限 1 次）'
                }
              >
                <Flame className="w-3 h-3" /> 超人專注重設 (-1 CP)
              </button>
              <button
                type="button"
                onClick={() => handleReReady(selectedUnit.instanceId, 'manual')}
                className="px-2 py-1 rounded-lg border border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" /> 手動重設就緒
              </button>
            </div>
          )}
        </div>

        {phaseStances.length === 0 ? (
          <div className="tac-inset p-3 text-xs text-[var(--text-muted)] flex items-center gap-2">
            <Shield className="w-4 h-4 text-[var(--accent-gold)] shrink-0" />
            <span>
              本階段無對應武藝型態可觸發（我方指揮：保守型態／我方移動：卡利斯圖斯／我方射擊：薩爾武斯／雙方近戰：達卡塔萊・卡普塔里斯・倫達克斯）。階段結束時可用「超人專注 (1 CP)」讓非就緒單位重新就緒。
            </span>
          </div>
        ) : (
          <div className={`grid grid-cols-1 ${phaseStances.length > 1 ? 'sm:grid-cols-3' : ''} gap-2`}>
            {phaseStances.map((st) => {
              const favoured = favouredMap.get(st.id);
              const disabled = !selectedUnit || !selectedIsReadied;
              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleActivateStance(st.id)}
                  className={`p-3 rounded-xl border text-left space-y-1.5 transition ${
                    disabled
                      ? 'border-[var(--border-main)] bg-[var(--bg-inset)] opacity-55 cursor-not-allowed'
                      : favoured
                        ? 'border-2 border-[#D4AF37] bg-[#D4AF37]/12 hover:bg-[#D4AF37]/20 ring-1 ring-[#D4AF37]/40 cursor-pointer'
                        : 'border-[var(--border-strong)] bg-[var(--bg-inset)] hover:border-[var(--accent-gold)] cursor-pointer'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div>
                      <div className="font-black text-xs sm:text-sm text-[var(--accent-gold)] flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5 shrink-0" />
                        <span>{st.nameZh}</span>
                      </div>
                      <div className="text-[10px] font-mono-hud text-[var(--text-muted)]">
                        {st.nameEn} · {st.timingZh}
                      </div>
                    </div>
                    {favoured && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#D4AF37] text-black text-[10px] font-black shrink-0">
                        ★ 偏好武藝
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[var(--text-main)] leading-snug">{st.fullEffectZh}</p>

                  {favoured && (
                    <div className="rounded-lg border border-[#D4AF37]/50 bg-black/15 px-2 py-1 text-[11px] font-bold text-[var(--accent-gold)] leading-snug">
                      ★ {favoured.detachmentNameZh}：{favoured.bonusZh}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
