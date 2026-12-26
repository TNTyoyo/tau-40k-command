import type { MatchReportRecord } from '../types/schema.ts';
import { summarizeReport } from './report-summary.ts';

/** 一段可以直接貼到群組或回報主辦的成績。不含任何個人資料，姓名由玩家自己補。 */
export function buildResultText(record: MatchReportRecord): string {
  const s = summarizeReport(record);
  const row = (label: string) => s.scoreRows.find((r) => r.labelZh === label);
  const side = (name: string, total: number, pick: 'mine' | 'opponent') => {
    const parts = [
      `主要 ${row('主要任務')?.[pick] ?? 0}`,
      `次要 ${row('次要任務')?.[pick] ?? 0}`,
      ...(row('塗裝加分') ? [`塗裝 ${row('塗裝加分')![pick]}`] : []),
    ];
    return `${name} ${total} 分（${parts.join('・')}）`;
  };
  return [
    `40K 對戰結果 ${new Date(record.finishedAt).toLocaleDateString('zh-TW')}`,
    side(s.mineZh, record.myTotalVp, 'mine'),
    side(s.opponentZh, record.oppTotalVp, 'opponent'),
    `結果：${s.verdictZh === '平手' ? '平手' : `${record.myTotalVp > record.oppTotalVp ? s.mineZh : s.opponentZh}勝`}`,
    ...(s.stoppedZh ? [`備註：${s.stoppedZh}`] : []),
  ].join('\n');
}
