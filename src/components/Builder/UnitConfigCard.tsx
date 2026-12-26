import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, ChevronUp, Crown, Minus, Plus, Trash2 } from 'lucide-react';
import {
  isUnitEligibleForEnhancement,
  resizeRosterUnit,
  type RosterSummary,
} from '../../core/builder-engine.ts';
import { isLeaderDatasheet, isSupportCharacter } from '../../core/formation-engine.ts';
import { formatRoleZh, KeywordPill } from '../../core/glossary-parser.tsx';
import { getEnhancementPlainImpact } from '../../core/plain-fix-helper.ts';
import { getLeadOptions } from '../../core/roster-attachments.ts';
import {
  getEffectiveChoiceCap,
  resolveUnitLoadout,
  type ResolvedUnitLoadout,
} from '../../core/wargear-engine.ts';
import { estimateWeaponOutput } from '../../core/unit-role.ts';
import { TAU_DRONE_CATALOG } from '../../factions/tau/drone-engine.ts';
import { getUnitSigilId } from '../../core/unit-sigil.ts';
import { UnitSigil } from '../common/GrimArt.tsx';
import { useAppStore } from '../../store/useAppStore.ts';
import type {
  Enhancement,
  FactionBaselineData,
  RosterUnit,
  UnitDatasheet,
  WargearChoice,
  WargearOption,
} from '../../types/schema.ts';
import { UnitInfoBody } from '../common/UnitInfoSheet.tsx';
import { describeLeadTargetsZh } from './PickStep.tsx';

interface UnitConfigCardProps {
  faction: FactionBaselineData;
  summary: RosterSummary;
  availableEnhancements: Enhancement[];
  rosterUnit: RosterUnit;
  datasheet: UnitDatasheet;
  labels: Map<string, string>;
  onFindUnits: () => void;
}

/** Above this many choices, one stepper per choice is longer than one picker per model. */
const MAX_STEPPER_ROWS = 12;

const labelOf = (c: WargearChoice) => c.labelZh ?? c.labelEn;
/** Some labels in the data already carry their price */
const pointsNote = (c: WargearChoice) =>
  c.pointsDelta && !/\d+\s*(pts|分)/i.test(labelOf(c)) ? `（+${c.pointsDelta} 分）` : '';

const Section: React.FC<{ title: string; note?: string; children: React.ReactNode }> = ({
  title,
  note,
  children,
}) => (
  <div className="space-y-2">
    <div className="text-sm font-black">
      {title}
      {note && <span className="ml-1.5 text-xs font-semibold text-[var(--text-muted)]">{note}</span>}
    </div>
    {children}
  </div>
);

const optionClass = (active: boolean) =>
  `min-h-[44px] px-3 rounded-xl border text-sm font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
    active
      ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
      : 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-main)]'
  }`;

const selectClass = 'tac-input w-full min-h-[44px] px-3 text-sm font-semibold';

/** The unit's two hardest-hitting weapons; firing modes of the same weapon count once. */
function describeWeaponsZh(loadout: ResolvedUnitLoadout): string {
  const ranked = [...loadout.rangedWeapons, ...loadout.meleeWeapons]
    .filter((e) => !e.weapon.sourceNote)
    .sort(
      (a, b) =>
        estimateWeaponOutput(b.weapon) * b.equippedCount - estimateWeaponOutput(a.weapon) * a.equippedCount
    )
    .map((e) => (e.weapon.nameZh ?? e.weapon.nameEn).replace(/\s*[（(].*$/, ''));
  const names = [...new Set(ranked)];
  const real = names.filter((n) => n !== '近戰武器');
  return (real.length > 0 ? real : names).slice(0, 2).join('、');
}

/** Step 2: one selected unit. Closed it is a one-line summary; open it shows only what this unit can change. */
export const UnitConfigCard: React.FC<UnitConfigCardProps> = ({
  faction,
  summary,
  availableEnhancements,
  rosterUnit,
  datasheet,
  labels,
  onFindUnits,
}) => {
  const {
    roster,
    noviceMode,
    builderOpenUnitId,
    setBuilderOpenUnitId,
    updateRosterUnit,
    removeUnitFromRoster,
    setWarlord,
    setUnitAttachment,
    toggleUnitDrone,
    fixIllegalWargear,
    openCalculatorWithWeapon,
    showToast,
  } = useAppStore();
  const [showEveryModel, setShowEveryModel] = useState(false);

  const id = rosterUnit.instanceId;
  const open = builderOpenUnitId === id;
  const cardRef = useRef<HTMLElement | null>(null);
  // Opening one card closes another, which can push this one off the screen
  useEffect(() => {
    const top = open ? cardRef.current?.getBoundingClientRect().top : undefined;
    if (top !== undefined && (top < 200 || top > window.innerHeight * 0.6)) {
      cardRef.current?.scrollIntoView({ block: 'start' });
    }
  }, [open]);
  const name = labels.get(id) ?? datasheet.nameZh ?? datasheet.nameEn;
  const factionId = faction.factionId;
  const pricing = summary.unitPricing[id];
  const remaining = summary.remainingPoints;
  const updateUnit = (updater: (ru: RosterUnit) => RosterUnit) => updateRosterUnit(id, updater);

  const loadout = useMemo(
    () => resolveUnitLoadout(datasheet, rosterUnit, factionId),
    [datasheet, rosterUnit, factionId]
  );

  // ---- Leading ----
  const isCharacter = datasheet.role === 'Character' || datasheet.role === 'Epic Hero';
  const isLeader = isLeaderDatasheet(datasheet);
  const isSupport = isSupportCharacter(datasheet);
  const attachedTo = roster.leaderAttachments?.[id];
  const leadOptions = open && isLeader ? getLeadOptions(roster, faction, id) : [];
  const leaders = Object.entries(roster.leaderAttachments ?? {})
    .filter(([, bodyguardId]) => bodyguardId === id)
    .map(([leaderId]) => labels.get(leaderId) ?? '');

  // ---- Enhancement ----
  const enhancementOptions = availableEnhancements.filter((e) => isUnitEligibleForEnhancement(datasheet, e));
  const assignedEnhancement = rosterUnit.enhancementId
    ? faction.detachments.flatMap((d) => d.enhancements).find((e) => e.id === rosterUnit.enhancementId)
    : undefined;
  const enhancementLost =
    Boolean(rosterUnit.enhancementId) && !enhancementOptions.some((e) => e.id === rosterUnit.enhancementId);
  const getEnhancementLock = (enh: Enhancement): string => {
    const holders = roster.units.filter((u) => u.enhancementId === enh.id && u.instanceId !== id);
    const maxHolders = enh.isUpgrade ? (enh.maxCopies ?? 3) : 1;
    if (holders.length >= maxHolders) return `已給 ${holders.map((h) => labels.get(h.instanceId)).join('、')}`;
    const usesNewSlot = !(enh.isUpgrade && holders.length > 0);
    if (usesNewSlot && !assignedEnhancement && summary.enhancementSlotsUsed >= summary.maxEnhancements) {
      return `名額已滿 ${summary.enhancementSlotsUsed}/${summary.maxEnhancements}`;
    }
    const shortBy = enh.points - (assignedEnhancement?.points ?? 0) - remaining;
    return shortBy > 0 ? `還差 ${shortBy} 分` : '';
  };

  // ---- Wargear ----
  const unitWideOpts = datasheet.wargearOptions.filter((o) => o.scope === 'unit-wide');
  const leaderOpts = datasheet.wargearOptions.filter((o) => o.scope === 'shasui-only');
  const perModelOpts = datasheet.wargearOptions.filter((o) => o.scope === 'per-model');
  const models = resizeRosterUnit(rosterUnit, datasheet, rosterUnit.modelCount).modelSelections;
  /** Several swaps can share one name ("replace: storm bolter"); then say what each one offers */
  const optionTitle = (opt: WargearOption) => {
    const own = opt.nameZh ?? opt.nameEn;
    if (perModelOpts.filter((o) => (o.nameZh ?? o.nameEn) === own).length < 2) return own;
    const offers = opt.choices.filter((c) => c.id !== opt.defaultChoiceId).map((c) => labelOf(c).replace(/\s*[（(].*$/, ''));
    return `${own} → ${offers.slice(0, 2).join('、')}${offers.length > 2 ? '…' : ''}`;
  };
  const isSquad = rosterUnit.modelCount > 1;
  const useSteppers =
    isSquad && perModelOpts.reduce((n, o) => n + o.choices.length - 1, 0) <= MAX_STEPPER_ROWS;
  const valueOf = (modelIdx: number, opt: WargearOption) =>
    models[modelIdx]?.choices[opt.id] ?? opt.defaultChoiceId;
  const isLeaderOnlyModel = (modelIdx: number, opt: WargearOption) =>
    Boolean(opt.excludeLeaderModel) && isSquad && modelIdx === 0;

  const setModelChoices = (modelIdxs: number[], optionId: string, choiceId: string) =>
    updateUnit((ru) => ({
      ...ru,
      modelSelections: resizeRosterUnit(ru, datasheet, ru.modelCount).modelSelections.map((m, i) =>
        modelIdxs.includes(i) ? { ...m, choices: { ...m.choices, [optionId]: choiceId } } : m
      ),
    }));

  const getPointsLock = (opt: WargearOption, choice: WargearChoice, currentId: string): string | null => {
    const extra =
      (choice.pointsDelta ?? 0) - (opt.choices.find((c) => c.id === currentId)?.pointsDelta ?? 0);
    return extra > 0 && extra > remaining ? `還差 ${extra - remaining} 分` : null;
  };

  const getChoiceLock = (opt: WargearOption, choice: WargearChoice, modelIdx: number): string | null => {
    const current = valueOf(modelIdx, opt);
    if (choice.id === current) return null;
    const { cap, blockedByMinModels } = getEffectiveChoiceCap(choice, rosterUnit.modelCount);
    if (blockedByMinModels) return `滿 ${blockedByMinModels} 人才能拿`;
    const usage = loadout.optionUsage[opt.id];
    if (usage && cap !== undefined && (usage.choiceCounts[choice.id] ?? 0) >= cap) return `最多 ${cap} 個`;
    if (
      usage &&
      opt.groupMaxNonDefault !== undefined &&
      choice.id !== opt.defaultChoiceId &&
      current === opt.defaultChoiceId &&
      usage.nonDefaultUsed >= opt.groupMaxNonDefault
    ) {
      return `這項全隊最多換 ${opt.groupMaxNonDefault} 個`;
    }
    if (
      choice.maxPerModel !== undefined &&
      perModelOpts.filter((o) => valueOf(modelIdx, o) === choice.id).length >= choice.maxPerModel
    ) {
      return `每個模型最多 ${choice.maxPerModel} 個`;
    }
    return getPointsLock(opt, choice, current);
  };

  /** The model that should take one more of a choice: still on the default, fewest swaps so far, sergeant last. */
  const findTaker = (opt: WargearOption, choice: WargearChoice): number | undefined =>
    models
      .map((_, idx) => idx)
      .filter(
        (idx) =>
          !isLeaderOnlyModel(idx, opt) &&
          valueOf(idx, opt) === opt.defaultChoiceId &&
          !getChoiceLock(opt, choice, idx)
      )
      .sort((a, b) => {
        const swaps = (i: number) => perModelOpts.filter((o) => valueOf(i, o) !== o.defaultChoiceId).length;
        return swaps(a) - swaps(b) || Number(a === 0) - Number(b === 0) || a - b;
      })[0];

  const canSwapWholeSquad = (opt: WargearOption) =>
    opt.groupMaxNonDefault === undefined &&
    opt.choices.every(
      (c) =>
        c.maxInUnit === undefined && !c.maxPerNModels && c.maxPerModel === undefined && !c.minUnitModels && !c.pointsDelta
    );

  const hasDrones = Boolean(datasheet.droneRule) && loadout.maxAllowedDrones > 0;
  const needsLeadChoice = isLeader && isSupport && !attachedTo;
  const attention = loadout.issues.length > 0 || enhancementLost || needsLeadChoice;

  const summaryLine = [
    isSquad ? `${rosterUnit.modelCount} 人` : '',
    describeWeaponsZh(loadout),
    rosterUnit.selectedDrones.length > 0 ? `無人機 ×${rosterUnit.selectedDrones.length}` : '',
    assignedEnhancement
      ? `強化：${assignedEnhancement.nameZh ?? assignedEnhancement.nameEn}`
      : enhancementOptions.length > 0
        ? '強化：沒有選'
        : '',
    attachedTo ? `跟「${labels.get(attachedTo) ?? ''}」一隊` : '',
    leaders.length > 0 ? `${leaders.join('、')}帶隊` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article
      data-testid={`unit-card-${datasheet.id}`}
      data-instance={id}
      ref={cardRef}
      data-warlord={rosterUnit.isWarlord || undefined}
      className={`scroll-mt-[215px] gd-plate gd-muster rounded-2xl border bg-[var(--bg-surface)] ${
        attention
          ? 'border-amber-500/70'
          : open
            ? 'border-[var(--faction-primary)]'
            : 'border-[var(--border-main)]'
      }`}
    >
      <button
        type="button"
        data-testid={`unit-card-toggle-${datasheet.id}`}
        aria-expanded={open}
        onClick={() => setBuilderOpenUnitId(open ? null : id)}
        className="w-full min-h-[64px] p-3 flex items-center gap-3 text-left cursor-pointer"
      >
        <UnitSigil id={getUnitSigilId(datasheet.keywords)} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-sm font-black leading-snug">{name}</span>
            {rosterUnit.isWarlord && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                <Crown className="w-3.5 h-3.5" /> 戰帥
              </span>
            )}
          </div>
          <div data-testid="unit-card-summary" className="text-xs text-[var(--text-muted)] leading-relaxed">
            {summaryLine || formatRoleZh(datasheet.role)}
          </div>
          {attention && (
            <div className="text-xs font-bold text-amber-600 inline-flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {needsLeadChoice ? '還沒選要跟哪一隊' : enhancementLost ? '強化已失效' : '裝備需要調整'}
            </div>
          )}
        </div>
        <span className="text-sm font-black tabular-nums shrink-0">{pricing?.totalPoints ?? 0} 分</span>
        {open ? <ChevronUp className="w-5 h-5 shrink-0" /> : <ChevronDown className="w-5 h-5 shrink-0" />}
      </button>

      {open && (
        <div data-testid="unit-card-body" className="p-3 pt-3 space-y-5 border-t border-[var(--border-main)]">
          {loadout.issues.length > 0 && (
            <div className="rounded-xl border border-red-500/60 bg-red-500/10 p-3 space-y-2 text-sm">
              {loadout.issues.map((iss, i) => (
                <p key={i} className="leading-snug">
                  {iss.messageZh}
                </p>
              ))}
              <button
                type="button"
                onClick={() => {
                  const { fixedCount } = fixIllegalWargear(id);
                  showToast(fixedCount > 0 ? `已修正 ${fixedCount} 項裝備` : '沒有可自動修正的裝備', 'info');
                }}
                className={`${optionClass(false)} w-full`}
              >
                自動修正裝備
              </button>
            </div>
          )}

          {datasheet.pointsTiers.length > 1 && (
            <Section title="人數">
              <div className="flex flex-wrap gap-2">
                {datasheet.pointsTiers.map((tier) => {
                  const active = tier.models === rosterUnit.modelCount;
                  const taxes = tier.repetitionTax ?? [];
                  const tax = taxes[Math.min((pricing?.copyIndex ?? 1) - 1, taxes.length - 1)] ?? 0;
                  const extra =
                    tier.basePoints + tax - (pricing?.basePoints ?? 0) - (pricing?.repetitionTax ?? 0);
                  const shortBy = extra > 0 ? Math.max(0, extra - remaining) : 0;
                  return (
                    <button
                      key={tier.models}
                      type="button"
                      data-testid={`unit-size-${tier.models}`}
                      aria-pressed={active}
                      disabled={!active && shortBy > 0}
                      onClick={() => updateUnit((ru) => resizeRosterUnit(ru, datasheet, tier.models))}
                      className={optionClass(active)}
                    >
                      {tier.models} 人 · {tier.basePoints + tax} 分
                      {!active && shortBy > 0 && <span className="block text-xs">還差 {shortBy} 分</span>}
                    </button>
                  );
                })}
              </div>
            </Section>
          )}

          {isLeader && (
            <Section title="帶哪一隊" note={isSupport ? '支援角色一定要跟隊' : '可以不帶'}>
              <div className="space-y-2" data-testid="lead-options">
                {!isSupport && leadOptions.length > 0 && (
                  <button
                    type="button"
                    aria-pressed={!attachedTo}
                    onClick={() => setUnitAttachment(id)}
                    className={`${optionClass(!attachedTo)} w-full text-left`}
                  >
                    單獨行動
                  </button>
                )}
                {leadOptions.map((o) => {
                  const active = attachedTo === o.instanceId;
                  return (
                    <button
                      key={o.instanceId}
                      type="button"
                      data-testid={`lead-${o.instanceId}`}
                      aria-pressed={active}
                      disabled={!active && !o.canAttach}
                      onClick={() => setUnitAttachment(id, o.instanceId)}
                      className={`${optionClass(active)} w-full text-left flex items-center justify-between gap-2`}
                    >
                      <span>{o.nameZh}</span>
                      {active ? (
                        <Check className="w-4 h-4 shrink-0" />
                      ) : (
                        !o.canAttach && <span className="text-xs">{o.disabledReason}</span>
                      )}
                    </button>
                  );
                })}
                {leadOptions.length === 0 && (
                  <div className="rounded-xl bg-[var(--bg-inset)] p-3 space-y-2 text-sm">
                    <p>軍表裡還沒有能帶的部隊。{describeLeadTargetsZh(datasheet, faction)}</p>
                    <button type="button" onClick={onFindUnits} className={`${optionClass(false)} w-full`}>
                      回去加一隊
                    </button>
                  </div>
                )}
              </div>
            </Section>
          )}

          {isCharacter && (
            <button
              type="button"
              data-testid="set-warlord"
              aria-pressed={rosterUnit.isWarlord}
              onClick={() => setWarlord(id)}
              className={`${optionClass(rosterUnit.isWarlord)} w-full inline-flex items-center justify-center gap-1.5`}
            >
              <Crown className="w-4 h-4" />
              {rosterUnit.isWarlord ? '這位是全軍戰帥（Warlord）' : '設為戰帥（Warlord）'}
            </button>
          )}

          {(enhancementOptions.length > 0 || enhancementLost) && (
            <details
              data-testid="enhancement-picker"
              className="rounded-xl border border-[var(--border-main)]"
              open={enhancementLost || undefined}
            >
              <summary className="min-h-[44px] px-3 py-2.5 text-sm font-black cursor-pointer">
                強化（Enhancement）
                <span className="ml-1.5 text-xs font-semibold text-[var(--text-muted)]">
                  {assignedEnhancement
                    ? `${assignedEnhancement.nameZh ?? assignedEnhancement.nameEn}${enhancementLost ? '（目前分遣隊不能用）' : ''}`
                    : '沒有選（選填）'}
                </span>
              </summary>
              <div className="p-3 pt-0 space-y-2">
                {rosterUnit.enhancementId && (
                  <button
                    type="button"
                    onClick={() => updateUnit((ru) => ({ ...ru, enhancementId: undefined }))}
                    className={`${optionClass(false)} w-full text-left`}
                  >
                    不帶強化
                  </button>
                )}
                {enhancementOptions.map((enh) => {
                  const active = rosterUnit.enhancementId === enh.id;
                  const lock = active ? '' : getEnhancementLock(enh);
                  return (
                    <button
                      key={enh.id}
                      type="button"
                      data-testid={`enhancement-option-${enh.id}`}
                      data-name={enh.nameZh ?? enh.nameEn}
                      aria-pressed={active}
                      disabled={Boolean(lock)}
                      onClick={() => updateUnit((ru) => ({ ...ru, enhancementId: enh.id }))}
                      className={`${optionClass(active)} w-full text-left py-2`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span>{enh.nameZh ?? enh.nameEn}</span>
                        <span className="text-xs shrink-0">{lock || `+${enh.points} 分`}</span>
                      </span>
                      <span className="block text-xs font-normal leading-relaxed text-[var(--text-muted)]">
                        {getEnhancementPlainImpact(enh).replace(/^這會影響什麼：\+\d+ 分，/, '')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </details>
          )}

          {datasheet.wargearOptions.length > 0 && (
            <Section title="武器與裝備" note="不改就用預設">
              <div className="space-y-3" data-testid="wargear-options">
                {[...unitWideOpts, ...leaderOpts].map((opt) => {
                  const forLeader = opt.scope === 'shasui-only';
                  const current = forLeader
                    ? valueOf(0, opt)
                    : (rosterUnit.unitWideChoices[opt.id] ?? opt.defaultChoiceId);
                  return (
                    <label key={opt.id} className="block space-y-1">
                      <span className="text-sm font-bold block">
                        {opt.nameZh ?? opt.nameEn}
                        {forLeader && isSquad && (
                          <span className="ml-1.5 text-xs font-semibold text-[var(--text-muted)]">只有隊長</span>
                        )}
                      </span>
                      {opt.ruleSummaryZh && (
                        <span className="text-xs text-[var(--text-muted)] block leading-relaxed">
                          {opt.ruleSummaryZh}
                        </span>
                      )}
                      <select
                        value={current}
                        onChange={(e) => {
                          const choiceId = e.target.value;
                          if (forLeader) setModelChoices([0], opt.id, choiceId);
                          else
                            updateUnit((ru) => ({
                              ...ru,
                              unitWideChoices: { ...ru.unitWideChoices, [opt.id]: choiceId },
                            }));
                        }}
                        className={selectClass}
                      >
                        {opt.choices.map((ch) => {
                          const lock = getPointsLock(opt, ch, current);
                          return (
                            <option key={ch.id} value={ch.id} disabled={Boolean(lock)}>
                              {labelOf(ch)}
                              {pointsNote(ch)}
                              {lock ? `［${lock}］` : ''}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                  );
                })}

                {useSteppers &&
                  perModelOpts.map((opt) => {
                    const takers = models.map((_, i) => i).filter((i) => !isLeaderOnlyModel(i, opt));
                    const base = opt.choices.find((c) => c.id === opt.defaultChoiceId);
                    const onDefault = takers.filter((i) => valueOf(i, opt) === opt.defaultChoiceId).length;
                    return (
                      <div key={opt.id} className="rounded-xl border border-[var(--border-main)] p-3 space-y-2">
                        <div className="text-sm font-bold">{optionTitle(opt)}</div>
                        {opt.ruleSummaryZh && (
                          <p className="text-xs text-[var(--text-muted)] leading-relaxed">{opt.ruleSummaryZh}</p>
                        )}
                        {base && (
                          <div className="flex items-center justify-between gap-2 text-sm text-[var(--text-muted)]">
                            <span>預設：{labelOf(base)}</span>
                            <span className="font-black tabular-nums shrink-0">{onDefault} 人</span>
                          </div>
                        )}
                        {opt.choices
                          .filter((c) => c.id !== opt.defaultChoiceId)
                          .map((ch) => {
                            const holders = takers.filter((i) => valueOf(i, opt) === ch.id);
                            const taker = findTaker(opt, ch);
                            const lock =
                              taker === undefined
                                ? (getChoiceLock(opt, ch, takers.find((i) => valueOf(i, opt) === opt.defaultChoiceId) ?? takers[0]) ??
                                  '')
                                : '';
                            return (
                              <div key={ch.id} className="flex items-center gap-2">
                                <div className="min-w-0 flex-1 text-sm font-semibold leading-snug">
                                  {labelOf(ch)}
                                  {pointsNote(ch)}
                                  {lock && holders.length === 0 && (
                                    <span className="block text-xs font-normal text-[var(--text-muted)]">{lock}</span>
                                  )}
                                </div>
                                {canSwapWholeSquad(opt) && holders.length < takers.length && (
                                  <button
                                    type="button"
                                    onClick={() => setModelChoices(takers, opt.id, ch.id)}
                                    className="min-h-[44px] px-2 text-xs font-bold underline underline-offset-4 cursor-pointer shrink-0"
                                  >
                                    全換
                                  </button>
                                )}
                                <button
                                  type="button"
                                  aria-label={`減少 ${labelOf(ch)}`}
                                  disabled={holders.length === 0}
                                  onClick={() =>
                                    setModelChoices([holders[holders.length - 1]], opt.id, opt.defaultChoiceId)
                                  }
                                  className={`${optionClass(false)} min-w-[44px] !px-0 flex items-center justify-center shrink-0`}
                                >
                                  <Minus className="w-4 h-4" />
                                </button>
                                <span className="w-6 text-center text-sm font-black tabular-nums">{holders.length}</span>
                                <button
                                  type="button"
                                  aria-label={`增加 ${labelOf(ch)}`}
                                  disabled={taker === undefined}
                                  onClick={() => taker !== undefined && setModelChoices([taker], opt.id, ch.id)}
                                  className={`${optionClass(false)} min-w-[44px] !px-0 flex items-center justify-center shrink-0`}
                                >
                                  <Plus className="w-4 h-4" />
                                </button>
                              </div>
                            );
                          })}
                      </div>
                    );
                  })}

                {perModelOpts.length > 0 && useSteppers && !noviceMode && (
                  <button
                    type="button"
                    aria-expanded={showEveryModel}
                    onClick={() => setShowEveryModel((v) => !v)}
                    className={`${optionClass(false)} w-full`}
                  >
                    {showEveryModel ? '收起逐一指定' : '逐一指定每個模型'}
                  </button>
                )}

                {perModelOpts.length > 0 &&
                  (!useSteppers || (showEveryModel && !noviceMode)) &&
                  models.map((m, idx) => {
                    const opts = perModelOpts.filter((o) => !isLeaderOnlyModel(idx, o));
                    if (opts.length === 0) return null;
                    return (
                      <fieldset
                        key={m.modelIndex}
                        className="min-w-0 rounded-xl border border-[var(--border-main)] p-3 space-y-2"
                      >
                        {isSquad && <legend className="px-1 text-xs font-bold">{m.label}</legend>}
                        {opts.map((opt) => (
                          <label key={opt.id} className="block space-y-1">
                            <span className="text-xs text-[var(--text-muted)]">{optionTitle(opt)}</span>
                            <select
                              value={valueOf(idx, opt)}
                              onChange={(e) => setModelChoices([idx], opt.id, e.target.value)}
                              className={selectClass}
                            >
                              {opt.choices.map((ch) => {
                                const lock = getChoiceLock(opt, ch, idx);
                                return (
                                  <option key={ch.id} value={ch.id} disabled={Boolean(lock)}>
                                    {labelOf(ch)}
                                    {pointsNote(ch)}
                                    {lock ? `［${lock}］` : ''}
                                  </option>
                                );
                              })}
                            </select>
                          </label>
                        ))}
                      </fieldset>
                    );
                  })}
              </div>
            </Section>
          )}

          {hasDrones && datasheet.droneRule && (
            <Section title="無人機" note={`${rosterUnit.selectedDrones.length}/${loadout.maxAllowedDrones} 架`}>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">{datasheet.droneRule.ruleSummaryZh}</p>
              {datasheet.droneRule.allowedTypes.map((type) => {
                const drone = TAU_DRONE_CATALOG[type];
                const count = rosterUnit.selectedDrones.filter((d) => d === type).length;
                const typeCap = datasheet.droneRule?.maxPerType?.[type];
                const full =
                  rosterUnit.selectedDrones.length >= loadout.maxAllowedDrones ||
                  (typeCap !== undefined && count >= typeCap);
                return (
                  <div key={type} className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold">{drone.nameZh}</div>
                      <div className="text-xs text-[var(--text-muted)] leading-relaxed">{drone.shortEffectZh}</div>
                    </div>
                    <button
                      type="button"
                      aria-label={`減少 ${drone.nameZh}`}
                      disabled={count === 0}
                      onClick={() => toggleUnitDrone(id, type, 'remove')}
                      className={`${optionClass(false)} min-w-[44px] !px-0 flex items-center justify-center shrink-0`}
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-6 text-center text-sm font-black tabular-nums">{count}</span>
                    <button
                      type="button"
                      aria-label={`增加 ${drone.nameZh}`}
                      disabled={full}
                      onClick={() => toggleUnitDrone(id, type, 'add')}
                      className={`${optionClass(false)} min-w-[44px] !px-0 flex items-center justify-center shrink-0`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
              {loadout.tokenNotice && <p className="text-xs text-[var(--text-muted)]">{loadout.tokenNotice}</p>}
            </Section>
          )}

          <details className="rounded-xl border border-[var(--border-main)]" data-testid="unit-card-stats">
            <summary className="min-h-[44px] px-3 py-2.5 text-sm font-black cursor-pointer">數值、武器表與技能</summary>
            <div className="p-3 pt-1 space-y-4">
              <UnitInfoBody
                unit={datasheet}
                rosterUnit={rosterUnit}
                factionId={factionId}
                onCalculate={(weapon, weaponCount) =>
                  openCalculatorWithWeapon({ weapon, weaponCount, unitNameZh: datasheet.nameZh ?? datasheet.nameEn })
                }
              />
              {[...loadout.defenseBadges, ...loadout.extraNotes].map((note) => (
                <p key={note} className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {note}
                </p>
              ))}
              <div className="flex flex-wrap gap-1.5">
                {loadout.effectiveKeywords.map((kw) => (
                  <KeywordPill key={kw} label={kw} />
                ))}
              </div>
            </div>
          </details>

          <button
            type="button"
            data-testid="unit-card-remove"
            onClick={() => removeUnitFromRoster(id)}
            className="w-full min-h-[44px] text-sm font-bold text-red-500 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" /> 移除這一隊
          </button>
        </div>
      )}
    </article>
  );
};
