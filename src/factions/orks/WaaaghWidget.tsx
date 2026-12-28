import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Flame,
  RefreshCw,
  Shield,
  Swords,
  Zap,
} from 'lucide-react';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  callWaaaghWarCry,
  createInitialWaaaghState,
  hasDaBossWarlord,
  resetWaaaghState,
} from './waaagh-engine.ts';

/**
 * Interactive 11th Edition Orks Waaagh! (War Cry) ArmyRuleWidget for Battle HUD.
 * - One-click 「宣告 Waaagh! (War Cry)」 with 2-step confirmation guard against accidental taps.
 * - Tracks unused / active (Riled Up, remaining turns) / expended state and calling round/turn.
 * - Highlights active Riled Up buffs (5+ InSv, ranged [ASSAULT], Advance & Charge) + always-on re-roll Advance & Da Boss +1 CP reminder.
 */
export const WaaaghWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();
  const [confirmingCall, setConfirmingCall] = useState(false);

  const factionConfig = useMemo(() => getFactionConfig('orks'), []);
  const faction = factionConfig.baseline;

  if (!battle || battle.factionId !== 'orks') return null;

  const waaagh = battle.waaagh ?? createInitialWaaaghState();
  const daBossActive = hasDaBossWarlord(battle, faction);
  const isCommandPhase = battle.phase === 'command';
  const calledTurnLabel = waaagh.calledTurn === 'mine' ? '我方回合' : '對手回合';

  const handleConfirmCall = () => {
    const res = callWaaaghWarCry(battle);
    if (!res.ok) {
      showToast(res.error ?? '本場已宣告過 Waaagh!', 'warn');
      setConfirmingCall(false);
      return;
    }
    updateBattleWithUndo((cur) => {
      const next = callWaaaghWarCry(cur);
      return next.ok ? next.nextBattle : cur;
    });
    setConfirmingCall(false);
    triggerFactionFx({
      primitive: 'impact-shake',
      primary: '#F97316',
      secondary: '#22C55E',
      titleZh: 'WAAAGH!!!',
      subtitleEn: '激昂啟動 · RILED UP',
    });
    showToast(
      `WAAAGH! 已宣告（第 ${battle.round} 輪）！全軍進入「激昂 (Riled Up)」持續至下回合結束！`,
      'success'
    );
  };

  const handleReset = () => {
    updateBattleWithUndo((cur) => resetWaaaghState(cur));
    setConfirmingCall(false);
    showToast('已手動重設 Waaagh! 狀態為「尚未宣告」', 'info');
  };

  return (
    <section
      aria-label="歐克蠻人 Waaagh! 狂潮互動面板"
      className={`tac-card p-4 space-y-3 border-2 transition ${
        waaagh.active
          ? 'border-[#22C55E] bg-[#22C55E]/10 ring-2 ring-[#22C55E]/35 fx-ambient-waaagh'
          : 'border-[#22C55E]/45'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
              waaagh.active
                ? 'bg-[#22C55E] border-[#22C55E] text-black shadow-sm'
                : 'bg-[#22C55E]/15 border-[#22C55E]/50 text-[#22C55E]'
            }`}
          >
            <Flame className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#22C55E] leading-tight">
                WAAAGH! 狂潮（戰爭吶喊 War Cry）
              </h3>
              {waaagh.active ? (
                <span className="px-2 py-0.5 rounded-full bg-[#22C55E] text-black font-mono-hud text-[11px] font-black">
                  🔥 激昂啟動中 · 剩餘 {waaagh.turnsRemaining} 個玩家回合
                </span>
              ) : waaagh.called ? (
                <span className="px-2 py-0.5 rounded-full bg-[var(--bg-inset)] border border-[var(--border-main)] text-[var(--text-muted)] font-mono-hud text-[11px] font-bold">
                  ✓ 本場已使用（R{waaagh.calledRound} {calledTurnLabel}）
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/45 text-[#22C55E] font-mono-hud text-[11px] font-black">
                  待命可用（每場限 1 次）
                </span>
              )}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              指揮階段開始宣告，全軍具 Waaagh! 單位進入「激昂 (Riled Up)」持續至下一個玩家回合結束
            </div>
          </div>
        </div>

        {/* Action / Confirmation Control */}
        <div className="flex flex-wrap items-center gap-1.5">
          {!waaagh.called ? (
            confirmingCall ? (
              <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl border border-[#22C55E] bg-black/25">
                <button
                  type="button"
                  onClick={handleConfirmCall}
                  className="px-3 py-1.5 rounded-lg bg-[#22C55E] hover:brightness-110 text-black font-black text-xs inline-flex items-center gap-1 cursor-pointer transition"
                >
                  <Flame className="w-3.5 h-3.5" /> 確認宣告 WAAAGH!
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingCall(false)}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-main)] bg-[var(--bg-inset)] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingCall(true)}
                className="px-3.5 py-2 rounded-xl bg-[#22C55E] hover:brightness-110 text-black font-black text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition"
              >
                <Flame className="w-4 h-4" /> 宣告 Waaagh! (War Cry)
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={handleReset}
              title="若為誤觸可手動重設 Waaagh! 狀態"
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] hover:border-[#22C55E] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer transition"
            >
              <RefreshCw className="w-3.5 h-3.5" /> 重設狀態
            </button>
          )}
        </div>
      </div>

      {/* Timing notice when confirming outside Command phase */}
      {confirmingCall && !isCommandPhase && (
        <div className="rounded-xl border border-amber-400/50 bg-amber-500/10 px-3 py-2 text-xs text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            規則提示：11 版正式時機為「指揮階段開始時」，目前位於其他階段；若為補記桌邊進度，仍可直接點擊「確認宣告 WAAAGH!」。
          </span>
        </div>
      )}

      {/* Active / Preview Riled Up Buff Chips */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div
          className={`rounded-xl border px-3 py-2 flex items-center gap-2 ${
            waaagh.active
              ? 'border-[#22C55E] bg-[#22C55E]/15 text-[var(--text-main)]'
              : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
          }`}
        >
          <Shield className={`w-4 h-4 shrink-0 ${waaagh.active ? 'text-[#22C55E]' : ''}`} />
          <div className="text-xs">
            <div className="font-black">5+ 無敵豁免 (InSv)</div>
            <div className="text-[11px] opacity-85">激昂期間全軍獲 5++ 無敵豁免</div>
          </div>
        </div>
        <div
          className={`rounded-xl border px-3 py-2 flex items-center gap-2 ${
            waaagh.active
              ? 'border-[#22C55E] bg-[#22C55E]/15 text-[var(--text-main)]'
              : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
          }`}
        >
          <Zap className={`w-4 h-4 shrink-0 ${waaagh.active ? 'text-[#22C55E]' : ''}`} />
          <div className="text-xs">
            <div className="font-black">遠程武器 [突擊]</div>
            <div className="text-[11px] opacity-85">突進後依然能開火傾瀉噠咔</div>
          </div>
        </div>
        <div
          className={`rounded-xl border px-3 py-2 flex items-center gap-2 ${
            waaagh.active
              ? 'border-[#22C55E] bg-[#22C55E]/15 text-[var(--text-main)]'
              : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
          }`}
        >
          <Swords className={`w-4 h-4 shrink-0 ${waaagh.active ? 'text-[#22C55E]' : ''}`} />
          <div className="text-xs">
            <div className="font-black">突進後仍可衝鋒</div>
            <div className="text-[11px] opacity-85">Advance &amp; Charge 全面接戰</div>
          </div>
        </div>
      </div>

      {/* Passive Always-On Strip (Re-roll Advance + Da Boss +1 CP) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-main)] text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-bold text-[var(--text-main)]">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
          常駐被動：所有具 Waaagh! 單位「可重擲突進擲骰」
        </span>
        {(() => {
          const wl = battle.liveUnits.find((u) => u.isWarlord);
          const wlDestroyed = Boolean(wl && wl.deploymentStatus === 'destroyed');
          if (daBossActive) {
            return (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--accent-gold-bg)] border border-[var(--accent-gold)]/45 text-[var(--accent-gold)] font-black">
                <Crown className="w-3.5 h-3.5 shrink-0" /> 老大威權 (Da Boss)：戰帥存活，每戰輪開始 +1 CP
              </span>
            );
          }
          if (wlDestroyed) {
            return (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-main)] text-[var(--text-muted)] opacity-70 font-bold">
                <Crown className="w-3.5 h-3.5 shrink-0" /> 老大威權 (Da Boss)：戰帥已陣亡，無法領取 +1 CP（v1.7）
              </span>
            );
          }
          return null;
        })()}
      </div>
    </section>
  );
};
