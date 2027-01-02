import React from 'react';
import {
  buildInstanceDisplayLabels,
  evaluateDeepStrikeEligibility,
  getAttachedUnitGroup,
} from '../../core/formation-engine.ts';
import type { ArmyRoster, FactionBaselineData, LiveUnitState } from '../../types/schema.ts';

type Status = 'board' | 'strategic-reserves' | 'deep-strike';

/** 快速開始：收合的預備隊選擇，不用時不佔畫面。帶隊的領袖跟著護衛隊走，不另外列。 */
export const QuickReserves: React.FC<{
  owner: string;
  testId: string;
  units: LiveUnitState[];
  roster: ArmyRoster | null;
  faction: FactionBaselineData | undefined;
  /** 超過上限時要寫的話 */
  overText?: string;
  onChange: (instanceId: string, status: Status) => void;
}> = ({ owner, testId, units, roster, faction, overText, onChange }) => {
  const unitMap = new Map((faction?.units ?? []).map((u) => [u.id, u]));
  const labels = buildInstanceDisplayLabels(units);
  const rows = units.filter((u) => !u.attachedToInstanceId && !u.embarkedInInstanceId);
  const held = rows.filter((u) => u.deploymentStatus !== 'board').length;
  return (
    <details data-testid={testId} className="scroll-mt-24">
      <summary className="min-h-[44px] py-2.5 text-sm font-bold cursor-pointer">
        {owner}的預備隊{held > 0 ? `（${held} 隊）` : ''}
      </summary>
      <div className="space-y-2">
        {overText && (
          <p role="alert" className="text-xs font-bold text-[var(--status-warn-text)]">
            {overText}。
          </p>
        )}
        {rows.map((u) => {
          const name = [u, ...getAttachedUnitGroup(u, units).slice(1)]
            .map((x) => labels.get(x.instanceId) ?? x.nameZh)
            .join('＋');
          const deep = evaluateDeepStrikeEligibility(u, units, unitMap, faction, roster).eligible;
          const options: [Status, string][] = [
            ['board', '場上'],
            ['strategic-reserves', '策略預備'],
            ...(deep ? ([['deep-strike', '深打']] as [Status, string][]) : []),
          ];
          return (
            <div key={u.instanceId} data-testid="quick-reserve-row" data-unit-index={units.indexOf(u)} className="space-y-1">
              <div className="text-sm font-semibold">{name}</div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${name}部署方式`}>
                {options.map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    aria-pressed={u.deploymentStatus === st}
                    onClick={() => onChange(u.instanceId, st)}
                    className={`min-h-[44px] px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                      u.deploymentStatus === st
                        ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)]'
                        : 'border-[var(--border-main)] text-[var(--text-muted)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </details>
  );
};
