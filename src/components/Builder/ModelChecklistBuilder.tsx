import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Minus,
  Plus,
  Search,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  CORE_RULES,
  evaluateRoster,
  getActiveDetachments,
  getAvailableEnhancements,
  isUnitEligibleForEnhancement,
} from '../../core/builder-engine.ts';
import {
  formatDetachmentDisplayForFaction,
  getFactionConfig,
} from '../../core/faction-registry.ts';
import { formatRoleZh } from '../../core/glossary-parser.tsx';
import {
  buildPlainValidationFixes,
  getDetachmentPlainImpact,
  getDispositionPlainImpact,
  getEnhancementPlainImpact,
  type PlainFixItem,
} from '../../core/plain-fix-helper.ts';
import {
  FORCE_DISPOSITION_MAP,
  getUnlockedDispositionsForRoster,
} from '../../data/mission-deck-11e.ts';
import { copyText } from '../../core/clipboard.ts';
import { encodeRosterShareCode } from '../../core/rosz-parser.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { BattleSizeId, UnitDatasheet } from '../../types/schema.ts';

interface ModelChecklistBuilderProps {
  onSwitchToClassic: () => void;
  onOpenFactionPicker?: () => void;
}

type FilterKey = 'ALL' | 'SELECTED' | 'CHARACTER' | 'BATTLELINE' | 'OTHER';

export const ModelChecklistBuilder: React.FC<ModelChecklistBuilderProps> = ({
  onSwitchToClassic,
  onOpenFactionPicker,
}) => {
  const {
    roster,
    updateRosterMeta,
    toggleDetachment,
    setRosterDisposition,
    addUnitToRoster,
    removeUnitFromRoster,
    updateRosterUnit,
    setWarlord,
    fixIllegalWargear,
    loadStarter1000Roster,
    loadDefaultFactionRoster,
    startQuickBattle,
    startNewBattleWizard,
    setHudViewMode,
    showToast,
  } = useAppStore();

  const factionConfig = useMemo(() => getFactionConfig(roster.factionId), [roster.factionId]);
  const faction = factionConfig.baseline;
  const summary = useMemo(
    () => evaluateRoster(roster, faction, factionConfig.validators),
    [roster, faction, factionConfig.validators]
  );
  const plainFixes = useMemo(
    () => buildPlainValidationFixes(roster, faction, summary),
    [roster, faction, summary]
  );
  const activeDetachments = useMemo(() => getActiveDetachments(roster, faction), [roster, faction]);
  const availableEnhancements = useMemo(
    () => getAvailableEnhancements(roster, faction),
    [roster, faction]
  );
  const unlockedDispositions = useMemo(
    () => getUnlockedDispositionsForRoster(roster, faction),
    [roster, faction]
  );
  const selectedDisposition =
    roster.selectedDisposition && unlockedDispositions.includes(roster.selectedDisposition)
      ? roster.selectedDisposition
      : unlockedDispositions[0];

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [detOpen, setDetOpen] = useState(false);
  const [enhOpen, setEnhOpen] = useState(false);
  const fixRef = useRef<HTMLDivElement | null>(null);

  const nonLegendsUnits = useMemo(
    () => faction.units.filter((u) => !u.isLegends),
    [faction.units]
  );

  const instancesByUnitId = useMemo(() => {
    const map = new Map<string, typeof roster.units>();
    for (const ru of roster.units) {
      const list = map.get(ru.unitId) ?? [];
      list.push(ru);
      map.set(ru.unitId, list);
    }
    return map;
  }, [roster.units]);

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return nonLegendsUnits.filter((u) => {
      const count = instancesByUnitId.get(u.id)?.length ?? 0;
      if (filter === 'SELECTED' && count === 0) return false;
      if (filter === 'CHARACTER' && u.role !== 'Character' && u.role !== 'Epic Hero') return false;
      if (filter === 'BATTLELINE' && u.role !== 'Battleline') return false;
      if (
        filter === 'OTHER' &&
        (u.role === 'Character' || u.role === 'Epic Hero' || u.role === 'Battleline')
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (u.nameZh ?? '').toLowerCase().includes(q) ||
        u.nameEn.toLowerCase().includes(q) ||
        u.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [nonLegendsUnits, instancesByUnitId, filter, search]);

  const hasErrors = plainFixes.some((f) => f.severity === 'error');
  const hasWarlordWarning = plainFixes.some((f) => f.code === 'NO_WARLORD');
  const canStartBattle = roster.units.length > 0 && summary.isValid && !hasWarlordWarning;

  const isOverPoints = summary.remainingPoints < 0;
  const pct = Math.min(100, Math.round((summary.totalPoints / Math.max(1, summary.sizeRules.pointsLimit)) * 100));

  const showPractice500Hint =
    roster.battleSize === 'incursion' &&
    roster.units.length > 0 &&
    summary.totalPoints > 0 &&
    summary.totalPoints <= 550;

  const handleApplyFix = (fix: PlainFixItem) => {
    switch (fix.actionType) {
      case 'SET_WARLORD':
        if (fix.targetInstanceId) {
          setWarlord(fix.targetInstanceId);
          showToast('已設為全軍戰帥！', 'success');
        }
        break;
      case 'KEEP_FIRST_WARLORD':
        if (fix.targetInstanceId) {
          setWarlord(fix.targetInstanceId);
          showToast('已只保留第一位戰帥', 'success');
        }
        break;
      case 'REMOVE_LAST_UNIT':
      case 'REMOVE_EXCESS_COPY':
        if (fix.targetInstanceId) {
          removeUnitFromRoster(fix.targetInstanceId);
          showToast('已移除單位並重算總分', 'success');
        }
        break;
      case 'SWITCH_TO_INCURSION':
        updateRosterMeta({ battleSize: 'incursion' });
        showToast('已切換為 1,000 分突襲規模 (Incursion)', 'success');
        break;
      case 'SWITCH_TO_STRIKE_FORCE':
        updateRosterMeta({ battleSize: 'strike-force' });
        showToast('已切換為 2,000 分打擊部隊 (Strike Force)', 'success');
        break;
      case 'KEEP_FIRST_DETACHMENT': {
        const keepId = roster.selectedDetachmentIds[0];
        if (keepId) {
          roster.selectedDetachmentIds.slice(1).forEach((id) => toggleDetachment(id));
          showToast('已保留第一個分遣隊並解除衝突', 'success');
        }
        break;
      }
      case 'REMOVE_LAST_ENHANCEMENT':
        if (fix.targetInstanceId) {
          updateRosterUnit(fix.targetInstanceId, (ru) => ({ ...ru, enhancementId: undefined }));
          showToast('已卸下強化並釋放名額', 'success');
        }
        break;
      case 'FIX_WARGEAR': {
        const res = fixIllegalWargear();
        showToast(
          res.fixedCount > 0 ? `已自動修正 ${res.fixedCount} 項違規裝備` : '已檢查完畢',
          'success'
        );
        break;
      }
      case 'FILTER_CHARACTER':
        setFilter('CHARACTER');
        showToast('已篩選出可當戰帥的角色單位', 'info');
        break;
      default:
        break;
    }
  };

  const handleSizeSelect = (size: BattleSizeId) => {
    updateRosterMeta({ battleSize: size });
    if (size === 'practice-500') {
      showToast('已切換至 500 分入門練習局（新手練習規模，非官方賽事標準）', 'info', 3500);
    }
  };

  const handleTierSwitch = (unit: UnitDatasheet, instanceId: string, models: number) => {
    updateRosterUnit(instanceId, (ru) => {
      const perModelOpts = unit.wargearOptions.filter((o) => o.scope === 'per-model');
      const nextSelections = Array.from({ length: models }, (_, idx) => {
        const existing = ru.modelSelections[idx];
        if (existing) return existing;
        const choices: Record<string, string> = {};
        for (const opt of perModelOpts) choices[opt.id] = opt.defaultChoiceId;
        return { modelIndex: idx + 1, label: `模型 #${idx + 1}`, choices };
      });
      return { ...ru, modelCount: models, modelSelections: nextSelections };
    });
  };

  const handlePrimaryCta = () => {
    if (canStartBattle) {
      setHudViewMode('guided');
      startQuickBattle();
      return;
    }
    if (roster.units.length === 0) {
      setFilter('CHARACTER');
      showToast('先勾選至少 1 位角色與手上的部隊吧！', 'info');
      return;
    }
    fixRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="space-y-4 pb-44" data-testid="model-checklist-builder">
      {/* Top Mode Strip */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-main)]">
          <Sparkles className="w-4 h-4 text-[var(--faction-text)] shrink-0" />
          <span>用我手上的模型組軍隊</span>
        </div>
        <button
          type="button"
          data-testid="switch-builder-classic"
          onClick={onSwitchToClassic}
          className="min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--faction-primary)] inline-flex items-center gap-1.5 cursor-pointer transition"
        >
          <Wrench className="w-3.5 h-3.5 shrink-0" />
          <span>切換完整軍表編輯</span>
        </button>
      </div>

      {/* Interactive Novice 3-Step Quickstart Strip */}
      <div
        role="region"
        aria-label="新手 3 步起手捷徑"
        data-testid="checklist-novice-3step-guide"
        className="rounded-xl border border-[var(--faction-border)] bg-[var(--faction-soft)] px-2.5 py-2 flex flex-wrap items-center gap-1.5 text-xs"
      >
        <button
          type="button"
          data-testid="checklist-step-1-faction"
          onClick={() => onOpenFactionPicker?.()}
          className="min-h-[40px] px-2.5 py-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--faction-primary)] font-bold inline-flex items-center gap-1 cursor-pointer transition active:scale-[0.98]"
        >
          <span className="text-[var(--faction-text)] font-black">①</span>
          <span>選陣營</span>
        </button>
        <span className="inline-flex items-center gap-1.5">
          <span className="text-[var(--text-muted)] font-bold" aria-hidden="true">→</span>
          <button
            type="button"
            data-testid="checklist-step-2-starter1k"
            onClick={() => {
              if (factionConfig.starter1000Roster) {
                loadStarter1000Roster();
                showToast(`已載入「${factionConfig.nameZh}」1,000 分新手開局範本`, 'success');
              } else {
                loadDefaultFactionRoster();
                showToast(`已載入「${factionConfig.nameZh}」2,000 分合規範本`, 'success');
              }
            }}
            className={`min-h-[40px] px-2.5 py-1 rounded-full border font-bold inline-flex items-center gap-1 cursor-pointer transition active:scale-[0.98] ${
              roster.battleSize === 'incursion' && roster.id === factionConfig.starter1000Roster?.id
                ? 'border-[var(--faction-primary)] bg-[var(--faction-primary)] text-white shadow-xs'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--faction-primary)]'
            }`}
          >
            <span className={roster.battleSize === 'incursion' && roster.id === factionConfig.starter1000Roster?.id ? 'text-white font-black' : 'text-[var(--faction-text)] font-black'}>②</span>
            <span>{factionConfig.starter1000Roster ? '1,000 分新手開局' : '載入範本'}</span>
          </button>
          {factionConfig.starter1000Roster && (
            <button
              type="button"
              data-testid="checklist-step-2-standard2k"
              onClick={() => {
                loadDefaultFactionRoster();
                showToast(`已切換至「${factionConfig.nameZh}」2,000 分標準合規範本`, 'success');
              }}
              className="min-h-[40px] px-2 py-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--faction-primary)] text-[11px] font-bold inline-flex items-center cursor-pointer transition"
            >
              2,000 分
            </button>
          )}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="text-[var(--text-muted)] font-bold" aria-hidden="true">→</span>
          <button
            type="button"
            data-testid="checklist-step-3-wizard"
            onClick={() => startNewBattleWizard()}
            className="min-h-[40px] px-2.5 py-1 rounded-full border border-[var(--faction-primary)]/70 bg-[var(--bg-surface)] text-[var(--text-main)] hover:bg-[var(--faction-primary)] hover:text-white font-bold inline-flex items-center gap-1 cursor-pointer transition active:scale-[0.98]"
          >
            <span className="text-[var(--faction-text)] font-black">③</span>
            <span>開始對戰精靈</span>
          </button>
        </span>
      </div>

      {/* Sticky Score & Scale Bar */}
      <section className="sticky top-14 z-30 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 backdrop-blur-md p-3.5 space-y-3 shadow-md">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--text-muted)] truncate">
              {factionConfig.nameZh} · 已選 {roster.units.length} 隊
            </div>
            <div
              className={`font-display text-xl font-black tabular-nums leading-tight ${
                isOverPoints ? 'text-red-500' : 'text-[var(--text-main)]'
              }`}
            >
              {summary.totalPoints}
              <span className="text-sm font-semibold text-[var(--text-muted)]">
                {' '}
                / {summary.sizeRules.pointsLimit} 分
              </span>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                isOverPoints
                  ? 'bg-red-500/15 text-red-500 border border-red-500/40'
                  : 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/40'
              }`}
            >
              {isOverPoints
                ? `超分 ${Math.abs(summary.remainingPoints)} 分`
                : `剩 ${summary.remainingPoints} 分`}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2 rounded-full bg-[var(--bg-inset)] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-200"
            style={{
              width: `${pct}%`,
              backgroundColor: isOverPoints ? '#ef4444' : 'var(--faction-primary)',
            }}
          />
        </div>

        {/* 1000 vs 500 Scale Quick Toggle */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-main)]">
          <button
            type="button"
            data-testid="size-toggle-incursion"
            aria-pressed={roster.battleSize === 'incursion'}
            onClick={() => handleSizeSelect('incursion')}
            className={`min-h-[44px] px-2 rounded-lg text-xs font-black cursor-pointer transition ${
              roster.battleSize === 'incursion'
                ? 'bg-[var(--bg-surface)] text-[var(--text-main)] border border-[var(--border-strong)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            1,000 分（標準）
          </button>
          <button
            type="button"
            data-testid="size-toggle-practice-500"
            aria-pressed={roster.battleSize === 'practice-500'}
            onClick={() => handleSizeSelect('practice-500')}
            className={`min-h-[44px] px-2 rounded-lg text-xs font-black cursor-pointer transition ${
              roster.battleSize === 'practice-500'
                ? 'bg-[var(--faction-soft)] text-[var(--faction-text)] border border-[var(--faction-primary)]/60 shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            500 分入門練習局
          </button>
        </div>

        {roster.battleSize === 'practice-500' && (
          <div className="rounded-xl border border-[var(--faction-primary)]/40 bg-[var(--faction-soft)] px-3 py-2 text-xs text-[var(--text-main)] leading-snug">
            <strong>新手練習規模</strong>（非官方賽事標準）：上限 500 分、最多 1 個強化，不用硬湊到 1,000 分就能先打一場。
          </div>
        )}

        {(roster.battleSize === 'strike-force' || roster.battleSize === 'onslaught') && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-inset)] px-3 py-1.5 text-xs text-[var(--text-muted)]">
            <span>目前為：{summary.sizeRules.nameZh}</span>
            <button
              type="button"
              onClick={() => handleSizeSelect('incursion')}
              className="font-bold text-[var(--faction-text)] underline cursor-pointer"
            >
              切回 1,000 分
            </button>
          </div>
        )}

        {showPractice500Hint && (
          <div className="rounded-xl border border-[var(--faction-primary)]/40 bg-[var(--faction-soft)] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-main)]">
              目前模型約 <strong>{summary.totalPoints} 分</strong>，不想硬湊？
            </span>
            <button
              type="button"
              onClick={() => handleSizeSelect('practice-500')}
              className="min-h-[40px] px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--faction-primary)]/60 text-xs font-bold text-[var(--faction-text)] cursor-pointer"
            >
              改用 500 分練習局
            </button>
          </div>
        )}
      </section>

      {/* Plain-Language Error & 1-Tap Fixes */}
      {plainFixes.length > 0 && (
        <section ref={fixRef} className="space-y-2.5" aria-label="規則提醒與一鍵修復">
          {plainFixes.map((fix) => (
            <div
              key={fix.id}
              data-testid={`plain-fix-${fix.code}`}
              className={`rounded-2xl border p-3.5 space-y-2.5 ${
                fix.severity === 'error'
                  ? 'border-red-500/60 bg-red-500/10'
                  : 'border-amber-500/60 bg-amber-500/10'
              }`}
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    fix.severity === 'error' ? 'text-red-500' : 'text-amber-500'
                  }`}
                />
                <div className="min-w-0 space-y-1">
                  <div
                    className={`text-sm font-black ${
                      fix.severity === 'error' ? 'text-red-500' : 'text-amber-600'
                    }`}
                  >
                    {fix.titleZh}
                  </div>
                  <p className="text-sm text-[var(--text-main)] leading-snug">{fix.reasonZh}</p>
                </div>
              </div>
              {fix.actionLabelZh && (
                <button
                  type="button"
                  onClick={() => handleApplyFix(fix)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-bold text-[var(--text-main)] hover:border-[var(--faction-primary)] cursor-pointer transition"
                >
                  {fix.actionLabelZh}
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Search & Category Pills */}
      <section className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋手上的盒裝或單位名稱…"
            aria-label="搜尋單位"
            className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--faction-primary)]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'ALL', label: '全部' },
              { id: 'SELECTED', label: `已選 (${roster.units.length})` },
              { id: 'CHARACTER', label: '角色' },
              { id: 'BATTLELINE', label: '戰線' },
              { id: 'OTHER', label: '其他／載具' },
            ] as { id: FilterKey; label: string }[]
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilter(pill.id)}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold shrink-0 border cursor-pointer transition ${
                filter === pill.id
                  ? 'bg-[var(--faction-primary)] text-[var(--faction-on-primary)] border-transparent'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-main)] hover:text-[var(--text-main)]'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </section>

      {/* Owned Models Checklist */}
      <section className="space-y-2">
        {filteredUnits.map((unit) => {
          const instances = instancesByUnitId.get(unit.id) ?? [];
          const copyCount = instances.length;
          const firstInst = instances[0];
          const basePts = unit.pointsTiers[0]?.basePoints ?? 0;
          const isChar = unit.role === 'Character' || unit.role === 'Epic Hero';
          const isWarlord = instances.some((i) => i.isWarlord);
          const totalUnitPts = instances.reduce(
            (sum, i) => sum + (summary.unitPricing[i.instanceId]?.totalPoints ?? basePts),
            0
          );

          return (
            <div
              key={unit.id}
              className={`rounded-2xl border p-3 transition space-y-2.5 ${
                copyCount > 0
                  ? 'border-[var(--faction-primary)]/70 bg-[var(--bg-surface)]'
                  : 'border-[var(--border-main)] bg-[var(--bg-surface)]'
              }`}
            >
              <div className="flex items-center gap-3">
                {/* Check toggle button */}
                <button
                  type="button"
                  aria-label={copyCount > 0 ? `取消勾選 ${unit.nameZh ?? unit.nameEn}` : `勾選 ${unit.nameZh ?? unit.nameEn}`}
                  onClick={() => {
                    if (copyCount === 0) {
                      addUnitToRoster(unit);
                    } else if (copyCount === 1 && firstInst) {
                      removeUnitFromRoster(firstInst.instanceId);
                    }
                  }}
                  className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 border cursor-pointer transition ${
                    copyCount > 0
                      ? 'bg-[var(--faction-primary)] text-[var(--faction-on-primary)] border-transparent'
                      : 'bg-[var(--bg-inset)] text-transparent border-[var(--border-strong)] hover:border-[var(--faction-primary)]'
                  }`}
                >
                  <Check className="w-5 h-5" />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="text-sm font-black text-[var(--text-main)] leading-snug">
                    {unit.nameZh ?? unit.nameEn}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] truncate">
                    {unit.nameEn} · {formatRoleZh(unit.role)} ·{' '}
                    <span className="font-mono-hud font-bold text-[var(--text-main)]">
                      {copyCount > 0 ? `${totalUnitPts} 分` : `${basePts} 分起`}
                    </span>
                  </div>
                </div>

                {/* Copy Counter (- / +) */}
                <div className="flex items-center gap-1 shrink-0">
                  {copyCount > 0 && (
                    <button
                      type="button"
                      aria-label={`減少 1 隊 ${unit.nameZh ?? unit.nameEn}`}
                      onClick={() => {
                        const last = instances[instances.length - 1];
                        if (last) removeUnitFromRoster(last.instanceId);
                      }}
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] flex items-center justify-center text-[var(--text-main)] cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                  )}
                  {copyCount > 0 && (
                    <span className="w-6 text-center text-sm font-black font-mono-hud tabular-nums">
                      {copyCount}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={`增加 1 隊 ${unit.nameZh ?? unit.nameEn}`}
                    onClick={() => addUnitToRoster(unit)}
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] hover:border-[var(--faction-primary)] flex items-center justify-center text-[var(--text-main)] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Selected unit quick controls: Model Count Tier + Warlord toggle */}
              {copyCount > 0 && (unit.pointsTiers.length > 1 || isChar) && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-main)] pl-[56px]">
                  {unit.pointsTiers.length > 1 && firstInst && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {unit.pointsTiers.map((tier) => (
                        <button
                          key={tier.models}
                          type="button"
                          onClick={() => handleTierSwitch(unit, firstInst.instanceId, tier.models)}
                          className={`min-h-[40px] px-2.5 rounded-lg text-xs font-bold border cursor-pointer transition ${
                            firstInst.modelCount === tier.models
                              ? 'bg-[var(--faction-soft)] border-[var(--faction-primary)] text-[var(--faction-text)]'
                              : 'bg-[var(--bg-inset)] border-[var(--border-main)] text-[var(--text-muted)]'
                          }`}
                        >
                          {tier.models}人 · {tier.basePoints}分
                        </button>
                      ))}
                    </div>
                  )}

                  {isChar && firstInst && (
                    <button
                      type="button"
                      onClick={() => setWarlord(firstInst.instanceId)}
                      className={`min-h-[40px] px-3 rounded-lg text-xs font-bold border inline-flex items-center gap-1 cursor-pointer transition ${
                        isWarlord
                          ? 'bg-amber-500/20 border-amber-500/60 text-amber-500'
                          : 'bg-[var(--bg-inset)] border-[var(--border-main)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>{isWarlord ? '目前戰帥' : '設為戰帥'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {filteredUnits.length === 0 && (
          <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] py-8 text-center text-sm text-[var(--text-muted)]">
            沒有符合條件的單位，試試清空搜尋或切換「全部」。
          </div>
        )}
      </section>

      {/* Detachment & Force Disposition with 1-line Plain Impact */}
      <section className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] overflow-hidden">
        <button
          type="button"
          onClick={() => setDetOpen((v) => !v)}
          className="w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-sm font-black text-[var(--text-main)]">
              分遣隊與兵力態勢（DP {summary.dpUsed}/{summary.dpLimit}）
            </div>
            <div className="text-xs text-[var(--text-muted)] truncate mt-0.5">
              {activeDetachments.length > 0
                ? activeDetachments.map((d) => d.nameZh ?? d.nameEn).join(' + ')
                : '尚未選擇分遣隊'}
              {selectedDisposition ? ` · ${FORCE_DISPOSITION_MAP[selectedDisposition].nameZh}` : ''}
            </div>
          </div>
          {detOpen ? <ChevronUp className="w-5 h-5 shrink-0" /> : <ChevronDown className="w-5 h-5 shrink-0" />}
        </button>

        {detOpen && (
          <div className="px-4 pb-4 space-y-3 border-t border-[var(--border-main)] pt-3">
            <div className="space-y-2">
              {faction.detachments.map((det) => {
                const selected = roster.selectedDetachmentIds.includes(det.id);
                return (
                  <button
                    key={det.id}
                    type="button"
                    onClick={() => toggleDetachment(det.id)}
                    className={`w-full text-left rounded-xl border p-3 space-y-1 cursor-pointer transition ${
                      selected
                        ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-[var(--text-main)]">
                        {formatDetachmentDisplayForFaction(det, faction.factionId)}
                      </span>
                      <span className="text-xs font-mono-hud font-bold px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-main)] shrink-0">
                        {det.dpCost} DP
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {getDetachmentPlainImpact(det)}
                    </p>
                  </button>
                );
              })}
            </div>

            {unlockedDispositions.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[var(--border-main)]">
                <div className="text-xs font-bold text-[var(--text-muted)]">兵力態勢（Force Disposition）</div>
                <div className="space-y-2">
                  {unlockedDispositions.map((dispId) => {
                    const meta = FORCE_DISPOSITION_MAP[dispId];
                    const active = selectedDisposition === dispId;
                    return (
                      <button
                        key={dispId}
                        type="button"
                        onClick={() => setRosterDisposition(dispId)}
                        className={`w-full min-h-[52px] text-left rounded-xl border p-3 space-y-1 cursor-pointer transition ${
                          active
                            ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)]'
                            : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                        }`}
                      >
                        <div className="text-sm font-bold text-[var(--text-main)]">
                          {meta.nameZh} <span className="text-xs text-[var(--text-muted)]">({meta.nameEn})</span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                          {getDispositionPlainImpact(dispId)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Enhancements Drawer with 1-line Plain Impact */}
      {availableEnhancements.length > 0 && roster.units.length > 0 && (
        <section className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] overflow-hidden">
          <button
            type="button"
            onClick={() => setEnhOpen((v) => !v)}
            className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <div className="text-sm font-black text-[var(--text-main)]">
              選裝強化（Enhancements {summary.enhancementSlotsUsed}/{summary.maxEnhancements}）
            </div>
            {enhOpen ? <ChevronUp className="w-5 h-5 shrink-0" /> : <ChevronDown className="w-5 h-5 shrink-0" />}
          </button>

          {enhOpen && (
            <div className="px-4 pb-4 space-y-2 border-t border-[var(--border-main)] pt-3">
              {availableEnhancements.map((enh) => {
                const holder = roster.units.find((ru) => ru.enhancementId === enh.id);
                const eligibleUnits = roster.units.filter((ru) => {
                  const ds = faction.units.find((u) => u.id === ru.unitId);
                  return isUnitEligibleForEnhancement(ds, enh);
                });
                return (
                  <div
                    key={enh.id}
                    className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[var(--text-main)]">
                        {enh.nameZh ?? enh.nameEn}
                      </span>
                      <span className="text-xs font-mono-hud font-bold text-[var(--faction-text)] shrink-0">
                        +{enh.points} 分
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {getEnhancementPlainImpact(enh)}
                    </p>
                    {eligibleUnits.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {eligibleUnits.map((ru) => {
                          const ds = faction.units.find((u) => u.id === ru.unitId);
                          const equipped = holder?.instanceId === ru.instanceId;
                          return (
                            <button
                              key={ru.instanceId}
                              type="button"
                              onClick={() =>
                                updateRosterUnit(ru.instanceId, (prev) => ({
                                  ...prev,
                                  enhancementId: equipped ? undefined : enh.id,
                                }))
                              }
                              className={`min-h-[40px] px-2.5 rounded-lg text-xs font-bold border cursor-pointer ${
                                equipped
                                  ? 'bg-[var(--faction-primary)] text-[var(--faction-on-primary)] border-transparent'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-strong)]'
                              }`}
                            >
                              {equipped ? '已裝備：' : '裝給 '}
                              {ds?.nameZh ?? ds?.nameEn}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Single Fixed Bottom Primary CTA */}
      <div className="fixed bottom-[76px] lg:bottom-0 left-0 right-0 z-30 border-t border-[var(--border-main)] bg-[var(--bg-surface)] shadow-[0_-6px_20px_rgba(0,0,0,0.22)] px-4 py-2.5">
        <div className="max-w-3xl mx-auto flex flex-col gap-1.5">
          <button
            type="button"
            data-testid="checklist-primary-cta"
            onClick={handlePrimaryCta}
            className="w-full min-h-[52px] rounded-2xl px-4 bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-2 shadow-lg hover:brightness-105 cursor-pointer transition"
          >
            {canStartBattle ? (
              <>
                <CheckCircle2 className="w-5 h-5" />
                <span>開始對戰（單步引導）</span>
                <ArrowRight className="w-5 h-5" />
              </>
            ) : roster.units.length === 0 ? (
              <span>先勾選至少 1 個單位</span>
            ) : (
              <span>先處理 {hasErrors ? plainFixes.filter((f) => f.severity === 'error').length : plainFixes.length} 個提醒</span>
            )}
          </button>
          {canStartBattle && (
            <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[var(--text-muted)]">
              <button
                type="button"
                data-testid="checklist-copy-code"
                onClick={async () => {
                  const code = encodeRosterShareCode({
                    ...roster,
                    ...(selectedDisposition ? { selectedDisposition } : {}),
                  });
                  if (await copyText(code)) {
                    showToast('已複製軍表代碼，傳給對手貼到開戰精靈就能對戰', 'success');
                  }
                }}
                className="min-h-[36px] hover:text-[var(--text-main)] underline underline-offset-4 cursor-pointer"
              >
                複製軍表代碼給對手
              </button>
              <button
                type="button"
                onClick={startNewBattleWizard}
                className="min-h-[36px] hover:text-[var(--text-main)] underline underline-offset-4 cursor-pointer"
              >
                跟對手開戰：選任務與地圖 →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
