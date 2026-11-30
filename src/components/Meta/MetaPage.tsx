import React, { useState } from 'react';
import { BarChart3, ListChecks } from 'lucide-react';
import { getFactionConfig } from '../../core/faction-registry.ts';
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

  return (
    <div className="space-y-4">
      <section className="tac-card tac-card-accent p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[var(--accent-gold)]" /> 陣營勝率與賽事參考軍表
            </h2>
          </div>
          <span className="text-[11px] font-mono-hud px-2 py-0.5 rounded-full bg-[var(--bg-inset)] border border-[var(--border-main)] text-[var(--text-muted)]">
            更新：{META_DATA.updated}
          </span>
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
            <ListChecks className="w-4 h-4" /> {factionConfig.nameZh}參考軍表 ({factionConfig.metaLists.length})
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
