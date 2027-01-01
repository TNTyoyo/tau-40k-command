import React, { useEffect, useRef, useState } from 'react';
import {
  canDiscardForCp,
  canRedrawFree,
  canSwapForCp,
  getHandTitleZh,
  getSecondaryLaterVp,
  getSecondaryVpOptions,
  getSecondaryVpSummaryZh,
  hasDrawnSecondariesThisTurn,
  SECONDARY_CARDS_PER_TURN,
} from '../../core/secondary-deck.ts';
import { scrollDeltaToShow } from '../../core/scroll-to-show.ts';
import { getSideLabels } from '../../core/side-labels.ts';
import { getTeachingStages } from '../../core/teaching-stages.ts';
import { getSecondaryObjectiveMeta, type SecondaryObjectiveMeta } from '../../data/battle-presets.ts';
import { CORE_RULES } from '../../core/builder-engine.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState } from '../../types/schema.ts';

const accentButton =
  'min-h-[44px] px-3 rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)] text-sm font-black cursor-pointer';
const quietButton =
  'min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] text-xs font-bold cursor-pointer';

/** 11E Core Rules 16.01, in plain words. */
export const ActionHowTo: React.FC = () => (
  <details data-testid="action-how-to" className="text-xs leading-relaxed text-[var(--text-muted)]">
    <summary className="min-h-[44px] py-3 font-bold cursor-pointer">怎麼做「動作 (Action)」？</summary>
    <ul className="space-y-1 pb-1">
      <li>• 照任務寫的時機，選 1 支部隊宣告做動作，不用擲骰。</li>
      <li>• 做動作的部隊，這回合不能射擊，也不能宣告衝鋒（TITANIC 單位仍可射擊）。</li>
      <li>• 正在接戰（TITANIC 除外）、戰鬥震懾、OC 是 0，或這回合突進、撤退過的部隊不能做；飛行器和工事也不能。</li>
      <li>• 完成前如果移動或離開戰場，就沒有完成。集結和重整不算移動。</li>
    </ul>
  </details>
);

function whenZh(meta: SecondaryObjectiveMeta, side: { mine: string; opponent: string }): string {
  if (meta.myTurnVp.length > 0 && meta.oppTurnVp.length > 0) return '每個回合結束時計分';
  return meta.myTurnVp.length > 0 ? `${side.mine}回合結束時計分` : `${side.opponent}回合結束時計分`;
}

/** Players with the real card deck draw from it, then tell the app which cards came up. */
const PhysicalCards: React.FC<{ battle: ActiveBattleState; open: boolean; onToggle: (open: boolean) => void }> = ({
  battle,
  open,
  onToggle,
}) => {
  const setHeldSecondary = useAppStore((s) => s.setHeldSecondary);
  const used = battle.secondaryDeckState?.used ?? [];
  return (
    <details
      data-testid="secondary-physical"
      open={open}
      onToggle={(e) => onToggle(e.currentTarget.open)}
      className="text-xs"
    >
      <summary className="min-h-[44px] py-3 font-bold cursor-pointer text-[var(--text-muted)]">
        用實體卡抽？點你抽到的卡
      </summary>
      <div className="flex flex-wrap gap-1.5 pb-2">
        {CORE_RULES.secondaryDeck
          .filter((name) => getSecondaryObjectiveMeta(name) && !used.includes(name))
          .map((name) => {
            const held = battle.activeSecondaries.includes(name);
            return (
              <button
                key={name}
                type="button"
                aria-pressed={held}
                onClick={() => setHeldSecondary(name, !held)}
                className={held ? accentButton : quietButton}
              >
                {held ? '✓ ' : ''}
                {name.replace(/ \(.*/, '')}
              </button>
            );
          })}
      </div>
    </details>
  );
};

/** `player`: on a shared phone, the other player's hand, already seen from their side.
 *  My secondary mission cards: draw and swap in the Command phase, score and discard at the end of a turn. */
export const SecondaryHand: React.FC<{ battle: ActiveBattleState; scoring: boolean; player?: 'A' | 'B' }> = ({
  battle,
  scoring,
  player,
}) => {
  const drawTurnSecondaries = useAppStore((s) => s.drawTurnSecondaries);
  const replaceSecondary = useAppStore((s) => s.replaceSecondary);
  const scoreSecondaryCard = useAppStore((s) => s.scoreSecondaryCard);
  const discardSecondaryForCp = useAppStore((s) => s.discardSecondaryForCp);
  const showToast = useAppStore((s) => s.showToast);

  const [physicalOpen, setPhysicalOpen] = useState(false);

  const stages = getTeachingStages(battle);
  const side = getSideLabels(battle);
  const hand = battle.activeSecondaries;
  const isTactical = (battle.secondaryMode ?? 'tactical') === 'tactical';
  const isMyTurn = battle.activeTurn === 'mine';
  const mustDraw = !scoring && isTactical && !hasDrawnSecondariesThisTurn(battle);

  // 剛抽完就把兩張卡都移進畫面：共用手機或卡片字多時，第二張原本會壓在底部按鈕下面
  const boxRef = useRef<HTMLDivElement>(null);
  const wasMustDraw = useRef(mustDraw);
  useEffect(() => {
    const justDrew = wasMustDraw.current && !mustDraw;
    wasMustDraw.current = mustDraw;
    const box = boxRef.current;
    const cards = box?.querySelectorAll('[data-testid="secondary-card"]');
    if (!justDrew || physicalOpen || !box || !cards?.length) return;
    const delta = scrollDeltaToShow({
      top: box.getBoundingClientRect().top,
      bottom: cards[cards.length - 1].getBoundingClientRect().bottom,
      viewTop: document.querySelector('.gd-header')?.getBoundingClientRect().bottom ?? 0,
      viewBottom: document.querySelector('.guided-action-bar')?.getBoundingClientRect().top ?? window.innerHeight,
    });
    if (delta > 0) window.scrollBy({ top: delta, behavior: 'instant' as ScrollBehavior });
  }, [mustDraw, physicalOpen]);

  if (!stages.secondaries || (scoring && hand.length === 0)) return null;
  // 抽好之後先看兩張卡；還在點實體卡時留在原位，清單才不會從手指下移開
  const physicalCards = !scoring && isTactical && (
    <PhysicalCards battle={battle} open={physicalOpen} onToggle={setPhysicalOpen} />
  );
  const physicalFirst = mustDraw || physicalOpen;
  const todos = scoring
    ? []
    : hand.flatMap((name) => {
        const meta = getSecondaryObjectiveMeta(name);
        const redraw = isTactical && canRedrawFree(battle, name) ? meta?.freeRedraw?.labelZh : undefined;
        return meta && (meta.drawnZh || meta.actionZh || redraw) ? [{ name, meta, redraw }] : [];
      });
  const discardGivesCp = stages.cp && canDiscardForCp(battle);

  return (
    <div ref={boxRef} className="rounded-xl bg-[var(--bg-inset)] p-3 space-y-2" data-testid="guided-secondary-hand">
      <div className="text-sm font-bold" data-testid="secondary-hand-title">
        {getHandTitleZh(side.mine === '我方' ? '我' : side.mine, hand)}
      </div>
      {!scoring && !mustDraw && hand.length > 0 && (
        <p data-testid="secondary-where-to-score" className="text-[13px] leading-relaxed text-[var(--text-muted)]">
          現在不用記分，回合結束的「計分」步驟再記。
        </p>
      )}
      {mustDraw && (
        <button
          type="button"
          data-testid="guided-draw-secondary"
          onClick={drawTurnSecondaries}
          className={`w-full ${accentButton}`}
        >
          抽 {SECONDARY_CARDS_PER_TURN} 張次要任務
        </button>
      )}
      {physicalFirst && physicalCards}

      {hand.map((name) => {
        const meta = getSecondaryObjectiveMeta(name);
        if (!meta) return null;
        const options = getSecondaryVpOptions(battle, meta);
        const later = scoring ? getSecondaryLaterVp(battle, meta) : 0;
        return (
          <div
            key={name}
            data-testid="secondary-card"
            className="space-y-1.5 border-t border-[var(--border-main)] pt-2 text-xs leading-relaxed"
          >
            <div className="text-sm font-semibold">{name}</div>
            <p>{meta.conditionZh}</p>
            {/* The buttons only say how much, so the card keeps saying what earns each amount. */}
            {scoring && (
              <p data-testid="secondary-score-terms" className="font-bold">
                得分：{getSecondaryVpSummaryZh(battle, meta)}。
              </p>
            )}
            {later > 0 && (
              <p data-testid="secondary-later" className="font-bold text-amber-600">
                可以先留著：{side.opponent}回合結束時才算，最多 +{later} 分。現在按「達成」，這張卡就用掉了。
              </p>
            )}
            {!scoring && (
              <p data-testid="secondary-terms" className="text-sm font-bold">
                得分：{getSecondaryVpSummaryZh(battle, meta)}。{whenZh(meta, side)}。
              </p>
            )}
            {scoring && (
              <div className="flex flex-wrap gap-1.5">
                {options.map((vp) => (
                  <button
                    key={vp}
                    type="button"
                    onClick={() => {
                      scoreSecondaryCard(name, vp, isTactical, player);
                      showToast(`「${name}」+${vp} VP`, 'success');
                    }}
                    className={accentButton}
                  >
                    達成 +{vp} 分
                  </button>
                ))}
                {options.length === 0 && (
                  <span className="py-3 text-[var(--text-muted)]">現在不計分，{whenZh(meta, side)}。</span>
                )}
                {isTactical && isMyTurn && (
                  <button
                    type="button"
                    data-testid="secondary-discard"
                    onClick={() => {
                      const res = discardSecondaryForCp(name);
                      showToast(stages.cp ? res.message : `已棄掉「${name}」`, 'info');
                    }}
                    className={quietButton}
                  >
                    {discardGivesCp ? '棄掉，換 1 CP' : '棄掉這張'}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* 兩張卡的條件先列完，再寫各自要先做的事；不然第二張會被推到畫面外 */}
      {todos.map(({ name, meta, redraw }) => (
        <div
          key={name}
          data-testid="secondary-todo"
          className="space-y-1.5 border-t border-[var(--border-main)] pt-2 text-xs leading-relaxed"
        >
          <div className="text-sm font-semibold">「{name.replace(/ \(.*/, '')}」要先知道</div>
          {meta.drawnZh && <p><b>抽到時：</b>{meta.drawnZh}</p>}
          {meta.actionZh && <p><b>動作：</b>{meta.actionZh}</p>}
          {redraw && (
            <button
              type="button"
              data-testid="secondary-free-redraw"
              onClick={() => replaceSecondary(name, 'free')}
              className={quietButton}
            >
              {redraw}
            </button>
          )}
        </div>
      ))}

      {!scoring && hand.some((name) => getSecondaryObjectiveMeta(name)?.actionZh) && <ActionHowTo />}
      {!physicalFirst && physicalCards}

      {!scoring && isTactical && !mustDraw && hand.length > 0 && (
        <details data-testid="secondary-swap" className="text-xs leading-relaxed text-[var(--text-muted)]">
          <summary className="min-h-[44px] py-3 font-bold cursor-pointer">抽到做不到的卡？</summary>
          <p className="pb-2">
            沒完成的卡會留著，下回合再抽 {SECONDARY_CARDS_PER_TURN} 張。{side.mine}回合結束計分時可以棄掉
            {stages.cp ? '，換 1 CP。也可以現在花 1 CP 換一張，整場限 1 次' : ''}。
          </p>
          {stages.cp && canSwapForCp(battle) && (
            <div className="flex flex-wrap gap-1.5">
              {hand.map((name) => (
                <button
                  key={name}
                  type="button"
                  data-testid="secondary-cp-swap"
                  onClick={() => replaceSecondary(name, 'cp')}
                  className={quietButton}
                >
                  花 1 CP 換掉「{name.replace(/ \(.*/, '')}」
                </button>
              ))}
            </div>
          )}
        </details>
      )}
      {!scoring && !isTactical && hand.length < 2 && (
        <p className="text-xs text-[var(--text-muted)]">你選了固定模式，請先到「熟手清單」的計分板選 2 張。</p>
      )}
    </div>
  );
};
