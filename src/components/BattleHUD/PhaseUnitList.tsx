import React from 'react';
import { Check } from 'lucide-react';
import type { LiveUnitState } from '../../types/schema.ts';

/** Who still has to act this phase: tap a unit to roll for it, tap the box to mark or unmark it. */
export const PhaseUnitList: React.FC<{
  units: LiveUnitState[];
  actedKey: 'hasShot' | 'hasFought';
  onRoll: (instanceId: string) => void;
  onToggleActed: (instanceId: string, acted: boolean) => void;
  /** 打了一部分的隊伍還剩幾把武器沒打 */
  weaponsLeft?: (unit: LiveUnitState) => number;
  /** 剩下的武器不打了 */
  onSkipRest?: (unit: LiveUnitState) => void;
}> = ({ units, actedKey, onRoll, onToggleActed, weaponsLeft, onSkipRest }) => {
  const actedLabel = actedKey === 'hasFought' ? '已近戰' : '已射擊';
  const actedCount = units.filter((u) => u[actedKey] && !weaponsLeft?.(u)).length;
  return (
    <div data-testid="phase-unit-list" className="space-y-1.5">
      <div className="text-xs font-bold text-[var(--text-muted)]">
        {actedKey === 'hasFought'
          ? `只點有貼到敵人（2" 內）的隊伍（${actedLabel} ${actedCount} 隊）`
          : `點單位擲骰（${actedLabel} ${actedCount}/${units.length} 隊）`}
      </div>
      {units.map((u) => {
        const acted = Boolean(u[actedKey]);
        const left = weaponsLeft?.(u) ?? 0;
        return (
          <div
            key={u.instanceId}
            data-acted={acted}
            className={`flex items-stretch rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] transition ${acted && left === 0 ? 'opacity-60' : ''}`}
          >
            <button
              type="button"
              onClick={() => onRoll(u.instanceId)}
              className="min-w-0 flex-1 min-h-[44px] px-3 py-2 text-left text-sm font-semibold cursor-pointer"
            >
              {u.nameZh}
              {actedKey === 'hasFought' && u.hasCharged && !acted && (
                <span data-testid="phase-unit-charged" className="block text-[13px] font-bold text-[var(--faction-text)]">
                  剛衝鋒，先打
                </span>
              )}
              {left > 0 && (
                <span data-testid="phase-unit-weapons-left" className="block text-[13px] font-bold text-[var(--status-warn-text)]">
                  還有 {left} 把武器沒打
                </span>
              )}
            </button>
            {left > 0 && onSkipRest ? (
            <button
              type="button"
              data-testid="phase-unit-skip-rest"
              aria-label={`${u.nameZh} 剩下的武器不打了`}
              onClick={() => onSkipRest(u)}
              className="min-h-[44px] px-3 shrink-0 text-xs font-bold cursor-pointer underline underline-offset-4"
            >
              不打了
            </button>
            ) : (
            <button
              type="button"
              aria-pressed={acted}
              aria-label={acted ? `取消 ${u.nameZh} 的${actedLabel}標記` : `標記 ${u.nameZh} ${actedLabel}`}
              onClick={() => onToggleActed(u.instanceId, !acted)}
              className={`min-h-[44px] min-w-[44px] px-3 shrink-0 inline-flex items-center justify-center gap-1 text-xs font-bold cursor-pointer ${
                acted ? 'text-emerald-500' : 'text-[var(--text-muted)]'
              }`}
            >
              {acted ? (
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
