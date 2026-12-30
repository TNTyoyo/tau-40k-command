import React, { useEffect, useMemo, useState } from 'react';
import { useBackStep } from '../../core/use-back-step.ts';
import { Check, ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import {
  FACTION_CATALOG,
  FACTION_GROUPS,
  getFactionCatalogByGroup,
  getFactionCatalogEntry,
  getFactionConfig,
  isFactionReady,
  type FactionCatalogEntry,
  type FactionGroupId,
} from '../../core/faction-registry.ts';
import { useAppStore } from '../../store/useAppStore.ts';

interface FactionEmblemProps {
  entry?: FactionCatalogEntry;
  size?: number;
  className?: string;
}

/**
 * Safely renders a faction's minimal geometric SVG emblem from structured primitives
 * (zero dangerouslySetInnerHTML) with clear contrast in both dark & ceramic-light themes.
 */
export const FactionEmblem: React.FC<FactionEmblemProps> = ({
  entry,
  size = 18,
  className = '',
}) => {
  const theme = useAppStore((s) => s.theme);
  const accent = entry?.accentColor ?? '#E5A93C';

  // Ensure light silver/white faction emblems stay sharp on Ceramic Ivory light theme
  const isVeryLightAccent =
    accent.toUpperCase() === '#E2E8F0' || accent.toUpperCase() === '#CBD5E1';
  const strokeColor = theme === 'parchment' && isVeryLightAccent ? '#334155' : accent;

  if (!entry) {
    return (
      <span
        className={`inline-block rounded-full ${className}`}
        style={{ width: size, height: size, backgroundColor: strokeColor }}
      />
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={strokeColor}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {entry.iconElements.map((el, idx) => {
        const key = `${entry.id}-el-${idx}`;
        const props = {
          ...el.attrs,
          ...(el.attrs.fill === 'currentColor' ? { fill: strokeColor } : {}),
        };
        if (el.tag === 'path') return <path key={key} {...props} />;
        if (el.tag === 'circle') return <circle key={key} {...props} />;
        if (el.tag === 'rect') return <rect key={key} {...props} />;
        if (el.tag === 'polygon') return <polygon key={key} {...props} />;
        return <line key={key} {...props} />;
      })}
    </svg>
  );
};

interface FactionTriggerButtonProps {
  factionId: string;
  fallbackNameZh: string;
  onClick: () => void;
}

export const FactionTriggerButton: React.FC<FactionTriggerButtonProps> = ({
  factionId,
  fallbackNameZh,
  onClick,
}) => {
  const entry = getFactionCatalogEntry(factionId);
  const accent = entry?.accentColor ?? 'var(--accent-gold)';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="切換操作陣營（共 29 陣營）"
      aria-haspopup="dialog"
      data-testid="header-faction-trigger"
      className="header-faction min-h-[44px] px-2.5 py-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--faction-primary)] transition inline-flex items-center gap-1.5 text-left text-[var(--text-main)] cursor-pointer min-w-0 max-w-[11.75rem] sm:max-w-[14.75rem]"
      title="切換操作陣營（全 29 陣營 11 版完整總覽）"
    >
      <span
        className="header-faction-deco max-[359px]:hidden w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border"
        style={{
          borderColor: `color-mix(in srgb, ${accent} 45%, transparent)`,
          backgroundColor: `color-mix(in srgb, ${accent} 14%, transparent)`,
        }}
      >
        <FactionEmblem entry={entry} size={15} />
      </span>
      <span className="min-w-0 flex flex-col leading-tight">
        <span data-testid="header-faction-name" className="break-words text-xs font-black text-[var(--text-main)]">
          {entry?.nameZh ?? fallbackNameZh}
        </span>
        <span className="whitespace-nowrap text-[10px] font-bold text-[var(--faction-text)]">
          切換<span className="header-faction-count"> · {FACTION_CATALOG.length} 陣營</span>
        </span>
      </span>
      <ChevronDown className="header-deco max-[359px]:hidden w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
    </button>
  );
};

interface FactionPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FactionPickerModal: React.FC<FactionPickerModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { activeFactionId, setActiveFactionId, showToast, theme, battle } = useAppStore();
  const [showPlanned, setShowPlanned] = useState(false);
  const [search, setSearch] = useState('');
  const [activeGroup, setActiveGroup] = useState<'all' | FactionGroupId>('all');

  useBackStep(isOpen, onClose);
  useEffect(() => {
    if (!isOpen) return;
    setShowPlanned(false);
    setSearch('');
    setActiveGroup('all');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const readyEntries = useMemo(
    () => FACTION_CATALOG.filter((e) => isFactionReady(e.id)),
    []
  );
  const groupNameMap = useMemo(
    () => new Map(FACTION_GROUPS.map((g) => [g.id, g.nameZh])),
    []
  );
  const categoryTabs: { id: 'all' | FactionGroupId; label: string; count: number }[] = useMemo(
    () => [
      { id: 'all', label: '全部', count: readyEntries.length },
      {
        id: 'space-marines',
        label: '星際戰士',
        count: readyEntries.filter((e) => e.group === 'space-marines').length,
      },
      {
        id: 'imperium',
        label: '帝國',
        count: readyEntries.filter((e) => e.group === 'imperium').length,
      },
      {
        id: 'chaos',
        label: '混沌',
        count: readyEntries.filter((e) => e.group === 'chaos').length,
      },
      {
        id: 'xenos',
        label: '異星',
        count: readyEntries.filter((e) => e.group === 'xenos').length,
      },
    ],
    [readyEntries]
  );

  const filteredReadyEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return readyEntries.filter((e) => {
      if (activeGroup !== 'all' && e.group !== activeGroup) return false;
      if (!q) return true;
      const groupZh = (groupNameMap.get(e.group) ?? '').toLowerCase();
      return (
        e.nameZh.toLowerCase().includes(q) ||
        e.nameEn.toLowerCase().includes(q) ||
        e.playstyleTagZh.toLowerCase().includes(q) ||
        groupZh.includes(q)
      );
    });
  }, [readyEntries, activeGroup, search, groupNameMap]);

  if (!isOpen) return null;

  const plannedCount = FACTION_CATALOG.length - readyEntries.length;

  const handleCardClick = (entry: FactionCatalogEntry) => {
    const ready = isFactionReady(entry.id);
    if (!ready) {
      showToast(`「${entry.nameZh}」11 版資料建置中，敬請期待`, 'info');
      return;
    }

    if (entry.id !== activeFactionId) {
      const left = battle?.setupCompleted && !battle.isFinished && !battle.archivedAt;
      const from = getFactionCatalogEntry(activeFactionId)?.nameZh;
      setActiveFactionId(entry.id);
      showToast(
        left ? `已切換到${entry.nameZh}。剛才那場對戰有留著，切回${from}就能接著打` : `已切換陣營：${entry.nameZh} (${entry.nameEn})`,
        'success'
      );
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="選擇戰鎚 40K 陣營"
      className="fixed inset-0 z-50 !pt-[var(--safe-top)] bg-[var(--bg-page)] sm:bg-black/65 sm:backdrop-blur-sm flex items-stretch sm:items-center justify-center p-0 sm:p-4 no-print"
      onClick={onClose}
    >
      <div
        className="tac-card tac-card-accent w-full sm:max-w-3xl rounded-none sm:rounded-2xl sm:max-h-[88vh] flex flex-col overflow-hidden border-[var(--border-strong)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-main)] bg-[var(--bg-surface)] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-black tracking-tight text-[var(--text-main)]">
                選擇操作陣營
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono-hud font-bold bg-[var(--faction-soft)] text-[var(--faction-text)] border border-[var(--faction-border)]">
                已上線 {readyEntries.length} / {FACTION_CATALOG.length}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              可以搜尋名稱或玩法。每個陣營的軍表和對戰分開保留，切回來就能接著打。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉陣營選擇面板"
            className="touch-btn flex items-center justify-center rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-strong)] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sticky Search + 5 Category Filter Tabs */}
        <div className="px-4 sm:px-5 py-3 border-b border-[var(--border-main)] bg-[var(--bg-surface)]/95 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="搜尋陣營名稱或風格"
              data-testid="faction-picker-search"
              placeholder="搜尋陣營名稱或風格（如 鈦帝國、近戰、機甲）"
              className="tac-input w-full min-h-[42px] pl-9 pr-9 py-2 text-xs sm:text-sm font-medium"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="清除搜尋文字"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="陣營分類篩選"
            className="flex flex-wrap gap-1.5"
          >
            {categoryTabs.map((tab) => {
              const isActive = activeGroup === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`faction-tab-${tab.id}`}
                  onClick={() => setActiveGroup(tab.id)}
                  className={`min-h-[44px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    isActive
                      ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] shadow-sm'
                      : 'border border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] font-mono-hud px-1.5 py-0.2 rounded-md ${
                      isActive ? 'bg-black/20' : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content: Filtered Ready Factions + Optional Planned */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 dark-scrollbar">
          {/* 1. Ready Factions — Clean Clickable Cards with 4px Faction Stripe */}
          <section aria-label="已上線可用陣營" className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex items-baseline gap-1.5 shrink-0">
                <h3 className="text-xs sm:text-sm font-black tracking-wide text-[var(--faction-text)]">
                  {activeGroup === 'all' && !search.trim()
                    ? `全部陣營 (${filteredReadyEntries.length})`
                    : `篩選結果 (${filteredReadyEntries.length})`}
                </h3>
                <span className="text-[11px] font-mono-hud uppercase tracking-wider text-[var(--text-muted)]">
                  11E
                </span>
              </div>
              <div className="flex-1 h-px bg-[var(--border-main)]" />
            </div>

            {filteredReadyEntries.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-8 text-center space-y-3">
                <p className="text-sm font-bold text-[var(--text-main)]">
                  找不到符合「{search.trim()}」的陣營
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  可嘗試搜尋陣營中文／英文名，或風格關鍵字（例如：遠程、近戰、高防、機甲、靈能）。
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setActiveGroup('all');
                  }}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-xs font-black cursor-pointer hover:brightness-110 transition"
                >
                  清除篩選
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {filteredReadyEntries.map((entry) => {
                  const isSelected = activeFactionId === entry.id;
                  const cfg = getFactionConfig(entry.id);
                  const isVeryLightAccent =
                    entry.accentColor.toUpperCase() === '#E2E8F0' ||
                    entry.accentColor.toUpperCase() === '#CBD5E1';
                  const cardAccent =
                    theme === 'parchment' && isVeryLightAccent ? '#334155' : entry.accentColor;
                  const isLightFill =
                    entry.accentColor.toUpperCase() === '#E5A93C' ||
                    entry.accentColor.toUpperCase() === '#E2E8F0' ||
                    entry.accentColor.toUpperCase() === '#CBD5E1' ||
                    entry.accentColor.toUpperCase() === '#84CC16' ||
                    entry.accentColor.toUpperCase() === '#38BDF8' ||
                    entry.accentColor.toUpperCase() === '#D4AF37' ||
                    entry.accentColor.toUpperCase() === '#22C55E';
                  const activeOnColor =
                    theme === 'parchment' && isVeryLightAccent
                      ? '#FFFFFF'
                      : isLightFill
                        ? '#0B0D11'
                        : '#FFFFFF';
                  const chipBg = `color-mix(in srgb, ${cardAccent} 15%, transparent)`;
                  const chipBorder = `color-mix(in srgb, ${cardAccent} 48%, transparent)`;
                  const tagTextColor =
                    theme === 'parchment'
                      ? `color-mix(in srgb, ${cardAccent} 80%, #0B0D11)`
                      : `color-mix(in srgb, ${cardAccent} 78%, #FFFFFF)`;
                  const standardUnits = cfg.units.filter((u) => !u.isLegends).length;

                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => handleCardClick(entry)}
                      aria-pressed={isSelected}
                      style={
                        {
                          '--card-accent': cardAccent,
                          borderLeftColor: cardAccent,
                          ...(isSelected
                            ? {
                                borderColor: cardAccent,
                                backgroundColor: `color-mix(in srgb, ${cardAccent} ${
                                  theme === 'parchment' ? '10%' : '14%'
                                }, var(--bg-surface))`,
                                boxShadow: `0 0 0 1px ${cardAccent}, 0 10px 24px -10px color-mix(in srgb, ${cardAccent} 45%, transparent)`,
                              }
                            : {}),
                        } as React.CSSProperties
                      }
                      className={`faction-picker-card group relative rounded-2xl border p-3.5 text-left flex flex-col gap-2 cursor-pointer hover:-translate-y-0.5 ${
                        isSelected
                          ? ''
                          : 'bg-[var(--bg-surface)] border-[var(--border-strong)] hover:bg-[var(--bg-surface-2)]/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                          style={{
                            backgroundColor: chipBg,
                            borderColor: chipBorder,
                          }}
                        >
                          <FactionEmblem entry={entry} size={22} />
                        </span>
                        <div className="flex flex-col items-end gap-1 min-w-0">
                          {isSelected && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0"
                              style={{
                                backgroundColor: cardAccent,
                                color: activeOnColor,
                              }}
                            >
                              <Check className="w-3 h-3" /> 使用中
                            </span>
                          )}
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border max-w-full truncate"
                            style={{
                              backgroundColor: chipBg,
                              borderColor: chipBorder,
                              color: tagTextColor,
                            }}
                          >
                            {entry.playstyleTagZh}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-0.5">
                        <div
                          className="text-base font-black leading-tight text-[var(--text-main)]"
                          style={
                            isSelected
                              ? {
                                  color: tagTextColor,
                                }
                              : undefined
                          }
                        >
                          {entry.nameZh}
                        </div>
                        <div className="text-[11px] font-mono-hud text-[var(--text-muted)]">
                          {entry.nameEn} · {groupNameMap.get(entry.group) ?? ''}
                        </div>
                      </div>

                      <div className="text-[11px] text-[var(--text-muted)] pt-1.5 border-t border-[var(--border-main)] font-mono-hud mt-auto">
                        {standardUnits} 單位 · {cfg.detachments.length} 分遣隊 · 1k/2k 範本
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2. Collapsible Coming Soon Factions — hidden once all 29/29 factions are live */}
          {plannedCount > 0 && (
            <div className="border-t border-[var(--border-main)] pt-3 space-y-3">
              <button
                type="button"
                onClick={() => setShowPlanned((v) => !v)}
                aria-expanded={showPlanned}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--border-strong)] flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
              >
                <span>查看籌備中陣營 ({plannedCount})</span>
                {showPlanned ? (
                  <ChevronUp className="w-4 h-4 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" />
                )}
              </button>

              {showPlanned && (
                <div className="space-y-4 pt-1">
                  {FACTION_GROUPS.map((group) => {
                    const entries = getFactionCatalogByGroup(group.id).filter(
                      (e) => !isFactionReady(e.id)
                    );
                    if (entries.length === 0) return null;
                    return (
                      <section key={group.id} aria-label={`${group.nameZh}籌備中陣營`} className="space-y-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex items-baseline gap-1.5 shrink-0">
                            <h3 className="text-xs font-black tracking-wide text-[var(--text-muted)]">
                              {group.nameZh}
                            </h3>
                            <span className="text-[10px] font-mono-hud uppercase tracking-wider text-[var(--text-muted)]">
                              {group.nameEn}
                            </span>
                          </div>
                          <div className="flex-1 h-px bg-[var(--border-main)]" />
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {entries.map((entry) => {
                            const isVeryLightAccent =
                              entry.accentColor.toUpperCase() === '#E2E8F0' ||
                              entry.accentColor.toUpperCase() === '#CBD5E1';
                            const chipBg =
                              theme === 'parchment' && isVeryLightAccent
                                ? 'rgba(51, 65, 85, 0.10)'
                                : `color-mix(in srgb, ${entry.accentColor} 15%, transparent)`;
                            const chipBorder =
                              theme === 'parchment' && isVeryLightAccent
                                ? 'rgba(51, 65, 85, 0.28)'
                                : `color-mix(in srgb, ${entry.accentColor} 45%, transparent)`;

                            return (
                              <button
                                key={entry.id}
                                type="button"
                                onClick={() => handleCardClick(entry)}
                                className="group relative rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-2.5 text-left flex items-center gap-2.5 opacity-70 hover:opacity-90 hover:border-[var(--border-strong)] transition cursor-pointer min-h-[54px]"
                              >
                                <span
                                  className="w-8 h-8 rounded-lg border flex items-center justify-center shrink-0"
                                  style={{
                                    backgroundColor: chipBg,
                                    borderColor: chipBorder,
                                  }}
                                >
                                  <FactionEmblem entry={entry} size={18} />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-bold leading-tight truncate text-[var(--text-main)]">
                                      {entry.nameZh}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-surface-2)] border border-[var(--border-main)] text-[var(--text-muted)] text-[10px] font-semibold shrink-0">
                                      籌備中
                                    </span>
                                  </div>
                                  <div className="text-[10px] font-mono-hud text-[var(--text-muted)] truncate mt-0.5">
                                    {entry.nameEn}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
