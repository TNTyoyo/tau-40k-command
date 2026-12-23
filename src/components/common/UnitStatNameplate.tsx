import React from 'react';

export interface StatCell {
  key: 'M' | 'T' | 'Sv' | 'InSv' | 'W' | 'Ld' | 'OC';
  value: string;
  highlighted?: boolean;
  danger?: boolean;
  title?: string;
}

interface UnitStatNameplateProps {
  m: string;
  t: string | number;
  sv: string;
  invuln?: string;
  w: string | number;
  ld: string;
  oc: string | number;
  moveBuffed?: boolean;
  invulnBuffed?: boolean;
  woundsBuffed?: boolean;
  woundsTitle?: string;
  battleShocked?: boolean;
}

/**
 * Official Warhammer 40,000 App-style 7-stat nameplate (M / T / Sv / InSv / W / Ld / OC).
 * Features a thin tinted header bar on top, bold Chakra Petch tabular numerals below,
 * and consistent semantic highlights for Defense (Sv / InSv) and Wounds (W).
 */
export const UnitStatNameplate: React.FC<UnitStatNameplateProps> = ({
  m,
  t,
  sv,
  invuln,
  w,
  ld,
  oc,
  moveBuffed = false,
  invulnBuffed = false,
  woundsBuffed = false,
  woundsTitle,
  battleShocked = false,
}) => {
  const hasInvuln = Boolean(invuln && invuln !== '—' && invuln !== '-');
  const cells: StatCell[] = [
    { key: 'M', value: m, highlighted: moveBuffed },
    { key: 'T', value: String(t) },
    { key: 'Sv', value: sv },
    {
      key: 'InSv',
      value: hasInvuln ? String(invuln) : '—',
      highlighted: invulnBuffed && hasInvuln,
    },
    { key: 'W', value: String(w), highlighted: woundsBuffed, title: woundsTitle },
    { key: 'Ld', value: ld },
    {
      key: 'OC',
      value: battleShocked ? '0' : String(oc),
      danger: battleShocked,
    },
  ];

  return (
    <div className="rounded-xl overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-inset)]">
      <div className="grid grid-cols-7 divide-x divide-[var(--border-main)] text-center">
        {cells.map((st) => {
          const isDef = st.key === 'Sv' || (st.key === 'InSv' && hasInvuln);
          const isWound = st.key === 'W';
          const hdrBg = isDef
            ? 'bg-[var(--stat-def-bg)] text-[var(--stat-def-text)]'
            : isWound
              ? 'bg-[var(--stat-w-bg)] text-[var(--stat-w-text)]'
              : 'bg-[var(--stat-hdr-bg)] text-[var(--text-muted)]';

          const valColor = st.danger
            ? 'text-red-500'
            : st.highlighted
              ? 'text-[var(--faction-text)]'
              : isDef
                ? 'text-[var(--stat-def-text)]'
                : isWound
                  ? 'text-[var(--stat-w-text)]'
                  : st.key === 'InSv' && !hasInvuln
                    ? 'text-[var(--text-muted)]/60'
                    : 'text-[var(--text-main)]';

          return (
            <div key={st.key} className="min-w-0 flex flex-col">
              <div
                className={`py-0.5 text-[10px] font-display font-bold tracking-wider uppercase leading-tight ${hdrBg}`}
              >
                {st.key}
              </div>
              <div
                title={st.title}
                className={`py-1.5 font-display text-sm sm:text-[15px] font-bold leading-none tabular-nums ${valColor}`}
              >
                {st.value}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
