import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Crosshair, Swords, X } from 'lucide-react';
import { buildDiceCoachPlan, TARGET_PRESETS } from '../../core/dice-coach.ts';
import { KeywordPill } from '../../core/glossary-parser.tsx';
import { resolveUnitLoadout } from '../../core/wargear-engine.ts';
import type { ActiveBattleState, ArmyRoster, FactionBaselineData } from '../../types/schema.ts';

interface DiceStepCoachSheetProps {
  isOpen: boolean;
  mode: 'ranged' | 'melee';
  battle: ActiveBattleState;
  roster: ArmyRoster;
  faction: FactionBaselineData;
  onClose: () => void;
  onApplyDamageToOpponent?: (oppInstanceId: string, damage: number) => void;
}

export const DiceStepCoachSheet: React.FC<DiceStepCoachSheetProps> = ({
  isOpen,
  mode,
  battle,
  roster,
  faction,
  onClose,
  onApplyDamageToOpponent,
}) => {
  const unitMap = useMemo(() => new Map(faction.units.map((u) => [u.id, u])), [faction.units]);

  const aliveUnits = useMemo(
    () =>
      battle.liveUnits.filter(
        (lu) => lu.deploymentStatus === 'board' && lu.currentModels > 0
      ),
    [battle.liveUnits]
  );

  const [selectedUnitId, setSelectedUnitId] = useState<string>(aliveUnits[0]?.instanceId ?? '');
  const [selectedWeaponId, setSelectedWeaponId] = useState<string>('');
  const [targetPresetId, setTargetPresetId] = useState<string>('space-marine');
  const [selectedOppId, setSelectedOppId] = useState<string>('');
  const [hasCover, setHasCover] = useState<boolean>(mode === 'ranged');
  const [targetHasStealth, setTargetHasStealth] = useState<boolean>(false);
  const [withinHalfRange, setWithinHalfRange] = useState<boolean>(false);
  const [moved3OrLess, setMoved3OrLess] = useState<boolean>(true);
  const [isGuided, setIsGuided] = useState<boolean>(false);
  const [observerHasMarkerlight, setObserverHasMarkerlight] = useState<boolean>(false);
  const [stepIdx, setStepIdx] = useState<number>(0);

  // Player-entered actual dice results carried between steps
  const [actualHits, setActualHits] = useState<number | null>(null);
  const [actualWounds, setActualWounds] = useState<number | null>(null);
  const [actualFailedSaves, setActualFailedSaves] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setStepIdx(0);
      setHasCover(mode === 'ranged');
      setActualHits(null);
      setActualWounds(null);
      setActualFailedSaves(null);
      if (!selectedUnitId && aliveUnits[0]) {
        setSelectedUnitId(aliveUnits[0].instanceId);
      }
    }
  }, [isOpen, mode, selectedUnitId, aliveUnits]);

  const selectedLiveUnit =
    aliveUnits.find((lu) => lu.instanceId === selectedUnitId) ?? aliveUnits[0];
  const selectedRosterUnit = roster.units.find(
    (ru) => ru.instanceId === selectedLiveUnit?.instanceId
  );
  const selectedDatasheet = selectedLiveUnit
    ? unitMap.get(selectedLiveUnit.unitId)
    : undefined;

  const availableWeapons = useMemo(() => {
    if (!selectedDatasheet) return [];
    if (selectedRosterUnit) {
      const resolved = resolveUnitLoadout(selectedDatasheet, selectedRosterUnit, faction.factionId);
      const list = mode === 'melee' ? resolved.meleeWeapons : resolved.rangedWeapons;
      if (list.length > 0) {
        return list.map((e) => ({
          profile: e.weapon,
          count: Math.max(1, e.equippedCount),
        }));
      }
    }
    const rawList =
      mode === 'melee' ? selectedDatasheet.meleeWeapons : selectedDatasheet.rangedWeapons;
    return rawList.map((profile) => ({
      profile,
      count: Math.max(1, selectedLiveUnit?.currentModels ?? 1),
    }));
  }, [selectedDatasheet, selectedRosterUnit, faction.factionId, mode, selectedLiveUnit]);

  const activeWeaponEntry =
    availableWeapons.find((w) => w.profile.id === selectedWeaponId) ?? availableWeapons[0];

  const isTau = battle.factionId === 'tau';
  const targetPreset =
    TARGET_PRESETS.find((p) => p.id === targetPresetId) ?? TARGET_PRESETS[1];

  const oppUnits = battle.players?.B?.liveUnits ?? [];
  const selectedOpp = oppUnits.find((o) => o.instanceId === selectedOppId);
  const effectiveTarget = {
    toughness: targetPreset.toughness,
    save: targetPreset.save,
    invuln: targetPreset.invuln,
    wounds: targetPreset.wounds,
    models: selectedOpp?.currentModels ?? targetPreset.models,
  };

  const plan = useMemo(() => {
    if (!activeWeaponEntry) return null;
    return buildDiceCoachPlan({
      weapon: activeWeaponEntry.profile,
      weaponCount: activeWeaponEntry.count,
      targetToughness: effectiveTarget.toughness,
      targetSave: effectiveTarget.save,
      targetInvuln: effectiveTarget.invuln,
      targetWounds: effectiveTarget.wounds,
      targetModels: effectiveTarget.models,
      hasCover: mode === 'melee' ? false : hasCover,
      targetHasStealth: mode === 'melee' ? false : targetHasStealth,
      isGuided: isTau && mode === 'ranged' ? isGuided : false,
      observerHasMarkerlight: isTau && mode === 'ranged' ? observerHasMarkerlight : false,
      withinHalfRange: mode === 'ranged' ? withinHalfRange : false,
      moved3OrLess: mode === 'ranged' ? moved3OrLess : false,
      actualHits: actualHits ?? undefined,
      actualWounds: actualWounds ?? undefined,
      actualFailedSaves: actualFailedSaves ?? undefined,
    });
  }, [
    activeWeaponEntry,
    effectiveTarget.toughness,
    effectiveTarget.save,
    effectiveTarget.invuln,
    effectiveTarget.wounds,
    effectiveTarget.models,
    mode,
    hasCover,
    targetHasStealth,
    isTau,
    isGuided,
    observerHasMarkerlight,
    withinHalfRange,
    moved3OrLess,
    actualHits,
    actualWounds,
    actualFailedSaves,
  ]);

  if (!isOpen) return null;

  const currentStep = plan?.steps[stepIdx];
  const nextLabels = [
    '下一步：造傷 (Wound)',
    '下一步：對手豁免 (Save)',
    '下一步：傷害結算 (Damage)',
    '完成結算，關閉擲骰卡',
  ];

  const renderActualCounter = () => {
    if (!currentStep) return null;
    if (stepIdx === 0) {
      const val = actualHits ?? Math.max(0, Math.round((plan?.suggestedAttackCount ?? 0) * 0.5));
      return (
        <div className="pt-3 border-t border-[var(--border-main)] flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[var(--text-main)]">剛才命中幾顆？</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="減少命中數"
              onClick={() => setActualHits(Math.max(0, val - 1))}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-lg font-black cursor-pointer"
            >
              −
            </button>
            <span className="w-9 text-center text-base font-black font-mono-hud tabular-nums">
              {val}
            </span>
            <button
              type="button"
              aria-label="增加命中數"
              onClick={() => setActualHits(val + 1)}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-lg font-black cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      );
    }
    if (stepIdx === 1) {
      const val = actualWounds ?? Math.max(0, Math.round((actualHits ?? 4) * 0.5));
      return (
        <div className="pt-3 border-t border-[var(--border-main)] flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[var(--text-main)]">剛才造傷幾顆？</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="減少造傷數"
              onClick={() => setActualWounds(Math.max(0, val - 1))}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-lg font-black cursor-pointer"
            >
              −
            </button>
            <span className="w-9 text-center text-base font-black font-mono-hud tabular-nums">
              {val}
            </span>
            <button
              type="button"
              aria-label="增加造傷數"
              onClick={() => setActualWounds(val + 1)}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-lg font-black cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      );
    }
    if (stepIdx === 2) {
      const val = actualFailedSaves ?? Math.max(0, Math.round((actualWounds ?? 2) * 0.5));
      return (
        <div className="pt-3 border-t border-[var(--border-main)] flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[var(--text-main)]">對手沒擋下幾顆？</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="減少未擋下數"
              onClick={() => setActualFailedSaves(Math.max(0, val - 1))}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-lg font-black cursor-pointer"
            >
              −
            </button>
            <span className="w-9 text-center text-base font-black font-mono-hud tabular-nums">
              {val}
            </span>
            <button
              type="button"
              aria-label="增加未擋下數"
              onClick={() => setActualFailedSaves(val + 1)}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-lg font-black cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="逐步擲骰教學卡"
      data-testid="dice-step-coach-sheet"
      className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-page)] text-[var(--text-main)] overflow-hidden"
    >
      {/* Top Header */}
      <header className="px-4 py-3 border-b border-[var(--border-main)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex items-center gap-2">
          {mode === 'melee' ? (
            <Swords className="w-5 h-5 text-[var(--faction-text)] shrink-0" />
          ) : (
            <Crosshair className="w-5 h-5 text-[var(--faction-text)] shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--faction-text)]">
              {mode === 'melee' ? '近戰' : '射擊'}逐步擲骰卡 · 11E
            </div>
            <div className="text-sm font-black truncate">
              {activeWeaponEntry
                ? `${activeWeaponEntry.profile.nameZh ?? activeWeaponEntry.profile.nameEn}（×${activeWeaponEntry.count}）`
                : '請選擇武器'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉逐步擲骰卡"
          className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 max-w-lg w-full mx-auto">
        {/* Unit & Weapon Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            value={selectedLiveUnit?.instanceId ?? ''}
            onChange={(e) => {
              setSelectedUnitId(e.target.value);
              setSelectedWeaponId('');
              setActualHits(null);
              setActualWounds(null);
              setActualFailedSaves(null);
              setStepIdx(0);
            }}
            aria-label="選擇攻擊單位"
            className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm font-bold text-[var(--text-main)]"
          >
            {aliveUnits.map((lu) => (
              <option key={lu.instanceId} value={lu.instanceId}>
                {lu.nameZh}（{lu.currentModels}模）
              </option>
            ))}
          </select>

          <select
            value={activeWeaponEntry?.profile.id ?? ''}
            onChange={(e) => {
              setSelectedWeaponId(e.target.value);
              setActualHits(null);
              setActualWounds(null);
              setActualFailedSaves(null);
              setStepIdx(0);
            }}
            aria-label="選擇武器"
            className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm font-bold text-[var(--text-main)]"
          >
            {availableWeapons.map((w) => (
              <option key={w.profile.id} value={w.profile.id}>
                {w.profile.nameZh ?? w.profile.nameEn} (A{w.profile.attacks} S{w.profile.strength} AP{w.profile.ap} D{w.profile.damage})
              </option>
            ))}
          </select>
        </div>

        {/* Target Preset Chips */}
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-[var(--text-muted)]">目標體質（點一下自動套用 T / Sv）</div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {TARGET_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setTargetPresetId(p.id)}
                className={`min-h-[44px] px-3 rounded-xl border text-left shrink-0 cursor-pointer transition ${
                  targetPresetId === p.id
                    ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                }`}
              >
                <div className="text-xs font-black">{p.labelZh}</div>
                <div className="text-[11px] font-mono-hud">{p.shortSpecZh}</div>
              </button>
            ))}
          </div>
          {oppUnits.length > 0 && (
            <select
              value={selectedOppId}
              onChange={(e) => setSelectedOppId(e.target.value)}
              aria-label="選取對手活卡套用傷害"
              className="w-full min-h-[40px] rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-main)]"
            >
              <option value="">（選填）連動對手單位以扣血…</option>
              {oppUnits
                .filter((o) => o.currentModels > 0)
                .map((o) => (
                  <option key={o.instanceId} value={o.instanceId}>
                    {o.nameZh}（剩 {o.currentModels} 模）
                  </option>
                ))}
            </select>
          )}
        </div>

        {/* 11E Ranged Modifiers */}
        {mode === 'ranged' && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              data-testid="dice-toggle-cover"
              onClick={() => setHasCover((v) => !v)}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border cursor-pointer transition ${
                hasCover
                  ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)]'
                  : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
              }`}
            >
              {hasCover ? '✓ ' : ''}目標在掩體 (BS -1)
            </button>
            <button
              type="button"
              data-testid="dice-toggle-stealth"
              onClick={() => setTargetHasStealth((v) => !v)}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border cursor-pointer transition ${
                targetHasStealth
                  ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)]'
                  : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
              }`}
            >
              {targetHasStealth ? '✓ ' : ''}隱匿 Stealth
            </button>
            <button
              type="button"
              onClick={() => setWithinHalfRange((v) => !v)}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border cursor-pointer transition ${
                withinHalfRange
                  ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)]'
                  : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
              }`}
            >
              {withinHalfRange ? '✓ ' : ''}半距內
            </button>
            <button
              type="button"
              onClick={() => setMoved3OrLess((v) => !v)}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border cursor-pointer transition ${
                moved3OrLess
                  ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)]'
                  : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
              }`}
            >
              {moved3OrLess ? '✓ ' : ''}移動 ≤ 3&quot;
            </button>
            {isTau && (
              <>
                <button
                  type="button"
                  onClick={() => setIsGuided((v) => !v)}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border cursor-pointer transition ${
                    isGuided
                      ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {isGuided ? '✓ ' : ''}FTGG 引導
                </button>
                <button
                  type="button"
                  onClick={() => setObserverHasMarkerlight((v) => !v)}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border cursor-pointer transition ${
                    observerHasMarkerlight
                      ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {observerHasMarkerlight ? '✓ ' : ''}標記光無視掩體
                </button>
              </>
            )}
          </div>
        )}

        {/* 4-Step Tabs */}
        <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="擲骰步驟">
          {(['① 命中', '② 造傷', '③ 豁免', '④ 傷害'] as const).map((label, i) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={stepIdx === i}
              data-testid={`dice-step-tab-${i}`}
              onClick={() => setStepIdx(i)}
              className={`min-h-[44px] rounded-xl text-xs font-black cursor-pointer transition ${
                stepIdx === i
                  ? 'bg-[var(--faction-primary)] text-[var(--faction-on-primary)]'
                  : 'bg-[var(--bg-surface-2)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Focused Step Card */}
        {currentStep && activeWeaponEntry && (
          <div className="rounded-2xl border border-[var(--faction-primary)]/60 bg-[var(--bg-surface)] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black font-mono-hud text-[var(--faction-text)]">
                STEP {currentStep.stepNum} · {currentStep.titleZh} ({currentStep.titleEn})
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[var(--bg-inset)] p-3 text-center">
                <div className="text-xs font-bold text-[var(--text-muted)]">要擲</div>
                <div className="font-display text-2xl font-black tabular-nums mt-0.5 text-[var(--text-main)]">
                  {currentStep.diceCountLabel}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--faction-primary)]/60 bg-[var(--faction-soft)] p-3 text-center">
                <div className="text-xs font-bold text-[var(--faction-text)]">成功門檻</div>
                <div
                  data-testid="dice-threshold-value"
                  className="font-display text-2xl font-black tabular-nums mt-0.5 text-[var(--text-main)]"
                >
                  {currentStep.thresholdLabel}
                </div>
              </div>
            </div>

            <p className="text-sm font-semibold leading-relaxed text-[var(--text-main)]">
              {currentStep.plainExplainZh}
            </p>

            {/* Clickable Keyword Pills */}
            {activeWeaponEntry.profile.keywords.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[var(--text-muted)]">點詞即懂：</span>
                {activeWeaponEntry.profile.keywords.map((kw) => (
                  <KeywordPill key={kw} label={kw} />
                ))}
              </div>
            )}

            {/* Step Reminders */}
            {currentStep.remindersZh.length > 0 && (
              <div className="space-y-1.5">
                {currentStep.remindersZh.map((rem) => (
                  <div
                    key={rem}
                    className="rounded-xl bg-[var(--bg-inset)] px-3 py-2 text-xs leading-relaxed text-[var(--text-main)]"
                  >
                    • {rem}
                  </div>
                ))}
              </div>
            )}

            {renderActualCounter()}

            {stepIdx === 3 && selectedOpp && onApplyDamageToOpponent && (
              <button
                type="button"
                onClick={() => {
                  const dmgNum = parseInt(activeWeaponEntry.profile.damage, 10);
                  const count = actualFailedSaves ?? 1;
                  const total = Number.isFinite(dmgNum) ? dmgNum * count : count;
                  if (total > 0) {
                    onApplyDamageToOpponent(selectedOpp.instanceId, total);
                    onClose();
                  }
                }}
                className="w-full min-h-[44px] rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] text-sm font-bold text-[var(--faction-text)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>套用扣血到「{selectedOpp.nameZh}」</span>
              </button>
            )}
          </div>
        )}

        {!currentStep && (
          <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-muted)]">
            此單位沒有可用的{mode === 'melee' ? '近戰' : '遠程'}武器，請切換其他單位。
          </div>
        )}
      </div>

      {/* Bottom Fixed Action Bar */}
      <footer className="p-3.5 border-t border-[var(--border-main)] bg-[var(--bg-surface)] flex items-center gap-2.5 shrink-0 max-w-lg w-full mx-auto">
        <button
          type="button"
          onClick={() => (stepIdx > 0 ? setStepIdx((v) => v - 1) : onClose())}
          className="min-h-[52px] px-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-sm font-bold text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{stepIdx > 0 ? '上一步' : '關閉'}</span>
        </button>
        <button
          type="button"
          data-testid="dice-coach-next-btn"
          onClick={() => {
            if (stepIdx < 3) setStepIdx((v) => v + 1);
            else onClose();
          }}
          className="flex-1 min-h-[52px] rounded-2xl px-4 bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>{nextLabels[stepIdx]}</span>
          {stepIdx < 3 && <ArrowRight className="w-5 h-5" />}
        </button>
      </footer>
    </div>
  );
};
