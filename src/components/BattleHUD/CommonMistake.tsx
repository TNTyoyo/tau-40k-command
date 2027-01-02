import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { PHASE_MISTAKES } from '../../data/phase-mistakes.ts';
import type { PhaseId } from '../../types/schema.ts';

/** 這一步最常錯的一件事，只佔一行；其他點開才看 */
export const CommonMistake: React.FC<{ phase: PhaseId }> = ({ phase }) => {
  const mistake = PHASE_MISTAKES[phase];
  if (!mistake) return null;
  return (
    <details key={phase} data-testid="guided-common-mistake" className="rounded-xl bg-[var(--bg-inset)] px-3">
      <summary className="min-h-[44px] py-2.5 text-sm font-bold leading-relaxed cursor-pointer">
        <AlertTriangle aria-hidden className="inline w-4 h-4 mr-1 -mt-0.5 text-[var(--status-warn-text)]" />
        {mistake.topZh}
      </summary>
      <ul className="pb-3 space-y-1.5 text-xs leading-relaxed">
        {mistake.moreZh.map((line) => (
          <li key={line}>• {line}</li>
        ))}
        <li className="text-[var(--text-muted)]">官方核心規則 {mistake.rule}</li>
      </ul>
    </details>
  );
};
