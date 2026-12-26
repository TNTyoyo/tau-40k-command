import React from 'react';
import { isBelowHalfStrength } from '../../core/battle-engine.ts';
import { isLedUnitAlive } from '../../core/formation-engine.ts';
import type { LiveUnitState } from '../../types/schema.ts';

/** Units that must test in this Command phase, plus those still shocked; tap the result of the 2D6 roll. */
export const BattleShockList: React.FC<{
  owner: string;
  units: LiveUnitState[];
  onSet: (instanceId: string, shocked: boolean) => void;
}> = ({ owner, units, onSet }) => {
  const list = units.filter(
    (u) =>
      u.deploymentStatus === 'board' &&
      u.currentModels > 0 &&
      !isLedUnitAlive(u, units) &&
      (u.isBattleShocked || isBelowHalfStrength(u))
  );
  if (list.length === 0) return null;
  return (
    <div data-testid="battle-shock-list" className="rounded-xl border border-red-500/50 bg-red-500/10 p-3 space-y-2 text-sm">
      <div className="font-bold">{owner}要測戰鬥震懾的部隊</div>
      <p className="text-xs leading-relaxed text-[var(--text-muted)]">
        每隊擲 2D6，達到領導力（Ld）就沒事。沒過的按「震懾」：OC 變 0、不能用計謀、不能做動作。
      </p>
      {list.map((u) => (
        <div key={u.instanceId} className="flex items-center justify-between gap-2">
          <span className="min-w-0 font-semibold">{u.nameZh}</span>
          <span className="flex gap-1 shrink-0">
            {([false, true] as const).map((shocked) => (
              <button
                key={String(shocked)}
                type="button"
                aria-pressed={u.isBattleShocked === shocked}
                aria-label={`${u.nameZh} ${shocked ? '震懾' : '通過'}`}
                onClick={() => onSet(u.instanceId, shocked)}
                className={`min-h-[44px] min-w-[52px] px-2 rounded-xl border text-xs font-black cursor-pointer ${
                  u.isBattleShocked === shocked
                    ? shocked
                      ? 'border-red-500 bg-red-700 text-white'
                      : 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                }`}
              >
                {shocked ? '震懾' : '通過'}
              </button>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
};
