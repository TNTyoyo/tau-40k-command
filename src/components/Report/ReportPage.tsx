import React, { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Copy, ImageDown, Lightbulb, Trash2 } from 'lucide-react';
import { generatePostMatchDebrief, pickLeadAdvice, type DebriefAdvice } from '../../core/debrief-engine.ts';
import { copyText } from '../../core/clipboard.ts';
import { buildResultText } from '../../core/result-text.ts';
import { summarizeReport, type ReportSummary } from '../../core/report-summary.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { MatchReportRecord } from '../../types/schema.ts';
import { DieSkull, PhaseSigil, Skyline } from '../common/GrimArt.tsx';
import { AdvancedModeHint, MatchTrendSection } from './MatchTrendSection.tsx';
import { downloadReportPoster } from './report-poster.ts';

const PLATE = 'gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)]';
const QUIET_BTN =
  'min-h-[44px] px-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer';
const MAIN_BTN =
  'w-full min-h-[52px] px-4 rounded-2xl gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black cursor-pointer';
const dateZh = (iso: string) => new Date(iso).toLocaleDateString('zh-TW');

/** Who won, by how much and since when. */
const Verdict: React.FC<{ record: MatchReportRecord; summary: ReportSummary }> = ({ record, summary }) => (
  <section
    data-testid="report-verdict"
    data-result={record.result}
    className={`${PLATE} gd-plate-focus gd-dispatch p-4 sm:p-5 text-center space-y-3`}
  >
    <p className="text-xs font-bold text-[var(--text-muted)]">
      {summary.isSample ? '示範戰報，不是你的對局' : `戰後報告・${dateZh(record.finishedAt)}`}
      {summary.stoppedZh && `・${summary.stoppedZh}`}
    </p>
    <div className="flex items-center justify-center gap-3">
      <span className="gd-dispatch-seal">
        {record.result === 'WIN' ? (
          <DieSkull className="w-9 h-9" />
        ) : (
          <PhaseSigil id={record.result === 'LOSS' ? 'fight' : 'scoring'} className="w-8 h-8" />
        )}
      </span>
      <h2 className="text-4xl font-black">{summary.verdictZh}</h2>
    </div>
    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
      {[
        { name: summary.mineZh, vp: record.myTotalVp, mine: true },
        { name: summary.opponentZh, vp: record.oppTotalVp, mine: false },
      ].map((side) => (
        <div key={String(side.mine)} className={side.mine ? '' : 'order-3'}>
          <div className="text-sm font-bold leading-snug line-clamp-2">{side.name}</div>
          <div
            className={`font-display text-6xl font-black leading-none mt-1 ${
              side.mine ? 'text-[var(--faction-text)]' : 'text-[var(--text-main)]'
            }`}
          >
            {side.vp}
          </div>
        </div>
      ))}
      <span aria-hidden="true" className="order-2 pb-2 text-2xl font-black text-[var(--text-muted)]">
        :
      </span>
    </div>
    <p data-testid="report-story" className="text-base font-bold">
      {summary.storyZh}
    </p>
  </section>
);

const ADVICE_ICON = { warning: AlertTriangle, tip: Lightbulb, strength: CheckCircle2 } as const;

const AdviceText: React.FC<{ item: DebriefAdvice; lead?: boolean }> = ({ item, lead }) => {
  const Icon = ADVICE_ICON[item.severity];
  return (
    <div className="flex items-start gap-2.5">
      <Icon
        aria-hidden="true"
        className={`w-5 h-5 shrink-0 mt-0.5 ${
          item.severity === 'warning' ? 'text-[var(--status-warn-text)]' : 'text-[var(--faction-text)]'
        }`}
      />
      <div className="min-w-0 space-y-1">
        <h4 className={`font-black leading-snug ${lead ? 'text-lg' : 'text-sm'}`}>{item.titleZh}</h4>
        <p className="text-sm leading-relaxed text-[var(--text-muted)]">{item.detailZh}</p>
      </div>
    </div>
  );
};

/** One thing to change next time; the rest waits behind a tap. */
const NextTime: React.FC<{ record: MatchReportRecord }> = ({ record }) => {
  const advice = generatePostMatchDebrief(record);
  const first = pickLeadAdvice(record, advice);
  if (!first) return null;
  // The verdict already says how many rounds were played
  const rest = advice.filter((a) => a !== first && a.id !== 'unfinished-game');
  const heading =
    first.id === 'unfinished-game' ? '打完再來看' : first.severity === 'strength' ? '這場打得好的地方' : '下次先改這一件';
  return (
    <section data-testid="report-next-time" className={`${PLATE} p-4 space-y-3`}>
      <h3 className="gd-title text-base font-black">{heading}</h3>
      <AdviceText item={first} lead />
      {rest.length > 0 && (
        <details className="group border-t border-[var(--border-main)]">
          <summary className="min-h-[44px] flex items-center justify-between gap-2 text-sm font-bold cursor-pointer list-none">
            還有 {rest.length} 個提醒
            <ChevronDown className="w-4 h-4 transition group-open:rotate-180" />
          </summary>
          <div className="space-y-4 pt-1 pb-1">
            {rest.map((item) => (
              <AdviceText key={item.id} item={item} />
            ))}
          </div>
        </details>
      )}
    </section>
  );
};

/** Five rounds as a front line: my points push left, theirs push right. */
const FrontLine: React.FC<{ summary: ReportSummary }> = ({ summary }) => {
  const most = Math.max(10, ...summary.rounds.map((r) => Math.max(r.mine, r.opponent)));
  const row = 'grid grid-cols-[minmax(0,1fr)_4.75rem_minmax(0,1fr)] items-center gap-2';
  return (
    <section data-testid="report-front-line" className={`${PLATE} p-4 space-y-3`}>
      <h3 className="gd-title text-base font-black">每回合得分</h3>
      <div className={`${row} text-sm font-bold`}>
        <span className="text-right leading-snug text-[var(--faction-text)]">{summary.mineZh}</span>
        <span />
        <span className="leading-snug">{summary.opponentZh}</span>
      </div>
      <ol className="space-y-1.5">
        {summary.rounds.map((r) => (
          <li key={r.round} className={`${row} min-h-[32px]`} data-played={r.played}>
            {(['mine', 'opponent'] as const).map((side) => (
              <span
                key={side}
                className={`flex items-center gap-1.5 ${side === 'mine' ? 'flex-row-reverse' : 'order-3'}`}
              >
                {r.played ? (
                  <>
                    <span
                      aria-hidden="true"
                      className={`gd-push ${side === 'mine' ? 'gd-push-mine' : 'gd-push-foe'}`}
                      style={{ width: `calc((100% - 2rem) * ${r[side] / most})` }}
                    />
                    <span className="font-display text-base font-black">{r[side]}</span>
                  </>
                ) : (
                  <span className="text-xs text-[var(--text-muted)]">{summary.emptyRoundZh}</span>
                )}
              </span>
            ))}
            <span className="order-2 text-center text-xs font-bold leading-tight text-[var(--text-muted)]">
              第 {r.round} 回合
              {r.partial && <span className="block">打到一半</span>}
            </span>
          </li>
        ))}
      </ol>
      <dl className="border-t border-[var(--border-main)] pt-2.5 space-y-1">
        {summary.scoreRows.map((s) => (
          <div key={s.labelZh} className={row}>
            <dt className="order-2 text-center text-xs font-bold text-[var(--text-muted)]">{s.labelZh}</dt>
            <dd className="order-1 text-right font-display text-base font-black">{s.mine}</dd>
            <dd className="order-3 font-display text-base font-black">{s.opponent}</dd>
          </div>
        ))}
      </dl>
      {summary.notesZh.map((note) => (
        <p key={note} className="text-xs leading-relaxed text-[var(--text-muted)]">
          {note}
        </p>
      ))}
    </section>
  );
};

const Muster: React.FC<{ name: string; left: number; total: number; fallen?: string[]; mine: boolean }> = ({
  name,
  left,
  total,
  fallen,
  mine,
}) => (
  <div className="space-y-2">
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-sm font-bold leading-snug">{name}</span>
      <span className="shrink-0 text-sm font-black">
        剩 {left}／{total} 隊
      </span>
    </div>
    <div aria-hidden="true" className="flex gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="gd-pip" data-alive={i < left} data-mine={mine} />
      ))}
    </div>
    {fallen && (
      <p className="text-sm leading-relaxed text-[var(--text-muted)]">
        <b className="text-[var(--text-main)]">陣亡：</b>
        {fallen.length > 0 ? fallen.join('、') : '沒有登記'}
      </p>
    )}
  </div>
);

const Armies: React.FC<{ record: MatchReportRecord; summary: ReportSummary }> = ({ record, summary }) => (
  <section data-testid="report-armies" className={`${PLATE} p-4 space-y-4`}>
    <h3 className="gd-title text-base font-black">剩下的部隊</h3>
    <Muster
      mine
      name={summary.mineZh}
      left={record.survivingUnitCount}
      total={record.totalUnitCount}
      fallen={record.fallen?.mine}
    />
    {record.oppTotalUnitCount !== undefined && record.oppTotalUnitCount > 0 && (
      <Muster
        mine={false}
        name={summary.opponentZh}
        left={record.oppSurvivingUnitCount ?? 0}
        total={record.oppTotalUnitCount}
        fallen={record.fallen?.opponent}
      />
    )}
  </section>
);

const Chronicle: React.FC<{ summary: ReportSummary }> = ({ summary }) =>
  summary.events.length === 0 ? null : (
    <details data-testid="report-events" className={`${PLATE} group`}>
      <summary className="min-h-[52px] px-4 flex items-center justify-between gap-2 cursor-pointer list-none">
        <span className="gd-title text-base font-black">戰鬥經過</span>
        <ChevronDown className="w-4 h-4 transition group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4 space-y-4">
        {summary.events.map((e) => (
          <div key={e.round} className="gd-chronicle space-y-1.5">
            <h4 className="text-sm font-black">第 {e.round} 回合</h4>
            <ul className="space-y-1.5">
              {e.messages.map((m, i) => (
                <li key={i} className="text-sm leading-relaxed text-[var(--text-muted)]">
                  {m}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );

const HistoryRow: React.FC<{ record: MatchReportRecord; active: boolean; onOpen: () => void }> = ({
  record,
  active,
  onOpen,
}) => {
  const deleteHistoryRecord = useAppStore((s) => s.deleteHistoryRecord);
  const showToast = useAppStore((s) => s.showToast);
  const [confirming, setConfirming] = useState(false);
  const s = summarizeReport(record);
  return (
    <li className="border-t border-[var(--border-main)]">
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-testid={`report-open-${record.id}`}
          aria-current={active || undefined}
          onClick={onOpen}
          className="min-w-0 flex-1 min-h-[56px] py-2 flex items-center gap-3 text-left cursor-pointer"
        >
          <span className="gd-result-tag" data-result={record.result}>
            {s.verdictZh}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold leading-snug">
              {s.mineZh} 對 {s.opponentZh}
            </span>
            <span className="block text-xs text-[var(--text-muted)]">
              {s.isSample ? '示範戰報' : dateZh(record.finishedAt)}
              {s.stoppedZh && `・${s.stoppedZh}`}
              {active && '・正在看'}
            </span>
          </span>
          <span className="shrink-0 font-display text-base font-black">
            {record.myTotalVp}:{record.oppTotalVp}
          </span>
        </button>
        <button
          type="button"
          aria-label={`刪除 ${s.mineZh} 對 ${s.opponentZh} 的戰報`}
          aria-expanded={confirming}
          onClick={() => setConfirming(!confirming)}
          className="w-[44px] h-[44px] -mr-2 shrink-0 inline-flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      {confirming && (
        <div className="grid grid-cols-2 gap-2 pb-3">
          <button type="button" onClick={() => setConfirming(false)} className={QUIET_BTN}>
            留著
          </button>
          <button
            type="button"
            data-testid={`report-delete-${record.id}`}
            onClick={() => {
              deleteHistoryRecord(record.id);
              showToast('已刪除這份戰報', 'info');
            }}
            className={`${QUIET_BTN} !border-[var(--gd-blood)]`}
          >
            刪除，不能復原
          </button>
        </div>
      )}
    </li>
  );
};

const NoReports: React.FC<{ hasBattle: boolean; onSample: () => void }> = ({ hasBattle, onSample }) => {
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  return (
    <section data-testid="report-empty" className={`${PLATE} gd-dispatch gd-dispatch-empty p-5 pb-40 space-y-4 text-center`}>
      <h2 className="text-2xl font-black">還沒有戰報</h2>
      <p className="text-sm leading-relaxed">
        打完 5 個回合按「存成戰報」，這裡會告訴你贏在哪、輸在哪。想提早結束，到「實戰中」最下面按「提早結束，存戰報」。
      </p>
      <button type="button" onClick={() => setActiveTab(hasBattle ? 'battle' : 'builder')} className={MAIN_BTN}>
        {hasBattle ? '回到這場對戰' : '去組軍隊開戰'}
      </button>
      <button type="button" data-testid="report-sample" onClick={onSample} className={`${QUIET_BTN} w-full`}>
        先看一份示範戰報
      </button>
      <Skyline />
    </section>
  );
};

export const ReportPage: React.FC = () => {
  const { matchHistory, battle, archiveCurrentBattle, addSampleReport, showToast } = useAppStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const record = matchHistory.find((r) => r.id === selectedId) ?? matchHistory[0];
  const summary = record && summarizeReport(record);
  const savedThisBattle = battle ? matchHistory.some((r) => r.id === `rep-${battle.id}`) : false;

  const open = (id: string) => {
    setSelectedId(id);
    topRef.current?.scrollIntoView({ block: 'start' });
  };
  const loadSample = () => open(addSampleReport().id);

  return (
    <div ref={topRef} data-testid="report-page" className="max-w-5xl mx-auto space-y-4 scroll-mt-24">
      {!record || !summary ? (
        <NoReports hasBattle={Boolean(battle)} onSample={loadSample} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 items-start">
          <div className="space-y-4">
            <Verdict record={record} summary={summary} />
            <NextTime key={record.id} record={record} />
            <Armies record={record} summary={summary} />
          </div>
          <div className="space-y-4">
            <FrontLine summary={summary} />
            <Chronicle key={record.id} summary={summary} />
            <button
              type="button"
              data-testid="report-download"
              onClick={() => downloadReportPoster(record)}
              className={`${QUIET_BTN} w-full`}
            >
              <ImageDown className="w-4 h-4" /> 存成圖片，傳給朋友
            </button>
            <button
              type="button"
              data-testid="report-copy-result"
              onClick={async () => {
                if (await copyText(buildResultText(record))) showToast('已複製成績，貼給主辦或朋友就好', 'success');
              }}
              className={`${QUIET_BTN} w-full`}
            >
              <Copy className="w-4 h-4" /> 複製成績文字
            </button>
            <section data-testid="report-history" className={`${PLATE} px-4 pt-4 pb-1`}>
              <h3 className="gd-title text-base font-black pb-3">打過的對戰（{matchHistory.length}）</h3>
              {battle && !savedThisBattle && (
                <div className="border-t border-[var(--border-main)] py-2 flex items-center justify-between gap-3">
                  <span className="text-sm font-bold">現在這場還沒存</span>
                  <button
                    type="button"
                    data-testid="report-save-current"
                    onClick={() => {
                      const rec = archiveCurrentBattle();
                      if (rec) open(rec.id);
                    }}
                    className={QUIET_BTN}
                  >
                    存成戰報
                  </button>
                </div>
              )}
              <ul>
                {matchHistory.map((r) => (
                  <HistoryRow key={r.id} record={r} active={r.id === record.id} onOpen={() => open(r.id)} />
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
      <AdvancedModeHint />
      <MatchTrendSection />
    </div>
  );
};
