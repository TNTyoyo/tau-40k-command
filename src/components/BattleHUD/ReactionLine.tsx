import React from 'react';
import { Zap } from 'lucide-react';
import { getDefenderReactions } from '../../core/available-reactions.ts';
import { RuleText } from '../../core/glossary-parser.tsx';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState } from '../../types/schema.ts';

const BOX = 'rounded-xl border px-3 text-sm leading-relaxed';

/** 對手回合每個階段固定的一行：防守方現在能反應什麼。點開才看時機和條件。 */
export const ReactionLine: React.FC<{ battle: ActiveBattleState }> = ({ battle }) => {
  const { castStratagem, showToast, touchLocked, showTouchLockedToast } = useAppStore();
  const reactions = getDefenderReactions(battle);
  if (!reactions) return null;
  const { by, ownerZh, cp, items, blocked, emptyZh } = reactions;

  if (items.length === 0) {
    return (
      <p data-testid="reaction-line" className={`${BOX} py-2.5 border-[var(--border-main)] bg-[var(--bg-inset)] font-bold text-[var(--text-muted)]`}>
        {emptyZh}
      </p>
    );
  }

  return (
    <details
      key={`${battle.round}-${battle.activeTurn}-${battle.phase}`}
      data-testid="reaction-line"
      className={`${BOX} border-[var(--accent-gold)]/60 bg-[var(--accent-gold-bg)]`}
    >
      <summary className="min-h-[44px] py-2 flex items-center gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <Zap className="w-4 h-4 shrink-0 text-[var(--accent-gold)]" />
        <span className="min-w-0 flex-1">
          <b className="block">
            {ownerZh === '你' ? '你現在' : ownerZh}可以反應：{items[0].nameZh}
            {items.length > 1 && <span className="whitespace-nowrap"> 等 {items.length} 個</span>}
          </b>
          <span className="block text-xs text-[var(--text-muted)]">
            {cp !== null && `${ownerZh}有 ${cp} CP・`}條件請自行確認
          </span>
        </span>
        <span aria-hidden="true">▾</span>
      </summary>
      <div className="pb-3 space-y-2">
        {items.map((item) => (
          <div
            key={`${item.id}-${item.unitsZh ?? ''}`}
            data-testid={`reaction-${item.id}`}
            className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3 space-y-1"
          >
            <div className="flex items-baseline justify-between gap-2">
              <b>{item.nameZh}</b>
              <span className="shrink-0 text-xs font-bold text-[var(--text-muted)]">
                {item.strat ? `${item.strat.cp} CP` : '部隊能力'}
              </span>
            </div>
            {item.unitsZh && <p className="text-xs text-[var(--text-muted)]">{item.unitsZh}</p>}
            {item.whenZh && <p><b>何時：</b><RuleText text={item.whenZh} /></p>}
            <p><b>請自行確認：</b><RuleText text={item.checkZh} /></p>
            <p><b>效果：</b><RuleText text={item.effectZh} /></p>
            {item.goToZh && <p className="font-bold">{item.goToZh}</p>}
            {item.strat && !item.goToZh && (
              <button
                type="button"
                data-testid={`reaction-use-${item.id}`}
                onClick={() => {
                  if (touchLocked) {
                    showTouchLockedToast();
                    return;
                  }
                  const strat = item.strat!;
                  const res = castStratagem(strat, undefined, by);
                  showToast(
                    res.ok
                      ? `${ownerZh === '你' ? '' : ownerZh}已使用「${item.nameZh}」，花 ${strat.cp} CP，剩 ${(cp ?? 0) - strat.cp} CP`
                      : `「${item.nameZh}」：${res.error ?? '現在不能用'}`,
                    res.ok ? 'success' : 'warn'
                  );
                }}
                className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] font-black cursor-pointer"
              >
                確認過了，{ownerZh === '你' ? '' : `${ownerZh}`}花 {item.strat.cp} CP 使用
              </button>
            )}
          </div>
        ))}
        {blocked.length > 0 && (
          <p data-testid="reaction-blocked" className="text-xs text-[var(--text-muted)]">
            現在不能用：{blocked.map((b) => `${b.nameZh}（${b.reasonZh}）`).join('、')}
          </p>
        )}
      </div>
    </details>
  );
};
