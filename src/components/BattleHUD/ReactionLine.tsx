import React, { useRef, useState } from 'react';
import { Zap } from 'lucide-react';
import { getDefenderReactions, type ReactionItem } from '../../core/available-reactions.ts';
import { RuleText } from '../../core/glossary-parser.tsx';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState } from '../../types/schema.ts';

const BOX = 'rounded-xl border px-3 text-sm leading-relaxed';
const BUTTON =
  'w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] font-black cursor-pointer';

/** 對手回合每個階段固定的一行：防守方現在能反應什麼。點開才看時機和條件；用掉的計謀留一張卡說接著怎麼做。 */
export const ReactionLine: React.FC<{ battle: ActiveBattleState }> = ({ battle }) => {
  const { castStratagem, showToast, touchLocked, showTouchLockedToast } = useAppStore();
  const phaseKey = `${battle.round}-${battle.activeTurn}-${battle.phase}`;
  const [done, setDone] = useState<{ phaseKey: string; ids: string[] }>({ phaseKey, ids: [] });
  const boxRef = useRef<HTMLDivElement>(null);
  const reactions = getDefenderReactions(battle);
  if (!reactions) return null;
  const { by, ownerZh, cp, items, later, blocked, emptyZh, noteZh } = reactions;
  const who = ownerZh === '你' ? '' : ownerZh;
  const doneIds = done.phaseKey === phaseKey ? done.ids : [];
  const used = reactions.used.filter((u) => !doneIds.includes(u.id));

  const use = (item: ReactionItem) => {
    if (touchLocked) {
      showTouchLockedToast();
      return;
    }
    const strat = item.strat!;
    const res = castStratagem(strat, undefined, by);
    if (res.ok) {
      setDone({ phaseKey, ids: doneIds.filter((id) => id !== strat.id) });
      // 按鈕在清單下面，用完要看得到「現在這樣做」的開頭
      requestAnimationFrame(() => boxRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior }));
    }
    showToast(
      res.ok
        ? `${who}已使用「${item.nameZh}」，花 ${strat.cp} CP，剩 ${(cp ?? 0) - strat.cp} CP`
        : `「${item.nameZh}」：${res.error ?? '現在不能用'}`,
      res.ok ? 'success' : 'warn'
    );
  };

  const renderItem = (item: ReactionItem) => (
    <div
      key={`${item.id}-${item.unitsZh ?? ''}`}
      data-testid={`reaction-${item.id}`}
      className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3 space-y-1"
    >
      <div className="flex items-baseline justify-between gap-2">
        <b>{item.nameZh}</b>
        <span className="shrink-0 text-xs font-bold text-[var(--text-muted)]">
          {item.strat ? `${item.strat.cp} CP` : item.kindZh}
        </span>
      </div>
      {item.unitsZh && <p className="text-xs text-[var(--text-muted)]">{item.unitsZh}</p>}
      {item.whenZh && <p><b>何時：</b><RuleText text={item.whenZh} /></p>}
      <p><b>請自行確認：</b><RuleText text={item.checkZh} /></p>
      <p><b>效果：</b><RuleText text={item.effectZh} /></p>
      {item.goToZh && <p className="font-bold">{item.goToZh}</p>}
      {item.strat && !item.goToZh && (
        <button type="button" data-testid={`reaction-use-${item.id}`} onClick={() => use(item)} className={BUTTON}>
          確認過了，{who}花 {item.strat.cp} CP 使用
        </button>
      )}
    </div>
  );

  return (
    <div ref={boxRef} className="scroll-mt-24 space-y-2">
      {used.map((u) => (
        <div
          key={u.id}
          data-testid={`reaction-done-${u.id}`}
          className={`${BOX} py-3 space-y-2 border-[var(--accent-gold)] bg-[var(--accent-gold-bg)]`}
        >
          <b className="block">{who}用了「{u.nameZh}」，現在這樣做：</b>
          {u.stepsZh.length === 1 ? (
            <p><RuleText text={u.stepsZh[0]} /></p>
          ) : (
            <ol className="space-y-1">
              {u.stepsZh.map((step, i) => (
                <li key={step}>{i + 1}. {step}</li>
              ))}
            </ol>
          )}
          <button
            type="button"
            data-testid={`reaction-finish-${u.id}`}
            onClick={() => setDone({ phaseKey, ids: [...doneIds, u.id] })}
            className={BUTTON}
          >
            做完了，收起來
          </button>
        </div>
      ))}

      {items.length === 0 ? (
        <p data-testid="reaction-line" className={`${BOX} py-2.5 border-[var(--border-main)] bg-[var(--bg-inset)] font-bold text-[var(--text-muted)]`}>
          {emptyZh}
        </p>
      ) : (
        <details
          key={phaseKey}
          data-testid="reaction-line"
          className={`${BOX} border-[var(--accent-gold)]/60 bg-[var(--accent-gold-bg)]`}
        >
          <summary className="min-h-[44px] py-2 flex items-center gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <Zap className="w-4 h-4 shrink-0 text-[var(--accent-gold)]" />
            <span className="min-w-0 flex-1">
              {cp === null ? (
                // 簡化模式：先說「可以不管」，招式名稱點開再看
                <>
                  <b className="block">{ownerZh}有 {items.length} 個部隊能力，這時候剛好能用</b>
                  <span className="block text-xs text-[var(--text-muted)]">第一次玩可以先跳過，想用再點開看</span>
                </>
              ) : (
                <>
                  <b className="block">
                    {ownerZh === '你' ? '你現在' : ownerZh}可以反應：{items[0].nameZh}
                    {items.length > 1 && <span className="whitespace-nowrap"> 等 {items.length} 個</span>}
                  </b>
                  <span className="block text-xs text-[var(--text-muted)]">
                    {ownerZh}有 {cp} CP・條件請自行確認
                  </span>
                </>
              )}
              {noteZh && <span className="block text-xs">{noteZh}</span>}
            </span>
            <span aria-hidden="true">▾</span>
          </summary>
          <div className="pb-3 space-y-2">
            {items.map(renderItem)}
            {blocked.length > 0 && (
              <p data-testid="reaction-blocked" className="text-xs text-[var(--text-muted)]">
                現在不能用：{blocked.map((b) => `${b.nameZh}（${b.reasonZh}）`).join('、')}
              </p>
            )}
          </div>
        </details>
      )}

      {later.length > 0 && (
        <details key={`${phaseKey}-later`} data-testid="reaction-later" className={`${BOX} border-[var(--border-main)] bg-[var(--bg-inset)]`}>
          <summary className="min-h-[44px] flex items-center gap-2 cursor-pointer list-none text-xs text-[var(--text-muted)] [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1">{ownerZh}另有 {later.length} 個計謀要等特定情況才用得到，先不用管</span>
            <span aria-hidden="true">▾</span>
          </summary>
          <div className="pb-3 space-y-2">{later.map(renderItem)}</div>
        </details>
      )}
    </div>
  );
};
