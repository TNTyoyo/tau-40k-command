import { GlossaryLessonLink } from '../components/Learn/LessonLink.tsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useBackStep } from './use-back-step.ts';
import { AlertTriangle, ArrowLeft, Sparkles, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore.ts';
import type { GlossaryEntry } from '../types/schema.ts';
import { getFactionConfig } from './faction-registry.ts';
import {
  findGlossaryEntry,
  formatKeywordZh,
  formatRoleZh,
  getGlossaryEntriesForFaction,
  getGlossaryEntryById,
  getGlossaryTipForFaction,
  GLOSSARY_ENTRIES,
} from './glossary-dict.ts';
import { tokenizeRuleText } from './rule-tokens.ts';

export {
  findGlossaryEntry,
  formatKeywordZh,
  formatRoleZh,
  getGlossaryEntriesForFaction,
  getGlossaryTipForFaction,
  GLOSSARY_ENTRIES,
};

interface RuleTextProps {
  text: string;
  className?: string;
  /** Inside an explanation: opens the tapped word there instead of on top of it */
  onPick?: (entry: GlossaryEntry) => void;
  excludeId?: string;
}

/**
 * <RuleText text={...} />
 * Automatically scans bilingual rule text against glossary.json and converts matches into
 * interactive clickable dotted-underline terms opening a Popover (Desktop) / Bottom Sheet (Mobile).
 */
export const RuleText: React.FC<RuleTextProps> = ({ text, className, onPick, excludeId }) => {
  const [selected, setSelected] = useState<GlossaryEntry | null>(null);

  const inSheet = Boolean(onPick);
  const tokens = useMemo(
    () => tokenizeRuleText(text, { excludeId, withBasics: inSheet }).map((t, i) => ({ ...t, key: `${i}-${t.part}` })),
    [text, excludeId, inSheet]
  );

  return (
    <>
      <span className={className}>
        {tokens.map(({ key, part, hit }) =>
          hit ? (
            <button
              key={key}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                (onPick ?? setSelected)(hit);
              }}
              className={`term-hit inline font-semibold underline decoration-dotted underline-offset-4 cursor-pointer transition px-0.5 rounded ${
                hit.is11eChanged
                  ? 'text-[var(--accent-danger)] decoration-[var(--accent-danger)] hover:bg-red-500/15'
                  : 'text-[var(--accent-cyan)] decoration-[var(--accent-cyan)] hover:bg-sky-500/15'
              }`}
              title={`點擊查看規則：${hit.plainZh}`}
            >
              {part}
            </button>
          ) : (
            <React.Fragment key={key}>{part}</React.Fragment>
          )
        )}
      </span>

      {selected && <GlossarySheet entry={selected} onClose={() => setSelected(null)} />}
    </>
  );
};

/** A label that opens its glossary entry when tapped; plain text if the entry does not exist. */
export const TermLink: React.FC<{ id: string; className?: string; children: React.ReactNode }> = ({
  id,
  className = 'underline decoration-dotted underline-offset-4',
  children,
}) => {
  const [open, setOpen] = useState(false);
  const entry = getGlossaryEntryById(id);
  if (!entry) return <>{children}</>;
  return (
    <>
      <button
        type="button"
        data-term={id}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={`term-hit cursor-pointer ${className}`}
      >
        {children}
      </button>
      {open && <GlossarySheet entry={entry} onClose={() => setOpen(false)} />}
    </>
  );
};

export const KeywordPill: React.FC<{ label: string; highlight?: 'gold' | 'cyan' | 'danger' }> = ({
  label,
  highlight,
}) => {
  const [open, setOpen] = useState(false);
  const noviceMode = useAppStore((s) => s.noviceMode);
  const entry = findGlossaryEntry(label);
  const displayLabel = formatKeywordZh(label);
  const show11eDiffBadge = !noviceMode && Boolean(entry?.is11eChanged);

  const baseStyle =
    highlight === 'gold'
      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
      : highlight === 'danger' || show11eDiffBadge
        ? 'border-red-500/60 bg-red-500/15 text-red-400'
        : entry
          ? 'border-[var(--accent-cyan)]/50 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
          : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]';

  if (!entry) {
    return (
      <span className={`inline-flex items-center px-1.5 py-0.5 rounded border text-xs font-semibold ${baseStyle}`}>
        {displayLabel}
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title={`點擊查看「${displayLabel}」規則註釋`}
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-dashed text-xs font-semibold cursor-pointer hover:brightness-110 transition ${baseStyle}`}
      >
        <span>{displayLabel}</span>
        {show11eDiffBadge && (
          <span className="px-1 rounded bg-red-600 text-white text-[10px] font-black font-mono-hud">11E</span>
        )}
      </button>
      {open && <GlossarySheet entry={entry} rawLabel={label} onClose={() => setOpen(false)} />}
    </>
  );
};

export const GlossarySheet: React.FC<{
  entry: GlossaryEntry;
  rawLabel?: string;
  onClose: () => void;
}> = ({ entry: opened, rawLabel, onClose }) => {
  // Words inside an explanation open in the same sheet, with a way back
  const [trail, setTrail] = useState<GlossaryEntry[]>([]);
  const entry = trail.at(-1) ?? opened;
  const previous = trail.at(-2) ?? opened;
  const cardRef = useRef<HTMLDivElement>(null);
  useBackStep(true, () => (trail.length > 0 ? setTrail((t) => t.slice(0, -1)) : onClose()));
  useEffect(() => {
    if (cardRef.current) cardRef.current.scrollTop = 0;
  }, [entry.id]);
  const text = (value: string) => (
    <RuleText text={value} excludeId={entry.id} onPick={(next) => setTrail((t) => [...t, next])} />
  );
  const activeFactionId = useAppStore((s) => s.activeFactionId);
  const noviceMode = useAppStore((s) => s.noviceMode);
  const factionConfig = getFactionConfig(activeFactionId);
  const factionTip = getGlossaryTipForFaction(entry, activeFactionId);
  const zhTitle = rawLabel && trail.length === 0 ? formatKeywordZh(rawLabel) : entry.terms[0];
  // Skip the title itself and bare abbreviations such as "AP"
  const enRef = entry.terms.find((t) => t !== zhTitle && /[A-Za-z]{3}/.test(t));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-[2px] p-0 sm:p-4 whitespace-normal break-words text-left font-normal"
      onClick={onClose}
    >
      <div
        ref={cardRef}
        data-testid="glossary-sheet"
        className="tac-card tac-card-accent w-full sm:max-w-lg rounded-t-2xl sm:rounded-lg p-5 space-y-3 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {trail.length > 0 && (
          <button
            type="button"
            data-testid="glossary-back"
            onClick={() => setTrail((t) => t.slice(0, -1))}
            className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-bold text-[var(--accent-cyan)] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> 回到「{previous.terms[0]}」
          </button>
        )}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-main)] pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {!noviceMode && entry.is11eChanged && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-white text-xs font-black">
                  <AlertTriangle className="w-3 h-3" /> 11E NEW 重點改動
                </span>
              )}
              <span className="text-xs font-mono-hud uppercase text-[var(--text-muted)]">
                {entry.category === 'weapon'
                  ? '武器詞條'
                  : entry.category === 'tau' || entry.category === 'faction'
                    ? `${factionConfig.nameZh}專屬`
                    : entry.category === '11e-change'
                      ? noviceMode
                        ? '11版現行規則'
                        : '11版重點改動'
                      : '核心規則詞條'}
              </span>
            </div>
            <h3 className="text-lg font-black mt-1 text-[var(--accent-gold)]">
              {zhTitle}{' '}
              {enRef && (
                <span className="text-sm font-mono-hud text-[var(--text-muted)] font-normal">
                  ({enRef})
                </span>
              )}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-btn flex items-center justify-center rounded border border-[var(--border-main)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
            aria-label="關閉規則視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1. Plain 2-second explanation */}
        <div className="tac-inset p-3.5 space-y-1">
          <div className="text-xs font-bold text-[var(--accent-cyan)]">一句白話（2 秒速懂）</div>
          <p className="text-sm font-semibold leading-relaxed">{text(entry.plainZh)}</p>
        </div>

        {/* 1b. Concrete tabletop example */}
        {entry.tableExampleZh && (
          <div
            data-testid="glossary-table-example"
            className="rounded-xl border border-[var(--faction-primary)]/45 bg-[var(--faction-soft)] p-3.5 space-y-1"
          >
            <div className="text-xs font-bold text-[var(--faction-text)]">桌上實際例子</div>
            <p className="text-sm leading-relaxed text-[var(--text-main)]">{text(entry.tableExampleZh)}</p>
          </div>
        )}

        <GlossaryLessonLink entryId={entry.id} />

        {/* 2. Universal 11e Core Rule */}
        <div className="space-y-1">
          <div className="text-xs font-bold text-[var(--text-muted)]">11 版通用核心規則</div>
          <p className="text-sm leading-relaxed text-[var(--text-main)]">
            {text(entry.coreRule || entry.exactRule || '')}
          </p>
        </div>

        {/* 3. 11e change red warning (Advanced mode only) */}
        {!noviceMode && entry.is11eChanged && entry.changeNote11e && (
          <div className="rounded border border-red-500/60 bg-red-500/12 p-3">
            <div className="text-xs font-black text-red-400 mb-0.5">10版 → 11版差異警示</div>
            <p className="text-sm leading-relaxed text-red-300">{entry.changeNote11e}</p>
          </div>
        )}

        {/* 4. Active Faction Practical Tip */}
        {factionTip && (
          <div className="rounded border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-bg)] p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent-gold)] mb-0.5">
              <Sparkles className="w-3.5 h-3.5" /> {factionConfig.nameZh}實戰提示
            </div>
            <p className="text-sm leading-relaxed">{text(factionTip)}</p>
          </div>
        )}
      </div>
    </div>
  );
};
