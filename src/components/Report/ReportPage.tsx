import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  History,
  Lightbulb,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import { generatePostMatchDebrief } from '../../core/debrief-engine.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { MatchReportRecord } from '../../types/schema.ts';
import { AdvancedModeHint, MatchTrendSection } from './MatchTrendSection.tsx';

function renderBattleReportPng(record: MatchReportRecord): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Dark Gothic Gold + T'au Cyan tactical poster background
  ctx.fillStyle = '#0B0E14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 6;
  ctx.strokeRect(32, 32, canvas.width - 64, canvas.height - 64);

  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, canvas.width - 96, canvas.height - 96);

  // Title Header
  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('40K對戰助手 11E // 11TH EDITION BATTLE REPORT', 80, 110);

  ctx.fillStyle = '#F1F5F9';
  ctx.font = '900 44px "Noto Sans TC", sans-serif';
  ctx.fillText(record.rosterName, 80, 175);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '24px "Noto Sans TC", sans-serif';
  ctx.fillText(
    `對戰紀錄 · ${new Date(record.finishedAt).toLocaleDateString('zh-TW')}`,
    80,
    220
  );

  // Score Hero Box
  ctx.fillStyle = '#121722';
  ctx.fillRect(80, 260, 920, 200);
  ctx.strokeStyle = '#273145';
  ctx.lineWidth = 2;
  ctx.strokeRect(80, 260, 920, 200);

  ctx.fillStyle = '#D4AF37';
  ctx.font = '900 92px monospace';
  ctx.fillText(String(record.myTotalVp), 150, 390);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 44px monospace';
  ctx.fillText('VS', 505, 378);

  ctx.fillStyle = '#F1F5F9';
  ctx.font = '900 92px monospace';
  ctx.fillText(String(record.oppTotalVp), 760, 390);

  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 24px "Noto Sans TC", sans-serif';
  ctx.fillText(record.factionName, 150, 305);
  ctx.fillStyle = '#F87171';
  ctx.fillText(record.opponentFaction, 740, 305);

  const badgeColor =
    record.result === 'WIN' ? '#10B981' : record.result === 'LOSS' ? '#EF4444' : '#D4AF37';
  ctx.fillStyle = badgeColor;
  ctx.font = '900 28px monospace';
  ctx.fillText(
    record.result === 'WIN' ? 'VICTORY // 勝利' : record.result === 'LOSS' ? 'DEFEAT // 敗北' : 'DRAW // 平手',
    420,
    438
  );

  // Cumulative Score Curve Chart
  ctx.fillStyle = '#D4AF37';
  ctx.font = 'bold 26px "Noto Sans TC", sans-serif';
  ctx.fillText('五回合累積得分曲線', 80, 520);

  const chartX = 100;
  const chartY = 550;
  const chartW = 880;
  const chartH = 260;
  ctx.fillStyle = '#090C11';
  ctx.fillRect(chartX, chartY, chartW, chartH);
  ctx.strokeStyle = '#273145';
  ctx.strokeRect(chartX, chartY, chartW, chartH);

  let myAcc = 0;
  let oppAcc = 0;
  const myPts: { x: number; y: number }[] = [];
  const oppPts: { x: number; y: number }[] = [];

  record.roundScores.forEach((rs, idx) => {
    myAcc += rs.myPrimary + rs.mySecondary;
    oppAcc += rs.oppPrimary + rs.oppSecondary;
    const x = chartX + 70 + idx * ((chartW - 140) / 4);
    myPts.push({ x, y: chartY + chartH - Math.min(1, myAcc / 90) * (chartH - 40) - 20 });
    oppPts.push({ x, y: chartY + chartH - Math.min(1, oppAcc / 90) * (chartH - 40) - 20 });

    ctx.fillStyle = '#94A3B8';
    ctx.font = '18px monospace';
    ctx.fillText(`R${rs.round}`, x - 12, chartY + chartH + 26);
  });

  const drawLine = (pts: { x: number; y: number }[], color: string) => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    for (const p of pts) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawLine(myPts, '#38BDF8');
  drawLine(oppPts, '#F87171');

  // Surviving units & Key Logs
  ctx.fillStyle = '#F1F5F9';
  ctx.font = 'bold 26px "Noto Sans TC", sans-serif';
  ctx.fillText(
    `倖存部隊：${record.survivingUnitCount} / ${record.totalUnitCount} 單位`,
    80,
    890
  );

  ctx.fillStyle = '#D4AF37';
  ctx.fillText('關鍵戰報紀錄', 80, 950);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '21px "Noto Sans TC", sans-serif';
  record.keyLogs.slice(0, 8).forEach((line, idx) => {
    ctx.fillText(`▸ ${line.slice(0, 44)}`, 90, 995 + idx * 36);
  });

  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `tau-battle-report-${record.id}.png`;
  a.click();
}

const RESULT_ZH: Record<MatchReportRecord['result'], string> = { WIN: '勝利', LOSS: '敗北', DRAW: '平手' };

export const ReportPage: React.FC = () => {
  const { matchHistory, deleteHistoryRecord, battle, archiveCurrentBattle, addSampleReport } =
    useAppStore();
  const [selectedId, setSelectedId] = useState<string>(matchHistory[0]?.id ?? '');
  const activeRecord = matchHistory.find((r) => r.id === selectedId) ?? matchHistory[0];

  const debriefAdvice = useMemo(
    () => (activeRecord ? generatePostMatchDebrief(activeRecord) : []),
    [activeRecord]
  );

  const overflowWarnings = useMemo(() => {
    if (!activeRecord) return [];
    const myPrimRaw = activeRecord.roundScores.reduce((s, r) => s + r.myPrimary, 0);
    const mySecRaw = activeRecord.roundScores.reduce((s, r) => s + r.mySecondary, 0);
    const oppPrimRaw = activeRecord.roundScores.reduce((s, r) => s + r.oppPrimary, 0);
    const oppSecRaw = activeRecord.roundScores.reduce((s, r) => s + r.oppSecondary, 0);
    const notes: string[] = [];
    if (myPrimRaw > 50) notes.push(`我方主要原合計 ${myPrimRaw}（已達上限 50，溢位不計）`);
    if (mySecRaw > 40) notes.push(`我方次要原合計 ${mySecRaw}（已達上限 40，溢位不計）`);
    if (oppPrimRaw > 50) notes.push(`對手主要原合計 ${oppPrimRaw}（已達上限 50，溢位不計）`);
    if (oppSecRaw > 40) notes.push(`對手次要原合計 ${oppSecRaw}（已達上限 40，溢位不計）`);
    return notes;
  }, [activeRecord]);

  return (
    <div className="space-y-4">
      <section className="tac-card tac-card-accent p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-mono-hud text-[var(--accent-cyan)]">
            BATTLE REPORT &amp; POST-MATCH DEBRIEF // 戰後復盤與繁中 PNG 戰報
          </div>
          <h2 className="text-xl font-black mt-0.5 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[var(--accent-gold)]" /> 歷史戰績庫與戰後復盤建議
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const sample = addSampleReport();
              setSelectedId(sample.id);
            }}
            className="touch-btn px-3 py-2 rounded border border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" /> 載入示範戰報體驗復盤
          </button>
          {battle && (
            <button
              type="button"
              onClick={() => {
                const rec = archiveCurrentBattle();
                if (rec) setSelectedId(rec.id);
              }}
              className="touch-btn px-4 py-2 rounded bg-[var(--accent-gold)] text-[var(--bg-page)] font-black text-xs cursor-pointer"
            >
              將目前對戰封存為新戰報
            </button>
          )}
        </div>
      </section>

      <AdvancedModeHint />
      <MatchTrendSection />

      {matchHistory.length === 0 ? (
        <div className="tac-card p-8 text-center space-y-3 text-sm text-[var(--text-muted)]">
          <div>
            還沒有戰報。打完 5 個回合按「存成戰報」；想提早結束，到「實戰中」最下面按「提早結束，存戰報」。存好後這裡會有復盤建議，也能輸出圖片。
          </div>
          <button
            type="button"
            onClick={() => {
              const sample = addSampleReport();
              setSelectedId(sample.id);
            }}
            className="touch-btn px-4 py-2 rounded bg-[var(--accent-cyan)] text-[var(--bg-page)] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" /> 先載入一份 4 回合示範戰報看看復盤效果
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Selected Report Detail + Post-Match Debrief + Canvas PNG Export */}
          {activeRecord && (
            <div className="lg:col-span-7 tac-card p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-main)] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-mono-hud font-black ${
                        activeRecord.result === 'WIN'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : activeRecord.result === 'LOSS'
                            ? 'bg-red-500/20 text-red-400'
                            : 'bg-amber-500/20 text-amber-400'
                      }`}
                    >
                      {RESULT_ZH[activeRecord.result]}
                    </span>
                    {(activeRecord.isSample ||
                      activeRecord.id.startsWith('sample-') ||
                      activeRecord.rosterName.includes('示範')) && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-300 text-[11px] font-black">
                        [範例] 示範戰報（非正式對局）
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-black mt-1">{activeRecord.rosterName}</h3>
                  <div className="text-xs text-[var(--text-muted)]">
                    vs {activeRecord.opponentFaction} ·{' '}
                    {new Date(activeRecord.finishedAt).toLocaleDateString('zh-TW')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => renderBattleReportPng(activeRecord)}
                  className="touch-btn px-4 py-2 rounded bg-[var(--accent-gold)] text-[var(--bg-page)] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" /> 下載繁中 PNG 戰報圖
                </button>
              </div>

              {overflowWarnings.length > 0 && (
                <div className="rounded-xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-xs text-[var(--status-warn-text)] font-bold space-y-0.5">
                  {overflowWarnings.map((note) => (
                    <div key={note} className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{note}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="tac-inset p-3">
                  <div className="text-xs text-[var(--accent-cyan)]">我方總分</div>
                  <div className="text-3xl font-black font-mono-hud text-[var(--accent-gold)]">
                    {activeRecord.myTotalVp}
                  </div>
                </div>
                <div className="tac-inset p-3">
                  <div className="text-xs text-[var(--text-muted)]">倖存部隊</div>
                  <div className="text-2xl font-black font-mono-hud">
                    {activeRecord.survivingUnitCount}/{activeRecord.totalUnitCount}
                  </div>
                </div>
                <div className="tac-inset p-3">
                  <div className="text-xs text-red-400">對手總分</div>
                  <div className="text-3xl font-black font-mono-hud">{activeRecord.oppTotalVp}</div>
                </div>
              </div>

              {/* P4 Automatic Post-Match Debrief Panel */}
              <div className="rounded-xl border border-[var(--status-info-border)] bg-[var(--bg-inset)] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-black text-[var(--status-info-text)]">
                    <ClipboardCheck className="w-4 h-4 shrink-0" />
                    <span>戰後自動復盤建議（依本場紀錄分析）</span>
                  </div>
                  <span className="text-[11px] font-mono-hud text-[var(--text-muted)]">
                    {debriefAdvice.length} 項診斷
                  </span>
                </div>

                <div className="space-y-2">
                  {debriefAdvice.map((item) => {
                    const isWarn = item.severity === 'warning';
                    const isTip = item.severity === 'tip';
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3 space-y-1 text-xs ${
                          isWarn
                            ? 'border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]'
                            : isTip
                              ? 'border-[var(--status-info-border)] bg-[var(--status-info-bg)]'
                              : 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]'
                        }`}
                      >
                        <div
                          className={`font-black flex items-center gap-1.5 ${
                            isWarn
                              ? 'text-[var(--status-warn-text)]'
                              : isTip
                                ? 'text-[var(--status-info-text)]'
                                : 'text-[var(--status-ok-text)]'
                          }`}
                        >
                          {isWarn ? (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          ) : isTip ? (
                            <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{item.titleZh}</span>
                        </div>
                        <p className="text-[var(--text-main)] leading-relaxed">{item.detailZh}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Round VP Breakdown Bars */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[var(--accent-cyan)]">逐回合得分走勢</div>
                <div className="grid grid-cols-5 gap-2 text-center text-xs font-mono-hud">
                  {activeRecord.roundScores.map((rs) => (
                    <div key={rs.round} className="tac-inset p-2">
                      <div className="text-xs text-[var(--text-muted)]">R{rs.round}</div>
                      <div className="text-[var(--accent-gold)] font-black">
                        +{rs.myPrimary + rs.mySecondary}
                      </div>
                      <div className="text-red-400">+{rs.oppPrimary + rs.oppSecondary}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Key Events */}
              <div className="space-y-1">
                <div className="text-xs font-bold text-[var(--accent-gold)]">關鍵事件摘要</div>
                {activeRecord.keyLogs.map((l, i) => (
                  <div key={i} className="text-xs text-[var(--text-muted)]">
                    ▸ {l}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* History List */}
          <div className="lg:col-span-5 tac-card p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-hud font-bold uppercase text-[var(--accent-cyan)]">
              <History className="w-4 h-4" /> 本機歷史戰績 ({matchHistory.length})
            </div>
            <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
              {matchHistory.map((rec) => {
                const isSampleRec = Boolean(
                  rec.isSample || rec.id.startsWith('sample-') || rec.rosterName.includes('示範')
                );
                return (
                  <div
                    key={rec.id}
                    onClick={() => setSelectedId(rec.id)}
                    className={`tac-inset p-3 flex items-center justify-between gap-2 cursor-pointer transition ${
                      activeRecord?.id === rec.id ? 'border-[var(--accent-gold)]' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs truncate flex items-center gap-1.5">
                        {isSampleRec && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-black shrink-0">
                            [範例]
                          </span>
                        )}
                        <span className="truncate">
                          {rec.rosterName} vs {rec.opponentFaction}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {new Date(rec.finishedAt).toLocaleDateString('zh-TW')} · {RESULT_ZH[rec.result]}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-hud font-black text-sm text-[var(--accent-gold)]">
                        {rec.myTotalVp}:{rec.oppTotalVp}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteHistoryRecord(rec.id);
                        }}
                        aria-label={`刪除戰報 ${rec.rosterName}`}
                        className="touch-btn flex items-center justify-center rounded text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
