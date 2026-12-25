import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  GraduationCap,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { TUTORIAL_STAGES } from '../../data/tutorial-missions.ts';
import { useAppStore } from '../../store/useAppStore.ts';

export const TutorialPage: React.FC = () => {
  const {
    activeFactionId,
    completedTutorialIds,
    markTutorialStageDone,
    resetTutorialProgress,
    launchCoachMatch,
    roster,
  } = useAppStore();
  const factionConfig = getFactionConfig(activeFactionId);

  const [activeStageIdx, setActiveStageIdx] = useState(() => {
    const firstIncomplete = TUTORIAL_STAGES.findIndex(
      (s) => !completedTutorialIds.includes(s.id)
    );
    return firstIncomplete >= 0 ? firstIncomplete : 0;
  });
  const [stepIdx, setStepIdx] = useState(0);
  const [pickedOptionId, setPickedOptionId] = useState<string | null>(null);

  const stage = TUTORIAL_STAGES[activeStageIdx] ?? TUTORIAL_STAGES[0];
  const currentStep = stage.steps[stepIdx];
  const pickedOpt = currentStep?.options.find((o) => o.id === pickedOptionId);
  const isCorrect = Boolean(pickedOpt?.isCorrect);

  const selectStage = (idx: number) => {
    setActiveStageIdx(idx);
    setStepIdx(0);
    setPickedOptionId(null);
  };

  const handleNextStep = () => {
    if (!isCorrect) return;
    if (stepIdx < stage.steps.length - 1) {
      setStepIdx((i) => i + 1);
      setPickedOptionId(null);
    } else {
      markTutorialStageDone(stage.id);
      if (activeStageIdx < TUTORIAL_STAGES.length - 1) {
        setActiveStageIdx((s) => s + 1);
        setStepIdx(0);
        setPickedOptionId(null);
      }
    }
  };

  const progressPct = Math.round((completedTutorialIds.length / TUTORIAL_STAGES.length) * 100);

  return (
    <div className="space-y-4">
      {/* Coach Hero Header */}
      <section className="tac-card tac-card-accent p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono-hud text-[var(--accent-cyan)]">
              {activeFactionId === 'tau'
                ? 'BEGINNER COACH // 40K 第11版・鈦帝國新手實戰教學'
                : `BEGINNER COACH // 40K 第11版新手實戰教學（以鈦帝國為範例演練通用核心規則 · 目前陣營：${factionConfig.nameZh}）`}
            </div>
            <h1 className="text-xl font-black mt-0.5 flex items-center gap-2">
              <GraduationCap className="w-6 h-6 text-[var(--accent-gold)]" />
              5 關互動小教練（每關約 3 分鐘・固定骰點）
            </h1>
          </div>
          {completedTutorialIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                resetTutorialProgress();
                selectStage(0);
              }}
              className="touch-btn px-3 rounded border border-[var(--border-main)] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> 重置進度
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono-hud">
            <span className="text-[var(--text-muted)]">學習進度</span>
            <span className="font-bold text-[var(--accent-gold)]">
              {completedTutorialIds.length} / {TUTORIAL_STAGES.length} 關 ({progressPct}%)
            </span>
          </div>
          <div className="h-2.5 rounded bg-[var(--bg-inset)] border border-[var(--border-main)] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[var(--accent-gold)] to-[var(--accent-cyan)] transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* 5 Stage Selector Pills */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          {TUTORIAL_STAGES.map((st, idx) => {
            const done = completedTutorialIds.includes(st.id);
            const active = idx === activeStageIdx;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => selectStage(idx)}
                className={`touch-btn p-2.5 rounded border text-left transition cursor-pointer ${
                  active
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)]'
                    : done
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono-hud">
                  <span className="font-black text-[var(--accent-cyan)]">第 {st.stageNumber} 關</span>
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <span className="text-[var(--text-muted)]">{st.durationMin} 分</span>
                  )}
                </div>
                <div className="text-xs font-bold mt-1 line-clamp-2">{st.titleZh}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Stage Content */}
      {stage.isLiveLaunchStage ? (
        <section className="tac-card tac-card-accent p-6 text-center space-y-4">
          <Award className="w-12 h-12 text-[var(--accent-gold)] mx-auto" />
          <h2 className="text-2xl font-black text-[var(--accent-gold)]">{stage.titleZh}</h2>
          <p className="text-sm text-[var(--text-muted)] max-w-xl mx-auto leading-relaxed">
            你已經熟悉 11 版射擊掩體（-1 BS）、FTGG 觀測引導、魔鬼魚下車突擊、隱藏偵測距離與五階段流程！點擊下方按鈕將自動開啟「<b>實戰 HUD 新手教練模式</b>」，使用你目前的【<b>{factionConfig.nameZh}</b>】軍表「<b>{roster.name}</b>」上場，每個階段畫面只會告訴你「現在做這 1 件事」。
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                markTutorialStageDone(stage.id);
                launchCoachMatch();
              }}
              className="min-h-[52px] px-6 py-3 rounded-lg bg-[var(--accent-gold)] text-[var(--bg-page)] font-black text-base inline-flex items-center gap-2 hover:brightness-110 transition cursor-pointer"
            >
              <Play className="w-5 h-5" /> 開啟新手教練模式，用我的軍表打一局！
            </button>
          </div>
        </section>
      ) : (
        currentStep && (
          <section className="tac-card p-4 sm:p-5 space-y-4">
            {/* Step header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-main)] pb-3">
              <div>
                <span className="inline-block px-2.5 py-1 rounded bg-[var(--accent-cyan-bg)] border border-[var(--accent-cyan)]/50 text-xs font-bold text-[var(--accent-cyan)]">
                  第 {stage.stageNumber} 關 · {currentStep.phaseBadge}
                </span>
                <h2 className="text-lg font-black mt-1.5">{stage.titleZh}</h2>
              </div>
              <span className="text-xs font-mono-hud text-[var(--text-muted)]">
                題目 {stepIdx + 1} / {stage.steps.length}
              </span>
            </div>

            {/* Scenario Box */}
            <div className="tac-inset p-4 space-y-3">
              <div className="text-xs font-bold text-[var(--accent-gold)]">目前戰場情境</div>
              <p className="text-sm leading-relaxed">{currentStep.situationZh}</p>

              {currentStep.fixedDiceValues && (
                <div className="pt-2 border-t border-[var(--border-main)] space-y-2">
                  <div className="text-xs font-bold text-[var(--accent-cyan)]">
                    🎲 {currentStep.fixedDiceLabel}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {currentStep.fixedDiceValues.map((val, idx) => (
                      <span
                        key={idx}
                        className="w-11 h-11 rounded-lg border-2 border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] font-mono-hud font-black text-lg flex items-center justify-center"
                      >
                        {val}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Question & Answer Buttons (all >= 48px touch targets!) */}
            <div className="space-y-2.5">
              <div className="text-base font-black">{currentStep.questionZh}</div>
              <div className="space-y-2">
                {currentStep.options.map((opt) => {
                  const selected = pickedOptionId === opt.id;
                  const stateStyle = selected
                    ? opt.isCorrect
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                      : 'border-red-500 bg-red-500/15 text-red-300'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--accent-gold)]';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPickedOptionId(opt.id)}
                      className={`w-full min-h-[52px] p-3.5 rounded-lg border text-left text-sm font-bold flex items-center justify-between gap-3 transition cursor-pointer ${stateStyle}`}
                    >
                      <span>{opt.labelZh}</span>
                      {selected &&
                        (opt.isCorrect ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                        ))}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Coach Feedback & Gate to Next Step */}
            {pickedOpt && (
              <div
                className={`rounded-lg border p-4 space-y-3 ${
                  pickedOpt.isCorrect
                    ? 'border-emerald-500/60 bg-emerald-500/10'
                    : 'border-red-500/60 bg-red-500/10'
                }`}
              >
                <div className="text-sm font-bold leading-relaxed">{pickedOpt.feedbackZh}</div>
                {pickedOpt.isCorrect && (
                  <>
                    <div className="flex items-start gap-2 text-xs text-[var(--accent-gold)] font-bold">
                      <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>教練筆記：{currentStep.coachTakeawayZh}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-lg bg-[var(--accent-gold)] text-[var(--bg-page)] font-black text-sm inline-flex items-center justify-center gap-2 hover:brightness-110 transition cursor-pointer"
                    >
                      {stepIdx < stage.steps.length - 1 ? '答對了！進入下一步' : '本關過關！前往下一關'}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
        )
      )}
    </div>
  );
};
