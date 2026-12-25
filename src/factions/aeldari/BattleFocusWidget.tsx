import React from 'react';
import { Check, Minus, Plus, Sparkles, Wind } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import type { AgileManoeuvreId } from '../../types/schema.ts';
import {
  AGILE_MANOEUVRES,
  AGILE_MANOEUVRE_MAP,
  adjustBattleFocusTokens,
  createInitialBattleFocusState,
  triggerAgileManoeuvre,
} from './battle-focus-engine.ts';

/**
 * Interactive 11th Edition Aeldari Battle HUD Widget:
 * - Battle Focus token pool auto-sized by Battle Size (1k=2 / 2k=4 / 3k=6, +1 Warhost, +1 Timeless Strategist).
 * - Unspent tokens automatically reset at the start of every new Battle Round.
 * - Quick buttons for all 6 Agile Manoeuvres (deducts 1 token, locks per-phase except Swift as the Wind, logs to Battle Events).
 */
export const BattleFocusWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();

  if (!battle || battle.factionId !== 'aeldari') return null;

  const state =
    battle.battleFocus ??
    createInitialBattleFocusState('strike-force', battle.selectedDetachmentIds, false, battle.round);
  const isWarhost = battle.selectedDetachmentIds.includes('aeldari-warhost');
  const hasTimelessStrategist = battle.liveUnits.some(
    (u) =>
      (u.enhancementId === 'ae-enh-wh-strategist' ||
        (u.enhancementNameZh && u.enhancementNameZh.includes('永恆戰略家'))) &&
      u.deploymentStatus !== 'destroyed'
  );
  const warhostBonus = isWarhost ? 1 : 0;
  const strategistBonus = hasTimelessStrategist ? 1 : 0;
  const baseTokens = Math.max(2, state.tokensPerRound - warhostBonus - strategistBonus);
  const breakdownParts = [
    `基礎 ${baseTokens}`,
    ...(warhostBonus ? ['方舟戰幫 +1'] : []),
    ...(strategistBonus ? ['永恆戰略家強化 +1'] : []),
  ];

  const handleTrigger = (id: AgileManoeuvreId) => {
    let errMsg = '';
    updateBattleWithUndo((cur) => {
      const res = triggerAgileManoeuvre(cur, id);
      if (!res.ok) {
        errMsg = res.reason ?? '無法發動此靈敏機動';
        return cur;
      }
      return res.nextBattle;
    });
    if (errMsg) {
      showToast(errMsg, 'error');
    } else {
      const def = AGILE_MANOEUVRE_MAP[id];
      triggerFactionFx({
        primitive: 'tactical-sweep',
        primary: '#0EA5E9',
        secondary: '#EAB308',
        titleZh: `戰鬥專注：${def.nameZh}`,
        subtitleEn: 'BATTLE FOCUS',
      });
      showToast(`✨ 發動靈敏機動：【${def.nameZh}】${def.shortEffectZh}！`, 'success');
    }
  };

  const handleAdjust = (delta: number) => {
    updateBattleWithUndo((cur) => adjustBattleFocusTokens(cur, delta));
  };

  return (
    <section
      aria-label="艾達靈族戰鬥專注互動面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#0284C7] bg-gradient-to-br from-[#0284C7]/16 via-transparent to-[#F59E0B]/10 ring-2 ring-[#0284C7]/20"
    >
      {/* Header + Token Counter */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#0284C7] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Wind className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#7DD3FC] leading-tight">
                戰鬥專注 (Battle Focus · R{battle.round})
              </h3>
              <span
                data-testid="ae-bf-tokens-badge"
                className="px-2 py-0.5 rounded-full bg-[#0284C7]/25 border border-[#0284C7]/60 text-[#E0F2FE] font-mono-hud text-[11px] font-black"
              >
                剩餘 {state.remainingTokens} / {state.tokensPerRound} 枚
              </span>
            </div>
            <p
              data-testid="ae-bf-breakdown"
              className="text-[11px] text-[var(--text-muted)] mt-0.5"
            >
              11 版已取代命運骰！每個戰輪開始拿到 <b className="text-[var(--text-primary)]">{state.tokensPerRound} 枚</b>（
              {breakdownParts.join(' ＋ ')}；規模基準 1k=2／2k=4／3k=6），<b>未用完於戰輪結束歸零</b>；除疾風迅步外每階段各限用 1 次。
            </p>
          </div>
        </div>

        {/* Manual +/- Token Stepper */}
        <div className="flex items-center gap-1.5 rounded-xl border border-[#F59E0B]/55 bg-[#F59E0B]/14 px-2.5 py-1.5 shrink-0">
          <span className="text-[11px] font-black text-[#FDE68A]">專注標記</span>
          <button
            type="button"
            data-testid="ae-bf-minus"
            onClick={() => handleAdjust(-1)}
            disabled={state.remainingTokens <= 0}
            aria-label="減少戰鬥專注標記"
            className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center text-xs disabled:opacity-40 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span
            data-testid="ae-bf-count"
            className="min-w-[1.5rem] text-center font-mono-hud text-sm font-black text-[#FEF08A]"
          >
            {state.remainingTokens}
          </span>
          <button
            type="button"
            data-testid="ae-bf-plus"
            onClick={() => handleAdjust(1)}
            aria-label="增加戰鬥專注標記"
            className="w-6 h-6 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white flex items-center justify-center text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {(isWarhost || hasTimelessStrategist) && (
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {isWarhost && (
            <span className="px-2 py-0.5 rounded-lg bg-[#F59E0B]/16 border border-[#F59E0B]/45 text-[#FDE68A] font-bold inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> 方舟戰幫 (Warhost)：每輪 +1 標記、疾風迅步 +3" M、D6 靈敏機動 +1
            </span>
          )}
          {hasTimelessStrategist && (
            <span className="px-2 py-0.5 rounded-lg bg-[#0284C7]/18 border border-[#0284C7]/50 text-[#BAE6FD] font-bold inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> 永恆戰略家 (Timeless Strategist)：攜帶者在場每輪額外 +1 標記
            </span>
          )}
        </div>
      )}

      {/* 6 Official 11E Agile Manoeuvres Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {AGILE_MANOEUVRES.map((m) => {
          const isUsedThisPhase = !m.repeatableInPhase && state.usedThisPhase.includes(m.id);
          const canTrigger = !isUsedThisPhase && state.remainingTokens > 0;
          const effectLabel =
            isWarhost && m.id === 'swift-as-the-wind'
              ? '+3" M（戰幫加成・可重複）'
              : m.shortEffectZh;

          return (
            <button
              key={m.id}
              type="button"
              data-testid={`ae-manoeuvre-${m.id}`}
              disabled={!canTrigger}
              onClick={() => handleTrigger(m.id)}
              className={`text-left p-2.5 rounded-xl border transition flex flex-col justify-between gap-1 ${
                isUsedThisPhase
                  ? 'border-[#16A34A]/55 bg-[#16A34A]/12 opacity-70 cursor-default'
                  : canTrigger
                    ? 'border-[#0284C7]/60 bg-[var(--bg-surface)] hover:border-[#F59E0B] hover:bg-[#0284C7]/14 cursor-pointer'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)] opacity-50 cursor-not-allowed'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <div>
                  <div className="text-xs font-black text-[var(--text-main)] leading-snug">
                    {m.nameZh}{' '}
                    <span className="text-[10px] font-normal text-[var(--text-muted)]">
                      {m.nameEn}
                    </span>
                  </div>
                  <div className="text-[11px] font-black text-[#38BDF8] mt-0.5">{effectLabel}</div>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 inline-flex items-center gap-0.5 ${
                    isUsedThisPhase
                      ? 'bg-[#16A34A] text-white'
                      : canTrigger
                        ? 'bg-[#0284C7]/22 text-[#BAE6FD] border border-[#0284C7]/50'
                        : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {isUsedThisPhase ? (
                    <>
                      <Check className="w-3 h-3" /> 本階段已用
                    </>
                  ) : canTrigger ? (
                    '-1 標記'
                  ) : (
                    '無標記'
                  )}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-snug">{m.effectZh}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
};
