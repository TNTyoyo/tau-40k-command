import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Trophy,
} from 'lucide-react';
import {
  formatDetachmentIdsForFaction,
  getFactionConfig,
} from '../../core/faction-registry.ts';
import {
  analyzeRosterRoles,
  compareRosters,
  isPointsVersionOutdated,
  TACTICAL_ROLE_META,
  type RosterComparisonResult,
} from '../../core/roster-role-classifier.ts';
import { decodeRosterShareCode } from '../../core/rosz-parser.ts';
import { sanitizeExternalUrl } from '../../core/security.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ArmyRoster, MetaWeeklyData } from '../../types/schema.ts';
import { ProvenanceBadge } from '../common/ProvenanceBadge.tsx';
import { RosterCompareModal } from './RosterCompareModal.tsx';

interface ReferenceListsSectionProps {
  data: MetaWeeklyData;
}

export const ReferenceListsSection: React.FC<ReferenceListsSectionProps> = ({ data }) => {
  const { activeFactionId, roster: myRoster, setRoster, setActiveTab, showToast } = useAppStore();
  const factionConfig = useMemo(() => getFactionConfig(activeFactionId), [activeFactionId]);
  const faction = factionConfig.baseline;
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [compareState, setCompareState] = useState<{
    comparison: RosterComparisonResult;
    refRoster: ArmyRoster;
  } | null>(null);

  const factionLists = factionConfig.metaLists;

  const decodedEntries = useMemo(() => {
    return factionLists.map((entry) => {
      let decoded: ArmyRoster | null = null;
      try {
        const raw = decodeRosterShareCode(entry.shareCode);
        decoded = {
          ...raw,
          name: entry.title ?? raw.name,
        };
      } catch {
        decoded = null;
      }
      const roles = decoded ? analyzeRosterRoles(decoded, faction) : null;
      const outdated = isPointsVersionOutdated(entry.pointsVersion, data.latestPointsVersion);
      const displayDetachment = decoded
        ? formatDetachmentIdsForFaction(decoded.selectedDetachmentIds, factionConfig.id)
        : entry.detachment;
      return { entry, decoded, roles, outdated, displayDetachment };
    });
  }, [factionLists, data.latestPointsVersion, faction, factionConfig.id]);

  const handleLoadRoster = (targetRoster: ArmyRoster) => {
    setRoster({
      ...targetRoster,
      id: `loaded-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    });
    setCompareState(null);
    setActiveTab('builder');
    showToast(`已載入參考軍表「${targetRoster.name}」`, 'success');
  };

  const handleCopyShareCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      showToast('已複製參考軍表分享碼至剪貼簿！', 'success');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="tac-card p-3.5 space-y-2">
        <div className="text-xs font-black text-[var(--accent-cyan)]">
          {factionConfig.nameZh}參考軍表庫（共 {factionLists.length} 份・支援自動角色配點、一鍵載入與軍表比較）
        </div>
        <ProvenanceBadge
          compact
          rulesetVersion="11e"
          source="手動整理參考軍表（附 Listhammer / Goonhammer / Metawatch 出處）"
          updatedAt={data.updated}
          pendingNote={`最新點數基準日 ${data.latestPointsVersion}；舊於此日期之軍表將顯示過期警示`}
        />
      </div>

      {decodedEntries.length === 0 ? (
        <div className="tac-card p-8 text-center text-sm text-[var(--text-muted)]">
          目前尚未收錄 {factionConfig.nameZh} 的參考軍表，可於 <code className="font-mono-hud">src/factions/{factionConfig.id}/config.ts</code> 新增。
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {decodedEntries.map(({ entry, decoded, roles, outdated, displayDetachment }) => (
          <article key={entry.id} className="tac-card p-4 space-y-3 flex flex-col justify-between">
            <div className="space-y-2.5">
              {/* Header: Event, Record, Points */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-hud">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-black inline-flex items-center gap-1">
                      <Trophy className="w-3 h-3" /> {entry.record}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold">
                      {displayDetachment}
                    </span>
                  </div>
                  <h3 className="text-base font-black mt-1 text-[var(--text-main)]">
                    {entry.title ?? entry.event}
                  </h3>
                  <div className="text-xs text-[var(--text-muted)]">
                    {entry.event} · 點數版本：{entry.pointsVersion}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-hud font-black text-lg text-[var(--accent-gold)]">
                    {roles?.totalPoints ?? entry.points}
                  </div>
                  <div className="text-[10px] font-mono-hud text-[var(--text-muted)]">PTS</div>
                </div>
              </div>

              {/* Outdated Points Version Warning */}
              {outdated && (
                <div className="rounded-lg border border-amber-400/70 bg-amber-500/15 p-2 text-xs text-amber-200 font-bold flex items-start gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>
                    舊點數版本警示：此軍表版本為 {entry.pointsVersion}，舊於最新平衡更新（
                    {data.latestPointsVersion}），載入後請重新確認總分與單位配額。
                  </span>
                </div>
              )}

              {/* Original 2-Line Chinese Commentary */}
              <div className="tac-inset p-2.5 text-xs leading-relaxed text-[var(--text-main)] whitespace-pre-line">
                {entry.note}
              </div>

              {/* Automatic 4-Role Breakdown */}
              {roles && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-[var(--text-muted)]">
                    自動角色分類配點（共 {decoded?.units.length ?? 0} 單位）
                  </div>
                  {/* Stacked Bar */}
                  <div className="h-2.5 w-full rounded bg-[var(--bg-inset)] border border-[var(--border-main)] overflow-hidden flex">
                    {roles.orderedBuckets.map((b) =>
                      b.pct > 0 ? (
                        <div
                          key={b.role}
                          className={`h-full ${TACTICAL_ROLE_META[b.role].barClass}`}
                          style={{ width: `${b.pct}%` }}
                          title={`${b.labelZh}：${b.points} pts (${b.pct}%)`}
                        />
                      ) : null
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                    {roles.orderedBuckets.map((b) => (
                      <div
                        key={b.role}
                        className="rounded bg-[var(--bg-inset)] border border-[var(--border-main)] px-2 py-1"
                      >
                        <div className={`font-black ${TACTICAL_ROLE_META[b.role].colorClass}`}>
                          {b.labelZh}
                        </div>
                        <div className="font-mono-hud text-[var(--text-main)] font-bold">
                          {b.points}p <span className="text-[var(--text-muted)]">({b.pct}%)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons + Source Attribution */}
            <div className="space-y-2 pt-2 border-t border-[var(--border-main)]">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!decoded}
                  onClick={() => decoded && handleLoadRoster(decoded)}
                  className="touch-btn px-3 py-2 rounded bg-[var(--accent-gold)] text-black font-black text-xs inline-flex items-center justify-center gap-1.5 hover:brightness-110 transition cursor-pointer disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" /> 一鍵載入到我的軍表
                </button>
                <button
                  type="button"
                  disabled={!decoded}
                  onClick={() => {
                    if (!decoded) return;
                    setCompareState({
                      refRoster: decoded,
                      comparison: compareRosters(decoded, myRoster, faction),
                    });
                  }}
                  className="touch-btn px-3 py-2 rounded border border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-black text-xs inline-flex items-center justify-center gap-1.5 hover:brightness-110 transition cursor-pointer disabled:opacity-40"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" /> 與我的軍表比較
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                {(() => {
                  const safeUrl = sanitizeExternalUrl(entry.sourceUrl);
                  return safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--accent-cyan)] hover:underline font-semibold"
                    >
                      來源：{entry.sourceName ?? '參考出處'}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="font-semibold">來源：{entry.sourceName ?? '參考出處'}</span>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => handleCopyShareCode(entry.id, entry.shareCode)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-main)] hover:text-[var(--text-main)] cursor-pointer font-mono-hud"
                >
                  {copiedId === entry.id ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" /> 已複製分享碼
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" /> 複製分享碼
                    </>
                  )}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      )}

      {compareState && (
        <RosterCompareModal
          comparison={compareState.comparison}
          onClose={() => setCompareState(null)}
          onLoadReference={() => handleLoadRoster(compareState.refRoster)}
        />
      )}
    </div>
  );
};
