import React from 'react';
import { Check } from 'lucide-react';
import { moveLimitZh } from '../../core/move-kind.ts';
import { describeWaitingZh, type ActingGroup } from '../../core/unit-groups.ts';
import type { LiveUnitState } from '../../types/schema.ts';

/** Who still has to act this phase: tap a unit to roll for it, tap the box to mark or unmark it.
 *  A leader and the squad they joined share one row, as on the movement and charge steps. */
export const PhaseUnitList: React.FC<{
  groups: ActingGroup[];
  actedKey: 'hasShot' | 'hasFought';
  onRoll: (instanceId: string) => void;
  onToggleActed: (units: LiveUnitState[], acted: boolean) => void;
  /** 打了一部分的隊伍還剩幾把武器沒打 */
  weaponsLeft?: (unit: LiveUnitState) => number;
  /** 剩下的不打了 */
  onSkipRest: (units: LiveUnitState[]) => void;
}> = ({ groups, actedKey, onRoll, onToggleActed, weaponsLeft, onSkipRest }) => {
  const actedLabel = actedKey === 'hasFought' ? '已近戰' : '已射擊';
  const actedCount = groups.filter((g) => g.status === 'done').length;
  return (
    <div data-testid="phase-unit-list" className="space-y-1.5">
      <div className="text-xs font-bold text-[var(--text-muted)]">
        {actedKey === 'hasFought'
          ? `只點有貼到敵人（2" 內）的隊伍（${actedLabel} ${actedCount} 隊）`
          : `點單位擲骰（${actedLabel} ${actedCount}/${groups.length} 隊）`}
      </div>
      {groups.map((g) => {
        const done = g.status === 'done';
        const partial = g.status === 'partial';
        const limitZh = actedKey === 'hasShot' && !done ? moveLimitZh(g.members, 'shooting') : undefined;
        return (
          <div
            key={g.id}
            data-acted={done}
            className={`flex items-stretch rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] transition ${done ? 'opacity-60' : ''}`}
          >
            <button
              type="button"
              onClick={() => onRoll((g.waiting[0] ?? g.acting[0]).instanceId)}
              className="min-w-0 flex-1 min-h-[44px] px-3 py-2 text-left text-sm font-semibold cursor-pointer"
            >
              {g.nameZh}
              {actedKey === 'hasFought' && g.status === 'todo' && g.members.some((u) => u.hasCharged) && (
                <span data-testid="phase-unit-charged" className="block text-[13px] font-bold text-[var(--faction-text)]">
                  剛衝鋒，先打
                </span>
              )}
              {limitZh && (
                <span data-testid="phase-unit-limit" className="block text-[13px] font-bold text-[var(--status-warn-text)]">
                  {limitZh}
                </span>
              )}
              {partial && (
                <span data-testid="phase-unit-weapons-left" className="block text-[13px] font-bold text-[var(--status-warn-text)]">
                  {describeWaitingZh(g, weaponsLeft)}
                </span>
              )}
            </button>
            {partial ? (
              <button
                type="button"
                data-testid="phase-unit-skip-rest"
                aria-label={`${g.nameZh} 剩下的武器不打了`}
                onClick={() => onSkipRest(g.waiting)}
                className="min-h-[44px] px-3 shrink-0 text-xs font-bold cursor-pointer underline underline-offset-4"
              >
                不打了
              </button>
            ) : (
              <button
                type="button"
                aria-pressed={done}
                aria-label={done ? `取消 ${g.nameZh} 的${actedLabel}標記` : `標記 ${g.nameZh} ${actedLabel}`}
                onClick={() => onToggleActed(g.acting, !done)}
                className={`min-h-[44px] min-w-[44px] px-3 shrink-0 inline-flex items-center justify-center gap-1 text-xs font-bold cursor-pointer ${
                  done ? 'text-emerald-500' : 'text-[var(--text-muted)]'
                }`}
              >
                {done ? (
                  `✓ ${actedLabel}`
                ) : (
                  <span className="w-5 h-5 rounded-md border border-[var(--border-strong)] flex items-center justify-center">
                    <Check className="w-3.5 h-3.5 opacity-0" />
                  </span>
                )}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
