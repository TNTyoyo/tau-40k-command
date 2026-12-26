import { summarizeReport } from '../../core/report-summary.ts';
import type { MatchReportRecord } from '../../types/schema.ts';

const W = 1080;
const H = 1350;
const ENGRAVED = '"Palatino Linotype", Palatino, "Songti TC", "Noto Serif CJK TC", "Noto Serif TC", "Microsoft JhengHei", serif';
const PLATE = '"DIN Alternate", Bahnschrift, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
const INK = '#F2E9D3';
const MUTED = '#C6BBA2';
const TRIM = '#A98A50';

/** The report as one picture to send to a friend. Always dark iron, in the colour of the player's army. */
export function downloadReportPoster(record: MatchReportRecord): void {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = summarizeReport(record);
  const accent =
    getComputedStyle(document.documentElement).getPropertyValue('--faction-primary').trim() || '#E8842A';

  const text = (
    value: string,
    x: number,
    y: number,
    font: string,
    color: string,
    align: CanvasTextAlign = 'left',
    maxWidth = W - 160
  ) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    let line = value;
    while (line.length > 1 && ctx.measureText(line).width > maxWidth) line = `${line.slice(0, -2)}…`;
    ctx.fillText(line, x, y);
  };

  // Iron plate with a trim, rivets and a hazard stripe
  ctx.fillStyle = '#14110D';
  ctx.fillRect(0, 0, W, H);
  const sheen = ctx.createLinearGradient(0, 0, 0, 520);
  sheen.addColorStop(0, accent);
  sheen.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, 520);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = TRIM;
  ctx.lineWidth = 5;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  for (const [x, y] of [[66, 66], [W - 66, 66], [66, H - 66], [W - 66, H - 66]]) {
    ctx.beginPath();
    ctx.fillStyle = TRIM;
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Verdict and score
  const date = new Date(record.finishedAt).toLocaleDateString('zh-TW');
  text(`戰後報告　${date}`, W / 2, 128, `700 28px ${PLATE}`, MUTED, 'center');
  text(s.verdictZh, W / 2, 250, `900 112px ${ENGRAVED}`, INK, 'center');
  text(s.storyZh, W / 2, 312, `700 32px ${PLATE}`, INK, 'center');
  if (s.stoppedZh) text(s.stoppedZh, W / 2, 354, `700 26px ${PLATE}`, MUTED, 'center');
  for (const [name, vp, x, color] of [
    [s.mineZh, record.myTotalVp, 300, accent],
    [s.opponentZh, record.oppTotalVp, W - 300, INK],
  ] as const) {
    text(name, x, 430, `800 36px ${PLATE}`, INK, 'center', 400);
    text(String(vp), x, 560, `900 136px ${PLATE}`, color, 'center');
  }
  text('：', W / 2, 540, `900 80px ${PLATE}`, MUTED, 'center');

  // The front line: one row a round, bars growing away from the middle
  const mid = W / 2;
  const reach = 300;
  const most = Math.max(10, ...s.rounds.map((r) => Math.max(r.mine, r.opponent)));
  text('每回合得分', 90, 650, `800 32px ${ENGRAVED}`, INK);
  s.rounds.forEach((r, i) => {
    const y = 690 + i * 58;
    text(`第 ${r.round} 回合`, mid, y + 28, `700 24px ${PLATE}`, r.played ? INK : MUTED, 'center');
    if (!r.played) {
      text(s.emptyRoundZh, mid - 90, y + 28, `700 24px ${PLATE}`, MUTED, 'right');
      text(s.emptyRoundZh, mid + 90, y + 28, `700 24px ${PLATE}`, MUTED);
      return;
    }
    const a = (r.mine / most) * reach;
    const b = (r.opponent / most) * reach;
    ctx.fillStyle = accent;
    ctx.fillRect(mid - 76 - a, y + 6, a, 28);
    ctx.fillStyle = MUTED;
    ctx.fillRect(mid + 76, y + 6, b, 28);
    text(String(r.mine), mid - 90 - a, y + 30, `900 30px ${PLATE}`, INK, 'right');
    text(String(r.opponent), mid + 90 + b, y + 30, `900 30px ${PLATE}`, INK);
  });

  // Where the points came from, and who is left
  s.scoreRows.forEach((row, i) => {
    const y = 1028 + i * 44;
    text(row.labelZh, mid, y, `700 26px ${PLATE}`, MUTED, 'center');
    text(String(row.mine), mid - 90, y, `900 30px ${PLATE}`, INK, 'right');
    text(String(row.opponent), mid + 90, y, `900 30px ${PLATE}`, INK);
  });
  const y = 1028 + s.scoreRows.length * 44;
  text('剩下部隊', mid, y, `700 26px ${PLATE}`, MUTED, 'center');
  text(`${record.survivingUnitCount}/${record.totalUnitCount}`, mid - 90, y, `900 30px ${PLATE}`, INK, 'right');
  text(
    record.oppTotalUnitCount === undefined ? '沒有紀錄' : `${record.oppSurvivingUnitCount}/${record.oppTotalUnitCount}`,
    mid + 90,
    y,
    `900 30px ${PLATE}`,
    INK
  );

  ctx.fillStyle = accent;
  ctx.fillRect(90, H - 150, W - 180, 4);
  text(record.rosterName, W / 2, H - 104, `700 26px ${PLATE}`, INK, 'center');
  text(`40K 對戰助手${s.isSample ? '　示範戰報' : ''}`, W / 2, H - 70, `700 22px ${PLATE}`, MUTED, 'center');

  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `40k-report-${record.finishedAt.slice(0, 10)}-${record.myTotalVp}-${record.oppTotalVp}.png`;
  a.click();
}
