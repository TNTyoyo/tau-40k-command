import type { ActiveBattleState } from '../types/schema.ts';

export const PROBLEM_KINDS = [
  { id: 'broken', label: '按不到、畫面怪怪的', hint: '例：按「下一步」沒有反應' },
  { id: 'score', label: '分數或血量算錯', hint: '例：扣 2 血，畫面卻少了 3 血' },
  { id: 'rules', label: '規則或點數不對', hint: '例：終結者小隊的點數和官方 App 不同' },
  { id: 'confusing', label: '看不懂要做什麼', hint: '例：不知道什麼時候要抽次要任務' },
  { id: 'idea', label: '有建議', hint: '例：希望能記住我常打的對手' },
] as const;

export type ProblemKind = (typeof PROBLEM_KINDS)[number]['id'];

const PAGE_LABELS: Record<string, string> = {
  builder: '軍表建構',
  battle: '實戰中',
  meta: '參考軍表',
  glossary: '規則詞典',
  tools: '擲骰與工具',
  report: '戰報',
};
const PHASE_LABELS: Record<string, string> = {
  command: '指揮階段',
  movement: '移動階段',
  shooting: '射擊階段',
  charge: '衝鋒階段',
  fight: '近戰階段',
};

/** 自動附上的資訊：只有版本、頁面和對戰進度，不含軍表內容或任何個人資料。 */
export function describeReportContext(input: {
  page: string;
  siteVersion: string;
  dataUpdatedAt: string;
  factionName: string;
  battle: Pick<ActiveBattleState, 'round' | 'phase' | 'activeTurn' | 'isFinished'> | null;
  screenWidth: number;
}): string[] {
  const { battle } = input;
  return [
    `頁面：${PAGE_LABELS[input.page] ?? input.page}`,
    `陣營：${input.factionName}`,
    ...(battle && input.page === 'battle'
      ? [
          battle.isFinished
            ? '對戰：已結束'
            : `對戰：第 ${battle.round} 回合・${battle.activeTurn === 'mine' ? '我方' : '對手'}${PHASE_LABELS[battle.phase] ?? battle.phase}`,
        ]
      : []),
    `網站版本：${input.siteVersion}（資料 ${input.dataUpdatedAt}）`,
    `螢幕寬：${input.screenWidth}`,
  ];
}

export function buildProblemReport(kind: ProblemKind, detail: string, context: string[]): string {
  const label = PROBLEM_KINDS.find((k) => k.id === kind)?.label ?? kind;
  return [`【40K 對戰助手回報】${label}`, detail.trim(), '', ...context].join('\n');
}

/** 使用者自己的 Google 表單；玩家不用登入。App 只開啟連結，不會在背景傳資料。 */
const REPORT_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLScJzw6JLfGE0BYgVRqAQJGHf2b3epyiSZHeaZgeTH1tFFTYwA/viewform';
const REPORT_FORM_FIELD = 'entry.1554464043';

export function buildReportFormUrl(text: string): string {
  return `${REPORT_FORM_URL}?usp=pp_url&${REPORT_FORM_FIELD}=${encodeURIComponent(text)}`;
}
