import React from 'react';
import { useAppStore } from '../../store/useAppStore.ts';
import type { LiveUnitState } from '../../types/schema.ts';

/** Reserves of one army; a unit that arrives shows up in the shooting and fighting lists from then on. */
export const ReservesList: React.FC<{
  owner: string;
  round: number;
  units: LiveUnitState[];
  onArrive: (instanceId: string) => void;
}> = ({ owner, round, units, onArrive }) => {
  const asOneStep = useAppStore((s) => s.asOneStep);
  const waiting = units.filter(
    (u) => (u.deploymentStatus === 'strategic-reserves' || u.deploymentStatus === 'deep-strike') && !u.attachedToInstanceId
  );
  if (waiting.length === 0) return null;
  return (
    <div data-testid="guided-reserves" className="rounded-xl border border-[var(--status-warn-border)] bg-[var(--bg-inset)] p-3 space-y-2">
      <div className="text-sm font-bold">{owner}還有 {waiting.length} 隊在預備隊</div>
      <p className="text-xs leading-relaxed text-[var(--text-muted)]">
        {round < 2 ? '第 2 回合起才能進場。' : '放上桌之後按「進場」，後面的步驟才會出現這一隊。'}
      </p>
      {waiting.map((u) => (
        <div key={u.instanceId} className="flex items-center justify-between gap-2">
          <span className="min-w-0 text-sm font-semibold">
            {u.nameZh}
            <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">
              {u.deploymentStatus === 'deep-strike' ? '深打' : '策略預備隊'}
            </span>
          </span>
          <button
            type="button"
            disabled={round < 2}
            aria-label={`${u.nameZh} 進場`}
            onClick={() =>
              // 帶隊的領袖跟著同一隊進場，算一步
              asOneStep(() =>
                units
                  .filter((x) => x.instanceId === u.instanceId || x.attachedToInstanceId === u.instanceId)
                  .forEach((x) => onArrive(x.instanceId))
              )
            }
            className="min-h-[44px] px-4 shrink-0 rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)] text-sm font-black cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            進場
          </button>
        </div>
      ))}
    </div>
  );
};
