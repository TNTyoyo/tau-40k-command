import React from 'react';
import { roundsZh } from '../../core/mission-plain.ts';
import { calculateScoreTotals, isRound1PrimaryLocked } from '../../core/battle-engine.ts';
import { roundVpCap } from '../../core/round-score.ts';
import { getSideLabels } from '../../core/side-labels.ts';
import { getTeachingStages } from '../../core/teaching-stages.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import { TermLink } from '../../core/glossary-parser.tsx';
import { getSecondaryVpSummaryZh } from '../../core/secondary-deck.ts';
import { getSecondaryObjectiveMeta } from '../../data/battle-presets.ts';
import { getEffectivePrimaryMissions } from '../../data/mission-deck-11e.ts';
import type { ActiveBattleState, RoundScore } from '../../types/schema.ts';
import { LookupSheet } from '../common/UnitInfoSheet.tsx';

type ScoreField = keyof Omit<RoundScore, 'round'>;

/** Fix any round's score at any step, without walking back through the turn. */
export const ScoreEditSheet: React.FC<{ battle: ActiveBattleState; onClose: () => void }> = ({
  battle,
  onClose,
}) => {
  const updateRoundScore = useAppStore((s) => s.updateRoundScore);
  const side = getSideLabels(battle);
  const totals = calculateScoreTotals(battle);
  const showSecondary =
    getTeachingStages(battle).secondaries ||
    battle.roundScores.some((r) => r.mySecondary > 0 || r.oppSecondary > 0);
  const stages = getTeachingStages(battle);
  const missions = getEffectivePrimaryMissions(battle.missionSetup);
  const mineKey = battle.viewingPlayer ?? 'A';
  const missionRows = [
    { owner: side.mine, mission: missions[mineKey] },
    { owner: side.opponent, mission: missions[mineKey === 'A' ? 'B' : 'A'] },
  ].filter((m) => m.mission);
  const btnClass =
    'min-h-[44px] min-w-[40px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-black cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed';

  const renderField = (row: RoundScore, field: ScoreField, label: string) => {
    const value = row[field];
    const locked =
      row.round === 1 && field.endsWith('Primary') && isRound1PrimaryLocked(battle) && value === 0;
    const set = (v: number) => updateRoundScore(row.round, field, v);
    return (
      <div key={field} className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-sm font-semibold">{label}</span>
        {locked ? (
          <span className="py-3 text-xs text-[var(--text-muted)]">第 1 輪不計</span>
        ) : (
          <span className="flex items-center gap-1 shrink-0">
            {([-5, -1, 0, 1, 5] as const).map((delta) =>
              delta === 0 ? (
                <span
                  key="value"
                  data-testid={`score-edit-${row.round}-${field}`}
                  className="w-7 text-center text-base font-black font-mono-hud tabular-nums"
                >
                  {value}
                </span>
              ) : (
                <button
                  key={delta}
                  type="button"
                  aria-label={`第 ${row.round} 輪${label}${delta < 0 ? '減' : '加'} ${Math.abs(delta)} 分`}
                  disabled={delta < 0 ? value <= 0 : value >= roundVpCap(row.round, field)}
                  onClick={() => set(value + delta)}
                  className={btnClass}
                >
                  {delta > 0 ? `+${delta}` : `−${-delta}`}
                </button>
              )
            )}
          </span>
        )}
      </div>
    );
  };

  return (
    <LookupSheet
      title="修改分數"
      subtitle={`${side.mine} ${totals.myTotal} 分・${side.opponent} ${totals.oppTotal} 分。改完直接關掉就好`}
      testId="score-edit-sheet"
      onClose={onClose}
    >
      <div className="space-y-2">
        {!stages.secondaries && (
          <p data-testid="score-edit-simplified" className="text-xs leading-relaxed text-[var(--text-muted)]">
            簡化模式只算主要任務，不記次要任務。想記的話，回對戰頁打開「次要任務」規則。
          </p>
        )}
        {missionRows.length > 0 && (
          <details data-testid="score-edit-conditions" className="rounded-xl border border-[var(--border-main)]">
            <summary className="min-h-[44px] px-3 py-2.5 text-sm font-bold cursor-pointer">怎樣才得分？</summary>
            <div className="px-3 pb-3 space-y-2 text-xs leading-relaxed">
              {missionRows.map(({ owner, mission }) => (
                <div key={owner}>
                  <b>{owner}主要任務：{mission!.nameZh}</b>
                  <ul>
                    {mission!.scoringBulletsZh.map((line) => (
                      <li key={line}>• {roundsZh(line)}</li>
                    ))}
                  </ul>
                </div>
              ))}
              {stages.secondaries &&
                battle.activeSecondaries.map((name) => {
                  const meta = getSecondaryObjectiveMeta(name);
                  return (
                    meta && (
                      <p key={name}>
                        <b>{side.mine}次要任務：{name}</b>
                        <br />• {meta.conditionZh}（{getSecondaryVpSummaryZh(battle, meta)}）
                      </p>
                    )
                  );
                })}
              <p className="text-[var(--text-muted)]">
                得到的分數叫<TermLink id="basic-vp">VP（勝利點）</TermLink>，打完最高的人贏。
              </p>
            </div>
          </details>
        )}
        {battle.roundScores
          .filter((r) => r.round <= battle.round)
          .slice()
          .reverse()
          .map((row) => (
            <details
              key={row.round}
              open={row.round >= battle.round - 1}
              className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)]"
            >
              <summary className="min-h-[44px] px-3 py-2.5 text-sm font-bold cursor-pointer">
                第 {row.round} 輪・{side.mine} {row.myPrimary + row.mySecondary}：{row.oppPrimary + row.oppSecondary}{' '}
                {side.opponent}
              </summary>
              <div className="px-3 pb-3 space-y-1.5">
                {renderField(row, 'myPrimary', `${side.mine}主要`)}
                {showSecondary && renderField(row, 'mySecondary', `${side.mine}次要`)}
                {renderField(row, 'oppPrimary', `${side.opponent}主要`)}
                {showSecondary && renderField(row, 'oppSecondary', `${side.opponent}次要`)}
              </div>
            </details>
          ))}
      </div>
    </LookupSheet>
  );
};
