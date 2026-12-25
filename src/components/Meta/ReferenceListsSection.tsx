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
import { getReadyRoster } from '../../core/ready-rosters.ts';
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
  const { activeFactionId, roster: myRoster, loadReferenceRoster, setActiveTab, showToast } = useAppStore();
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
    const hadRoster = myRoster.units.length > 0;
    loadReferenceRoster({
      ...targetRoster,
      id: `loaded-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    });
    setCompareState(null);
    setActiveTab('builder');
    showToast(
      hadRoster
        ? `已載入「${targetRoster.name}」。想換回原本的，按「復原剛才的軍表」`
        : `已載入參考軍表「${targetRoster.name}」`,
      'success',
      hadRoster ? 5000 : undefined
    );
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
          {factionConfig.nameZh}參考軍表與新手範本（支援一鍵載入、自動角色配點與軍表比較）
        </div>
        <ProvenanceBadge
          compact
          rulesetVersion="11E"
          source="內建 11 版合規新手範本與賽事參考軍表（出處：Listhammer / Goonhammer / Metawatch）"
          updatedAt={data.updated}
          pendingNote={`點數基準日 ${data.latestPointsVersion}；早於此日期之外部範本將標示版本差異`}
        />
      </div>

      {/* Built-in Novice Starter Templates (2,000 pts + 1,000 pts Incursion) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <article className="tac-card tac-card-accent p-4 flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-hud">
              <span className="px-2 py-0.5 rounded bg-[var(--accent-gold-bg)] border border-[var(--accent-gold)]/50 text-[var(--accent-gold)] font-black">
                內建範本 · 2,000 分標準局
              </span>
              <span className="text-emerald-400 font-bold">11 版零紅字合規</span>
            </div>
            <div className="text-sm font-black">{factionConfig.defaultRoster.name}</div>
            <p className="text-xs text-[var(--text-muted)]">
              共 {factionConfig.defaultRoster.units.length} 支單位・
              {formatDetachmentIdsForFaction(
                factionConfig.defaultRoster.selectedDetachmentIds,
                factionConfig.id
              )}
              ，開箱即可直接進入實戰 HUD。
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleLoadRoster(getReadyRoster(factionConfig, '2000'))}
            className="touch-btn w-full py-2 rounded-xl bg-[var(--accent-gold)] text-[var(--bg-page)] font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> 載入 2,000 分推薦範本
          </button>
        </article>

        {factionConfig.starter1000Roster && (
          <article className="tac-card p-4 border-[var(--accent-cyan)]/45 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-hud">
                <span className="px-2 py-0.5 rounded bg-[var(--accent-cyan-bg)] border border-[var(--accent-cyan)]/50 text-[var(--accent-cyan)] font-black">
                  新手推薦 · 1,000 分快速開局
                </span>
                <span className="text-emerald-400 font-bold">突襲規模 Incursion</span>
              </div>
              <div className="text-sm font-black">{factionConfig.starter1000Roster.name}</div>
              <p className="text-xs text-[var(--text-muted)]">
                共 {factionConfig.starter1000Roster.units.length} 支單位・
                {formatDetachmentIdsForFaction(
                  factionConfig.starter1000Roster.selectedDetachmentIds,
                  factionConfig.id
                )}
                ，模型量少好上手，適合第一次桌邊練習。
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleLoadRoster(structuredClone(factionConfig.starter1000Roster!))}
              className="touch-btn w-full py-2 rounded-xl border border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-black text-xs inline-flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> 載入 1,000 分新手快速開局
            </button>
          </article>
        )}
      </div>

      {decodedEntries.length === 0 ? (
        <div className="tac-card p-6 text-center text-xs text-[var(--text-muted)] space-y-1">
          <div className="font-bold text-[var(--text-main)]">
            {factionConfig.nameZh} 近期 GT 賽事參考軍表持續整理中
          </div>
          <div>
            建議先點選上方「2,000 分推薦範本」或「1,000 分新手快速開局」體驗完整 11 版實戰流程。
          </div>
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
                  className="touch-btn px-3 py-2 rounded bg-[var(--accent-gold)] text-[var(--bg-page)] font-black text-xs inline-flex items-center justify-center gap-1.5 hover:brightness-110 transition cursor-pointer disabled:opacity-40"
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
