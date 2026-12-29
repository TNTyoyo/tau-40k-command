import React from 'react';
import { Dices, Flag, Footprints } from 'lucide-react';

const STEPS = [
  { icon: Footprints, titleZh: '走位', noteZh: '用尺量，移動你的模型' },
  { icon: Dices, titleZh: '擲骰', noteZh: '骰子決定打不打得中' },
  { icon: Flag, titleZh: '佔地盤', noteZh: '站住據點就有分' },
] as const;

/** 用最少的字回答「這到底在玩什麼」 */
export const GameInBrief: React.FC = () => (
  <section data-testid="game-in-brief" aria-label="這是什麼遊戲" className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3 space-y-2.5">
    <p className="text-sm font-bold leading-relaxed">兩個人各帶一支模型軍隊，在桌上搶地盤。</p>
    <ol className="grid grid-cols-3 gap-2 text-center">
      {STEPS.map(({ icon: Icon, titleZh, noteZh }) => (
        <li key={titleZh} className="rounded-xl bg-[var(--bg-inset)] px-1.5 py-2">
          <Icon aria-hidden="true" className="w-5 h-5 mx-auto text-[var(--faction-text)]" />
          <span className="block mt-1 text-sm font-black">{titleZh}</span>
          <span className="block text-xs leading-snug text-[var(--text-muted)]">{noteZh}</span>
        </li>
      ))}
    </ol>
    <p className="text-sm leading-relaxed text-[var(--text-muted)]">打 5 輪，分數高的贏，不用把對手打光。</p>
  </section>
);
