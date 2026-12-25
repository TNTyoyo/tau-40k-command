import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  ChevronDown,
  ChevronUp,
  Cpu,
  Crown,
  Minus,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  isUnitEligibleForEnhancement,
  type ComputedUnitPricing,
} from '../../core/builder-engine.ts';
import { formatRoleZh, KeywordPill, RuleText } from '../../core/glossary-parser.tsx';
import { hasUnverifiedStats, UNVERIFIED_UNIT_NOTE_ZH } from '../../core/pending-data.ts';
import { getEffectiveChoiceCap, resolveUnitLoadout } from '../../core/wargear-engine.ts';
import { TAU_DRONE_CATALOG } from '../../factions/tau/drone-engine.ts';
import type {
  DroneType,
  Enhancement,
  RosterUnit,
  UnitDatasheet,
  WargearOption,
  WeaponProfile,
} from '../../types/schema.ts';
import { RuleHintPopover } from '../common/RuleHintPopover.tsx';
import { UnitStatNameplate } from '../common/UnitStatNameplate.tsx';

interface UnitConfigCardProps {
  factionId?: string;
  noviceMode?: boolean;
  rosterUnit: RosterUnit;
  datasheet: UnitDatasheet;
  pricing: ComputedUnitPricing;
  availableEnhancements: Enhancement[];
  allFactionEnhancements?: Enhancement[];
  unitNameMap?: Map<string, string>;
  onUpdateUnit: (updater: (ru: RosterUnit) => RosterUnit) => void;
  onSetWarlord: () => void;
  onToggleDrone: (drone: DroneType, action: 'add' | 'remove') => void;
  onFixIllegalWargear?: () => void;
  onRemove: () => void;
  onOpenCalculator: (weapon: WeaponProfile, count: number, unitNameZh: string) => void;
}

export const UnitConfigCard: React.FC<UnitConfigCardProps> = ({
  factionId = 'tau',
  noviceMode = false,
  rosterUnit,
  datasheet,
  pricing,
  availableEnhancements,
  allFactionEnhancements,
  unitNameMap,
  onUpdateUnit,
  onSetWarlord,
  onToggleDrone,
  onFixIllegalWargear,
  onRemove,
  onOpenCalculator,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showPerModelDetails, setShowPerModelDetails] = useState(!noviceMode);

  useEffect(() => {
    setShowPerModelDetails(!noviceMode);
  }, [noviceMode]);

  const loadout = useMemo(
    () => resolveUnitLoadout(datasheet, rosterUnit, factionId),
    [datasheet, rosterUnit, factionId]
  );

  const countDrone = (dt: DroneType) => rosterUnit.selectedDrones.filter((d) => d === dt).length;

  const eligibleEnhancements = useMemo(
    () => availableEnhancements.filter((e) => isUnitEligibleForEnhancement(datasheet, e)),
    [availableEnhancements, datasheet]
  );

  const assignedEnhancement = useMemo(() => {
    if (!rosterUnit.enhancementId) return undefined;
    return (allFactionEnhancements ?? availableEnhancements).find(
      (e) => e.id === rosterUnit.enhancementId
    );
  }, [rosterUnit.enhancementId, allFactionEnhancements, availableEnhancements]);

  const isAssignedEnhancementInactive = Boolean(
    assignedEnhancement && !eligibleEnhancements.some((e) => e.id === assignedEnhancement.id)
  );

  const unitWideOpts = datasheet.wargearOptions.filter((o) => o.scope === 'unit-wide');
  const shasuiOpts = datasheet.wargearOptions.filter((o) => o.scope === 'shasui-only');
  const perModelOpts = datasheet.wargearOptions.filter((o) => o.scope === 'per-model');
  const leaderLabel =
    factionId === 'tau' ? "隊長 Shas'ui #1" : factionId === 'orks' ? '老大 Nob #1' : '隊長 #1';

  // Normalize models array for editing
  const normalizedModels = useMemo(
    () =>
      Array.from({ length: rosterUnit.modelCount }, (_, idx) => {
        const existing = rosterUnit.modelSelections[idx];
        return (
          existing ?? {
            modelIndex: idx + 1,
            label: idx === 0 && rosterUnit.modelCount > 1 ? leaderLabel : `模型 #${idx + 1}`,
            choices: {},
          }
        );
      }),
    [rosterUnit.modelCount, rosterUnit.modelSelections, leaderLabel]
  );

  const updateModelChoice = (modelIndex: number, optionId: string, choiceId: string) => {
    onUpdateUnit((ru) => {
      const nextModels = Array.from({ length: ru.modelCount }, (_, idx) => {
        const cur = ru.modelSelections[idx] ?? {
          modelIndex: idx + 1,
          label: idx === 0 && ru.modelCount > 1 ? leaderLabel : `模型 #${idx + 1}`,
          choices: {},
        };
        if (cur.modelIndex !== modelIndex) return cur;
        return { ...cur, choices: { ...cur.choices, [optionId]: choiceId } };
      });
      return { ...ru, modelSelections: nextModels };
    });
  };

  const getOptionDisabledReason = (
    opt: WargearOption,
    choiceId: string,
    currentVal: string,
    modelIdx: number
  ): string | null => {
    if (choiceId === currentVal) return null; // keep current selection selectable
    const ch = opt.choices.find((c) => c.id === choiceId);
    if (!ch) return null;

    // 1. Check minUnitModels & choice unit cap
    const { cap, blockedByMinModels } = getEffectiveChoiceCap(ch, rosterUnit.modelCount);
    if (blockedByMinModels) return `需 ${blockedByMinModels} 模解鎖`;

    const usage = loadout.optionUsage[opt.id];
    if (usage) {
      if (cap !== undefined && (usage.choiceCounts[choiceId] ?? 0) >= cap) {
        return `已達上限 ${cap}/${cap}`;
      }
      if (
        opt.groupMaxNonDefault !== undefined &&
        choiceId !== opt.defaultChoiceId &&
        currentVal === opt.defaultChoiceId &&
        usage.nonDefaultUsed >= opt.groupMaxNonDefault
      ) {
        return `特殊上限 ${opt.groupMaxNonDefault}/${opt.groupMaxNonDefault}`;
      }
    }

    // 2. Check maxPerModel across multiple hardpoint slots on the same model
    if (ch.maxPerModel !== undefined) {
      const m = normalizedModels[modelIdx];
      let sameOnModel = 0;
      for (const otherOpt of perModelOpts) {
        const val = m.choices[otherOpt.id] ?? otherOpt.defaultChoiceId;
        if (val === choiceId) sameOnModel += 1;
      }
      if (sameOnModel >= ch.maxPerModel) {
        return `每模限 ${ch.maxPerModel}`;
      }
    }

    return null;
  };

  const hasWargearControls =
    datasheet.wargearOptions.length > 0 || (datasheet.droneRule?.allowedTypes.length ?? 0) > 0;

  return (
    <div
      className={`tac-card dataslate-stripe p-4 space-y-3 transition-colors ${
        loadout.issues.length > 0 ? 'border-red-500/80 ring-1 ring-red-500/40' : ''
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-[var(--border-main)]/75 pb-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--accent-cyan-bg)] border border-[var(--accent-cyan)]/25 text-[var(--accent-cyan)]">
              {formatRoleZh(datasheet.role)}
            </span>
            {rosterUnit.isWarlord && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--accent-gold-bg)] border border-[var(--accent-gold)]/50 text-[var(--accent-gold)]">
                <Crown className="w-3 h-3" /> 戰帥
              </span>
            )}
            {pricing.repetitionTax > 0 && (
              <span className="inline-flex items-center text-[11px] font-mono-hud font-bold px-2 py-0.5 rounded-full bg-red-500/12 border border-red-500/35 text-red-400">
                第 {pricing.copyIndex} 隊累進稅 +{pricing.repetitionTax}pts
                <RuleHintPopover
                  title="11 版累進稅 (Repetition Tax)"
                  summaryZh="重複編入同名高強度單位超過門檻數量後，後續每一隊須額外加付點數以維持軍表多樣性。"
                  glossaryQuery="累進稅"
                />
              </span>
            )}
            {pricing.wargearPoints > 0 && (
              <span className="text-[11px] font-mono-hud font-bold px-2 py-0.5 rounded-full bg-[var(--accent-gold-bg)] border border-[var(--accent-gold)]/40 text-[var(--accent-gold)]">
                裝備 +{pricing.wargearPoints}pts
              </span>
            )}
            {loadout.canObserveAfterAdvance && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--accent-cyan-bg)] border border-[var(--accent-cyan)]/35 text-[var(--accent-cyan)]">
                突進可觀測
              </span>
            )}
            {loadout.issues.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-600 text-white">
                <AlertTriangle className="w-3 h-3" /> 違規 ({loadout.issues.length})
              </span>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-[15px] font-bold tracking-tight">
              {datasheet.nameZh ?? datasheet.nameEn}
            </span>
            <span className="text-[11px] font-mono-hud text-[var(--text-muted)]">
              {datasheet.nameEn}
            </span>
          </div>
          {loadout.defenseBadges.map((badge) => (
            <div
              key={badge}
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-emerald-500/12 border border-emerald-500/35 text-emerald-400"
            >
              <ShieldAlert className="w-3 h-3" /> {badge}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-display font-bold text-sm px-2.5 py-1 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-strong)] text-[var(--faction-text)]">
            {pricing.totalPoints}
            <span className="text-[10px] font-normal text-[var(--text-muted)] ml-0.5">pts</span>
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`touch-btn px-2.5 flex items-center justify-center gap-1 rounded-xl border text-xs font-semibold cursor-pointer transition ${
              expanded
                ? 'border-[var(--accent-gold)]/70 bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                : 'border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--accent-gold)]/60 text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
            title={
              datasheet.droneRule
                ? '展開武器選擇、裝備限制與無人機設定'
                : '展開武器清單、裝備選項與單位能力'
            }
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>{hasWargearControls ? '裝備' : '詳情'}</span>
            {expanded ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="touch-btn flex items-center justify-center rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-red-500/70 text-[var(--text-muted)] hover:text-red-400 cursor-pointer transition"
            title="移除單位"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Official 40K App-Style 7-Stat Nameplate */}
      <UnitStatNameplate
        m={loadout.effectiveMove}
        t={datasheet.stats.t}
        sv={datasheet.stats.sv}
        invuln={loadout.effectiveInvuln}
        w={loadout.effectiveWounds}
        ld={datasheet.stats.ld}
        oc={datasheet.stats.oc}
        moveBuffed={loadout.effectiveMove !== datasheet.stats.m}
        invulnBuffed={Boolean(loadout.effectiveInvuln && loadout.effectiveInvuln !== datasheet.stats.invuln)}
        woundsBuffed={loadout.woundsBonus > 0}
        woundsTitle={loadout.woundsSourceNote}
      />

      {hasUnverifiedStats(datasheet) && (
        <p
          data-testid="unit-unverified-note"
          className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed"
        >
          <b>資料待核對：</b>{UNVERIFIED_UNIT_NOTE_ZH}
        </p>
      )}

      {/* Equipment Synthesis Notes */}
      {(loadout.woundsSourceNote || loadout.extraNotes.length > 0) && (
        <div className="flex flex-wrap gap-1.5 text-xs">
          {loadout.woundsSourceNote && (
            <span className="font-mono-hud text-[var(--accent-gold)]">
              ★ 血量：{loadout.woundsSourceNote}
            </span>
          )}
          {loadout.extraNotes.map((n) => (
            <span
              key={n}
              className="px-1.5 py-0.5 rounded bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-semibold"
            >
              {n}
            </span>
          ))}
        </div>
      )}

      {/* Inline Wargear / Drone Restriction Errors + 1-Click Fix */}
      {loadout.issues.length > 0 && (
        <div className="rounded-xl border border-red-500/60 bg-red-500/12 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-red-400 font-bold">
          <div className="space-y-1 flex-1 min-w-[200px]">
            {loadout.issues.map((iss, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{iss.messageZh}</span>
              </div>
            ))}
          </div>
          {onFixIllegalWargear && (
            <button
              type="button"
              onClick={onFixIllegalWargear}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 text-white hover:brightness-110 font-black text-xs cursor-pointer transition shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" /> 一鍵移除違規裝備
            </button>
          )}
        </div>
      )}

      {/* Quick Row: Model Tier, Warlord, Enhancement */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {datasheet.pointsTiers.length > 1 && (
          <select
            value={rosterUnit.modelCount}
            onChange={(e) => {
              const count = Number(e.target.value);
              onUpdateUnit((ru) => ({
                ...ru,
                modelCount: count,
                modelSelections: Array.from({ length: count }, (_, idx) => {
                  const prev = ru.modelSelections[idx];
                  return (
                    prev ?? {
                      modelIndex: idx + 1,
                      label: idx === 0 && count > 1 ? "隊長 Shas'ui #1" : `模型 #${idx + 1}`,
                      choices: {},
                    }
                  );
                }),
              }));
            }}
            className="tac-input px-2 py-1.5 text-xs font-bold"
          >
            {datasheet.pointsTiers.map((t) => (
              <option key={t.models} value={t.models}>
                {t.models} 模型 ({t.basePoints} pts)
              </option>
            ))}
          </select>
        )}

        {(datasheet.role === 'Character' || datasheet.role === 'Epic Hero') &&
          (rosterUnit.isWarlord ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--accent-gold)]/45 bg-[var(--accent-gold-bg)]/70 text-[var(--accent-gold)] text-xs font-bold">
              ★ 戰帥
            </span>
          ) : (
            <button
              type="button"
              onClick={onSetWarlord}
              className="px-2.5 py-1.5 rounded border border-[var(--border-main)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--accent-gold)]/60 font-bold cursor-pointer"
            >
              ♛ 設為戰帥
            </button>
          ))}

        {(eligibleEnhancements.length > 0 || Boolean(assignedEnhancement)) && (
          <div className="inline-flex flex-wrap items-center gap-1.5">
            <select
              value={rosterUnit.enhancementId ?? ''}
              onChange={(e) =>
                onUpdateUnit((ru) => ({ ...ru, enhancementId: e.target.value || undefined }))
              }
              aria-label="分遣隊強化選擇"
              title="v1.7 FAQ：同一單位不可同時裝配 [UPGRADE] 升級與一般強化"
              className={`tac-input px-2 py-1.5 text-xs max-w-[280px] ${
                isAssignedEnhancementInactive
                  ? 'border-red-500/75 bg-red-500/12 text-red-400 font-bold'
                  : ''
              }`}
            >
              <option value="">{isAssignedEnhancementInactive ? '強化：無（清除失效強化）' : '強化：無'}</option>
              {isAssignedEnhancementInactive && assignedEnhancement && (
                <option value={assignedEnhancement.id}>
                  ⚠ {assignedEnhancement.nameZh ?? assignedEnhancement.nameEn} (+{assignedEnhancement.points}pts・分遣隊未啟用)
                </option>
              )}
              {eligibleEnhancements.map((enh) => (
                <option key={enh.id} value={enh.id}>
                  {enh.isUpgrade ? '[Upgrade] ' : ''}
                  {enh.nameZh ?? enh.nameEn} (+{enh.points}pts)
                </option>
              ))}
            </select>
            {eligibleEnhancements.some((e) => e.isUpgrade) &&
              eligibleEnhancements.some((e) => !e.isUpgrade) && (
                <span className="text-[10px] text-[var(--text-muted)]">
                  v1.7 FAQ：[Upgrade] 與一般強化二擇一
                </span>
              )}
            {isAssignedEnhancementInactive && (
              <button
                type="button"
                onClick={() => onUpdateUnit((ru) => ({ ...ru, enhancementId: undefined }))}
                className="px-2 py-1 rounded-lg border border-red-500/60 bg-red-500/15 text-red-400 hover:bg-red-600 hover:text-white text-[11px] font-bold cursor-pointer transition whitespace-nowrap"
                title="移除此失效強化"
              >
                清除失效強化
              </button>
            )}
          </div>
        )}

        {loadout.droneSummaryTags.length > 0 && (
          <span className="text-xs text-[var(--accent-cyan)] font-mono-hud">
            無人機：{loadout.droneSummaryTags.join(' · ')}
          </span>
        )}
      </div>

      {/* Leader / Support Attachment Targets */}
      {datasheet.leaderTargets && datasheet.leaderTargets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-bold text-[var(--accent-cyan)]">
            {datasheet.keywords.includes('SUPPORT') ? '支援附掛目標：' : '領袖可帶隊：'}
          </span>
          {datasheet.leaderTargets.map((tid) => (
            <span
              key={tid}
              className="px-1.5 py-0.5 rounded bg-[var(--bg-inset)] border border-[var(--border-main)] text-[var(--text-muted)]"
            >
              {unitNameMap?.get(tid) ?? tid}
            </span>
          ))}
        </div>
      )}

      {/* Expanded Drawer: Wargear Options with Restrictions + Drones + Dynamic Weapons Table */}
      {expanded && (
        <div className="border-t border-[var(--border-main)] pt-3 space-y-4">
          {/* 1. Unit-Wide & Shas'ui-Only Wargear Options */}
          {(unitWideOpts.length > 0 || shasuiOpts.length > 0) && (
            <div className="tac-inset p-3 space-y-2.5">
              <div className="text-xs font-bold text-[var(--accent-gold)]">
                全隊武裝／載具與隊長專屬裝備
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {unitWideOpts.map((opt) => (
                  <label key={opt.id} className="block space-y-1">
                    <span className="text-xs font-bold block">{opt.nameZh ?? opt.nameEn}</span>
                    {opt.ruleSummaryZh && (
                      <span className="text-xs text-[var(--text-muted)] block">
                        {opt.ruleSummaryZh}
                      </span>
                    )}
                    <select
                      value={rosterUnit.unitWideChoices[opt.id] ?? opt.defaultChoiceId}
                      onChange={(e) =>
                        onUpdateUnit((ru) => ({
                          ...ru,
                          unitWideChoices: { ...ru.unitWideChoices, [opt.id]: e.target.value },
                        }))
                      }
                      className="tac-input w-full px-2.5 py-1.5 text-xs font-semibold"
                    >
                      {opt.choices.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.labelZh ?? ch.labelEn}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}

                {shasuiOpts.map((opt) => (
                  <label key={opt.id} className="block space-y-1">
                    <span className="text-xs font-bold block text-[var(--accent-cyan)]">
                      {opt.nameZh ?? opt.nameEn}
                    </span>
                    <select
                      value={normalizedModels[0]?.choices[opt.id] ?? opt.defaultChoiceId}
                      onChange={(e) => updateModelChoice(1, opt.id, e.target.value)}
                      className="tac-input w-full px-2.5 py-1.5 text-xs font-semibold"
                    >
                      {opt.choices.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.labelZh ?? ch.labelEn}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 2. Per-Model Weapon / Hardpoint Configurator with Live Restriction Counters */}
          {perModelOpts.length > 0 && (
            <div className="tac-inset p-3 space-y-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--accent-gold)]">
                    逐模型武器與硬點配置（自動套用上限與人數限制）
                  </span>
                  {/* Batch Apply for unrestricted options only */}
                  <div className="flex flex-wrap gap-1.5">
                    {perModelOpts
                      .filter(
                        (opt) =>
                          opt.groupMaxNonDefault === undefined &&
                          !opt.choices.some(
                            (c) =>
                              c.maxInUnit !== undefined ||
                              c.maxPerNModels !== undefined ||
                              c.maxPerModel !== undefined
                          )
                      )
                      .map((opt) => (
                        <select
                          key={`batch-${opt.id}`}
                          defaultValue=""
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) return;
                            onUpdateUnit((ru) => ({
                              ...ru,
                              modelSelections: normalizedModels.map((m, idx) =>
                                opt.excludeLeaderModel && ru.modelCount > 1 && idx === 0
                                  ? m
                                  : { ...m, choices: { ...m.choices, [opt.id]: val } }
                              ),
                            }));
                            e.target.value = '';
                          }}
                          className="tac-input px-2 py-1 text-xs"
                        >
                          <option value="">批次套用全部：{opt.nameZh ?? opt.nameEn}...</option>
                          {opt.choices.map((ch) => (
                            <option key={ch.id} value={ch.id}>
                              {ch.labelZh ?? ch.labelEn}
                            </option>
                          ))}
                        </select>
                      ))}
                  </div>
                </div>

                {/* Official Restriction Summaries + Live Counters */}
                {perModelOpts.map((opt) => {
                  const usage = loadout.optionUsage[opt.id];
                  const hasCapBadges =
                    opt.groupMaxNonDefault !== undefined ||
                    opt.choices.some((c) => c.maxInUnit || c.maxPerNModels || c.minUnitModels);
                  if (!opt.ruleSummaryZh && !hasCapBadges) return null;
                  return (
                    <div
                      key={`rule-${opt.id}`}
                      className="rounded border border-[var(--border-main)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs space-y-1"
                    >
                      {opt.ruleSummaryZh && (
                        <div className="text-[var(--text-muted)]">📌 {opt.ruleSummaryZh}</div>
                      )}
                      {usage && hasCapBadges && (
                        <div className="flex flex-wrap gap-1.5 font-mono-hud">
                          {opt.groupMaxNonDefault !== undefined && (
                            <span
                              className={`px-1.5 py-0.5 rounded font-bold ${
                                usage.nonDefaultUsed > opt.groupMaxNonDefault
                                  ? 'bg-red-600 text-white'
                                  : usage.nonDefaultUsed === opt.groupMaxNonDefault
                                    ? 'bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                                    : 'bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                              }`}
                            >
                              {opt.nameZh ?? opt.nameEn} 額度：{usage.nonDefaultUsed} /{' '}
                              {opt.groupMaxNonDefault}
                            </span>
                          )}
                          {opt.choices
                            .filter((c) => c.id !== opt.defaultChoiceId)
                            .map((ch) => {
                              const used = usage.choiceCounts[ch.id] ?? 0;
                              const { cap, blockedByMinModels } = getEffectiveChoiceCap(
                                ch,
                                rosterUnit.modelCount
                              );
                              return (
                                <span
                                  key={ch.id}
                                  className={`px-1.5 py-0.5 rounded border ${
                                    blockedByMinModels
                                      ? 'border-[var(--border-main)] text-[var(--text-muted)]'
                                      : cap !== undefined && used > cap
                                        ? 'border-red-500 bg-red-500/20 text-red-400 font-bold'
                                        : 'border-[var(--border-main)] text-[var(--text-main)]'
                                  }`}
                                >
                                  {ch.labelZh ?? ch.labelEn}：
                                  {blockedByMinModels
                                    ? `需 ${blockedByMinModels} 模解鎖`
                                    : `${used}${cap !== undefined ? `/${cap}` : ''}`}
                                </span>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Model-by-Model Selector Rows (collapsed behind toggle for multi-model squads in Novice mode) */}
              {rosterUnit.modelCount > 1 && (
                <button
                  type="button"
                  onClick={() => setShowPerModelDetails((v) => !v)}
                  aria-expanded={showPerModelDetails}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-main)] bg-[var(--bg-surface)] hover:border-[var(--accent-gold)]/60 flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                >
                  <span>
                    進階逐模型微調（#1～#{rosterUnit.modelCount}）
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-gold)]">
                    {showPerModelDetails ? '收合' : '展開微調'}
                    {showPerModelDetails ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>
              )}

              {(rosterUnit.modelCount <= 1 || showPerModelDetails) && (
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {normalizedModels.map((ms, mIdx) => {
                  const rowOpts = perModelOpts.filter(
                    (opt) => !(opt.excludeLeaderModel && rosterUnit.modelCount > 1 && mIdx === 0)
                  );
                  if (rowOpts.length === 0) {
                    return (
                      <div
                        key={ms.modelIndex}
                        className="flex flex-wrap items-center gap-2 text-xs bg-[var(--bg-surface)] border border-[var(--border-main)] rounded px-2.5 py-2"
                      >
                        <span className="font-mono-hud font-bold text-[var(--accent-gold)] w-32 shrink-0">
                          {ms.label}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          由上方「隊長／老大專屬裝備」欄位控制
                        </span>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={ms.modelIndex}
                      className="flex flex-wrap items-center gap-2 text-xs bg-[var(--bg-surface)] border border-[var(--border-main)] rounded px-2.5 py-2"
                    >
                      <span className="font-mono-hud font-bold text-[var(--accent-gold)] w-32 shrink-0">
                        {ms.label}
                      </span>
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5 min-w-[200px]">
                        {rowOpts.map((opt) => {
                          const currentVal = ms.choices[opt.id] ?? opt.defaultChoiceId;
                          return (
                            <div key={opt.id} className="flex flex-col gap-0.5">
                              {rowOpts.length > 1 && (
                                <span className="text-xs text-[var(--text-muted)]">
                                  {opt.nameZh ?? opt.nameEn}
                                </span>
                              )}
                              <select
                                value={currentVal}
                                onChange={(e) =>
                                  updateModelChoice(ms.modelIndex, opt.id, e.target.value)
                                }
                                className="tac-input px-2 py-1 text-xs"
                              >
                                {opt.choices.map((ch) => {
                                  const reason = getOptionDisabledReason(
                                    opt,
                                    ch.id,
                                    currentVal,
                                    mIdx
                                  );
                                  return (
                                    <option key={ch.id} value={ch.id} disabled={Boolean(reason)}>
                                      {ch.labelZh ?? ch.labelEn}
                                      {reason ? ` [${reason}]` : ''}
                                    </option>
                                  );
                                })}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              )}
            </div>
          )}

          {/* 3. Drone Auto-Synthesis Panel (T'au / Units with droneRule only) */}
          {(factionId === 'tau' || Boolean(datasheet.droneRule)) && (
          <div className="tac-inset p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-cyan)]">
                <Cpu className="w-4 h-4" /> 無人機配置
                {loadout.maxAllowedDrones > 0 && (
                  <span className="font-mono-hud px-1.5 py-0.5 rounded bg-black/25 text-[var(--accent-gold)]">
                    已選 {rosterUnit.selectedDrones.length} / {loadout.maxAllowedDrones} 架
                  </span>
                )}
              </span>
              {loadout.tokenNotice && (
                <span className="text-xs text-[var(--accent-gold)]">{loadout.tokenNotice}</span>
              )}
            </div>

            {!datasheet.droneRule || loadout.maxAllowedDrones === 0 ? (
              <div className="text-xs text-[var(--text-muted)]">
                此單位依第 11 版規則不可額外配置戰術無人機。
              </div>
            ) : (
              <>
                <div className="text-xs text-[var(--text-muted)]">
                  📌 {datasheet.droneRule.ruleSummaryZh}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {datasheet.droneRule.allowedTypes.map((dt) => {
                    const def = TAU_DRONE_CATALOG[dt];
                    const cnt = countDrone(dt);
                    const typeCap = datasheet.droneRule?.maxPerType?.[dt];
                    const atTotalCap = rosterUnit.selectedDrones.length >= loadout.maxAllowedDrones;
                    const atTypeCap = typeCap !== undefined && cnt >= typeCap;
                    return (
                      <div
                        key={dt}
                        title={`${def.nameZh} (${def.nameEn})：${def.shortEffectZh}`}
                        className={`rounded-xl border p-2.5 flex items-start justify-between gap-2.5 ${
                          cnt > 0
                            ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)]'
                            : 'border-[var(--border-main)] bg-[var(--bg-surface)]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-xs font-bold leading-snug">
                            {def.nameZh}
                            {typeCap !== undefined && (
                              <span className="ml-1 text-xs font-mono-hud text-[var(--accent-gold)]">
                                ({cnt}/{typeCap})
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] leading-relaxed break-words">
                            {def.shortEffectZh}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 pt-0.5">
                          <button
                            type="button"
                            onClick={() => onToggleDrone(dt, 'remove')}
                            disabled={cnt === 0}
                            aria-label={`減少 ${def.nameZh}`}
                            className="touch-btn rounded border border-[var(--border-main)] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-6 text-center font-mono-hud text-sm font-black">
                            {cnt}
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleDrone(dt, 'add')}
                            disabled={atTotalCap || atTypeCap}
                            aria-label={`新增 ${def.nameZh}`}
                            className="touch-btn rounded border border-[var(--accent-cyan)] text-[var(--accent-cyan)] flex items-center justify-center disabled:opacity-25 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
          )}

          {/* 4. Dynamically Resolved Weapons List (2-line cards on mobile, full table on desktop) */}
          <div className="sm:hidden border border-[var(--border-main)] rounded-xl divide-y divide-[var(--border-main)] bg-[var(--bg-surface)]">
            <div className="px-3 py-1.5 bg-[var(--bg-inset)] text-[11px] font-bold text-[var(--text-muted)]">
              已裝備武器清單（隨選擇即時更新）
            </div>
            {[...loadout.rangedWeapons, ...loadout.meleeWeapons].map(({ weapon: w, equippedCount }) => (
              <div key={w.id} className="p-2.5 space-y-1.5">
                {/* Line 1: Weapon Name + Count + Calculator Button */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold leading-snug text-[var(--text-main)]">
                      {w.nameZh ?? w.nameEn}
                      <span className="ml-1.5 font-mono-hud font-black text-[var(--accent-cyan)]">
                        ×{equippedCount}
                      </span>
                      {w.sourceNote && (
                        <span className="ml-1 text-[10px] px-1 py-0.5 rounded bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]">
                          無人機
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono-hud text-[var(--text-muted)] truncate">
                      {w.nameEn}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCalculator(w, equippedCount, datasheet.nameZh ?? datasheet.nameEn)
                    }
                    aria-label={`試算 ${w.nameZh ?? w.nameEn}`}
                    className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] hover:border-[var(--accent-gold)] text-[var(--accent-gold)] inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer"
                    title="帶入快速攻防致傷計算機"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span className="text-[11px] font-bold">試算</span>
                  </button>
                </div>

                {/* Line 2: Compact 6-Stat Strip */}
                <div className="grid grid-cols-6 gap-1 rounded-lg bg-[var(--bg-inset)] px-1.5 py-1 text-center font-mono-hud tabular-nums">
                  <div>
                    <div className="text-[9px] text-[var(--text-muted)] leading-none">射程</div>
                    <div className="text-[11px] font-bold mt-0.5 whitespace-nowrap">
                      {w.range === 'Melee' ? '近戰' : w.range}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[var(--text-muted)] leading-none">
                      {noviceMode ? 'A攻擊' : 'A'}
                    </div>
                    <div className="text-[11px] font-bold text-[var(--accent-gold)] mt-0.5">{w.attacks}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[var(--text-muted)] leading-none">
                      {noviceMode
                        ? w.range === 'Melee'
                          ? 'WS命中'
                          : 'BS命中'
                        : w.range === 'Melee'
                          ? 'WS'
                          : 'BS'}
                    </div>
                    <div className="text-[11px] font-bold mt-0.5">
                      {w.skill === 'N/A' ? '自動' : w.skill}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[var(--text-muted)] leading-none">
                      {noviceMode ? 'S力量' : 'S'}
                    </div>
                    <div className="text-[11px] font-bold mt-0.5">{w.strength}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[var(--text-muted)] leading-none">
                      {noviceMode ? 'AP破甲' : 'AP'}
                    </div>
                    <div className="text-[11px] font-bold text-[var(--accent-cyan)] mt-0.5">{w.ap}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[var(--text-muted)] leading-none">
                      {noviceMode ? 'D傷害' : 'D'}
                    </div>
                    <div className="text-[11px] font-bold mt-0.5">{w.damage}</div>
                  </div>
                </div>

                {w.keywords.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {w.keywords.map((kw) => (
                      <KeywordPill key={kw} label={kw} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="hidden sm:block overflow-x-auto border border-[var(--border-main)] rounded">
            <table className="w-full text-xs">
              <thead className="bg-[var(--bg-inset)] font-mono-hud text-[var(--text-muted)]">
                <tr>
                  <th className="text-left p-2">已裝備武器清單（隨選擇即時更新）</th>
                  <th className="p-2">數量</th>
                  <th className="p-2">射程</th>
                  <th className="p-2">
                    A{noviceMode && <div className="text-[9px] font-sans font-normal">攻擊</div>}
                  </th>
                  <th className="p-2">
                    BS/WS{noviceMode && <div className="text-[9px] font-sans font-normal">命中</div>}
                  </th>
                  <th className="p-2">
                    S{noviceMode && <div className="text-[9px] font-sans font-normal">力量</div>}
                  </th>
                  <th className="p-2">
                    AP{noviceMode && <div className="text-[9px] font-sans font-normal">破甲</div>}
                  </th>
                  <th className="p-2">
                    D{noviceMode && <div className="text-[9px] font-sans font-normal">傷害</div>}
                  </th>
                  <th className="p-2">試算</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-main)]">
                {[...loadout.rangedWeapons, ...loadout.meleeWeapons].map(({ weapon: w, equippedCount }) => (
                  <tr key={w.id}>
                    <td className="p-2">
                      <div className="font-bold">
                        {w.nameZh ?? w.nameEn}
                        {w.sourceNote && (
                          <span className="ml-1.5 text-xs px-1 py-0.5 rounded bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]">
                            無人機
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono-hud text-[var(--text-muted)]">{w.nameEn}</div>
                      {w.keywords.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {w.keywords.map((kw) => (
                            <KeywordPill key={kw} label={kw} />
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="p-2 text-center font-mono-hud font-black text-[var(--accent-cyan)]">
                      ×{equippedCount}
                    </td>
                    <td className="p-2 text-center font-mono-hud whitespace-nowrap">{w.range === 'Melee' ? '近戰' : w.range}</td>
                    <td className="p-2 text-center font-mono-hud text-[var(--accent-gold)] font-bold">
                      {w.attacks}
                    </td>
                    <td className="p-2 text-center font-mono-hud">{w.skill === 'N/A' ? '自動' : w.skill}</td>
                    <td className="p-2 text-center font-mono-hud">{w.strength}</td>
                    <td className="p-2 text-center font-mono-hud text-[var(--accent-cyan)]">{w.ap}</td>
                    <td className="p-2 text-center font-mono-hud font-bold">{w.damage}</td>
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenCalculator(w, equippedCount, datasheet.nameZh ?? datasheet.nameEn)
                        }
                        aria-label={`試算 ${w.nameZh ?? w.nameEn}`}
                        className="touch-btn px-2 rounded border border-[var(--border-main)] hover:border-[var(--accent-gold)] text-[var(--accent-gold)] inline-flex items-center justify-center gap-1 cursor-pointer"
                        title="帶入快速攻防致傷計算機"
                      >
                        <Calculator className="w-4 h-4" />
                        <span className="text-xs font-bold">試算</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Abilities with <RuleText> */}
          <div className="space-y-1.5">
            {datasheet.abilities.map((ab) => (
              <div key={ab.id} className="tac-inset p-2.5 text-xs">
                <span className="font-bold text-[var(--accent-gold)]">{ab.nameEn}：</span>
                <RuleText text={ab.textZh ?? ab.textEn} />
              </div>
            ))}
          </div>

          {/* Effective Keywords */}
          <div className="flex flex-wrap gap-1">
            {loadout.effectiveKeywords.map((kw) => (
              <KeywordPill key={kw} label={kw} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
