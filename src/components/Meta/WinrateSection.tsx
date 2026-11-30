import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ExternalLink,
  Info,
  Minus,
} from 'lucide-react';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { sanitizeExternalUrl } from '../../core/security.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { MetaWeeklyData } from '../../types/schema.ts';
import { ProvenanceBadge } from '../common/ProvenanceBadge.tsx';

interface WinrateSectionProps {
  data: MetaWeeklyData;
}

const CHART_MIN = 35;
const CHART_MAX = 65;

function toPct(val: number): number {
  const clamped = Math.max(CHART_MIN, Math.min(CHART_MAX, val));
  return ((clamped - CHART_MIN) / (CHART_MAX - CHART_MIN)) * 100;
}

export const WinrateSection: React.FC<WinrateSectionProps> = ({ data }) => {
  const activeFactionId = useAppStore((s) => s.activeFactionId);
  const factionConfig = getFactionConfig(activeFactionId);
  const minGames = data.minSampleGames ?? 30;

  const ranked = [...data.winrates]
    .filter((w) => w.games >= minGames)
    .sort((a, b) => b.winrate - a.winrate);

  const lowSample = [...data.winrates]
    .filter((w) => w.games < minGames)
    .sort((a, b) => b.games - a.games);

  const healthyLeft = toPct(45);
  const healthyWidth = toPct(55) - healthyLeft;

  const renderDelta = (delta?: number) => {
    if (delta === undefined || delta === 0) {
      return (
        <span className="inline-flex items-center gap-0.5 text-[11px] font-mono-hud text-[var(--text-muted)]">
          <Minus className="w-3 h-3" /> 0.0%
        </span>
      );
    }
    if (delta > 0) {
      return (
        <span className="inline-flex items-center gap-0.5 text-[11px] font-mono-hud font-bold text-emerald-400">
          <ArrowUpRight className="w-3.5 h-3.5" /> +{delta.toFixed(1)}%
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-mono-hud font-bold text-red-400">
        <ArrowDownRight className="w-3.5 h-3.5" /> {delta.toFixed(1)}%
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Mandatory Beginner & Statistical Caveat Banner */}
      <div className="rounded-xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-3.5 space-y-2 text-xs">
        <div className="flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--status-warn-text)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-black text-[var(--status-warn-text)]">解讀勝率前必讀提醒</div>
            <ul className="list-disc pl-4 space-y-0.5 text-[var(--text-main)]">
              <li>
                <strong>勝率樣本來自賽事老手</strong>：多數場次出自 GT／大型錦標賽競技玩家，對新手的實際操作難度與體感可能差異很大。
              </li>
              <li>
                <strong>場次未滿 {minGames} 場標示「樣本少」且不計排名</strong>，避免小樣本造成誤判。
              </li>
              <li>
                每列均註明該陣營採用之 <strong>Codex / Index 版本</strong>；綠色淡色區塊代表官方 <strong>45%–55% 健康平衡區間</strong>。
              </li>
            </ul>
          </div>
        </div>
        <ProvenanceBadge
          compact
          rulesetVersion="11e"
          source="手動維護單一 JSON（無自動爬蟲）"
          updatedAt={data.updated}
          pendingNote={
            data.isManualCuratedSample
              ? '目前為手動整理參考值，最新週次請點擊下方來源核對'
              : undefined
          }
        />
      </div>

      {/* Main Ranked Winrate Horizontal Bar Chart */}
      <section className="tac-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-main)] pb-2">
          <div>
            <h3 className="text-sm sm:text-base font-black text-[var(--accent-gold)]">
              各陣營勝率橫條圖（樣本 ≥ {minGames} 場排名）
            </h3>
            <div className="text-xs text-[var(--text-muted)]">
              淡綠區間 = 45%–55% 健康範圍 · 藍金高亮 = 當前陣營（{factionConfig.nameZh}）
            </div>
          </div>
          <div className="text-[11px] font-mono-hud text-[var(--text-muted)]">
            資料日期：{data.updated}
          </div>
        </div>

        {/* Scale Ruler */}
        <div className="hidden sm:grid sm:grid-cols-12 items-center text-[10px] font-mono-hud text-[var(--text-muted)] px-1">
          <div className="sm:col-span-4">陣營 / Codex 版本</div>
          <div className="sm:col-span-6 relative h-4">
            <span className="absolute left-0">35%</span>
            <span className="absolute -translate-x-1/2 text-emerald-400 font-bold" style={{ left: `${toPct(45)}%` }}>
              45%
            </span>
            <span className="absolute -translate-x-1/2" style={{ left: `${toPct(50)}%` }}>
              50%
            </span>
            <span className="absolute -translate-x-1/2 text-emerald-400 font-bold" style={{ left: `${toPct(55)}%` }}>
              55%
            </span>
            <span className="absolute right-0">65%</span>
          </div>
          <div className="sm:col-span-2 text-right">勝率 / 較上週</div>
        </div>

        <div className="space-y-2">
          {ranked.map((entry, idx) => {
            const enLower = entry.faction.toLowerCase();
            const isActiveFaction =
              enLower === factionConfig.nameEn.toLowerCase() ||
              entry.factionZh === factionConfig.nameZh ||
              (factionConfig.id === 'tau' && (enLower.includes("t'au") || enLower.includes('tau')));
            const isTau = isActiveFaction;
            const barWidth = toPct(entry.winrate);
            const inHealthy = entry.winrate >= 45 && entry.winrate <= 55;

            return (
              <div
                key={entry.faction}
                className={`rounded-lg border p-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center ${
                  isTau
                    ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] ring-1 ring-[var(--accent-cyan)]/40'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                }`}
              >
                {/* Faction Name + Codex Version */}
                <div className="sm:col-span-4 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono-hud text-[var(--text-muted)] w-5 shrink-0">
                      #{idx + 1}
                    </span>
                    <span
                      className={`font-black text-xs truncate ${
                        isTau ? 'text-[var(--accent-cyan)]' : 'text-[var(--text-main)]'
                      }`}
                    >
                      {entry.factionZh ? `${entry.factionZh} (${entry.faction})` : entry.faction}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5 pl-6 text-[10px] text-[var(--text-muted)]">
                    <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-main)] font-mono-hud">
                      {entry.codexVersion ?? '11e Codex'}
                    </span>
                    <span className="font-mono-hud">{entry.games} 場</span>
                    <span>· {entry.source}</span>
                  </div>
                </div>

                {/* Bar Track with 45%-55% Healthy Band */}
                <div className="sm:col-span-6">
                  <div className="relative h-6 rounded bg-[var(--bg-surface)] border border-[var(--border-main)] overflow-hidden">
                    {/* 45%-55% Healthy Zone Band */}
                    <div
                      className="absolute inset-y-0 bg-emerald-500/18 border-x border-emerald-400/45"
                      style={{ left: `${healthyLeft}%`, width: `${healthyWidth}%` }}
                      title="45%–55% 健康平衡範圍"
                    />
                    {/* 50% Midline */}
                    <div
                      className="absolute inset-y-0 w-px bg-[var(--text-muted)]/35"
                      style={{ left: `${toPct(50)}%` }}
                    />
                    {/* Winrate Bar */}
                    <div
                      className={`absolute inset-y-1 left-0 rounded-r transition-all ${
                        isTau
                          ? 'bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-gold)]'
                          : inHealthy
                            ? 'bg-slate-400/80'
                            : entry.winrate > 55
                              ? 'bg-amber-400/85'
                              : 'bg-rose-400/80'
                      }`}
                      style={{ width: `${Math.max(4, barWidth)}%` }}
                    />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono-hud text-[var(--text-muted)]">
                      45–55%
                    </span>
                  </div>
                </div>

                {/* Winrate + Weekly Delta */}
                <div className="sm:col-span-2 flex sm:flex-col items-center sm:items-end justify-between gap-1">
                  <span
                    className={`font-mono-hud font-black text-sm ${
                      isTau ? 'text-[var(--accent-gold)]' : 'text-[var(--text-main)]'
                    }`}
                  >
                    {entry.winrate.toFixed(1)}%
                  </span>
                  {renderDelta(entry.delta)}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Low Sample Factions (Excluded from Ranking) */}
      {lowSample.length > 0 && (
        <section className="tac-card p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black text-amber-300">
            <Info className="w-4 h-4 shrink-0" />
            <span>樣本少陣營（未滿 {minGames} 場，不列入正式排名）</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {lowSample.map((entry) => (
              <div
                key={entry.faction}
                className="tac-inset p-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold flex items-center gap-1.5 flex-wrap">
                    <span>{entry.factionZh ?? entry.faction}</span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-black">
                      樣本少
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {entry.games} 場 · {entry.codexVersion ?? 'Index'} · {entry.source}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-hud font-black text-sm text-[var(--text-muted)]">
                    {entry.winrate.toFixed(1)}%
                  </div>
                  {renderDelta(entry.delta)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Official / Community Data Sources Attribution */}
      {data.sources && data.sources.length > 0 && (
        <section className="tac-card p-4 space-y-2">
          <div className="text-xs font-black text-[var(--accent-cyan)]">
            資料參考來源與出處（人工檢視維護，不自動爬取）
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {data.sources.map((src) => {
              const safeUrl = sanitizeExternalUrl(src.url);
              if (!safeUrl) return null;
              return (
                <a
                  key={src.name}
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tac-inset p-2.5 hover:border-[var(--accent-cyan)] transition block space-y-1"
                >
                  <div className="text-xs font-black text-[var(--accent-gold)] flex items-center gap-1">
                    <span>{src.name}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {src.noteZh}
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
