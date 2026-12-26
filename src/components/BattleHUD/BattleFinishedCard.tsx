import React, { useState } from 'react';
import { RotateCcw, Swords } from 'lucide-react';
import { calculateScoreTotals } from '../../core/battle-engine.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState } from '../../types/schema.ts';
import { DieSkull, Embers } from '../common/GrimArt.tsx';
import { ScoreboardPage } from '../Scoreboard/ScoreboardPage.tsx';
import { RematchDialog } from './RematchDialog.tsx';

/** Shown after the last turn of battle round 5: final score, winner and what to do next. */
export const BattleFinishedCard: React.FC<{ battle: ActiveBattleState }> = ({ battle }) => {
  const { archiveCurrentBattle, undoLastAction, battleUndoStack, showToast, setPaintedBonus } = useAppStore();
  const [rematchOpen, setRematchOpen] = useState(false);
  const totals = calculateScoreTotals(battle);
  const viewing = battle.viewingPlayer ?? 'A';
  const oppSlot = battle.players?.[viewing === 'A' ? 'B' : 'A'];
  const myName = getFactionConfig(battle.factionId).nameZh;
  const oppName = oppSlot?.factionNameZh ?? '對手';
  const verdict =
    totals.myTotal === totals.oppTotal
      ? '平手！'
      : `${totals.myTotal > totals.oppTotal ? myName : oppName} 獲勝！`;

  return (
    <div className="max-w-2xl mx-auto space-y-3.5" data-testid="battle-finished-card">
      <section className="gd-plate gd-plate-focus gd-verdict rounded-2xl border border-[var(--faction-primary)]/60 bg-[var(--bg-surface)] p-5 space-y-4 text-center">
        <div aria-hidden="true" className="gd-fx gd-rays" />
        <Embers />
        <span className="gd-seal">
          <DieSkull className="w-16 h-16" />
        </span>
        <div>
          <div className="text-sm font-bold text-[var(--text-muted)]">5 個回合都打完了，對局結束</div>
          <h2 className="mt-1 text-2xl font-black">{verdict}</h2>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              { key: 'mine', name: myName, total: totals.myTotal, pri: totals.myPrimary, sec: totals.mySecondary, painted: battle.myPaintedBonus },
              { key: 'opponent', name: oppName, total: totals.oppTotal, pri: totals.oppPrimary, sec: totals.oppSecondary, painted: battle.oppPaintedBonus },
            ] as const
          ).map((s, i) => (
            <div key={i} className="rounded-xl bg-[var(--bg-inset)] p-3">
              <div className="break-words leading-tight text-sm font-bold">{s.name}</div>
              <div className="text-3xl font-black tabular-nums">{s.total}</div>
              <div className="text-xs text-[var(--text-muted)]">
                主要 {s.pri}・次要 {s.sec}{s.painted ? '・塗裝 10' : ''}
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={s.painted}
                aria-label={`${s.name}全軍塗好，加 10 分`}
                data-testid={`finish-painted-${s.key}`}
                onClick={() => setPaintedBonus(s.key, !s.painted)}
                className={`mt-2 w-full min-h-[44px] px-1 rounded-xl border text-xs font-bold cursor-pointer ${
                  s.painted
                    ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                }`}
              >
                {s.painted ? '✓ 已加塗裝 10 分' : '全軍塗好？+10 分'}
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          data-testid="finish-save-report"
          onClick={() => {
            archiveCurrentBattle();
            showToast('已存成戰報', 'success');
          }}
          className="w-full min-h-[52px] rounded-2xl gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black cursor-pointer"
        >
          {battle.archivedAt ? '更新並查看戰報' : '存成戰報'}
        </button>
        <button
          type="button"
          data-testid="finish-rematch"
          onClick={() => setRematchOpen(true)}
          className="w-full min-h-[44px] rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)] text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Swords className="w-4 h-4" />
          原軍表再戰一局
        </button>
        {battleUndoStack.length > 0 && (
          <button
            type="button"
            data-testid="finish-undo"
            onClick={undoLastAction}
            className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            還沒打完，回上一步
          </button>
        )}
      </section>
      <details className="gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)]">
        <summary className="min-h-[44px] px-4 py-3 text-sm font-bold cursor-pointer">
          分數不對？修改各回合分數
        </summary>
        <div className="p-2">
          <ScoreboardPage embedded />
        </div>
      </details>
      {rematchOpen && <RematchDialog battle={battle} saveReport onClose={() => setRematchOpen(false)} />}
    </div>
  );
};
