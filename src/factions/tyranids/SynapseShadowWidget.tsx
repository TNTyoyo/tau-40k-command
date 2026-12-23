import React, { useMemo } from 'react';
import { Brain, CheckCircle2, RefreshCw, Sparkles, Swords, Waves } from 'lucide-react';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  countBoardSynapseUnits,
  createInitialTyranidsShadowState,
  resetShadowInTheWarp,
  unleashShadowInTheWarp,
} from './synapse-engine.ts';

/**
 * Interactive 11th Edition Tyranids Battle HUD Widget:
 * - Always-on "Synapse (突觸網路 6")" quick reference (3D6 Battle-shock + +1 Melee Strength).
 * - 1-click once-per-battle "Shadow in the Warp (釋放亞空間陰影)" trigger with round stamp,
 *   Neurotyrant -1 detection, used-state dimming, battle log entry, and accidental-tap reset.
 */
export const SynapseShadowWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();
  const factionConfig = useMemo(() => getFactionConfig('tyranids'), []);

  const synapseUnitIds = useMemo(
    () =>
      new Set(
        factionConfig.units
          .filter((u) => u.keywords.some((k) => k.toUpperCase() === 'SYNAPSE'))
          .map((u) => u.id)
      ),
    [factionConfig]
  );

  if (!battle || battle.factionId !== 'tyranids') return null;

  const shadow = battle.tyranidsShadow ?? createInitialTyranidsShadowState();
  const boardSynapseCount = countBoardSynapseUnits(battle, synapseUnitIds);
  const hasNeurotyrant = battle.liveUnits.some(
    (lu) => lu.unitId === 'tyr-neurotyrant' && lu.deploymentStatus === 'board'
  );
  const isCommandPhase = battle.phase === 'command';
  const isInvasionFleet = battle.selectedDetachmentIds.includes('tyr-invasion-fleet');
  const isSubterranean = battle.selectedDetachmentIds.includes('tyr-subterranean-assault');

  const handleUnleashShadow = () => {
    const check = unleashShadowInTheWarp(battle, hasNeurotyrant);
    if (!check.ok) {
      showToast(check.error ?? '亞空間陰影已使用', 'warn');
      return;
    }
    updateBattleWithUndo((cur) => {
      const next = unleashShadowInTheWarp(cur, hasNeurotyrant);
      return next.ok ? next.nextBattle : cur;
    });
    triggerFactionFx({
      primitive: 'warp-ripple',
      primary: '#C026D3',
      secondary: '#A855F7',
      titleZh: '亞空間陰影降臨',
      subtitleEn: 'SHADOW IN THE WARP',
    });
    showToast(
      `🧠 已於 R${battle.round} 釋放「亞空間陰影」！全場敵軍立即進行戰鬥震懾測試！`,
      'success'
    );
  };

  const handleResetShadow = () => {
    updateBattleWithUndo((cur) => resetShadowInTheWarp(cur));
    showToast('已重設「亞空間陰影」為未使用狀態', 'info');
  };

  return (
    <section
      aria-label="泰倫蟲族突觸網路與亞空間陰影面板"
      className={`tac-card p-3.5 sm:p-4 space-y-3 border-2 transition ${
        isCommandPhase && !shadow.shadowUsed
          ? 'border-[#C026D3] bg-gradient-to-br from-[#C026D3]/14 via-transparent to-[#A855F7]/10 ring-2 ring-[#C026D3]/25'
          : 'border-[#C026D3]/55 bg-gradient-to-br from-[#C026D3]/8 via-transparent to-[#F5F0E6]/5'
      }`}
    >
      {/* Header Row: Synapse Network */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#C026D3] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Brain className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#E879F9] leading-tight">
                突觸網路 (Synapse 6&quot;) ＋ 亞空間陰影
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-[#C026D3]/20 border border-[#C026D3]/50 text-[#F5D0FE] font-mono-hud text-[11px] font-black">
                場上突觸節點 {boardSynapseCount} 隊
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <span className="inline-flex items-center gap-1 font-bold text-[#F5D0FE]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#E879F9]" />
                6&quot; 內戰鬥震懾改擲 <b>3D6</b>
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                <Swords className="w-3.5 h-3.5 text-amber-400" />
                6&quot; 內近戰力量 <b>S +1</b>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Shadow in the Warp 1-Click Trigger Card */}
      <div
        className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2.5 ${
          shadow.shadowUsed
            ? 'border-[var(--border-main)] bg-[var(--bg-inset)] opacity-80'
            : 'border-[#E879F9]/55 bg-[#C026D3]/15'
        }`}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs sm:text-sm font-black text-[var(--text-main)] inline-flex items-center gap-1.5">
              <Waves className="w-4 h-4 text-[#E879F9] shrink-0" />
              亞空間陰影 (Shadow in the Warp)
            </span>
            {shadow.shadowUsed ? (
              <span
                data-testid="tyr-shadow-status"
                className="px-2 py-0.5 rounded-full bg-slate-700 text-slate-200 font-mono-hud text-[10px] font-black"
              >
                已於 R{shadow.shadowUsedRound} 釋放（本場已用）
              </span>
            ) : (
              <span
                data-testid="tyr-shadow-status"
                className="px-2 py-0.5 rounded-full bg-[#C026D3] text-white font-mono-hud text-[10px] font-black"
              >
                每場 1 次 · 尚未釋放
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            任一方指揮階段可用：<b>全場所有敵方單位立即進行戰鬥震懾測試</b>（突觸 6&quot; 內敵軍 <b>-1</b>
            {hasNeurotyrant ? '；⚡ 神經暴君在場：全場再額外 -1！' : ''}）。
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!shadow.shadowUsed ? (
            <button
              type="button"
              onClick={handleUnleashShadow}
              className="px-3 py-2 rounded-xl bg-[#C026D3] hover:bg-[#A21CAF] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition"
            >
              <Sparkles className="w-3.5 h-3.5" /> 釋放亞空間陰影
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResetShadow}
              title="誤觸可重設為未使用"
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[#E879F9] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer transition"
            >
              <RefreshCw className="w-3.5 h-3.5" /> 復原狀態
            </button>
          )}
        </div>
      </div>

      {/* Contextual Detachment Synergy Tip */}
      {(isInvasionFleet || isSubterranean) && (
        <div className="pt-1 border-t border-[var(--border-main)] text-[11px] text-[var(--text-muted)]">
          {isInvasionFleet && (
            <span>
              ✦ <b>入侵艦隊</b>：別忘「急速再生 (1 CP)」於突觸內升級 <b>5+ 無懼傷痛</b>，「無盡蟲海 (1 CP)」可一次復活 2 隊突觸內小蟲 D3+3 名！
            </span>
          )}
          {isSubterranean && (
            <span>
              ✦ <b>地底突襲</b>：全軍攻擊常駐重擲命中 1，掘地巨蟲進場記得放置 40mm 隧道標記供後續單位 6&quot; 破土！
            </span>
          )}
        </div>
      )}
    </section>
  );
};
