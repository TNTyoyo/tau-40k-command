import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Download,
  Lock,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Share2,
  Shield,
  Sparkles,
  Upload,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CORE_RULES, evaluateRoster, getActiveDetachments, getAvailableEnhancements } from '../../core/builder-engine.ts';
import {
  formatDetachmentDisplayForFaction,
  getFactionConfig,
} from '../../core/faction-registry.ts';
import { formatRoleZh, RuleText } from '../../core/glossary-parser.tsx';
import { getDetachmentPlainImpact } from '../../core/plain-fix-helper.ts';
import {
  decodeRosterShareCode,
  encodeRosterShareCode,
  exportRosterMarkdown,
  exportRosterTTS,
  importRoszRoster,
  openPrintableUnitCards,
} from '../../core/rosz-parser.ts';
import { isWargearIssue } from '../../core/wargear-engine.ts';
import {
  FORCE_DISPOSITION_MAP,
  getUnlockedDispositionsForRoster,
  normalizeDispositionId,
} from '../../data/mission-deck-11e.ts';
import { copyText } from '../../core/clipboard.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ArmyRoster, BattleSizeId } from '../../types/schema.ts';
import { RuleHintPopover } from '../common/RuleHintPopover.tsx';
import { ModelChecklistBuilder } from './ModelChecklistBuilder.tsx';
import { UnitConfigCard } from './UnitConfigCard.tsx';

function formatDispositionZh(raw: string): string {
  const id = normalizeDispositionId(raw);
  return id ? FORCE_DISPOSITION_MAP[id].nameZh : raw;
}

interface BuilderPageProps {
  onOpenFactionPicker?: () => void;
}

export const BuilderPage: React.FC<BuilderPageProps> = ({ onOpenFactionPicker }) => {
  const {
    roster,
    opponentRoster,
    setRoster,
    setOpponentRoster,
    setRosterDisposition,
    loadDefaultFactionRoster,
    loadStarter1000Roster,
    loadReadyRoster,
    loadValidationDemoRoster,
    updateRosterMeta,
    toggleDetachment,
    addUnitToRoster,
    removeUnitFromRoster,
    updateRosterUnit,
    setWarlord,
    toggleUnitDrone,
    fixIllegalWargear,
    clearRoster,
    startNewBattleWizard,
    startQuickBattle,
    openCalculatorWithWeapon,
    showToast,
    noviceMode,
    builderViewMode,
    setBuilderViewMode,
  } = useAppStore();

  const factionConfig = useMemo(() => getFactionConfig(roster.factionId), [roster.factionId]);
  const faction = factionConfig.baseline;
  const summary = useMemo(
    () => evaluateRoster(roster, faction, factionConfig.validators),
    [roster, faction, factionConfig.validators]
  );
  const activeDetachments = useMemo(() => getActiveDetachments(roster, faction), [roster, faction]);
  const unlockedDispositions = useMemo(
    () => getUnlockedDispositionsForRoster(roster, faction),
    [roster, faction]
  );
  const selectedDisposition =
    roster.selectedDisposition && unlockedDispositions.includes(roster.selectedDisposition)
      ? roster.selectedDisposition
      : unlockedDispositions[0];
  const availableEnhancements = useMemo(
    () => getAvailableEnhancements(roster, faction),
    [roster, faction]
  );

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [showLegends, setShowLegends] = useState(false);
  const effectiveShowLegends = !noviceMode && showLegends;
  const [mobilePane, setMobilePane] = useState<'roster' | 'catalog'>('roster');
  const mobilePaneAnchorRef = useRef<HTMLDivElement | null>(null);
  const handleSwitchMobilePane = (next: 'roster' | 'catalog') => {
    setMobilePane(next);
    // Smoothly bring the pane switcher & catalog search bar into view on mobile
    requestAnimationFrame(() => {
      const el = mobilePaneAnchorRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top > 110 || rect.top < 56) {
        const y = Math.max(0, window.scrollY + rect.top - 64);
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
    });
  };
  const [hqOpen, setHqOpen] = useState(false);
  const [detOpen, setDetOpen] = useState(false);
  const [ioOpen, setIoOpen] = useState(false);
  const [shareInput, setShareInput] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearedBackup, setClearedBackup] = useState<ArmyRoster | null>(null);
  const [noviceGuideDismissed, setNoviceGuideDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('tau-tactical-command-novice-3step-dismissed') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!confirmClearOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmClearOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmClearOpen]);

  const handleConfirmClearRoster = () => {
    setClearedBackup(structuredClone(roster));
    clearRoster();
    setConfirmClearOpen(false);
    showToast('已清空軍表，可點下方「復原軍表」找回剛才的部隊', 'warn', 5000);
  };

  const handleUndoClearRoster = () => {
    if (!clearedBackup) return;
    setRoster(clearedBackup);
    setClearedBackup(null);
    notify('已復原剛才清空的軍表！', 'success');
  };

  const handleDismissNoviceGuide = () => {
    setNoviceGuideDismissed(true);
    try {
      window.localStorage.setItem('tau-tactical-command-novice-3step-dismissed', '1');
    } catch {
      // Ignore storage access errors
    }
  };

  const notify = (msg: string, kind: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    showToast(msg, kind);
  };

  const hasWargearErrors = useMemo(
    () => summary.issues.some((iss) => isWargearIssue(iss)),
    [summary.issues]
  );

  const handleFixIllegalWargear = (instanceId?: string) => {
    const res = fixIllegalWargear(instanceId);
    if (res.fixedCount > 0) {
      notify(
        `已自動移除 ${res.fixedCount} 項違規裝備並重算點數與血量`,
        'success'
      );
    } else {
      notify('目前沒有可自動移除的違規裝備', 'info');
    }
  };

  const unitMap = useMemo(() => new Map(faction.units.map((u) => [u.id, u])), [faction.units]);
  const unitNameMap = useMemo(
    () => new Map(faction.units.map((u) => [u.id, u.nameZh ?? u.nameEn])),
    [faction.units]
  );

  // Identify Supreme Commander unit when SUPREME_COMMANDER_WARLORD validation error is active
  const supremeCommanderFixTarget = useMemo(() => {
    if (!summary.issues.some((iss) => iss.code === 'SUPREME_COMMANDER_WARLORD')) return null;
    for (const ru of roster.units) {
      const ds = unitMap.get(ru.unitId);
      if (!ds) continue;
      if (
        ru.unitId === 'cust-trajann-valoris' ||
        ru.unitId === 'tau-shadowsun' ||
        ds.keywords.some((k) => k.toUpperCase() === 'SUPREME COMMANDER')
      ) {
        return { instanceId: ru.instanceId, nameZh: ds.nameZh ?? ds.nameEn };
      }
    }
    return null;
  }, [summary.issues, roster.units, unitMap]);

  // Detect active exclusiveTags to visually indicate mutex lock
  const selectedTagOwners = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of activeDetachments) {
      if (d.exclusiveTag) map.set(d.exclusiveTag, d.id);
    }
    return map;
  }, [activeDetachments]);

  const copyCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const u of roster.units) map.set(u.unitId, (map.get(u.unitId) ?? 0) + 1);
    return map;
  }, [roster.units]);

  const extraBattlelineIds = useMemo(
    () =>
      new Set(
        factionConfig.phaseCoach?.getBattlelineUnitIds?.(roster.selectedDetachmentIds) ?? []
      ),
    [factionConfig, roster.selectedDetachmentIds]
  );

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faction.units.filter((u) => {
      if (!effectiveShowLegends && u.isLegends) return false;
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (u.nameZh ?? '').toLowerCase().includes(q) ||
        u.nameEn.toLowerCase().includes(q) ||
        u.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [faction.units, search, roleFilter, effectiveShowLegends]);

  const standardUnitCount = useMemo(() => faction.units.filter((u) => !u.isLegends).length, [faction.units]);
  const legendsUnitCount = useMemo(() => faction.units.filter((u) => u.isLegends).length, [faction.units]);

  const handleRoszImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const { roster: imported, matchedCount, unmatchedNames } = importRoszRoster(
        file.name,
        buf,
        faction
      );
      setRoster(imported);
      notify(
        `匯入 ${file.name} 完成：成功匹配 ${matchedCount} 個單位${
          unmatchedNames.length ? `（${unmatchedNames.length} 個未匹配）` : ''
        }`,
        'success'
      );
    } catch (err) {
      notify(`匯入失敗：${err instanceof Error ? err.message : '未知格式'}`, 'error');
    } finally {
      e.target.value = '';
    }
  };

  const ptsPercent = Math.min(
    100,
    Math.round((summary.totalPoints / Math.max(1, summary.sizeRules.pointsLimit)) * 100)
  );
  const isOverPoints = summary.remainingPoints < 0;

  if (noviceMode && builderViewMode === 'checklist') {
    return (
      <ModelChecklistBuilder
        onSwitchToClassic={() => setBuilderViewMode('classic')}
      />
    );
  }

  return (
    <div className="space-y-4">
      {noviceMode && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            data-testid="switch-builder-checklist"
            onClick={() => setBuilderViewMode('checklist')}
            className="min-h-[40px] px-3 rounded-xl border border-[var(--faction-primary)]/50 bg-[var(--faction-soft)] text-xs font-bold text-[var(--faction-text)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>切回新手「勾選手上模型」模式</span>
          </button>
        </div>
      )}
      {/* Dismissible Interactive Novice 3-Step Quickstart Strip */}
      {!noviceGuideDismissed && (
        <div
          role="region"
          aria-label="新手 3 步起手捷徑"
          data-testid="novice-3step-guide"
          className="rounded-xl border border-[var(--faction-border)] bg-[var(--faction-soft)] px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
        >
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1 font-black text-[var(--faction-text)] shrink-0 mr-0.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              新手 3 步
            </span>
            <button
              type="button"
              data-testid="novice-step-1-faction"
              onClick={() => onOpenFactionPicker?.()}
              className="min-h-[40px] sm:min-h-[34px] px-2.5 py-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--faction-primary)] font-bold inline-flex items-center gap-1 cursor-pointer transition active:scale-[0.98]"
            >
              <span className="text-[var(--faction-text)] font-black">①</span>
              <span>選陣營</span>
            </button>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-[var(--text-muted)] font-bold" aria-hidden="true">→</span>
              <button
                type="button"
                data-testid="novice-step-2-starter1k"
                onClick={() => {
                  if (factionConfig.starter1000Roster) {
                    loadStarter1000Roster();
                    notify(`已載入「${factionConfig.nameZh}」1,000 分新手開局範本`, 'success');
                  } else {
                    loadDefaultFactionRoster();
                    notify(`已載入「${factionConfig.nameZh}」2,000 分合規範本`, 'success');
                  }
                }}
                className={`min-h-[40px] sm:min-h-[34px] px-2.5 py-1 rounded-full border font-bold inline-flex items-center gap-1 cursor-pointer transition active:scale-[0.98] ${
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
                  data-testid="novice-step-2-standard2k"
                  onClick={() => {
                    loadDefaultFactionRoster();
                    notify(`已切換至「${factionConfig.nameZh}」2,000 分標準合規範本`, 'success');
                  }}
                  className="min-h-[40px] sm:min-h-[34px] px-2 py-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--faction-primary)] text-[11px] font-bold inline-flex items-center cursor-pointer transition"
                  title="切換為 2,000 分標準規模範本"
                >
                  切換 2,000 分
                </button>
              )}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-[var(--text-muted)] font-bold" aria-hidden="true">→</span>
              <button
                type="button"
                data-testid="novice-step-3-wizard"
                onClick={() => startNewBattleWizard()}
                className="min-h-[40px] sm:min-h-[34px] px-2.5 py-1 rounded-full border border-[var(--faction-primary)]/70 bg-[var(--bg-surface)] text-[var(--text-main)] hover:bg-[var(--faction-primary)] hover:text-white font-bold inline-flex items-center gap-1 cursor-pointer transition active:scale-[0.98]"
              >
                <span className="text-[var(--faction-text)] font-black">③</span>
                <span>開始對戰精靈</span>
              </button>
            </span>
          </div>
          <button
            type="button"
            data-testid="dismiss-novice-guide"
            aria-label="關閉新手 3 步起手捷徑"
            onClick={handleDismissNoviceGuide}
            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--faction-primary)] text-[11px] font-bold inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer transition self-end sm:self-center"
          >
            <span>我知道了</span>
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Mock Sample Data Pipeline Notice */}
      {faction.isMockSample && (
        <div className="rounded-lg border border-[var(--accent-cyan)]/40 bg-[var(--accent-cyan-bg)] px-3.5 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>
            <b>資料狀態 [{faction.dataVersion}]：</b>目前使用標準 Schema {factionConfig.nameZh} 範例集（`MOCK_SAMPLE`）。
          </span>
        </div>
      )}

      {/* Sticky Top Roster Status Bar */}
      <section className="lg:sticky lg:top-14 z-30 tac-card tac-card-accent dataslate-stripe dataslate-brackets p-3.5 space-y-3 bg-[var(--bg-surface)]">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <input
            type="text"
            value={roster.name}
            onChange={(e) => updateRosterMeta({ name: e.target.value })}
            aria-label="軍隊名稱"
            className="md:col-span-4 tac-input px-3 py-2 text-sm font-black"
            placeholder="輸入軍隊名稱..."
          />

          <select
            value={roster.battleSize}
            onChange={(e) => updateRosterMeta({ battleSize: e.target.value as BattleSizeId })}
            aria-label="戰鬥規模"
            className="md:col-span-4 min-w-[230px] tac-input px-2.5 py-2 text-xs font-bold"
          >
            {Object.values(CORE_RULES.battleSizes).map((bs) => (
              <option key={bs.id} value={bs.id}>
                {bs.nameZh} · {bs.pointsLimit}pts · {bs.dpLimit} DP
              </option>
            ))}
          </select>

          <div className="md:col-span-4 flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={startNewBattleWizard}
              className="touch-btn flex-1 md:flex-none px-3.5 py-2 rounded-xl font-black text-xs bg-[var(--faction-primary)] text-[var(--faction-on-primary)] hover:brightness-110 transition inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-sm whitespace-nowrap"
            >
              <Play className="w-4 h-4" /> 開始對戰精靈
            </button>
            {!noviceMode && (
              <button
                type="button"
                onClick={startQuickBattle}
                className="touch-btn px-3 py-2 rounded-xl font-bold text-xs border border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-main)] hover:border-[var(--faction-primary)] inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
                title="跳過開局精靈直接進五階段實戰儀表板"
              >
                <Zap className="w-4 h-4" /> 跳過精靈直接開打
              </button>
            )}
          </div>
        </div>

        {/* Points Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-hud">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`font-display text-lg font-bold tracking-wide ${
                  isOverPoints ? 'text-red-500' : 'text-[var(--faction-text)]'
                }`}
              >
                {summary.totalPoints} / {summary.sizeRules.pointsLimit} pts
              </span>
              <span className={isOverPoints ? 'text-red-400 font-bold' : 'text-[var(--text-muted)]'}>
                {isOverPoints
                  ? `超分 ${Math.abs(summary.remainingPoints)} pts！`
                  : `剩餘 ${summary.remainingPoints} pts`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span>單位 {summary.counts.totalUnits}</span>
              <span>| 角色 {summary.counts.characters}</span>
              <span>| 戰線 {summary.counts.battleline}</span>
              <span>| 其他 {summary.counts.other}</span>
              <span>| 運輸 {summary.counts.transports}</span>
              <span
                className={`inline-flex items-center ${
                  summary.enhancementSlotsUsed > summary.maxEnhancements
                    ? 'text-red-400 font-bold'
                    : 'text-[var(--text-main)]'
                }`}
              >
                | 強化 {summary.enhancementSlotsUsed}/{summary.maxEnhancements}
                <RuleHintPopover
                  title="強化上限 (Enhancements)"
                  summaryZh="僅限非史詩英雄的 [角色] 裝備，且全軍名額依規模限制（1,000 分 2 個／2,000 分 4 個），同名強化不可重複。"
                  glossaryQuery="強化上限"
                  align="right"
                />
              </span>
              {(() => {
                const dpExceeded = summary.issues.some((i) => i.code === 'DP_EXCEEDED');
                const isIncursionSingle3Dp = summary.dpUsed > summary.dpLimit && !dpExceeded;
                return (
                  <span
                    className={`inline-flex items-center font-bold ${
                      dpExceeded
                        ? 'text-red-400'
                        : isIncursionSingle3Dp
                          ? 'text-emerald-400'
                          : 'text-[var(--accent-gold)]'
                    }`}
                  >
                    | 分遣隊 {summary.dpUsed}/{summary.dpLimit} DP
                    {isIncursionSingle3Dp && (
                      <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-bold text-emerald-400">
                        1000分單選3DP合法
                      </span>
                    )}
                    <RuleHintPopover
                      title="分遣隊點數 (DP)"
                      summaryZh="11 版允許混搭多個分遣隊，總 DP 不可超過規模上限（1,000 分 2 DP／2,000 分 3 DP；1,000 分可特例單選 1 個 3 DP 分遣隊），同互斥標籤限擇一。"
                      glossaryQuery="DP"
                      align="right"
                    />
                  </span>
                );
              })()}
            </div>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[var(--bg-inset)] border border-[var(--border-main)] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isOverPoints ? 'bg-red-500' : ''
              }`}
              style={{
                width: `${ptsPercent}%`,
                backgroundImage: isOverPoints
                  ? undefined
                  : 'linear-gradient(90deg, var(--faction-primary), var(--faction-secondary))',
              }}
            />
          </div>
        </div>

        {/* Validation Status + Compact Drawer Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {summary.issues.length === 0 && roster.units.length > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-500/12 text-[var(--accent-emerald)]">
                <CheckCircle2 className="w-3.5 h-3.5" /> 11 版合法
              </span>
            )}
            {summary.issues.map((iss, idx) => (
              <span
                key={`${iss.code}-${idx}`}
                className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-lg border font-semibold ${
                  iss.severity === 'error'
                    ? 'bg-red-500/15 border-red-500/50 text-red-400'
                    : 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                }`}
              >
                <AlertTriangle className="w-3 h-3 shrink-0" /> {iss.messageZh}
              </span>
            ))}
            {supremeCommanderFixTarget && (
              <button
                type="button"
                onClick={() => {
                  setWarlord(supremeCommanderFixTarget.instanceId);
                  notify(`已一鍵將「${supremeCommanderFixTarget.nameZh}」設為戰帥 (Warlord)`, 'success');
                }}
                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-[var(--accent-gold)] text-black hover:brightness-110 font-black cursor-pointer transition shadow-sm"
              >
                <Crown className="w-3.5 h-3.5 shrink-0" /> 一鍵設「{supremeCommanderFixTarget.nameZh}」為戰帥
              </button>
            )}
            {hasWargearErrors && (
              <button
                type="button"
                onClick={() => handleFixIllegalWargear()}
                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-red-600 text-white hover:brightness-110 font-black cursor-pointer transition shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" /> 一鍵移除違規裝備
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => {
                const payload = selectedDisposition
                  ? { ...roster, selectedDisposition }
                  : roster;
                const code = encodeRosterShareCode(payload);
                void copyText(code).then(
                  (ok) =>
                    ok &&
                    notify(`已複製軍表代碼（${code.length} 字元）！可貼給對手或用於單機雙人對戰`, 'success')
                );
              }}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] hover:brightness-110 font-black inline-flex items-center gap-1 cursor-pointer transition"
            >
              <Copy className="w-3.5 h-3.5" /> 複製軍表代碼
            </button>
            <button
              type="button"
              onClick={() => setDetOpen((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                detOpen
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                  : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-main)] hover:border-[var(--border-strong)]'
              }`}
            >
              分遣隊 {summary.dpUsed}/{summary.dpLimit} DP
              {detOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setIoOpen((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                ioOpen
                  ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                  : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" /> 匯入對手／匯出
            </button>
          </div>
        </div>

        {/* Active Detachments + Force Disposition Selector Strip */}
        {!detOpen && activeDetachments.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs pt-0.5">
            {activeDetachments.map((d) => (
              <span
                key={d.id}
                className="px-2.5 py-0.5 rounded-lg bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] font-bold"
              >
                {formatDetachmentDisplayForFaction(d, factionConfig.id)} · {d.dpCost} DP
              </span>
            ))}
            {unlockedDispositions.length > 0 && (
              <div className="inline-flex flex-wrap items-center gap-1 ml-1">
                <span className="text-[11px] text-[var(--text-muted)]">方針：</span>
                {unlockedDispositions.map((did) => {
                  const meta = FORCE_DISPOSITION_MAP[did];
                  const active = selectedDisposition === did;
                  return (
                    <button
                      key={did}
                      type="button"
                      onClick={() => {
                        setRosterDisposition(did);
                        notify(`已設定部隊方針：${meta.nameZh} (${meta.nameEn})`, 'info');
                      }}
                      className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                        active
                          ? meta.activeClass
                          : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {meta.nameZh}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Staged Opponent Roster Pill (if opponent code was imported) */}
        {opponentRoster && (() => {
          const oppFactionName = getFactionConfig(opponentRoster.factionId).nameZh;
          const oppDisplayTitle = opponentRoster.name.startsWith(oppFactionName)
            ? opponentRoster.name
            : `${oppFactionName} · ${opponentRoster.name}`;
          return (
            <div className="rounded-xl border border-[var(--accent-cyan)]/40 bg-[var(--accent-cyan-bg)] px-3 py-1.5 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-main)] font-bold">
                <Users className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
                已載入對手軍表：{oppDisplayTitle}（{opponentRoster.units.length} 隊）
              </span>
              <button
                type="button"
                onClick={() => {
                  setOpponentRoster(null);
                  notify('已清除對手軍表', 'info');
                }}
                className="text-[11px] text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
              >
                清除
              </button>
            </div>
          );
        })()}

        {/* Collapsible Import/Export & Share Code Drawer */}
        {ioOpen && (
          <div className="pt-2.5 border-t border-[var(--border-main)] space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  const payload = selectedDisposition
                    ? { ...roster, selectedDisposition }
                    : roster;
                  const code = encodeRosterShareCode(payload);
                  void copyText(code).then((ok) => ok && notify(`已複製 40K11E 軍表代碼（${code.length} 字元）！`, 'success'));
                }}
                className="px-2.5 py-1.5 rounded-xl border border-[var(--accent-cyan)]/50 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] hover:brightness-110 inline-flex items-center gap-1 cursor-pointer font-bold"
              >
                <Share2 className="w-3.5 h-3.5" /> 複製軍表代碼
              </button>
              {!noviceMode && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      void copyText(exportRosterMarkdown(roster, faction)).then((ok) => ok && notify('已複製 Markdown 軍表！', 'success'));
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--accent-gold)] inline-flex items-center gap-1 cursor-pointer font-semibold"
                  >
                    <Copy className="w-3.5 h-3.5" /> Markdown
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void copyText(exportRosterTTS(roster, faction)).then((ok) => ok && notify('已複製 TTS (Yellowscribe) 格式！', 'success'));
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--accent-gold)] inline-flex items-center gap-1 cursor-pointer font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" /> TTS
                  </button>
                  <button
                    type="button"
                    onClick={() => openPrintableUnitCards(roster, faction, 'a4')}
                    className="px-2.5 py-1.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--accent-gold)] inline-flex items-center gap-1 cursor-pointer font-semibold"
                  >
                    <Printer className="w-3.5 h-3.5" /> A4 列印
                  </button>
                  <button
                    type="button"
                    onClick={() => openPrintableUnitCards(roster, faction, 'poker')}
                    className="px-2.5 py-1.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--accent-gold)] inline-flex items-center gap-1 cursor-pointer font-semibold"
                  >
                    <Printer className="w-3.5 h-3.5" /> 撲克卡
                  </button>
                  <label className="px-2.5 py-1.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--accent-cyan)] inline-flex items-center gap-1 cursor-pointer font-semibold">
                    <Upload className="w-3.5 h-3.5" /> 匯入 .rosz
                    <input type="file" accept=".ros,.rosz,.zip" onChange={handleRoszImport} className="hidden" />
                  </label>
                </>
              )}
              {noviceMode && (
                <span className="text-[11px] text-[var(--text-muted)] px-1">
                  （更多進階匯入匯出與列印功能，可於右上角「⚙ 設定」切至完整進階模式）
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={shareInput}
                onChange={(e) => setShareInput(e.target.value)}
                placeholder="貼上 40K11E:... 或 TAU11E:... 軍表代碼..."
                aria-label="貼上軍表代碼"
                className="tac-input px-3 py-1.5 text-xs flex-1 min-w-[200px] font-mono-hud"
              />
              <button
                type="button"
                onClick={() => {
                  try {
                    const decoded = decodeRosterShareCode(shareInput);
                    setOpponentRoster(decoded);
                    setShareInput('');
                    setIoOpen(false);
                    const cfg = getFactionConfig(decoded.factionId);
                    notify(`已匯入對手軍表：${cfg.nameZh}「${decoded.name}」，可點擊「開始對戰精靈」開戰！`, 'success');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : '軍表代碼無效', 'error');
                  }
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[var(--accent-gold)] text-black text-xs font-black cursor-pointer"
              >
                匯入為對手軍表
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    const decoded = decodeRosterShareCode(shareInput);
                    setRoster(decoded);
                    setShareInput('');
                    setIoOpen(false);
                    notify(`已還原至我方軍表：${decoded.name}`, 'success');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : '軍表代碼無效', 'error');
                  }
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[var(--accent-cyan)] text-black text-xs font-black cursor-pointer"
              >
                還原至我方
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Collapsible 7 T'au Detachments Multi-DP Picker */}
      {detOpen && (
        <section className="tac-card dataslate-stripe p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-[var(--accent-gold)]">
              選擇分遣隊（{summary.dpUsed} / {summary.dpLimit} DP · 同標籤互斥）
            </div>
            <button
              type="button"
              onClick={() => setDetOpen(false)}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] font-bold cursor-pointer"
            >
              收合
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {faction.detachments.map((det) => {
              const selected = roster.selectedDetachmentIds.includes(det.id);
              const tagConflictOwner =
                det.exclusiveTag &&
                selectedTagOwners.has(det.exclusiveTag) &&
                selectedTagOwners.get(det.exclusiveTag) !== det.id;

              return (
                <button
                  key={det.id}
                  type="button"
                  onClick={() => toggleDetachment(det.id)}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    selected
                      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)]'
                      : tagConflictOwner
                        ? 'border-red-500/40 bg-red-500/5 opacity-70'
                        : 'border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div className="min-w-0">
                      <div className="font-bold text-xs leading-snug">{det.nameZh ?? det.nameEn}</div>
                      <div className="text-[10px] font-mono-hud text-[var(--text-muted)] truncate">
                        {det.nameEn}
                      </div>
                    </div>
                    <span className="font-mono-hud text-xs font-black px-1.5 py-0.5 rounded-md bg-black/25 text-[var(--accent-cyan)] shrink-0">
                      {det.dpCost} DP
                    </span>
                  </div>
                  <div className="mt-2 space-y-1.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-[var(--text-main)] leading-snug min-w-0">
                        {det.ruleNameZh ?? det.ruleName}
                      </span>
                      <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                        {det.exclusiveTag ? (
                          <span
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-mono-hud text-[10px] font-bold whitespace-nowrap ${
                              tagConflictOwner
                                ? 'bg-red-600 text-white'
                                : 'bg-black/20 text-[var(--accent-gold)]'
                            }`}
                            title={`互斥標籤 Unique: ${det.exclusiveTag}（同名標籤限擇一）`}
                          >
                            {tagConflictOwner && <Lock className="w-2.5 h-2.5 shrink-0" />}Unique: {det.exclusiveTag}
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center px-1.5 py-0.5 rounded-md font-mono-hud text-[10px] font-semibold whitespace-nowrap bg-black/15 text-[var(--text-muted)]"
                            title={`無互斥標籤 · 態勢：${(det.unlockedDispositions ?? []).map(formatDispositionZh).join(' / ') || '可混搭'}`}
                          >
                            {det.unlockedDispositions?.[0]
                              ? formatDispositionZh(det.unlockedDispositions[0])
                              : '可混搭'}
                          </span>
                        )}
                      </div>
                    </div>
                    <p
                      data-testid={`det-plain-impact-${det.id}`}
                      className="text-[11px] text-[var(--text-muted)] leading-snug line-clamp-2"
                    >
                      {getDetachmentPlainImpact(det).replace(/^這會影響什麼：/, '')}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Sleek Segmented Mobile Pane Toggle */}
      <div
        ref={mobilePaneAnchorRef}
        className="tac-card p-1 grid grid-cols-2 gap-1 lg:hidden"
      >
        <button
          type="button"
          onClick={() => handleSwitchMobilePane('roster')}
          className={`min-h-[42px] rounded-xl text-xs font-black transition cursor-pointer ${
            mobilePane === 'roster'
              ? 'bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
              : 'text-[var(--text-muted)]'
          }`}
        >
          我的軍隊 ({roster.units.length})
        </button>
        <button
          type="button"
          onClick={() => handleSwitchMobilePane('catalog')}
          className={`min-h-[42px] rounded-xl text-xs font-black transition cursor-pointer ${
            mobilePane === 'catalog'
              ? 'bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
              : 'text-[var(--text-muted)]'
          }`}
        >
          單位庫 ({filteredCatalog.length})
        </button>
      </div>

      {/* Desktop 2-Column Split: Left (Command HQ + My Army) / Right (Unit Catalog) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className={`lg:col-span-7 space-y-3 ${mobilePane === 'catalog' ? 'hidden lg:block' : ''}`}>
          {/* Collapsible Command HQ */}
          <div className="tac-card p-3.5 space-y-3">
            <button
              type="button"
              onClick={() => setHqOpen((v) => !v)}
              className="w-full flex items-center justify-between text-left cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 text-xs font-hud font-bold uppercase tracking-wider text-[var(--accent-cyan)]">
                <Shield className="w-4 h-4" />{' '}
                {factionConfig.hqSummaryZh ?? '指揮總部（軍團規則 · 已選分遣隊與態勢）'}
              </span>
              {hqOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {hqOpen && (
              <div className="space-y-2.5 text-xs pt-1 border-t border-[var(--border-main)]">
                {faction.armyRules && faction.armyRules.length > 0 ? (
                  <div className="space-y-2">
                    {faction.armyRules.map((rule, idx) => (
                      <div key={rule.id} className="tac-inset p-2.5 space-y-1">
                        <div className="font-bold text-[var(--accent-gold)]">
                          軍團規則 {idx + 1}：{rule.nameZh || rule.nameEn}
                        </div>
                        <div className="leading-relaxed whitespace-pre-line">
                          <RuleText text={rule.textZh || rule.textEn} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="tac-inset p-2.5">
                    <div className="font-bold text-[var(--accent-gold)] mb-0.5">
                      軍團規則：{faction.armyRuleNameZh ?? faction.armyRuleNameEn}
                    </div>
                    <RuleText text={faction.armyRuleTextZh ?? faction.armyRuleTextEn} />
                  </div>
                )}

                {faction.droneGlobalNoteZh && (
                  <div className="tac-inset p-2.5">
                    <div className="font-bold text-[var(--accent-cyan)] mb-0.5">專屬配件通用規範</div>
                    <RuleText text={faction.droneGlobalNoteZh} />
                  </div>
                )}

                {activeDetachments.map((det) => (
                  <div key={det.id} className="tac-inset p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--accent-gold)]">
                        {formatDetachmentDisplayForFaction(det, factionConfig.id)} — {det.ruleNameZh ?? det.ruleName}
                      </span>
                      <span className="font-mono-hud text-xs text-[var(--accent-cyan)] shrink-0">
                        {det.dpCost} DP
                      </span>
                    </div>
                    <RuleText text={det.ruleTextZh ?? det.ruleText} />
                    <div className="text-xs text-[var(--text-muted)]">
                      解鎖部隊態勢：{(det.unlockedDispositions ?? []).map(formatDispositionZh).join('、') || '通用'}
                    </div>
                    {det.stratagems.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {det.stratagems.map((st) => (
                          <span
                            key={st.id}
                            className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-main)] text-xs"
                            title={st.effectZh ?? st.effectEn}
                          >
                            {st.nameZh ?? st.nameEn} ({st.cp} CP)
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active Roster Units */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-hud text-sm font-bold tracking-wider uppercase text-[var(--accent-gold)]">
              我的軍隊 ({roster.units.length} 單位)
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  loadDefaultFactionRoster();
                  notify(`已載入「${factionConfig.nameZh}」2,000 分合規範本`, 'success');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--accent-gold)]/55 bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] hover:brightness-110 text-xs font-bold cursor-pointer transition"
                title="載入本陣營零紅字 2,000 分推薦範本"
              >
                <RotateCcw className="w-3.5 h-3.5" /> 2,000 分範本
              </button>
              {factionConfig.starter1000Roster && (
                <button
                  type="button"
                  onClick={() => {
                    if (loadStarter1000Roster()) {
                      notify(`已載入「${factionConfig.nameZh}」1,000 分新手快速開局範本`, 'success');
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--accent-cyan)]/55 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] hover:brightness-110 text-xs font-bold cursor-pointer transition"
                  title="載入 1,000 分突襲規模新手快速開局軍表（零紅字合規）"
                >
                  <Sparkles className="w-3.5 h-3.5" /> 1,000 分新手開局
                </button>
              )}
              <button
                type="button"
                data-testid="classic-ready-500"
                onClick={() => {
                  loadReadyRoster('500');
                  notify(`已載入「${factionConfig.nameZh}」500 分入門軍表`, 'success');
                }}
                className="inline-flex items-center px-2.5 py-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] text-xs font-bold cursor-pointer transition hover:border-[var(--faction-primary)]"
              >
                500 分入門
              </button>
              {!noviceMode && factionConfig.validationDemoRoster && (
                <button
                  type="button"
                  onClick={() => {
                    if (loadValidationDemoRoster()) {
                      notify('已載入違規測試範例（用於體驗 11 版組軍防呆警示）', 'warn');
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-500/45 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 text-xs font-semibold cursor-pointer transition"
                  title="載入刻意觸發衝突的測試軍表，體驗防呆驗證功能"
                >
                  <AlertTriangle className="w-3 h-3" /> 載入違規測試範例
                </button>
              )}
              {roster.units.length > 0 && (
                <button
                  type="button"
                  data-testid="clear-roster-trigger"
                  onClick={() => setConfirmClearOpen(true)}
                  className="text-xs text-[var(--text-muted)] hover:text-red-400 cursor-pointer ml-1 min-h-[32px] px-1.5"
                >
                  清空軍表
                </button>
              )}
            </div>
          </div>

          {roster.units.length === 0 ? (
            <div className="tac-card p-8 text-center text-sm text-[var(--text-muted)] space-y-3">
              <div>尚未加入任何單位，請從右側單位庫點擊「加入」、載入推薦範本，或上傳 `.rosz` 檔案。</div>
              {clearedBackup && clearedBackup.units.length > 0 && (
                <div
                  data-testid="undo-clear-banner"
                  className="inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border border-amber-500/45 bg-amber-500/10 px-3.5 py-2 text-xs text-[var(--text-main)]"
                >
                  <span>已清空剛才的軍表（{clearedBackup.units.length} 隊）。</span>
                  <button
                    type="button"
                    data-testid="undo-clear-btn"
                    onClick={handleUndoClearRoster}
                    className="min-h-[34px] px-3 rounded-lg bg-[var(--faction-primary)] text-white font-bold inline-flex items-center gap-1 cursor-pointer hover:brightness-110 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>復原軍表</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            roster.units.map((ru) => {
              const ds = unitMap.get(ru.unitId);
              if (!ds) return null;
              return (
                <UnitConfigCard
                  key={ru.instanceId}
                  factionId={factionConfig.id}
                  noviceMode={noviceMode}
                  rosterUnit={ru}
                  datasheet={ds}
                  pricing={summary.unitPricing[ru.instanceId]}
                  availableEnhancements={availableEnhancements}
                  allFactionEnhancements={factionConfig.enhancements}
                  unitNameMap={unitNameMap}
                  onUpdateUnit={(updater) => updateRosterUnit(ru.instanceId, updater)}
                  onSetWarlord={() => setWarlord(ru.instanceId)}
                  onToggleDrone={(dt, act) => toggleUnitDrone(ru.instanceId, dt, act)}
                  onFixIllegalWargear={() => handleFixIllegalWargear(ru.instanceId)}
                  onRemove={() => removeUnitFromRoster(ru.instanceId)}
                  onOpenCalculator={(weapon, count, unitNameZh) =>
                    openCalculatorWithWeapon({ weapon, weaponCount: count, unitNameZh })
                  }
                />
              );
            })
          )}
        </div>

        {/* Right Column: Unit Catalog */}
        <div className={`lg:col-span-5 space-y-3 ${mobilePane === 'roster' ? 'hidden lg:block' : ''}`}>
          <div className="tac-card dataslate-stripe p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-hud text-sm font-bold uppercase tracking-wider text-[var(--faction-text)]">
                {factionConfig.nameZh}單位庫 ({filteredCatalog.length} / {effectiveShowLegends ? standardUnitCount + legendsUnitCount : standardUnitCount})
              </div>
              {!noviceMode && legendsUnitCount > 0 && (
                <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer text-[var(--text-muted)] hover:text-[var(--accent-gold)]">
                  <input
                    type="checkbox"
                    checked={showLegends}
                    onChange={(e) => setShowLegends(e.target.checked)}
                  />
                  顯示傳奇 Legends ({legendsUnitCount})
                </label>
              )}
            </div>
            {faction.unitRosterPreviewNoteZh && (
              <div className="rounded-xl border border-[var(--accent-gold)]/45 bg-[var(--accent-gold-bg)] px-3 py-2 text-xs text-[var(--text-main)] leading-relaxed">
                <span className="font-black text-[var(--accent-gold)]">階段建置提示：</span>
                {faction.unitRosterPreviewNoteZh}
              </div>
            )}
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={factionConfig.searchPlaceholder}
                className="tac-input w-full pl-8 pr-3 py-1.5 text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {[
                ['ALL', '全部'],
                ['Epic Hero', '史詩英雄'],
                ['Character', '角色'],
                ['Battleline', '戰線'],
                ['Dedicated Transport', '運輸'],
                ['Other', '其他'],
                ['Fortification', '防禦工事'],
              ].map(([r, lbl]) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-2 py-1 rounded text-xs font-bold border cursor-pointer ${
                    roleFilter === r
                      ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                      : 'border-[var(--border-main)] text-[var(--text-muted)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 max-h-[72vh] overflow-y-auto pr-1">
            {filteredCatalog.map((u) => {
              const count = copyCounts.get(u.id) ?? 0;
              const isEffectiveBattleline =
                u.role === 'Battleline' || extraBattlelineIds.has(u.id);
              const limit =
                u.role === 'Epic Hero'
                  ? 1
                  : isEffectiveBattleline || u.role === 'Dedicated Transport'
                    ? summary.sizeRules.maxBattlelineCopies
                    : summary.sizeRules.maxUnitCopies;
              const isEpicHeroAtLimit = u.role === 'Epic Hero' && count >= limit;
              const firstTier = u.pointsTiers[0];
              const nextTax = firstTier?.repetitionTax?.[Math.min(count, (firstTier.repetitionTax.length ?? 1) - 1)] ?? 0;

              return (
                <div
                  key={u.id}
                  className="tac-card p-3 flex items-center justify-between gap-2 hover:border-[var(--accent-gold)] transition"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono-hud">
                      <span className="px-1.5 py-0.5 rounded bg-[var(--bg-inset)] text-[var(--accent-cyan)]">
                        {formatRoleZh(u.role)}
                      </span>
                      {u.isLegends && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/50 text-purple-300 font-bold">
                          Legends
                        </span>
                      )}
                      <span className={count >= limit ? 'text-red-400 font-bold' : 'text-[var(--text-muted)]'}>
                        {count}/{limit}
                      </span>
                      {!noviceMode && nextTax > 0 && (
                        <span className="inline-flex items-center text-amber-400 font-bold">
                          下次累進稅 +{nextTax}
                          <RuleHintPopover
                            title="11 版累進稅 (Repetition Tax)"
                            summaryZh="同名單位編入超過門檻後，下一隊起會自動附加額外點數（累進稅），鼓勵多元化組軍。"
                            glossaryQuery="累進稅"
                            align="right"
                          />
                        </span>
                      )}
                    </div>
                    <div className="font-bold text-sm mt-1 truncate">{u.nameZh ?? u.nameEn}</div>
                    <div className="text-xs font-mono-hud text-[var(--text-muted)] truncate">
                      {u.nameEn} · M{u.stats.m} T{u.stats.t} Sv{u.stats.sv}
                      {u.stats.invuln ? `/${u.stats.invuln}` : ''} W{u.stats.w}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="font-mono-hud font-black text-sm text-[var(--accent-emerald)]">
                      {firstTier?.basePoints ?? 0} pts
                    </span>
                    <button
                      type="button"
                      disabled={isEpicHeroAtLimit}
                      onClick={() => {
                        if (isEpicHeroAtLimit) return;
                        addUnitToRoster(u);
                        notify(`已加入「${u.nameZh ?? u.nameEn}」`);
                      }}
                      className={`touch-btn px-3 py-1 rounded border font-black text-xs inline-flex items-center gap-1 transition ${
                        isEpicHeroAtLimit
                          ? 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] opacity-60 cursor-not-allowed'
                          : 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-black cursor-pointer'
                      }`}
                    >
                      {isEpicHeroAtLimit ? (
                        '已達上限'
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" /> 加入
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Clear Roster Confirmation Modal */}
      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
          onClick={() => setConfirmClearOpen(false)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-clear-roster-title"
            data-testid="confirm-clear-roster-modal"
            className="w-full max-w-sm rounded-2xl border border-red-500/40 bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-500/40 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-400" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3
                  id="confirm-clear-roster-title"
                  className="text-base font-black text-[var(--text-main)]"
                >
                  確定要清空軍表嗎？
                </h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  這將移除「<b className="text-[var(--text-main)]">{roster.name}</b>」中的全部{' '}
                  <b className="text-[var(--text-main)]">{roster.units.length} 隊</b>（共{' '}
                  <b className="text-[var(--text-main)]">{summary.totalPoints} 分</b>）。清空後仍可立即按「復原軍表」救回。
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                data-testid="confirm-clear-cancel"
                onClick={() => setConfirmClearOpen(false)}
                className="min-h-[42px] px-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-xs font-bold text-[var(--text-main)] hover:border-[var(--faction-primary)] cursor-pointer transition"
              >
                取消保留
              </button>
              <button
                type="button"
                data-testid="confirm-clear-proceed"
                onClick={handleConfirmClearRoster}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer transition"
              >
                確認清空
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
