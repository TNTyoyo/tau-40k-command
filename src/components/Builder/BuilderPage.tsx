import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { checkAddableUnits, CORE_RULES, evaluateRoster } from '../../core/builder-engine.ts';
import { copyText } from '../../core/clipboard.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { buildPlainValidationFixes, type PlainFixItem } from '../../core/plain-fix-helper.ts';
import { getLeadOptions } from '../../core/roster-attachments.ts';
import { encodeRosterShareCode } from '../../core/rosz-parser.ts';
import { getUnlockedDispositionsForRoster } from '../../data/mission-deck-11e.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { BattleSizeId } from '../../types/schema.ts';
import { ConfigStep } from './ConfigStep.tsx';
import { PickStep, type PickFilter } from './PickStep.tsx';

/** Problems that are solved by picking different models; everything else belongs to the configure step. */
const PICK_ISSUE_CODES = ['OVER_POINTS', 'UNIT_COPY_EXCEEDED'];

export const BuilderPage: React.FC = () => {
  const {
    roster,
    builderStep,
    setBuilderStep,
    updateRosterMeta,
    toggleDetachment,
    setDetachments,
    removeUnitFromRoster,
    updateRosterUnit,
    setUnitAttachment,
    setWarlord,
    fixIllegalWargear,
    startNewBattleWizard,
    showToast,
    replacedRoster,
    removedUnits,
    restoreRemovedUnit,
    restoreReplacedRoster,
    friendBuild,
    finishFriendBuild,
  } = useAppStore();
  const [filter, setFilter] = useState<PickFilter>('ALL');
  const fixRef = useRef<HTMLDivElement | null>(null);

  const factionConfig = useMemo(() => getFactionConfig(roster.factionId), [roster.factionId]);
  const faction = factionConfig.baseline;
  const summary = useMemo(
    () => evaluateRoster(roster, faction, factionConfig.validators),
    [roster, faction, factionConfig.validators]
  );
  const allFixes = useMemo(() => buildPlainValidationFixes(roster, faction, summary), [roster, faction, summary]);
  const checks = useMemo(
    () => checkAddableUnits(roster, faction, summary.remainingPoints),
    [roster, faction, summary.remainingPoints]
  );
  const dispositions = useMemo(() => getUnlockedDispositionsForRoster(roster, faction), [roster, faction]);
  const selectedDisposition =
    roster.selectedDisposition && dispositions.includes(roster.selectedDisposition)
      ? roster.selectedDisposition
      : dispositions[0];

  const lastRemoved = removedUnits[0]?.factionId === roster.factionId ? removedUnits[0] : undefined;
  const removedName = faction.units.find((u) => u.id === lastRemoved?.unit.unitId)?.nameZh;
  const canRestore = replacedRoster !== null && replacedRoster.factionId === roster.factionId;
  const isEmpty = roster.units.length === 0;
  const step = isEmpty ? 'pick' : builderStep;
  const fixes = step === 'pick' ? allFixes.filter((f) => PICK_ISSUE_CODES.includes(f.code)) : allFixes;
  const blocking = allFixes.filter((f) => f.severity === 'error' || f.code === 'NO_WARLORD');
  const canStartBattle = !isEmpty && summary.isValid && blocking.length === 0;
  const isOverPoints = summary.remainingPoints < 0;
  const pct = Math.min(100, Math.round((summary.totalPoints / Math.max(1, summary.sizeRules.pointsLimit)) * 100));

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [step]);

  // 問題處理完了，「先看上面的提醒」就不該還掛在畫面上
  const blockToastId = useRef<number | null>(null);
  useEffect(() => {
    const { toast, dismissToast } = useAppStore.getState();
    if (toast && toast.id === blockToastId.current) dismissToast();
  }, [blocking[0]?.id]);

  const goToPick = (nextFilter: PickFilter = 'ALL') => {
    setFilter(nextFilter);
    setBuilderStep('pick');
  };

  const applyFix = (fix: PlainFixItem) => {
    const id = fix.targetInstanceId;
    switch (fix.actionType) {
      case 'SET_WARLORD':
      case 'KEEP_FIRST_WARLORD':
        if (id) setWarlord(id);
        break;
      case 'REMOVE_LAST_UNIT':
      case 'REMOVE_EXCESS_COPY':
        if (id) removeUnitFromRoster(id, true);
        break;
      case 'ATTACH_SUPPORT': {
        const target = id && getLeadOptions(roster, faction, id).find((o) => o.canAttach);
        if (target) setUnitAttachment(id, target.instanceId);
        break;
      }
      case 'SWITCH_TO_INCURSION':
        updateRosterMeta({ battleSize: 'incursion' });
        break;
      case 'SWITCH_TO_STRIKE_FORCE':
        updateRosterMeta({ battleSize: 'strike-force' });
        break;
      case 'KEEP_FIRST_DETACHMENT':
        roster.selectedDetachmentIds.slice(1).forEach((detId) => toggleDetachment(detId));
        break;
      case 'SWITCH_DETACHMENT':
        if (fix.targetDetachmentId) setDetachments([fix.targetDetachmentId]);
        break;
      case 'REMOVE_LAST_ENHANCEMENT':
      case 'REMOVE_ENHANCEMENT':
        if (id) updateRosterUnit(id, (ru) => ({ ...ru, enhancementId: undefined }));
        break;
      case 'FIX_WARGEAR':
        fixIllegalWargear();
        break;
      case 'FILTER_CHARACTER':
        goToPick('CHARACTER');
        break;
      case 'ADD_BODYGUARD':
        goToPick();
        break;
      default:
        break;
    }
  };

  const handlePrimary = () => {
    if (isEmpty) {
      showToast('先勾選至少 1 個單位', 'info');
      document.querySelector('[data-testid="pick-list"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (step === 'pick') {
      setBuilderStep('config');
    } else if (canStartBattle) {
      if (friendBuild) finishFriendBuild();
      else startNewBattleWizard();
    } else {
      fixRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const next = blocking[0];
      showToast(`先看上面的提醒：${next?.titleZh ?? '還不能開打'}`, 'warn');
      blockToastId.current = useAppStore.getState().toast?.id ?? null;
    }
  };

  const copyCode = async () => {
    const code = encodeRosterShareCode({ ...roster, ...(selectedDisposition ? { selectedDisposition } : {}) });
    if (await copyText(code)) showToast('已複製軍表代碼，請對手在「選對手開戰」貼上', 'success');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4" data-testid="model-checklist-builder">
      {friendBuild && (
        <section
          data-testid="friend-build-banner"
          className="rounded-2xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] px-3 py-2.5 flex items-center justify-between gap-3"
        >
          <p className="min-w-0 text-sm leading-snug">
            <b className="block">換朋友組軍隊</b>
            組好會回到開打前的問題。你自己的軍表收好了，不會被改到。
          </p>
          <button
            type="button"
            data-testid="friend-build-cancel"
            onClick={() => finishFriendBuild(false)}
            className="min-h-[44px] px-2 shrink-0 text-sm font-bold underline underline-offset-4 cursor-pointer"
          >
            取消
          </button>
        </section>
      )}
      <section className="gd-muster-head rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 space-y-2.5">
        <label className="flex items-center justify-between gap-3 text-sm font-bold">
          這場打多大？
          <select
            data-testid="roster-size-select"
            aria-label="對戰規模"
            value={roster.battleSize}
            onChange={(e) => updateRosterMeta({ battleSize: e.target.value as BattleSizeId })}
            className="tac-input min-h-[44px] px-2 text-sm font-bold"
          >
            {Object.values(CORE_RULES.battleSizes)
              .sort((a, b) => a.pointsLimit - b.pointsLimit)
              .map((size) => (
                <option key={size.id} value={size.id}>
                  {size.pointsLimit.toLocaleString('en-US')} 分{size.id === 'practice-500' ? '（練習）' : ''}
                </option>
              ))}
          </select>
        </label>
        <div className="gd-gauge w-full h-2 bg-[var(--bg-inset)] overflow-hidden">
          <div
            className="h-full transition-all duration-200"
            style={{ width: `${pct}%`, backgroundColor: isOverPoints ? '#ef4444' : 'var(--faction-primary)' }}
          />
        </div>
      </section>

      {/* 往下捲時只留這一條：總分、剩幾分和兩個步驟 */}
      <div
        data-testid="builder-sticky"
        className="builder-sticky sticky top-[calc(3.5rem+var(--safe-top))] z-30 flex items-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 backdrop-blur-md p-1.5 shadow-md"
      >
        <div className="shrink-0 pl-1.5 leading-tight">
          <div className="whitespace-nowrap">
            <span
              data-testid="builder-total-points"
              className={`font-display text-lg font-black tabular-nums ${isOverPoints ? 'text-red-500' : ''}`}
            >
              {summary.totalPoints}
            </span>
            <span className="text-xs text-[var(--text-muted)]"> / {summary.sizeRules.pointsLimit.toLocaleString('en-US')}</span>
          </div>
          <div
            className={`text-xs font-bold whitespace-nowrap ${isOverPoints ? 'text-red-500' : 'text-[var(--status-ok-text)]'}`}
          >
            {isOverPoints ? `超分 ${-summary.remainingPoints} 分` : `剩 ${summary.remainingPoints} 分`}
          </div>
        </div>
        <div className="grid flex-1 min-w-0 grid-cols-2 gap-1 rounded-xl bg-[var(--bg-inset)] p-1">
          {(
            [
              ['pick', '1 選模型'],
              ['config', `2 已選（${roster.units.length}）`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`builder-step-${id}`}
              aria-pressed={step === id}
              disabled={id === 'config' && isEmpty}
              onClick={() => setBuilderStep(id)}
              className={`min-h-[44px] rounded-lg px-0.5 text-[13px] font-black whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                step === id
                  ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {fixes.length > 0 && (
        <section ref={fixRef} className="space-y-2.5 scroll-mt-36" aria-label="規則提醒與一鍵修復">
          {fixes.map((fix) => {
            const isError = fix.severity === 'error';
            return (
              <div
                key={fix.id}
                data-testid={`plain-fix-${fix.code}`}
                className={`rounded-2xl border p-3.5 space-y-2.5 ${
                  isError ? 'border-red-500/60 bg-red-500/10' : 'border-amber-500/60 bg-amber-500/10'
                }`}
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className={`w-4 h-4 mt-0.5 shrink-0 ${isError ? 'text-red-500' : 'text-amber-500'}`}
                  />
                  <div className="min-w-0 space-y-1">
                    <div className={`text-sm font-black ${isError ? 'text-red-500' : 'text-amber-600'}`}>
                      {fix.titleZh}
                    </div>
                    <p className="text-sm leading-snug">{fix.reasonZh}</p>
                  </div>
                </div>
                {fix.actionLabelZh && (
                  <button
                    type="button"
                    onClick={() => applyFix(fix)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-bold hover:border-[var(--faction-primary)] cursor-pointer transition"
                  >
                    {fix.actionLabelZh}
                  </button>
                )}
                {fix.altDetachment && (
                  <button
                    type="button"
                    data-testid={`plain-fix-alt-${fix.code}`}
                    onClick={() => fix.altDetachment && setDetachments([fix.altDetachment.id])}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-bold hover:border-[var(--faction-primary)] cursor-pointer transition"
                  >
                    {fix.altDetachment.labelZh}
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}

      {step === 'pick' ? (
        <PickStep
          faction={faction}
          checks={checks}
          pointsOf={(id) => summary.unitPricing[id]?.totalPoints ?? 0}
          filter={filter}
          onFilterChange={setFilter}
        />
      ) : (
        <>
          {canStartBattle && (
            <p
              data-testid="roster-legal"
              className="rounded-xl border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-3 py-2 text-sm font-bold text-[var(--status-ok-text)]"
            >
              ✓ 這份軍表合法，可以開打
              {summary.remainingPoints > 0 && (
                <span className="block text-xs font-normal">
                  還有 {summary.remainingPoints} 分沒用，不補滿也沒關係。
                </span>
              )}
            </p>
          )}
          {removedName && (
            <button
              type="button"
              data-testid="config-restore-unit"
              onClick={restoreRemovedUnit}
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] px-3 text-sm font-bold cursor-pointer"
            >
              救回剛才移除的「{removedName}」
            </button>
          )}
          {canRestore && (
            <button
              type="button"
              data-testid="config-restore"
              onClick={restoreReplacedRoster}
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] text-sm font-bold cursor-pointer"
            >
              復原剛才的軍表（{replacedRoster.units.length} 隊）
            </button>
          )}
          <ConfigStep
            faction={faction}
            summary={summary}
            dispositions={dispositions}
            selectedDisposition={selectedDisposition}
            onAddUnits={() => goToPick()}
          />
          <button
            type="button"
            data-testid="checklist-copy-code"
            onClick={copyCode}
            className="w-full min-h-[44px] text-sm font-semibold text-[var(--text-muted)] underline underline-offset-4 cursor-pointer"
          >
            複製軍表代碼給對手
          </button>
        </>
      )}

      <div className="gd-bar guided-action-bar fixed bottom-[calc(67px+max(0.65rem,env(safe-area-inset-bottom)))] lg:bottom-0 left-0 right-0 z-30 border-t border-[var(--border-main)] bg-[var(--bg-surface)] shadow-[0_-6px_20px_rgba(0,0,0,0.22)] px-4 py-2.5">
        <div className="max-w-3xl mx-auto">
          <button
            type="button"
            data-testid="checklist-primary-cta"
            onClick={handlePrimary}
            className="w-full min-h-[52px] rounded-2xl px-4 gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-2 shadow-lg hover:brightness-105 cursor-pointer transition"
          >
            {isEmpty ? (
              '先勾選至少 1 個單位'
            ) : step === 'pick' ? (
              <>
                下一步：配置部隊 <ArrowRight className="w-5 h-5" />
              </>
            ) : canStartBattle ? (
              <>
                {friendBuild ? '組好了，回去開打' : '下一步：選對手開戰'} <ArrowRight className="w-5 h-5" />
              </>
            ) : (
              `先處理上面 ${blocking.length || 1} 個提醒`
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
