import React, { useState } from 'react';
import { Check, Dices, Flame, Minus, Plus, Skull, Sparkles } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import type { KhorneBlessingId } from '../../types/schema.ts';
import {
  KHORNE_BLESSINGS,
  KHORNE_BLESSING_MAP,
  MAX_ACTIVE_BLESSINGS,
  activateBlessingOfKhorne,
  adjustBloodshedPoints,
  createInitialBlessingsOfKhorneState,
  findTripleSixIndices,
  getAvailableBlessingIds,
  getBlessingsDiceCount,
  rollBlessingsOfKhorne,
  triggerAngronRebornInBlood,
} from './blessings-engine.ts';

/**
 * Interactive 11th Edition World Eaters Battle HUD Widget:
 * - Tracks 11E Icon of Khorne Bloodshed Points (+1 per enemy unit destroyed by an Icon unit).
 * - 1-click "🎲 擲 8D6（＋流血點）恐虐賜福" roll that auto-computes legal Blessings from unused dice.
 * - Supports both auto-matched digital dice and physical tabletop manual toggle.
 * - Activates up to 2 Blessings (displayed in an active banner all battle round) and auto-resets
 *   on the next Battle Round while preserving newly earned Bloodshed points.
 */
export const BlessingsOfKhorneWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();
  const [manualTabletopMode, setManualTabletopMode] = useState(false);

  if (!battle || battle.factionId !== 'world-eaters') return null;

  const state = battle.blessingsOfKhorne ?? createInitialBlessingsOfKhorneState(battle.round);
  const diceCount = getBlessingsDiceCount(battle);
  const availableIds = getAvailableBlessingIds(state);
  const usedSet = new Set(state.usedDiceIndices);
  const hasDestroyedAngron = battle.liveUnits.some(
    (u) => u.unitId === 'we-angron' && u.deploymentStatus === 'destroyed'
  );
  const canTriggerAngronReborn =
    hasDestroyedAngron &&
    !state.angronRebornTriggered &&
    state.activeBlessings.length === 0 &&
    (manualTabletopMode ||
      state.rolledDice.length === 0 ||
      findTripleSixIndices(state.rolledDice, state.usedDiceIndices) !== null);

  const handleBloodshedDelta = (delta: number) => {
    updateBattleWithUndo((cur) => adjustBloodshedPoints(cur, delta));
    if (delta > 0) {
      showToast(`🩸 流血點數 +1！下輪恐虐賜福將多擲 +1 顆 D6`, 'success');
    }
  };

  const handleRoll = () => {
    let summary = '';
    updateBattleWithUndo((cur) => {
      const res = rollBlessingsOfKhorne(cur);
      summary = `🎲 擲出 ${res.rolledDice.length}D6：[${res.rolledDice.join(', ')}]`;
      return res.nextBattle;
    });
    setManualTabletopMode(false);
    triggerFactionFx({
      primitive: 'impact-shake',
      primary: '#DC2626',
      secondary: '#F59E0B',
      titleZh: '恐虐賜福擲骰',
      subtitleEn: 'BLESSINGS OF KHORNE',
    });
    showToast(summary || '🎲 已擲出本戰輪恐虐賜福！', 'success');
  };

  const handleActivate = (blessingId: KhorneBlessingId) => {
    const useManual = manualTabletopMode || state.rolledDice.length === 0;
    let errMsg = '';
    updateBattleWithUndo((cur) => {
      const res = activateBlessingOfKhorne(cur, blessingId, useManual);
      if (!res.ok) {
        errMsg = res.reason ?? '無法啟動此賜福';
        return cur;
      }
      return res.nextBattle;
    });
    if (errMsg) {
      showToast(errMsg, 'error');
    } else {
      const def = KHORNE_BLESSING_MAP[blessingId];
      triggerFactionFx({
        primitive: 'impact-shake',
        primary: '#DC2626',
        secondary: '#F59E0B',
        titleZh: `恐虐賜福：${def.nameZh}`,
        subtitleEn: 'BLESSINGS OF KHORNE',
      });
      showToast(`🔥 已啟動恐虐賜福：【${def.nameZh}】！`, 'success');
    }
  };

  const handleAngronReborn = () => {
    const useManual = manualTabletopMode || state.rolledDice.length === 0;
    let errMsg = '';
    updateBattleWithUndo((cur) => {
      const res = triggerAngronRebornInBlood(cur, useManual);
      if (!res.ok) {
        errMsg = res.reason ?? '無法發動血中重生';
        return cur;
      }
      return res.nextBattle;
    });
    if (errMsg) {
      showToast(errMsg, 'error');
    } else {
      triggerFactionFx({
        primitive: 'impact-shake',
        primary: '#DC2626',
        secondary: '#F59E0B',
        titleZh: '安格朗・血中重生',
        subtitleEn: 'REBORN IN BLOOD',
      });
      showToast('🩸 血中重生發動！安格朗以 8W 返回深打預備！', 'success');
    }
  };

  return (
    <section
      aria-label="吞世者恐虐賜福互動面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#DC2626] bg-gradient-to-br from-[#DC2626]/15 via-transparent to-[#D97706]/10 ring-2 ring-[#DC2626]/20"
    >
      {/* Header + Bloodshed Counter */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#DC2626] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Skull className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#FCA5A5] leading-tight">
                恐虐賜福 (Blessings of Khorne · R{battle.round})
              </h3>
              <span
                data-testid="we-active-blessings-count"
                className="px-2 py-0.5 rounded-full bg-[#DC2626]/25 border border-[#DC2626]/60 text-[#FEE2E2] font-mono-hud text-[11px] font-black"
              >
                已啟動 {state.activeBlessings.length} / {MAX_ACTIVE_BLESSINGS}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              11 版恐虐聖像：每次帶聖像單位殲滅敵軍 <b>+1 流血點</b>（下輪多擲 +1D6，擲完歸零）；每戰輪可啟動最多 <b>2 項賜福</b>（新戰輪自動重置）。
            </p>
          </div>
        </div>

        {/* Bloodshed Points Stepper */}
        <div className="flex items-center gap-1.5 rounded-xl border border-[#D97706]/55 bg-[#D97706]/14 px-2.5 py-1.5 shrink-0">
          <span className="text-[11px] font-black text-[#FDE68A]">流血點數</span>
          <button
            type="button"
            data-testid="we-bloodshed-minus"
            onClick={() => handleBloodshedDelta(-1)}
            disabled={state.bloodshedPoints <= 0}
            aria-label="減少流血點數"
            className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center text-xs disabled:opacity-40 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span
            data-testid="we-bloodshed-count"
            className="min-w-[1.5rem] text-center font-mono-hud text-sm font-black text-[#FEF08A]"
          >
            {state.bloodshedPoints}
          </span>
          <button
            type="button"
            data-testid="we-bloodshed-plus"
            onClick={() => handleBloodshedDelta(1)}
            aria-label="增加流血點數"
            className="w-6 h-6 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white flex items-center justify-center text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Roll Action Bar + Mode Switch */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="we-roll-blessings-btn"
          onClick={handleRoll}
          className="px-3.5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition"
        >
          <Dices className="w-4 h-4" />
          🎲 擲 {diceCount.totalDice}D6
          {diceCount.bloodshedBonus > 0 ? `（含流血點 +${diceCount.bloodshedBonus}）` : '（＋流血點）'}
          恐虐賜福
        </button>

        <button
          type="button"
          data-testid="we-manual-mode-toggle"
          onClick={() => setManualTabletopMode((v) => !v)}
          className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer transition ${
            manualTabletopMode
              ? 'border-[#D97706] bg-[#D97706]/20 text-[#FDE68A]'
              : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          {manualTabletopMode ? '✓ 實體骰手動勾選模式' : '改用實體骰手動勾選'}
        </button>

        {diceCount.lordOfSkullsBonus > 0 && (
          <span className="px-2 py-0.5 rounded-lg bg-[#D97706]/18 border border-[#D97706]/45 text-[#FDE68A] text-[11px] font-bold">
            ✦ 恐虐血顱領主在場：額外 +1 D6！
          </span>
        )}
      </div>

      {/* Rolled Dice Tray */}
      {state.rolledDice.length > 0 && (
        <div
          data-testid="we-rolled-dice-tray"
          className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-2.5 space-y-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--text-muted)]">
            <span className="font-bold text-[var(--text-main)] inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
              本戰輪賜福骰面（共 {state.rolledDice.length} 顆，剩餘{' '}
              {state.rolledDice.length - state.usedDiceIndices.length} 顆可用）：
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {state.rolledDice.map((val, idx) => {
              const isUsed = usedSet.has(idx);
              const isHigh = val >= 5;
              return (
                <span
                  key={`${idx}-${val}`}
                  data-testid={`we-die-${idx}`}
                  className={`w-8 h-8 rounded-lg border-2 font-mono-hud text-sm font-black flex items-center justify-center transition ${
                    isUsed
                      ? 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)] opacity-35 line-through'
                      : isHigh
                        ? 'border-[#D97706] bg-[#D97706]/25 text-[#FEF08A]'
                        : 'border-[#DC2626]/70 bg-[#DC2626]/20 text-[#FEE2E2]'
                  }`}
                >
                  {val}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Blessings Banner */}
      {state.activeBlessings.length > 0 && (
        <div
          data-testid="we-active-blessings-banner"
          className="rounded-xl border-2 border-[#D97706]/70 bg-gradient-to-r from-[#DC2626]/22 to-[#D97706]/20 px-3 py-2 space-y-1"
        >
          <div className="text-[11px] font-black text-[#FDE68A] inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
            本戰輪生效中的恐虐賜福（全軍共享至戰輪結束）：
          </div>
          <div className="flex flex-wrap gap-1.5">
            {state.activeBlessings.map((bid) => {
              const def = KHORNE_BLESSING_MAP[bid];
              return (
                <span
                  key={bid}
                  data-testid={`we-active-chip-${bid}`}
                  className="px-2.5 py-1 rounded-lg bg-[#DC2626] text-white text-xs font-black inline-flex items-center gap-1 shadow-sm"
                >
                  <Check className="w-3.5 h-3.5" />
                  {def.nameZh}：{def.effectZh}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Angron Reborn in Blood Banner (when Angron is destroyed) */}
      {hasDestroyedAngron && (
        <div className="rounded-xl border border-[#DC2626]/65 bg-[#DC2626]/15 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#FEE2E2]">
            <b>🩸 安格朗已陣亡 — 血中重生 (Reborn in Blood)</b>：消耗 <b>Triple 6</b>（放棄本輪賜福），安格朗立刻以 8W 返回深打預備！
          </div>
          <button
            type="button"
            data-testid="we-angron-reborn-btn"
            disabled={!canTriggerAngronReborn}
            onClick={handleAngronReborn}
            className="px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-40 text-white text-[11px] font-black cursor-pointer"
          >
            {state.angronRebornTriggered ? '✓ 已發動血中重生' : '發動 Triple 6 復活'}
          </button>
        </div>
      )}

      {/* 6 Official 11E Blessings Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {KHORNE_BLESSINGS.map((blessing) => {
          const isActive = state.activeBlessings.includes(blessing.id);
          const isManualOpen =
            (manualTabletopMode || state.rolledDice.length === 0) &&
            !isActive &&
            !state.angronRebornTriggered &&
            state.activeBlessings.length < MAX_ACTIVE_BLESSINGS;
          const isDiceLegal = availableIds.includes(blessing.id);
          const canClick = !isActive && (isManualOpen || isDiceLegal);

          return (
            <button
              key={blessing.id}
              type="button"
              data-testid={`we-blessing-card-${blessing.id}`}
              disabled={!canClick}
              onClick={() => handleActivate(blessing.id)}
              className={`text-left p-2.5 rounded-xl border transition flex flex-col justify-between gap-1 ${
                isActive
                  ? 'border-[#D97706] bg-[#DC2626]/25 ring-2 ring-[#D97706]/40 cursor-default'
                  : canClick
                    ? 'border-[#DC2626]/60 bg-[var(--bg-surface)] hover:border-[#D97706] hover:bg-[#DC2626]/12 cursor-pointer'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)] opacity-55 cursor-not-allowed'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <div>
                  <div className="text-xs font-black text-[var(--text-main)] leading-snug">
                    {blessing.nameZh}{' '}
                    <span className="text-[10px] font-normal text-[var(--text-muted)]">
                      {blessing.nameEn}
                    </span>
                  </div>
                  <div className="text-[10px] font-bold text-[#F59E0B] mt-0.5">
                    需求：{blessing.requirementZh}
                  </div>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 ${
                    isActive
                      ? 'bg-[#D97706] text-slate-950'
                      : isDiceLegal
                        ? 'bg-[#16A34A]/25 text-[#86EFAC] border border-[#16A34A]/50'
                        : isManualOpen
                          ? 'bg-[#DC2626]/20 text-[#FCA5A5]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {isActive
                    ? '✓ 已啟動'
                    : isDiceLegal
                      ? '可啟動'
                      : isManualOpen
                        ? '手動點選'
                        : '骰面不足'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                {blessing.effectZh}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
};
