import React from 'react';
import { Zap } from 'lucide-react';
import { getReactionOptions } from '../../core/reaction-bar.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState, FactionBaselineData } from '../../types/schema.ts';

/** Opponent's turn: the two reactions this phase allows, one tap each, without leaving the wound list. */
export const ReactionBar: React.FC<{ battle: ActiveBattleState; faction: FactionBaselineData }> = ({
  battle,
  faction,
}) => {
  const { castStratagem, showToast, touchLocked, showTouchLockedToast } = useAppStore();
  const options = getReactionOptions(battle, faction);
  if (options.length === 0) return null;

  return (
    <div data-testid="reaction-bar" role="group" aria-label="防禦反應快捷列" className="flex items-stretch gap-1.5">
      {options.map(({ strat, blockedZh }) => {
        const name = strat.nameZh ?? strat.nameEn;
        return (
          <button
            key={strat.id}
            type="button"
            data-testid={`reaction-${strat.id}`}
            aria-disabled={Boolean(blockedZh)}
            title={blockedZh ?? `${strat.nameEn}：${strat.effectZh ?? strat.effectEn}`}
            onClick={() => {
              if (touchLocked) {
                showTouchLockedToast();
                return;
              }
              const res = blockedZh ? { ok: false, error: blockedZh } : castStratagem(strat);
              showToast(
                res.ok ? `已發動「${name}」，花 ${strat.cp} CP` : `「${name}」：${res.error ?? '現在不能用'}`,
                res.ok ? 'success' : 'warn'
              );
            }}
            className={`flex-1 min-w-0 min-h-[44px] px-2 rounded-full border text-xs font-black inline-flex items-center justify-center gap-1 transition ${
              blockedZh
                ? 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] opacity-60 cursor-not-allowed'
                : 'border-sky-400/60 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25 cursor-pointer'
            }`}
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{name}</span>
            <span className="shrink-0">({strat.cp}CP)</span>
          </button>
        );
      })}
    </div>
  );
};
