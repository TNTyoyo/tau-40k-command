import React, { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Search, Sparkles } from 'lucide-react';
import { GLOSSARY_ENTRIES } from '../../core/glossary-parser.tsx';
import { ProvenanceBadge } from '../common/ProvenanceBadge.tsx';

export const GlossaryPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | '11e-change' | 'weapon' | 'core' | 'tau'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY_ENTRIES.filter((entry) => {
      if (cat === '11e-change' && !entry.is11eChanged) return false;
      if (cat !== 'all' && cat !== '11e-change' && entry.category !== cat) return false;
      if (!q) return true;
      return (
        entry.terms.some((t) => t.toLowerCase().includes(q)) ||
        entry.plainZh.toLowerCase().includes(q) ||
        entry.exactRule.toLowerCase().includes(q) ||
        (entry.tauTip ?? '').toLowerCase().includes(q)
      );
    });
  }, [query, cat]);

  return (
    <div className="space-y-4">
      <section className="tac-card tac-card-accent p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono-hud text-[var(--accent-cyan)]">
              11TH EDITION INTERACTIVE GLOSSARY // 2秒速懂規則辭典
            </div>
            <h2 className="text-xl font-black mt-0.5 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[var(--accent-gold)]" /> 中英規則詞條與 11 版重點改動庫
            </h2>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋中/英文詞條（如 掩體、Hazardous、FTGG）..."
              className="tac-input w-full pl-8 pr-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <ProvenanceBadge
          rulesetVersion="11e"
          source="社群整理 11 版核心與鈦帝國詞條（獨立撰寫，非官方出版物）"
          updatedAt="2026-11-29"
        />

        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            [
              ['all', `全部詞條 (${GLOSSARY_ENTRIES.length})`],
              ['11e-change', '🔴 11版必看改動'],
              ['weapon', '武器屬性'],
              ['core', '單位核心規則'],
              ['tau', '鈦帝國專屬'],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCat(id)}
              className={`px-3 py-1.5 rounded border font-bold cursor-pointer ${
                cat === id
                  ? id === '11e-change'
                    ? 'border-red-500 bg-red-600 text-white'
                    : 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                  : 'border-[var(--border-main)] text-[var(--text-muted)]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map((entry) => (
          <article key={entry.id} className="tac-card p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-black text-base text-[var(--accent-gold)]">
                {entry.terms[0]}{' '}
                {entry.terms[1] && (
                  <span className="text-xs font-mono-hud text-[var(--text-muted)] font-normal">
                    / {entry.terms[1]}
                  </span>
                )}
              </div>
              {entry.is11eChanged && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-white text-xs font-black">
                  <AlertTriangle className="w-3 h-3" /> 11E NEW
                </span>
              )}
            </div>

            <div className="tac-inset p-2.5 text-xs font-semibold leading-relaxed">
              {entry.plainZh}
            </div>

            <p className="text-xs text-[var(--text-muted)] leading-relaxed">{entry.exactRule}</p>

            {entry.is11eChanged && entry.changeNote11e && (
              <div className="rounded border border-red-500/60 bg-red-500/10 p-2.5 text-xs text-red-400 font-semibold">
                10→11版差異：{entry.changeNote11e}
              </div>
            )}

            {entry.tauTip && (
              <div className="rounded border border-[var(--accent-gold)]/40 bg-[var(--accent-gold-bg)] p-2.5 text-xs flex items-start gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0 mt-0.5" />
                <span>{entry.tauTip}</span>
              </div>
            )}

            <ProvenanceBadge
              compact
              source={entry.sourceLabel ?? '社群整理 11 版文本'}
              updatedAt={entry.updatedAt ?? '2026-11-29'}
              pendingNote={entry.pendingConfirmation ? '條文細節待官方確認' : undefined}
            />
          </article>
        ))}
      </div>
    </div>
  );
};
