import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react';
import {
  FACTION_CATALOG,
  FACTION_GROUPS,
  getFactionCatalogByGroup,
  getFactionCatalogEntry,
  getFactionConfig,
  isFactionReady,
  type FactionCatalogEntry,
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
      aria-label="開啟陣營選擇面板"
      aria-haspopup="dialog"
      className="min-h-[36px] px-2.5 py-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--faction-primary)] transition inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-main)] cursor-pointer shrink-0 max-w-[155px] sm:max-w-[200px]"
      title="切換操作陣營（全 29 陣營 11 版完整總覽）"
    >
      <span
        className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border"
        style={{
          borderColor: `color-mix(in srgb, ${accent} 45%, transparent)`,
          backgroundColor: `color-mix(in srgb, ${accent} 14%, transparent)`,
        }}
      >
        <FactionEmblem entry={entry} size={15} />
      </span>
      <span className="truncate">{entry?.nameZh ?? fallbackNameZh}</span>
      <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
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
  const { activeFactionId, setActiveFactionId, showToast, theme } = useAppStore();
  const [showPlanned, setShowPlanned] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setShowPlanned(false);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const readyEntries = FACTION_CATALOG.filter((e) => isFactionReady(e.id));
  const plannedCount = FACTION_CATALOG.length - readyEntries.length;
  const groupNameMap = new Map(FACTION_GROUPS.map((g) => [g.id, g.nameZh]));

  const handleCardClick = (entry: FactionCatalogEntry) => {
    const ready = isFactionReady(entry.id);
    if (!ready) {
      showToast(`「${entry.nameZh}」11 版資料建置中，敬請期待`, 'info');
      return;
    }

    if (entry.id !== activeFactionId) {
      setActiveFactionId(entry.id);
      showToast(`已切換陣營：${entry.nameZh} (${entry.nameEn})`, 'success');
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="選擇戰鎚 40K 陣營"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 no-print"
      onClick={onClose}
    >
      <div
        className="tac-card tac-card-accent w-full sm:max-w-3xl rounded-t-2xl sm:rounded-2xl max-h-[86vh] flex flex-col overflow-hidden border-[var(--border-strong)]"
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
            <p className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">
              優先顯示目前已開放完整 11 版資料的陣營，點擊卡片即可切換並自動隔離軍表與實戰進度。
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

        {/* Scrollable Content: Ready Factions Hero Cards + Collapsible Coming Soon */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* 1. Ready Factions — Clean Clickable Cards with 4px Faction Stripe */}
          <section aria-label="已上線可用陣營" className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex items-baseline gap-1.5 shrink-0">
                <h3 className="text-xs sm:text-sm font-black tracking-wide text-[var(--faction-text)]">
                  已上線完整陣營 ({readyEntries.length})
                </h3>
                <span className="text-[10px] font-mono-hud uppercase tracking-wider text-[var(--text-muted)]">
                  READY TO PLAY · 11E
                </span>
              </div>
              <div className="flex-1 h-px bg-[var(--border-strong)]" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {readyEntries.map((entry) => {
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
                    className={`faction-picker-card group relative rounded-2xl border p-3.5 text-left flex flex-col gap-2.5 cursor-pointer hover:-translate-y-0.5 ${
                      isSelected
                        ? ''
                        : 'bg-[var(--bg-surface)] border-[var(--border-strong)] hover:bg-[var(--bg-surface-2)]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                        style={{
                          backgroundColor: chipBg,
                          borderColor: chipBorder,
                        }}
                      >
                        <FactionEmblem entry={entry} size={22} />
                      </span>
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
                    </div>

                    <div className="space-y-0.5">
                      <div
                        className="text-base font-black leading-tight text-[var(--text-main)]"
                        style={
                          isSelected
                            ? {
                                color:
                                  theme === 'parchment'
                                    ? `color-mix(in srgb, ${cardAccent} 82%, #000000)`
                                    : `color-mix(in srgb, ${cardAccent} 82%, #FFFFFF)`,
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

                    <div className="text-[11px] text-[var(--text-muted)] pt-1.5 border-t border-[var(--border-main)] font-mono-hud">
                      {standardUnits} 現行單位 · {cfg.detachments.length} 分遣隊 · 1k/2k 範本
                    </div>
                  </button>
                );
              })}
            </div>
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
