import React, { useEffect, useRef } from 'react';
import { CORE_RULES } from '../../core/builder-engine.ts';
import { getCastBlockZh, type StratagemUser } from '../../core/cast-stratagem.ts';
import { getSideLabels } from '../../core/side-labels.ts';
import { BASIC_REROLL_STRATAGEM_ID, getTeachingStages } from '../../core/teaching-stages.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState } from '../../types/schema.ts';

const REROLL = CORE_RULES.coreStratagems.find((s) => s.id === BASIC_REROLL_STRATAGEM_ID);

/** 擲得不理想時：說清楚「指揮重擲」現在能不能用、扣誰的點數、用完怎麼改數字。 */
export const CommandRerollHint: React.FC<{
  battle: ActiveBattleState;
  /** 擲骰的是哪一方 */
  by: StratagemUser;
  /** 擲骰的部隊；還沒指定就不給 */
  targetInstanceId?: string;
  titleZh: string;
  /** 重擲哪幾顆 */
  howZh: string;
  /** 用完之後要做什麼 */
  afterZh: string;
  checkZh?: string;
  /** 給了就會在玩家停手後把提示捲進畫面；數字一變就重新等 */
  revealKey?: string;
  /** 成功花掉 CP 之後 */
  onUsed?: () => void;
}> = ({ battle, by, targetInstanceId, titleZh, howZh, afterZh, checkZh = '這顆骰還沒重擲過。', revealKey, onUsed }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  // 等玩家按完 −／＋ 再捲，不然按鈕會在手指下面跑掉
  useEffect(() => {
    if (!revealKey) return;
    const timer = setTimeout(() => boxRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 900);
    return () => clearTimeout(timer);
  }, [revealKey]);
  const { castStratagem, showToast, touchLocked, showTouchLockedToast } = useAppStore();
  if (!REROLL || !getTeachingStages(battle).cp) return null;
  const shared = battle.dualViewMode === 'single-phone';
  const side = getSideLabels(battle);
  const ownerZh = shared ? (by === 'mine' ? side.mine : side.opponent) : '你';
  const cp = by === 'mine' ? battle.myCp : battle.oppCp;
  const blockedZh = getCastBlockZh(battle, REROLL, by, targetInstanceId);

  return (
    <div
      ref={boxRef}
      data-testid="command-reroll-hint"
      data-usable={!blockedZh}
      className={`scroll-mb-3 rounded-xl border px-3 py-2 space-y-1.5 text-sm leading-relaxed ${
        blockedZh ? 'border-[var(--border-main)] bg-[var(--bg-inset)]' : 'border-[var(--accent-gold)]/60 bg-[var(--accent-gold-bg)]'
      }`}
    >
      {blockedZh ? (
        <p>
          <b>{titleZh}「指揮重擲」現在不能用：</b>
          {shared ? blockedZh.replace(/你/g, ownerZh) : blockedZh}。
        </p>
      ) : (
        <>
          <p>
            <b>{titleZh}可以用「指揮重擲」：</b>
            {howZh}
            {ownerZh}有 {cp} CP。
          </p>
          <p className="text-xs"><b>請自行確認：</b>{checkZh}</p>
          <button
            type="button"
            data-testid="command-reroll-use"
            onClick={() => {
              if (touchLocked) {
                showTouchLockedToast();
                return;
              }
              const res = castStratagem(REROLL, targetInstanceId, by);
              showToast(
                res.ok
                  ? `${shared ? ownerZh : ''}已使用「指揮重擲」，花 ${REROLL.cp} CP。${afterZh}`
                  : `「指揮重擲」：${res.error ?? '現在不能用'}`,
                res.ok ? 'success' : 'warn'
              );
              if (res.ok) onUsed?.();
            }}
            className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] font-black cursor-pointer"
          >
            {shared ? ownerZh : ''}花 {REROLL.cp} CP 重擲
          </button>
        </>
      )}
    </div>
  );
};
