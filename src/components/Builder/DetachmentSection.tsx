import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { describeDpUsage, getActiveDetachments, pickDetachment, type RosterSummary } from '../../core/builder-engine.ts';
import { formatDetachmentDisplayForFaction } from '../../core/faction-registry.ts';
import { RuleText } from '../../core/glossary-parser.tsx';
import { getDetachmentPlainImpact, getDispositionPlainImpact } from '../../core/plain-fix-helper.ts';
import { FORCE_DISPOSITION_MAP } from '../../data/mission-deck-11e.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { Detachment, FactionBaselineData, ForceDispositionId } from '../../types/schema.ts';
import { RuleHintPopover } from '../common/RuleHintPopover.tsx';

const plain = (text: string) => text.replace(/^這會影響什麼：/, '');

const cardClass = (active: boolean) =>
  `rounded-xl border ${
    active
      ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)]'
      : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
  }`;

const RuleDetails: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <details className="border-t border-[var(--border-main)]">
    <summary className="min-h-[44px] px-3 py-3 text-xs font-bold text-[var(--text-muted)] cursor-pointer">{title}</summary>
    <div className="px-3 pb-3 text-sm leading-relaxed whitespace-pre-line">{children}</div>
  </details>
);

/** Detachment, army rule and Force Disposition: decided once per army, so it sits above the units. */
export const DetachmentSection: React.FC<{
  faction: FactionBaselineData;
  summary: RosterSummary;
  dispositions: ForceDispositionId[];
  selectedDisposition?: ForceDispositionId;
}> = ({ faction, summary, dispositions, selectedDisposition }) => {
  const { roster, toggleDetachment, setDetachments, setRosterDisposition, showToast } = useAppStore();
  const [open, setOpen] = useState(false);
  const active = getActiveDetachments(roster, faction);
  const nameOf = (d: Detachment) => d.nameZh ?? d.nameEn;
  const handlePick = (det: Detachment) => {
    if (roster.selectedDetachmentIds.includes(det.id)) {
      toggleDetachment(det.id);
      return;
    }
    const { ids, removed, blockedZh } = pickDetachment(roster.battleSize, active, det);
    if (blockedZh) {
      showToast(`不能選「${nameOf(det)}」：${blockedZh}`, 'warn');
      return;
    }
    setDetachments(ids);
    showToast(
      removed.length > 0
        ? `已換成「${nameOf(det)}」，取消了「${removed.map(nameOf).join('、')}」`
        : `已選「${nameOf(det)}」`,
      'success'
    );
  };
  const armyRules = faction.armyRules?.length
    ? faction.armyRules.map((r) => ({ id: r.id, name: r.nameZh || r.nameEn, text: r.textZh || r.textEn }))
    : [
        {
          id: 'army-rule',
          name: faction.armyRuleNameZh ?? faction.armyRuleNameEn,
          text: faction.armyRuleTextZh ?? faction.armyRuleTextEn,
        },
      ];

  return (
    <section
      data-testid="detachment-section"
      className="gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)]"
    >
      <button
        type="button"
        data-testid="detachment-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[64px] p-3 flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="min-w-0 space-y-0.5">
          <div className="text-xs text-[var(--text-muted)]">
            分遣隊（Detachment）· {describeDpUsage(roster.battleSize, active, summary.dpLimit)}
          </div>
          <div className="text-sm font-black leading-snug">
            {active.map((d) => d.nameZh ?? d.nameEn).join('＋') || '還沒選分遣隊'}
          </div>
        </div>
        {open ? <ChevronUp className="w-5 h-5 shrink-0" /> : <ChevronDown className="w-5 h-5 shrink-0" />}
      </button>

      {open && (
        <div className="p-3 space-y-3 border-t border-[var(--border-main)]">
          <div className="flex items-center gap-1 text-xs text-[var(--text-muted)] leading-relaxed">
            <span>分遣隊決定全軍的額外規則、強化與計謀。</span>
            <RuleHintPopover
              title="分遣隊點數 (DP)"
              summaryZh="11 版允許混搭多個分遣隊，總 DP 不可超過規模上限（1,000 分 2 DP／2,000 分 3 DP；1,000 分可特例單選 1 個 3 DP 分遣隊），同互斥標籤限擇一。"
              glossaryQuery="DP"
              align="right"
            />
          </div>
          {faction.detachments.map((det) => {
            const selected = roster.selectedDetachmentIds.includes(det.id);
            const pick = selected ? undefined : pickDetachment(roster.battleSize, active, det);
            return (
              <div key={det.id} className={cardClass(selected)}>
                <button
                  type="button"
                  data-testid={`detachment-${det.id}`}
                  aria-pressed={selected}
                  onClick={() => handlePick(det)}
                  className="w-full min-h-[44px] p-3 text-left space-y-1 cursor-pointer"
                >
                  <span className="flex items-center justify-between gap-2 text-sm font-black">
                    <span>{formatDetachmentDisplayForFaction(det, faction.factionId)}</span>
                    <span className="text-xs font-bold shrink-0">
                      {selected ? '已選 · ' : ''}
                      {det.dpCost} DP
                    </span>
                  </span>
                  <span
                    data-testid={`det-plain-impact-${det.id}`}
                    className="block text-xs text-[var(--text-muted)] leading-relaxed"
                  >
                    {plain(getDetachmentPlainImpact(det))}
                  </span>
                  {pick && (pick.blockedZh || pick.removed.length > 0) && (
                    <span data-testid={`detachment-note-${det.id}`} className="block text-xs font-bold text-amber-600">
                      {pick.blockedZh ? `不能選：${pick.blockedZh}` : `選這個會換掉「${pick.removed.map(nameOf).join('、')}」`}
                    </span>
                  )}
                </button>
                <RuleDetails title={`完整規則：${det.ruleNameZh ?? det.ruleName}`}>
                  <RuleText text={det.ruleTextZh ?? det.ruleText} />
                </RuleDetails>
              </div>
            );
          })}

          {dispositions.length > 0 && (
            <div className="space-y-2">
              <div className="text-sm font-black">兵力態勢（Force Disposition）</div>
              {dispositions.map((id) => {
                const meta = FORCE_DISPOSITION_MAP[id];
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selectedDisposition === id}
                    onClick={() => setRosterDisposition(id)}
                    className={`${cardClass(selectedDisposition === id)} w-full min-h-[52px] p-3 text-left space-y-1 cursor-pointer`}
                  >
                    <span className="block text-sm font-bold">
                      {meta.nameZh} <span className="text-xs text-[var(--text-muted)]">({meta.nameEn})</span>
                    </span>
                    <span className="block text-xs text-[var(--text-muted)]">
                      {plain(getDispositionPlainImpact(id))}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className={cardClass(false)}>
            {armyRules.map((rule) => (
              <RuleDetails key={rule.id} title={`軍團規則：${rule.name}`}>
                <RuleText text={rule.text} />
              </RuleDetails>
            ))}
            {faction.droneGlobalNoteZh && (
              <RuleDetails title="無人機通用規則">
                <RuleText text={faction.droneGlobalNoteZh} />
              </RuleDetails>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
