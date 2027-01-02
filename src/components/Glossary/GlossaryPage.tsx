import { GlossaryLessonLink, LessonLink } from '../Learn/LessonLink.tsx';
import React, { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Search, Sparkles } from 'lucide-react';
import { FACTION_CATALOG } from '../../core/faction-catalog.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import {
  getGlossaryEntriesForFaction,
  getGlossaryTipForFaction,
} from '../../core/glossary-parser.tsx';
import {
  SITE_RULESET_DISPLAY_VERSION,
  SITE_RULESET_UPDATED_AT,
} from '../../data/ruleset-meta.ts';
import { searchGlossary } from '../../core/glossary-search.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import { ProvenanceBadge } from '../common/ProvenanceBadge.tsx';

const CORE_ONLY = 'core';

interface GlossaryPageProps {
  /** Home-screen lookup: core rules only, no faction content and no settings switches */
  lookupOnly?: boolean;
}

export const GlossaryPage: React.FC<GlossaryPageProps> = ({ lookupOnly = false }) => {
  const armyFactionId = useAppStore((s) => s.activeFactionId);
  const hasOwnArmy = useAppStore((s) => Boolean(s.battle) || s.roster.units.length > 0);
  const chosenFactionId = useAppStore((s) => s.glossaryFactionId);
  const setGlossaryFactionId = useAppStore((s) => s.setGlossaryFactionId);
  // Nobody has picked an army yet: show the shared rules instead of whichever faction is first
  const shownId = chosenFactionId ?? (hasOwnArmy ? armyFactionId : CORE_ONLY);
  const coreOnly = lookupOnly || shownId === CORE_ONLY;
  const activeFactionId = coreOnly ? armyFactionId : shownId;
  const noviceMode = useAppStore((s) => s.noviceMode);
  const setNoviceMode = useAppStore((s) => s.setNoviceMode);
  const glossarySearchQuery = useAppStore((s) => s.glossarySearchQuery);
  const setGlossarySearchQuery = useAppStore((s) => s.setGlossarySearchQuery);
  const factionConfig = useMemo(() => getFactionConfig(activeFactionId), [activeFactionId]);
  const factionEntries = useMemo(() => {
    const entries = getGlossaryEntriesForFaction(activeFactionId);
    if (!coreOnly) return entries;
    return entries.filter(
      (entry) => !entry.factionId && entry.category !== 'tau' && entry.category !== 'faction'
    );
  }, [activeFactionId, coreOnly]);

  const [cat, setCat] = useState<'all' | '11e-change' | 'weapon' | 'core' | 'faction'>('all');
  const [prioritizeFaction, setPrioritizeFaction] = useState(true);
  const query = glossarySearchQuery;
  const setQuery = setGlossarySearchQuery;
  const effectiveCat = noviceMode && cat === '11e-change' ? 'all' : cat;

  const { results, fromSentence } = useMemo(() => {
    const list = factionEntries.filter((entry) => {
      if (effectiveCat === '11e-change') return entry.is11eChanged;
      if (effectiveCat === 'faction') return entry.category === 'tau' || entry.category === 'faction';
      return effectiveCat === 'all' || entry.category === effectiveCat;
    });
    if (query.trim()) {
      const found = searchGlossary(list, query, (entry) => (coreOnly ? undefined : getGlossaryTipForFaction(entry, activeFactionId)) ?? '');
      // 分類是給詞條用的，選了分類就不混進看圖題
      return effectiveCat === 'all' ? found : { ...found, results: found.results.filter((r) => r.kind === 'entry') };
    }
    const rank = (entry: (typeof list)[number]) => {
      if (noviceMode && entry.searchOnly) return 3;
      if (entry.factionId === activeFactionId) return 2;
      if (getGlossaryTipForFaction(entry, activeFactionId)) return 1;
      return 0;
    };
    const sorted = !prioritizeFaction || coreOnly ? list : [...list].sort((a, b) => rank(b) - rank(a));
    return { results: sorted.map((entry) => ({ kind: 'entry', entry }) as const), fromSentence: false };
  }, [factionEntries, query, effectiveCat, activeFactionId, prioritizeFaction, noviceMode, coreOnly]);

  const categoryButtons = (
    noviceMode
      ? ([
          ['all', `全部詞條 (${factionEntries.length})`],
          ['weapon', '武器屬性'],
          ['core', '單位核心規則'],
          ['faction', `${factionConfig.nameZh}專屬`],
        ] as const)
      : ([
          ['all', `全部詞條 (${factionEntries.length})`],
          ['11e-change', '🔴 11版必看改動'],
          ['weapon', '武器屬性'],
          ['core', '單位核心規則'],
          ['faction', `${factionConfig.nameZh}專屬`],
        ] as const)
  );

  const visibleCategoryButtons = coreOnly
    ? categoryButtons.filter(([id]) => id !== 'faction')
    : categoryButtons;

  return (
    <div className="space-y-4">
      <section className="tac-card tac-card-accent p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono-hud text-[var(--accent-cyan)]">
              11TH EDITION INTERACTIVE GLOSSARY // 2秒速懂規則詞典
            </div>
            <h2 className="text-xl font-black mt-0.5 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[var(--accent-gold)]" />
              {noviceMode ? '11 版新手速懂規則詞典' : '中英規則詞條與 11 版重點改動庫'}
            </h2>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="打規則名稱，或直接打一句問題"
              className="tac-input w-full pl-8 pr-3 py-1.5 text-sm"
            />
          </div>
        </div>

        {!lookupOnly && (
          <label className="flex items-center gap-2 text-xs font-bold">
            <span className="shrink-0">看哪個陣營</span>
            <select
              data-testid="glossary-faction"
              value={shownId}
              onChange={(e) => setGlossaryFactionId(e.target.value)}
              className="tac-input min-h-[44px] flex-1 min-w-0 px-2 text-sm font-bold"
            >
              <option value={CORE_ONLY}>只看通用規則</option>
              {FACTION_CATALOG.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nameZh}
                </option>
              ))}
            </select>
          </label>
        )}

        {lookupOnly ? null : noviceMode ? (
          <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] px-3 py-2 text-xs text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-2">
            <span>
              目前少看進階資料，只列「一句話白話 ＋ 11 版現行規則 ＋ {coreOnly ? '桌上例子' : `${factionConfig.nameZh}實戰提示`}」，已隱藏 10→11 版差異警示。
            </span>
            <button
              type="button"
              onClick={() => setNoviceMode(false)}
              className="text-[var(--accent-gold)] font-bold hover:underline cursor-pointer shrink-0"
            >
              想看 10→11 版差異？改成全部顯示 →
            </button>
          </div>
        ) : (
          <ProvenanceBadge
            rulesetVersion={SITE_RULESET_DISPLAY_VERSION}
            source={`社群整理 11 版通用核心規則${coreOnly ? '' : `＋${factionConfig.nameZh}專屬戰術提示`}（對照官方 40K App 與 Balance Update v1.7）`}
            updatedAt={SITE_RULESET_UPDATED_AT}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {visibleCategoryButtons.map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                data-testid={`glossary-cat-${id}`}
                onClick={() => setCat(id)}
                className={`min-h-[40px] px-3 py-1.5 rounded border font-bold cursor-pointer ${
                  effectiveCat === id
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

          {!coreOnly && (
          <button
            type="button"
            onClick={() => setPrioritizeFaction((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
              prioritizeFaction
                ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{factionConfig.nameZh}專屬與實戰提示置頂：{prioritizeFaction ? '開啟' : '關閉'}</span>
          </button>
          )}
        </div>
      </section>

      {results.length === 0 && (
        <div data-testid="glossary-empty" className="tac-card p-4 space-y-3 text-sm leading-relaxed">
          <p>
            <b>找不到「{query.trim()}」。</b>換短一點的詞，或用武器卡上的英文找，例如「掩體」「AP」「Torrent」。
          </p>
          <div className="flex flex-wrap gap-2">
            {['掩體', '豁免', '據點', '衝鋒', 'CP'].map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => {
                  setCat('all');
                  setQuery(word);
                }}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] font-bold cursor-pointer"
              >
                {word}
              </button>
            ))}
          </div>
        </div>
      )}
      {fromSentence && results.length > 0 && (
        <p data-testid="glossary-from-sentence" className="px-1 text-sm leading-relaxed">
          沒有一模一樣的，先列出這句話提到的規則。
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {results.map((result) => {
          if (result.kind === 'lesson') {
            const { lesson } = result;
            return (
              <article key={`lesson-${lesson.id}`} data-testid="glossary-lesson" className="tac-card p-4 space-y-2.5">
                <div className="font-black text-base text-[var(--accent-gold)]">{lesson.titleZh}</div>
                <div className="tac-inset p-2.5 text-xs font-semibold leading-relaxed">{lesson.rememberZh}</div>
                <div className="space-y-0.5">
                  <div className="text-[11px] font-bold text-[var(--text-muted)]">為什麼（核心規則 {lesson.rule}）</div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    例子：{[...(lesson.factsZh ?? []), lesson.askZh].join('；')}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">{lesson.whyZh}</p>
                </div>
                <LessonLink group={lesson.group} lesson={lesson.id} labelZh={lesson.scene ? '看圖練習這條規則' : '練習這條規則'} />
              </article>
            );
          }
          const { entry } = result;
          const factionTip = coreOnly ? null : getGlossaryTipForFaction(entry, activeFactionId);
          return (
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
                {!noviceMode && entry.is11eChanged && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-white text-xs font-black">
                    <AlertTriangle className="w-3 h-3" /> 11E NEW
                  </span>
                )}
              </div>

              <div className="tac-inset p-2.5 text-xs font-semibold leading-relaxed">
                {entry.plainZh}
              </div>

              <div className="space-y-0.5">
                <div className="text-[11px] font-bold text-[var(--text-muted)]">11 版現行規則</div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {entry.coreRule || entry.exactRule}
                </p>
              </div>
              <GlossaryLessonLink entryId={entry.id} />

              {!noviceMode && entry.is11eChanged && entry.changeNote11e && (
                <div className="rounded border border-red-500/60 bg-red-500/10 p-2.5 text-xs text-red-400 font-semibold">
                  10→11版差異：{entry.changeNote11e}
                </div>
              )}

              {factionTip && (
                <div className="rounded border border-[var(--accent-gold)]/40 bg-[var(--accent-gold-bg)] p-2.5 text-xs space-y-1">
                  <div className="font-bold text-[var(--accent-gold)] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{factionConfig.nameZh}實戰提示</span>
                  </div>
                  <div className="leading-relaxed">{factionTip}</div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Unified Single Footer Provenance */}
      <footer className="tac-card px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <ProvenanceBadge
          compact
          rulesetVersion={SITE_RULESET_DISPLAY_VERSION}
          source="社群整理 11 版文本（對齊官方 40K App 11E 與 v1.7 勘誤）"
          updatedAt={SITE_RULESET_UPDATED_AT}
        />
        <span>共收錄 {factionEntries.length} 條 11 版{lookupOnly ? '核心' : '核心與陣營'}詞條</span>
      </footer>
    </div>
  );
};
