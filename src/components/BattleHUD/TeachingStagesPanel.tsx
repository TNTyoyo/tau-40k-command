import React from 'react';
import { RuleText } from '../../core/glossary-parser.tsx';
import { getTeachingStages, TEACHING_STAGES } from '../../core/teaching-stages.ts';
import type { ActiveBattleState, TeachingStageId } from '../../types/schema.ts';
import { SwitchRow } from '../common/SwitchRow.tsx';

/** Lets a friend add the skipped rules one group at a time instead of all at once. */
export const TeachingStagesPanel: React.FC<{
  battle: ActiveBattleState;
  onToggle: (stage: TeachingStageId, on: boolean) => void;
  onAllOn: () => void;
  /** The rule of the army on screen, so "faction rules" is not an empty phrase */
  armyRuleNameZh?: string;
  armyRuleTextZh?: string;
}> = ({ battle, onToggle, onAllOn, armyRuleNameZh, armyRuleTextZh }) => {
  const stages = getTeachingStages(battle);
  const onCount = Object.values(stages).filter(Boolean).length;
  return (
    <details
      data-testid="teaching-stages"
      className="gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)]"
    >
      <summary className="min-h-[48px] px-4 py-3 text-sm font-bold cursor-pointer">
        玩熟了，逐項加回規則（{onCount}/{TEACHING_STAGES.length}）
      </summary>
      <div className="px-3 pb-3 space-y-1.5">
        <p className="px-1 text-xs text-[var(--text-muted)] leading-relaxed">
          建議第 1 回合只玩移動和射擊，第 2 回合起一次加一項。
        </p>
        {TEACHING_STAGES.map(({ id, labelZh, hintZh }) => (
          <SwitchRow
            key={id}
            testId={`teaching-stage-${id}`}
            label={labelZh}
            hint={id === 'armyRules' && armyRuleNameZh ? `你這軍團的招牌規則：${armyRuleNameZh}。` : hintZh}
            checked={stages[id]}
            onChange={(on) => onToggle(id, on)}
          />
        ))}
        {armyRuleTextZh && (
          <details data-testid="teaching-army-rule" className="px-1 text-xs leading-relaxed">
            <summary className="min-h-[44px] py-3 font-bold cursor-pointer">「{armyRuleNameZh}」是什麼？</summary>
            <p className="pb-2">
              <RuleText text={armyRuleTextZh} />
            </p>
          </details>
        )}
        {battle.simplifiedGame && (
          <button
            type="button"
            data-testid="guided-toggle-simplified"
            onClick={onAllOn}
            className="w-full min-h-[44px] text-sm font-bold text-[var(--faction-text)] underline underline-offset-4 cursor-pointer"
          >
            全部打開，玩完整規則
          </button>
        )}
      </div>
    </details>
  );
};
