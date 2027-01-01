import React from 'react';
import { ChevronDown } from 'lucide-react';
import type { LiveUnitState } from '../../types/schema.ts';
import { DieSkull, HitFlash } from '../common/GrimArt.tsx';

interface UnitWoundPanelProps {
  title: string;
  hint?: string;
  units: LiveUnitState[];
  defaultOpen?: boolean;
  testId: string;
  onAdjust: (instanceId: string, delta: number) => void;
  /** Save line per unit, so nobody has to look it up while dice are on the table */
  saves?: Record<string, string>;
}

/** Compact casualty tracker for the guided HUD: one wound at a time, or a whole model. */
export const UnitWoundPanel: React.FC<UnitWoundPanelProps> = ({
  title,
  hint,
  units,
  defaultOpen = false,
  testId,
  onAdjust,
  saves,
}) => {
  const btnClass =
    'min-h-[44px] min-w-[44px] px-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-black cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
  return (
    <details
      open={defaultOpen}
      data-testid={testId}
      className="group rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)]"
    >
      <summary className="min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-sm font-bold cursor-pointer list-none">
        <span>{title}</span>
        <ChevronDown className="w-4 h-4 shrink-0 text-[var(--text-muted)] transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-3 pb-3 space-y-1.5">
        {hint && <p className="text-xs text-[var(--text-muted)] leading-relaxed">{hint}</p>}
        {units.map((u) => {
          const dead = u.currentModels <= 0 || u.deploymentStatus === 'destroyed';
          return (
            <div
              key={u.instanceId}
              className={`relative isolate flex flex-wrap items-center justify-end gap-x-2 gap-y-1 ${dead ? 'opacity-60' : ''}`}
            >
              <HitFlash
                total={dead ? 0 : (u.currentModels - 1) * u.woundsPerModel + u.currentModelWounds}
              />
              {/* 放不下就讓按鈕換到下一行，名稱不擠成直條。「按錯」鈕隱藏時也佔位，所以換行不會跳動 */}
              <div className="flex-1 min-w-[6.5rem]">
                <div className={`text-sm font-semibold ${dead ? 'line-through' : ''}`}>
                  {u.nameZh}
                </div>
                <div className="text-xs text-[var(--text-muted)] tabular-nums">
                  {dead
                    ? <span className="inline-flex items-center gap-1"><DieSkull className="w-3.5 h-3.5" />已陣亡</span>
                    : u.maxModels > 1
                      ? `剩 ${u.currentModels}/${u.maxModels} 模${
                          u.woundsPerModel > 1 ? `・受傷模型 ${u.currentModelWounds}/${u.woundsPerModel} 血` : ''
                        }`
                      : `剩 ${u.currentModelWounds}/${u.woundsPerModel} 血`}
                </div>
                {!dead && saves?.[u.instanceId] && (
                  <div data-testid="wound-row-save" className="text-xs font-bold tabular-nums">{saves[u.instanceId]}</div>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {u.maxModels > 1 && u.woundsPerModel > 1 && (
                  <button
                    type="button"
                    disabled={dead}
                    aria-label={`${u.nameZh} 少 1 個模型`}
                    onClick={() => onAdjust(u.instanceId, -u.currentModelWounds)}
                    className={btnClass}
                  >
                    −1 模
                  </button>
                )}
                <button
                  type="button"
                  disabled={dead}
                  aria-label={`${u.nameZh} 扣 1 血`}
                  onClick={() => onAdjust(u.instanceId, -1)}
                  className={btnClass}
                >
                  −1{u.woundsPerModel > 1 ? ' 血' : ' 模'}
                </button>
                {/* Always takes its space: if it popped in, repeated taps on −1 would land on it and heal */}
                <button
                  type="button"
                  aria-label={`${u.nameZh} 補回 1 血`}
                  onClick={() => onAdjust(u.instanceId, 1)}
                  className={`${btnClass} text-[var(--text-muted)] ${
                    dead || u.currentModels < u.maxModels || u.currentModelWounds < u.woundsPerModel ? '' : 'invisible'
                  }`}
                >
                  按錯 +1
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </details>
  );
};
