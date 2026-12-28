import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { describeDpUsage, getActiveDetachments, isSingle3DpAllowed, pickDetachment, type RosterSummary } from '../../core/builder-engine.ts';
import { getDetachmentUnits } from '../../core/detachment-units.ts';
import { RuleText } from '../../core/glossary-parser.tsx';
import { getDetachmentFocusZh, getDetachmentPlainImpact, getDispositionPlainImpact } from '../../core/plain-fix-helper.ts';
import { plainName } from '../../core/roll-reminders.ts';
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
  const nameOf = plainName;
  const army = roster.units.flatMap((ru) => faction.units.find((u) => u.id === ru.unitId) ?? []);
  // 現在用的排最前面，軍隊裡沒有對應部隊的排最後。只在打開時排一次，不然點了別張，卡片會從手指下跑掉
  const listed = useMemo(() => {
    const used = (d: Detachment) => Number(active.some((a) => a.id === d.id));
    const useless = (d: Detachment) => Number(getDetachmentUnits(d, army)?.kind === 'none');
    return [...faction.detachments].sort((a, b) => used(b) - used(a) || useless(a) - useless(b));
  }, [faction.factionId, open]);
  const handlePick = (det: Detachment) => {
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
            {active.map(plainName).join('＋') || '還沒選分遣隊'}
          </div>
        </div>
        {open ? <ChevronUp className="w-5 h-5 shrink-0" /> : <ChevronDown className="w-5 h-5 shrink-0" />}
      </button>

      {open && (
        <div className="p-3 space-y-3 border-t border-[var(--border-main)]">
          <p data-testid="detachment-dp-plain" className="text-xs font-bold leading-relaxed">
            DP 是「分遣隊點數」：每個分遣隊右邊寫著要花幾 DP。
            {faction.detachments.some((d) => d.dpCost > summary.dpLimit && isSingle3DpAllowed(roster.battleSize, [d])) &&
              '例外：這個規模可以超過上限，改帶一個 3 DP 的，但不能再搭別的。'}
          </p>
          <div className="flex items-center gap-1 text-xs text-[var(--text-muted)] leading-relaxed">
            <span>分遣隊是全軍共用的打法。每個下面都寫了它幫你什麼，挑一個你喜歡的就好。DP 夠就能多選幾個一起用；不夠時，點新的會換掉現在選的。</span>
            <RuleHintPopover
              title="分遣隊點數 (DP)"
              summaryZh="11 版允許混搭多個分遣隊，總 DP 不可超過規模上限（1,000 分 2 DP／2,000 分 3 DP；1,000 分可特例單選 1 個 3 DP 分遣隊），同互斥標籤限擇一。"
              glossaryQuery="DP"
              align="right"
            />
          </div>
          {listed.map((det) => {
            const selected = roster.selectedDetachmentIds.includes(det.id);
            const pick = selected ? undefined : pickDetachment(roster.battleSize, active, det);
            const focus = getDetachmentFocusZh(det);
            const plainImpact = plain(getDetachmentPlainImpact(det));
            const units = getDetachmentUnits(det, army);
            const body = (
              <>
                <span className="flex items-start justify-between gap-2 text-sm font-black">
                  <span>
                    {plainName(det)}
                    {det.nameZh && (
                      <span className="block text-xs font-normal text-[var(--text-muted)]">{det.nameEn}</span>
                    )}
                  </span>
                  <span className="text-xs font-bold shrink-0">
                    {selected ? '✓ 已選 · ' : ''}
                    {det.dpCost} DP
                  </span>
                </span>
                {focus && <span className="block text-sm font-bold text-[var(--faction-text)]">幫助：{focus}</span>}
                {units && (
                  <span
                    data-testid={`det-units-${det.id}`}
                    data-kind={units.kind}
                    className={`block text-xs font-bold leading-relaxed ${units.kind === 'none' ? 'text-amber-600' : ''}`}
                  >
                    {units.textZh}
                  </span>
                )}
                {selected && plainImpact && (
                  <span
                    data-testid={`det-plain-impact-${det.id}`}
                    className="block text-xs text-[var(--text-muted)] leading-relaxed"
                  >
                    {plainImpact}
                  </span>
                )}
              </>
            );
            return (
              <div key={det.id} className={cardClass(selected)}>
                {selected ? (
                  // Reading a chosen card must never switch it off, so only its own button does
                  <div data-testid={`detachment-${det.id}`} data-selected="true" className="p-3 space-y-1">
                    {body}
                    {active.length > 1 && (
                      <button
                        type="button"
                        data-testid={`detachment-drop-${det.id}`}
                        onClick={() => toggleDetachment(det.id)}
                        className="min-h-[44px] text-xs font-bold underline underline-offset-4 cursor-pointer"
                      >
                        不要這個
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid={`detachment-${det.id}`}
                    onClick={() => handlePick(det)}
                    className="w-full min-h-[44px] p-3 text-left space-y-1 cursor-pointer"
                  >
                    {body}
                    {pick && (pick.blockedZh || active.length > 0) && (
                      <span data-testid={`detachment-note-${det.id}`} className="block text-xs font-bold text-amber-600">
                        {pick.blockedZh
                          ? `不能選：${pick.blockedZh}`
                          : pick.removed.length > 0
                            ? `選了會換掉「${pick.removed.map(plainName).join('」「')}」：${
                                det.exclusiveTag && pick.removed.every((d) => d.exclusiveTag === det.exclusiveTag)
                                  ? '規則不准這兩個一起用'
                                  : 'DP 不夠一起用'
                              }`
                            : '可以和現在選的一起用'}
                      </span>
                    )}
                  </button>
                )}
                <RuleDetails title={`完整規則：${(det.ruleNameZh ?? det.ruleName).replace(/\s*（[^）]*）$/, '')}`}>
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
