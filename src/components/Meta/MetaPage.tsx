import React, { useState } from 'react';
import { BarChart3, CheckCircle2, ListChecks } from 'lucide-react';
import { FACTION_CATALOG, getFactionConfig } from '../../core/faction-registry.ts';
import metaWeeklyRaw from '../../data/meta-weekly.json' with { type: 'json' };
import { useAppStore } from '../../store/useAppStore.ts';
import type { MetaWeeklyData } from '../../types/schema.ts';
import { ReferenceListsSection } from './ReferenceListsSection.tsx';
import { WinrateSection } from './WinrateSection.tsx';

const META_DATA = metaWeeklyRaw as unknown as MetaWeeklyData;

export const MetaPage: React.FC = () => {
  const activeFactionId = useAppStore((s) => s.activeFactionId);
  const factionConfig = getFactionConfig(activeFactionId);
  const [subTab, setSubTab] = useState<'winrates' | 'lists'>('winrates');

  const readyFactions = FACTION_CATALOG.filter((f) => f.status === 'ready').map((entry) =>
    getFactionConfig(entry.id)
  );
  const plannedCount = FACTION_CATALOG.length - readyFactions.length;

  return (
    <div className="space-y-4">
      <section className="tac-card tac-card-accent p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[var(--accent-gold)]" /> 環境勝率與參考軍表
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              參考軍表／新手範本與每週賽事環境速覽 — 支援一鍵載入至軍表建構器
            </p>
          </div>
          <span className="text-[11px] font-mono-hud px-2 py-0.5 rounded-full bg-[var(--bg-inset)] border border-[var(--border-main)] text-[var(--text-muted)]">
            更新：{META_DATA.updated}
          </span>
        </div>

        {/* Multi-Faction Data Coverage Summary */}
        <div className="tac-inset p-2.5 space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="font-bold text-[var(--accent-cyan)]">
              各陣營 11 版資料覆蓋狀態（已上線 {readyFactions.length} / {FACTION_CATALOG.length} · 其餘 {plannedCount} 陣營規劃中）
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
            {readyFactions.map((cfg) => (
              <div
                key={cfg.id}
                className={`px-2.5 py-1.5 rounded-lg border flex items-start gap-1.5 ${
                  cfg.id === activeFactionId
                    ? 'border-[var(--accent-gold)]/60 bg-[var(--accent-gold-bg)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-surface)]/50'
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
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-main)]">
          <button
            type="button"
            onClick={() => setSubTab('winrates')}
            className={`touch-btn px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
              subTab === 'winrates'
                ? 'bg-[var(--bg-surface-2)] text-[var(--accent-gold)] shadow-sm border border-[var(--border-main)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <BarChart3 className="w-4 h-4" /> 每週勝率 ({META_DATA.winrates.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('lists')}
            className={`touch-btn px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
              subTab === 'lists'
                ? 'bg-[var(--bg-surface-2)] text-[var(--accent-cyan)] shadow-sm border border-[var(--border-main)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <ListChecks className="w-4 h-4" /> {factionConfig.nameZh}參考軍表／範本 (
            {factionConfig.metaLists.length + (factionConfig.starter1000Roster ? 2 : 1)})
          </button>
        </div>
      </section>

      {subTab === 'winrates' ? (
        <WinrateSection data={META_DATA} />
      ) : (
        <ReferenceListsSection data={META_DATA} />
      )}
    </div>
  );
};
