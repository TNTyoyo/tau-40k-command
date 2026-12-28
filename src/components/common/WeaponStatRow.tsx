import React from 'react';
import { TermLink } from '../../core/glossary-parser.tsx';
import { PENDING_WEAPON_NOTE_ZH } from '../../core/pending-data.ts';
import type { WeaponProfile } from '../../types/schema.ts';

/** One weapon's numbers with Chinese labels; tapping a cell explains it in plain language. */
export const WeaponStatRow: React.FC<{ weapon: WeaponProfile }> = ({ weapon: w }) => {
  const melee = w.type === 'melee';
  const cells: [id: string, label: string, value: string][] = [
    ...(melee ? [] : ([['basic-range', '射程', w.range]] as [string, string, string][])),
    ['basic-attacks', 'A 攻擊', w.attacks],
    [melee ? 'basic-ws' : 'basic-bs', melee ? 'WS 命中' : 'BS 命中', w.skill],
    ['basic-s', 'S 力量', String(w.strength)],
    ['basic-ap', 'AP 穿甲', String(w.ap)],
    ['basic-damage', 'D 傷害', w.damage],
  ];
  return (
    <div data-testid="weapon-stat-row" className="flex flex-wrap gap-1">
      {cells.map(([id, label, value]) => (
        <TermLink
          key={id}
          id={id}
          className="flex-1 min-w-fit min-h-[44px] rounded-lg bg-[var(--bg-inset)] px-0.5 py-1 text-center"
        >
          <span className="block text-[10px] text-[var(--text-muted)] whitespace-nowrap">{label}</span>
          <span className="block text-sm font-black tabular-nums">{value}</span>
        </TermLink>
      ))}
    </div>
  );
};

/** 數值表寫不下的提醒：額外效果，以及還沒核對的數值 */
export const WeaponNotes: React.FC<{ weapon: WeaponProfile }> = ({ weapon: w }) =>
  w.noteZh || w.statsPending ? (
    <p data-testid="weapon-notes" className="text-xs leading-relaxed text-[var(--text-muted)]">
      {w.noteZh}
      {w.statsPending && (
        <span className="block">
          <b>待核對：</b>
          {PENDING_WEAPON_NOTE_ZH}
        </span>
      )}
    </p>
  ) : null;
