import React, { useState } from 'react';
import { BarChart3, ListChecks } from 'lucide-react';
import metaWeeklyRaw from '../../data/meta-weekly.json' with { type: 'json' };
import type { MetaWeeklyData } from '../../types/schema.ts';
import { ReferenceListsSection } from './ReferenceListsSection.tsx';
import { WinrateSection } from './WinrateSection.tsx';

const META_DATA = metaWeeklyRaw as unknown as MetaWeeklyData;

export const MetaPage: React.FC = () => {
  const [subTab, setSubTab] = useState<'winrates' | 'lists'>('winrates');

  return (
    <div className="space-y-4">
      <section className="tac-card tac-card-accent p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono-hud text-[var(--accent-cyan)]">
              WEEKLY META &amp; REFERENCE LISTS // 每週環境勝率與鈦帝國參考軍表
            </div>
            <h2 className="text-xl font-black mt-0.5 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[var(--accent-gold)]" /> 陣營勝率與賽事參考軍表
            </h2>
          </div>
          <div className="text-xs font-mono-hud text-[var(--text-muted)]">
            最新更新：{META_DATA.updated}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSubTab('winrates')}
            className={`touch-btn px-3 py-2 rounded border text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
              subTab === 'winrates'
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
            }`}
          >
            <BarChart3 className="w-4 h-4" /> 每週陣營勝率 ({META_DATA.winrates.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('lists')}
            className={`touch-btn px-3 py-2 rounded border text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
              subTab === 'lists'
                ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
            }`}
          >
            <ListChecks className="w-4 h-4" /> 鈦帝國參考軍表 ({META_DATA.lists.length})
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
