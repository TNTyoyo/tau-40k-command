import React, { useEffect } from 'react';
import { Check, ChevronDown, Sparkles, X } from 'lucide-react';
import {
  FACTION_CATALOG,
  FACTION_GROUPS,
  getFactionCatalogByGroup,
  getFactionCatalogEntry,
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
      className="min-h-[36px] px-2.5 py-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-gold)] transition inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-main)] cursor-pointer shrink-0 max-w-[155px] sm:max-w-[200px]"
      title="切換操作陣營（四大分類總覽）"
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

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const readyCount = FACTION_CATALOG.filter((e) => isFactionReady(e.id)).length;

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
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono-hud font-bold bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] border border-[var(--accent-gold)]/35">
                已上線 {readyCount} / {FACTION_CATALOG.length}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">
              支援四大陣營體系與星際戰士子戰團繼承架構，點擊「已上線」陣營立即切換。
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

        {/* Scrollable 4-Group Faction Grid */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
          {FACTION_GROUPS.map((group) => {
            const entries = getFactionCatalogByGroup(group.id);
            return (
              <section key={group.id} aria-label={`${group.nameZh}陣營分類`} className="space-y-2.5">
                {/* Group Header + Divider Line */}
                <div className="flex items-center gap-2.5">
                  <div className="flex items-baseline gap-1.5 shrink-0">
                    <h3 className="text-xs sm:text-sm font-black tracking-wide text-[var(--text-main)]">
                      {group.nameZh}
                    </h3>
                    <span className="text-[10px] font-mono-hud uppercase tracking-wider text-[var(--text-muted)]">
                      {group.nameEn}
                    </span>
                  </div>
                  <div className="flex-1 h-px bg-[var(--border-strong)]" />
                </div>

                {/* Responsive Card Grid (2 cols on mobile, 3 cols on desktop) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {entries.map((entry) => {
                    const ready = isFactionReady(entry.id);
                    const isSelected = ready && activeFactionId === entry.id;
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
                        aria-pressed={isSelected}
                        className={`group relative rounded-xl border p-2.5 text-left flex items-center gap-2.5 transition cursor-pointer min-h-[58px] ${
                          isSelected
                            ? 'bg-[var(--accent-gold-bg)] border-[var(--accent-gold)] ring-1 ring-[var(--accent-gold)]/45 shadow-sm'
                            : ready
                              ? 'bg-[var(--bg-surface)] border-[var(--border-strong)] hover:border-[var(--accent-gold)] hover:bg-[var(--bg-surface-2)]/70'
                              : 'bg-[var(--bg-inset)] border-[var(--border-main)] opacity-65 hover:opacity-85 hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {/* Left Minimal SVG Emblem */}
                        <span
                          className="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                          style={{
                            backgroundColor: chipBg,
                            borderColor: chipBorder,
                          }}
                        >
                          <FactionEmblem entry={entry} size={20} />
                        </span>

                        {/* Center Faction Names */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`text-xs sm:text-[13px] font-bold leading-tight truncate ${
                                isSelected
                                  ? 'text-[var(--accent-gold)] font-black'
                                  : 'text-[var(--text-main)]'
                              }`}
                            >
                              {entry.nameZh}
                            </span>
                            {isSelected ? (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[var(--accent-gold)] text-black text-[10px] font-black shrink-0">
                                <Check className="w-2.5 h-2.5" /> 使用中
                              </span>
                            ) : !ready ? (
                              <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-surface-2)] border border-[var(--border-main)] text-[var(--text-muted)] text-[10px] font-semibold shrink-0">
                                籌備中
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-[var(--status-ok-text)] text-[10px] font-bold shrink-0">
                                <Sparkles className="w-2.5 h-2.5" /> 可切換
                              </span>
                            )}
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
      </div>
    </div>
  );
};
