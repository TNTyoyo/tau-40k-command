import React from 'react';
import { getSecondaryObjectiveMeta } from '../../data/battle-presets.ts';
import { getEffectivePrimaryMissions } from '../../data/mission-deck-11e.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState } from '../../types/schema.ts';

/** Tasks of the army on screen that need an action or a marker on the table. */
export function getActionTasks(battle: ActiveBattleState, withSecondaries: boolean): { id: string; nameZh: string; textZh: string }[] {
  const mission = getEffectivePrimaryMissions(battle.missionSetup)[battle.viewingPlayer ?? 'A'];
  return [
    ...(mission?.actionZh ? [{ id: mission.id, nameZh: mission.nameZh, textZh: mission.actionZh }] : []),
    ...(withSecondaries ? battle.activeSecondaries : []).flatMap((name) => {
      const textZh = getSecondaryObjectiveMeta(name)?.actionZh;
      return textZh ? [{ id: name, nameZh: name.replace(/ \(.*/, ''), textZh }] : [];
    }),
  ];
}

/** How many times each mission action is done, so nobody has to remember it until scoring. */
export const ActionTally: React.FC<{ battle: ActiveBattleState; withSecondaries: boolean }> = ({
  battle,
  withSecondaries,
}) => {
  const adjustActionTally = useAppStore((s) => s.adjustActionTally);
  const tasks = getActionTasks(battle, withSecondaries);
  if (tasks.length === 0) return null;
  const btn =
    'w-11 min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-base font-black cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed';
  return (
    <div data-testid="action-tally" className="space-y-2">
      {tasks.map((t) => {
        const n = battle.actionTally?.[`${battle.viewingPlayer ?? 'A'}:${t.id}`] ?? 0;
        return (
          <div key={t.id} className="space-y-1">
            <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
              <span className="flex-1 min-w-[6.5rem] text-sm font-bold">{t.nameZh}：做了幾次？</span>
              <span className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={n === 0}
                  aria-label={`${t.nameZh}減 1 次`}
                  onClick={() => adjustActionTally(t.id, -1)}
                  className={btn}
                >
                  −
                </button>
                <span className="min-w-12 text-center text-base font-black tabular-nums">{n} 次</span>
                <button
                  type="button"
                  aria-label={`${t.nameZh}加 1 次`}
                  onClick={() => adjustActionTally(t.id, 1)}
                  className={btn}
                >
                  +
                </button>
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">{t.textZh}</p>
          </div>
        );
      })}
    </div>
  );
};
