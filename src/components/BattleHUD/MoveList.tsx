import React, { useState } from 'react';
import { isMoveDone, markMove, moveDoneZh, MOVE_KINDS } from '../../core/move-kind.ts';
import { groupAttachedUnits } from '../../core/unit-groups.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState, MoveKind } from '../../types/schema.ts';

/** 點一隊，選它怎麼走；後面的射擊和衝鋒頁就知道要提醒誰。 */
export const MoveList: React.FC<{ battle: ActiveBattleState; moveOf: (unitId: string) => string }> = ({ battle, moveOf }) => {
  const { updateBattleWithUndo, touchLocked, showTouchLockedToast } = useAppStore();
  const [openId, setOpenId] = useState<string>();
  const groups = groupAttachedUnits(battle.liveUnits.filter((u) => u.deploymentStatus === 'board' && u.currentModels > 0));
  const choose = (ids: string[], kind: MoveKind | undefined) => {
    if (touchLocked) return showTouchLockedToast();
    updateBattleWithUndo((b) => ({ ...b, liveUnits: markMove(b.liveUnits, ids, kind) }));
    setOpenId(undefined);
  };
  return (
    <div data-testid="move-list" className="space-y-1.5">
      <div className="text-xs font-black tracking-wide text-[var(--text-muted)]">走完一隊就點它，選怎麼走的</div>
      {groups.map(({ id, nameZh, members }) => {
        const marked = members.find(isMoveDone);
        const open = openId === id;
        return (
          <div
            key={id}
            data-testid="move-unit"
            className={`rounded-xl border ${marked ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-[var(--border-main)] bg-[var(--bg-inset)]'}`}
          >
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenId(open ? undefined : id)}
              className="w-full min-h-[44px] px-3 flex items-center justify-between gap-2 text-left text-sm text-[var(--text-main)] cursor-pointer"
            >
              <span className="min-w-0 py-1.5 font-semibold">{nameZh}</span>
              <span className="text-xs shrink-0 inline-flex items-center gap-1.5">
                <span className="font-mono-hud text-[var(--text-muted)]">M {moveOf(members[0].unitId)}</span>
                {marked && <b data-testid="move-done" className="text-emerald-500">✓ {moveDoneZh(marked)}</b>}
              </span>
            </button>
            {open && (
              <div role="group" aria-label={`${nameZh}怎麼走`} className="grid grid-cols-4 gap-1.5 px-2 pb-2">
                {MOVE_KINDS.map(({ id: kind, labelZh }) => {
                  const on = marked?.moveKind === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      data-testid={`move-${kind}`}
                      aria-pressed={on}
                      onClick={() => choose(members.map((u) => u.instanceId), on ? undefined : kind)}
                      className={`min-h-[44px] rounded-xl border text-sm font-bold cursor-pointer ${
                        on
                          ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)]'
                      }`}
                    >
                      {labelZh}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
