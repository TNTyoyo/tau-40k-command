import React, { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, ChevronDown, ChevronUp, ListChecks } from 'lucide-react';
import { FACTION_CATALOG, getFactionConfig } from '../../core/faction-registry.ts';
import metaWeeklyRaw from '../../data/meta-weekly.json' with { type: 'json' };
import { useAppStore } from '../../store/useAppStore.ts';
import type { MetaWeeklyData } from '../../types/schema.ts';
import { ReferenceListsSection } from './ReferenceListsSection.tsx';
import { WinrateSection } from './WinrateSection.tsx';

const META_DATA = metaWeeklyRaw as unknown as MetaWeeklyData;

export const MetaPage: React.FC = () => {
  const activeFactionId = useAppStore((s) => s.activeFactionId);
  const noviceMode = useAppStore((s) => s.noviceMode);
  const factionConfig = getFactionConfig(activeFactionId);

  const [winratesOpen, setWinratesOpen] = useState(!noviceMode);
  const [coverageOpen, setCoverageOpen] = useState(!noviceMode);

  useEffect(() => {
    setWinratesOpen(!noviceMode);
    setCoverageOpen(!noviceMode);
  }, [noviceMode]);

  const readyFactions = FACTION_CATALOG.filter((f) => f.status === 'ready').map((entry) =>
    getFactionConfig(entry.id)
  );
  const plannedCount = FACTION_CATALOG.length - readyFactions.length;
  const totalListCount =
    factionConfig.metaLists.length + (factionConfig.starter1000Roster ? 2 : 1);

  return (
    <div className="space-y-4">
      {/* Compact Page Header */}
      <section className="tac-card tac-card-accent p-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
            <ListChecks className="w-5 h-5 text-[var(--accent-gold)]" />
            {factionConfig.nameZh}・推薦範本與參考軍表 ({totalListCount})
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            點選「一鍵套用此軍表」即可直接抄作業並跳轉軍表建構微調；下方另完整保留 GT 每週勝率與資料覆蓋進度。
          </p>
        </div>
        <span className="text-[11px] font-mono-hud px-2 py-0.5 rounded-full bg-[var(--bg-inset)] border border-[var(--border-main)] text-[var(--text-muted)]">
          更新：{META_DATA.updated}
        </span>
      </section>

      {/* 1. Primary Hero Section: Recommended Templates & Reference Lists (First Thing New Players See) */}
      <ReferenceListsSection data={META_DATA} />

      {/* 2. Collapsible GT Weekly Winrate Statistics (100% preserved) */}
      <section className="tac-card overflow-hidden">
        <button
          type="button"
          onClick={() => setWinratesOpen((v) => !v)}
          aria-expanded={winratesOpen}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--bg-surface-2)]/50 transition cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <BarChart3 className="w-4 h-4 text-[var(--accent-gold)] shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-black text-[var(--text-main)]">
                GT 每週賽事勝率統計（{META_DATA.winrates.length} 陣營）
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                資料來源：40kstats.tabletopbattles.com · 點此{winratesOpen ? '收合' : '展開查閱'}
              </div>
            </div>
          </div>
          {winratesOpen ? (
            <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {winratesOpen && (
          <div className="p-4 pt-0 border-t border-[var(--border-main)]">
            <div className="pt-4">
              <WinrateSection data={META_DATA} />
            </div>
          </div>
        )}
      </section>

      {/* 3. Collapsible Multi-Faction 11e Data Coverage Development Board */}
      <section className="tac-card overflow-hidden">
        <button
          type="button"
          onClick={() => setCoverageOpen((v) => !v)}
          aria-expanded={coverageOpen}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--bg-surface-2)]/50 transition cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-black text-[var(--text-main)]">
                各陣營 11 版資料覆蓋開發看板（已上線 {readyFactions.length} / {FACTION_CATALOG.length}）
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {plannedCount === 0
                  ? `全 ${FACTION_CATALOG.length} 陣營已完成 11 版上線 · 點此${coverageOpen ? '收合' : '展開明細'}`
                  : `其餘 ${plannedCount} 陣營規劃建置中 · 點此${coverageOpen ? '收合' : '展開明細'}`}
              </div>
            </div>
          </div>
          {coverageOpen ? (
            <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {coverageOpen && (
          <div className="p-4 pt-3 border-t border-[var(--border-main)] grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            {readyFactions.map((cfg) => (
              <div
                key={cfg.id}
                className={`px-3 py-2 rounded-xl border flex items-start gap-2 ${
                  cfg.id === activeFactionId
                    ? 'border-[var(--accent-gold)]/60 bg-[var(--accent-gold-bg)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0 leading-snug">
                  <span className="font-black text-[var(--text-main)]">{cfg.nameZh}</span>
                  <span className="text-[var(--text-muted)] ml-1.5">
                    {cfg.coverageSummaryZh ?? `${cfg.units.length} 單位・${cfg.detachments.length} 分遣隊`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
