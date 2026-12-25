import React from 'react';
import { isLedUnitAlive } from '../../core/formation-engine.ts';
import { Flame, Minus, Plus, Skull, Sparkles, Zap } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  adjustPainTokens,
  createInitialPowerFromPainState,
  setStartingPainTokens,
  toggleUnitEmpowered,
} from './power-from-pain-engine.ts';

/**
 * Interactive 11th Edition Drukhari Battle HUD Widget:
 * - Tracks Pain Tokens pool with quick "+1 獲得（敵陣亡／震懾失敗）", "-1 消耗", and starting pool presets.
 * - Click any active board unit to mark "⚡ 本階段已賦能 (Empowered)" (deducts 1 Pain token, syncs to
 *   Live Unit Cards & Battle Events, and auto-clears when advancing to the next phase!).
 */
export const PowerFromPainWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();

  if (!battle || battle.factionId !== 'drukhari') return null;

  const state =
    battle.powerFromPain ??
    createInitialPowerFromPainState(
      battle.selectedDetachmentIds,
      battle.liveUnits.map((u) => u.unitId)
    );

  const empoweredSet = new Set(state.empoweredUnitIds);
  const activeBoardUnits = battle.liveUnits.filter(
    (u) => u.deploymentStatus !== 'destroyed' && !isLedUnitAlive(u, battle.liveUnits)
  );
  const hasCronos = battle.liveUnits.some(
    (u) => u.unitId === 'dr-cronos' && u.deploymentStatus === 'board'
  );
  const hasHaemonculus = battle.liveUnits.some(
    (u) => u.unitId === 'dr-haemonculus' && u.deploymentStatus === 'board'
  );

  const handleGain = (reason: string) => {
    updateBattleWithUndo((cur) => adjustPainTokens(cur, 1, reason));
    showToast(`🩸 獲得 +1 痛苦標記（${reason}）！`, 'success');
  };

  const handleSpendManual = () => {
    if (state.painTokens <= 0) return;
    updateBattleWithUndo((cur) => adjustPainTokens(cur, -1, '計謀／強化消耗'));
    showToast('⚡ 已消耗 1 枚痛苦標記！', 'info');
  };

  const handlePresetStart = (val: number) => {
    updateBattleWithUndo((cur) => setStartingPainTokens(cur, val));
    showToast(`🩸 痛苦標記池已設為 ${val} 枚！`, 'info');
  };

  const handleToggleEmpower = (instanceId: string, nameZh: string, hasDarkVitality: boolean) => {
    let errMsg = '';
    let nowEmpowered = false;
    updateBattleWithUndo((cur) => {
      const res = toggleUnitEmpowered(cur, instanceId, hasDarkVitality);
      if (!res.ok) {
        errMsg = res.reason ?? '無法賦能';
        return cur;
      }
      nowEmpowered = res.empowered;
      return res.nextBattle;
    });
    if (errMsg) {
      showToast(errMsg, 'error');
    } else if (nowEmpowered) {
      triggerFactionFx({
        primitive: 'electric-surge',
        primary: '#A855F7',
        secondary: '#10B981',
        titleZh: `痛苦賦能：${nameZh}`,
        subtitleEn: 'POWER FROM PAIN',
      });
      showToast(`⚡ 【${nameZh}】本階段已賦能 (Empowered)！`, 'success');
    } else {
      showToast(`已取消【${nameZh}】賦能標記`, 'info');
    }
  };

  return (
    <section
      aria-label="黑暗靈族痛苦之力互動面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#9333EA] bg-gradient-to-br from-[#9333EA]/18 via-transparent to-[#10B981]/12 ring-2 ring-[#9333EA]/20"
    >
      {/* Header + Pain Token Pool */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#9333EA] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Skull className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#D8B4FE] leading-tight">
                痛苦之力 (Power from Pain · 痛苦標記池)
              </h3>
              <span
                data-testid="dr-pain-pool-badge"
                className="px-2 py-0.5 rounded-full bg-[#9333EA]/28 border border-[#9333EA]/65 text-[#F3E8FF] font-mono-hud text-[11px] font-black"
              >
                池中 {state.painTokens} 枚 · 本階段已賦能 {state.empoweredUnitIds.length} 隊
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              <b>獲得時機：我方指揮階段開始 +1、敵陣亡 +1、敵震懾失敗 +1</b>；消耗 1 枚即可賦能整支單位（含領袖＋護衛全部 Pain 能力，換階段自動清除）。
            </p>
          </div>
        </div>

        {/* Quick Pool Counter */}
        <div className="flex items-center gap-1.5 rounded-xl border border-[#10B981]/55 bg-[#10B981]/14 px-2.5 py-1.5 shrink-0">
          <span className="text-[11px] font-black text-[#6EE7B7]">痛苦標記</span>
          <button
            type="button"
            data-testid="dr-pain-minus"
            onClick={handleSpendManual}
            disabled={state.painTokens <= 0}
            aria-label="消耗 1 枚痛苦標記"
            className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center text-xs disabled:opacity-40 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span
            data-testid="dr-pain-count"
            className="min-w-[1.5rem] text-center font-mono-hud text-sm font-black text-[#A7F3D0]"
          >
            {state.painTokens}
          </span>
          <button
            type="button"
            data-testid="dr-pain-plus"
            onClick={() => handleGain('敵陣亡／震懾失敗')}
            aria-label="獲得 1 枚痛苦標記"
            className="w-6 h-6 rounded-md bg-[#9333EA] hover:bg-[#7E22CE] text-white flex items-center justify-center text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          data-testid="dr-pain-gain-btn"
          onClick={() => handleGain('敵陣亡／戰鬥震懾失敗')}
          className="px-3 py-1.5 rounded-xl bg-[#9333EA] hover:bg-[#7E22CE] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition"
        >
          <Flame className="w-3.5 h-3.5" /> +1 獲得（敵陣亡／震懾失敗）
        </button>

        <button
          type="button"
          data-testid="dr-pain-spend-btn"
          disabled={state.painTokens <= 0}
          onClick={handleSpendManual}
          className="px-2.5 py-1.5 rounded-xl border border-[#10B981]/55 bg-[#10B981]/14 hover:bg-[#10B981]/25 disabled:opacity-40 text-[#A7F3D0] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
        >
          <Zap className="w-3.5 h-3.5" /> -1 消耗（強化／計謀）
        </button>

        <span className="text-[11px] text-[var(--text-muted)] ml-1">開局快設：</span>
        {[2, 4, 6].map((preset) => (
          <button
            key={preset}
            type="button"
            data-testid={`dr-pain-preset-${preset}`}
            onClick={() => handlePresetStart(preset)}
            className="px-2 py-1 rounded-lg border border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[#9333EA] text-[11px] font-mono-hud font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
          >
            設為 {preset}
          </button>
        ))}
      </div>

      {/* Contextual Aura Reminders */}
      {(hasCronos || hasHaemonculus) && (
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {hasCronos && (
            <span className="px-2 py-0.5 rounded-lg bg-[#10B981]/16 border border-[#10B981]/45 text-[#6EE7B7] font-bold">
              ✦ 克羅諾斯在場：9" 內友軍每次賦能擲 4+/5+ 立即返還 +1 痛苦標記！
            </span>
          )}
          {hasHaemonculus && (
            <span className="px-2 py-0.5 rounded-lg bg-[#9333EA]/18 border border-[#9333EA]/45 text-[#E9D5FF] font-bold">
              ✦ 血伶師在場：我方指揮階段擲 4+ 額外 +1 痛苦標記！
            </span>
          )}
        </div>
      )}

      {/* Empower Unit Selector (Click unit to toggle ⚡ Empowered for current phase) */}
      <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-2.5 space-y-2">
        <div className="text-[11px] font-bold text-[var(--text-main)] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
          <span>點選下方我方單位標記「⚡ 本階段已賦能 (Empowered)」（自動扣 1 標記並同步顯示於活卡，換階段自動清除）：</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {activeBoardUnits.map((u) => {
            const isEmp = empoweredSet.has(u.instanceId);
            const hasDarkVitality = Boolean(u.enhancementNameZh?.includes('黑暗活力'));
            return (
              <button
                key={u.instanceId}
                type="button"
                data-testid={`dr-empower-unit-${u.instanceId}`}
                onClick={() => handleToggleEmpower(u.instanceId, u.nameZh, hasDarkVitality)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  isEmp
                    ? 'border-[#10B981] bg-[#10B981]/25 text-[#ECFDF5] ring-2 ring-[#10B981]/40 shadow-sm'
                    : 'border-[#9333EA]/45 bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[#10B981] hover:bg-[#9333EA]/15'
                }`}
              >
                <Zap className={`w-3.5 h-3.5 ${isEmp ? 'text-[#34D399]' : 'text-[#C084FC]'}`} />
                <span className="max-w-[14rem] text-left">{u.nameZh.replace(/（.*）/, '')}</span>
                {isEmp && (
                  <span className="px-1.5 py-0.5 rounded bg-[#10B981] text-slate-950 text-[10px] font-black">
                    已賦能
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
