import React, { useState } from 'react';

export interface StatCell {
  key: 'M' | 'T' | 'Sv' | 'InSv' | 'W' | 'Ld' | 'OC';
  value: string;
  highlighted?: boolean;
  danger?: boolean;
  title?: string;
}

const STAT_META: Record<
  StatCell['key'],
  { shortZh: string; explainZh: string }
> = {
  M: {
    shortZh: '移動',
    explainZh: 'M（移動 Move）：每回合常規移動最多能走幾吋（"）。',
  },
  T: {
    shortZh: '韌性',
    explainZh: 'T（韌性 Toughness）：防彈耐打度。對手武器力量 S 高於你的 T，就更容易造成傷害。',
  },
  Sv: {
    shortZh: '護甲',
    explainZh: 'Sv（護甲豁免 Save）：受傷時擲 D6 需大於等於此數才擋下，但會被對手破甲（AP）扣減。',
  },
  InSv: {
    shortZh: '無敵',
    explainZh: 'InSv（無敵豁免 Invulnerable Save，常見雙加號如 4++）：無視對手破甲 AP！再強的穿甲砲也能照此數擲 D6 豁免。',
  },
  W: {
    shortZh: '血量',
    explainZh: 'W（血量 Wounds）：每個模型能承受多少點傷害；歸零就移出戰場。',
  },
  Ld: {
    shortZh: '領導',
    explainZh: 'Ld（領導力 Leadership）：進行戰鬥震懾測試（2D6）時，擲出「≥ 此數」就通過不慌亂。',
  },
  OC: {
    shortZh: '搶點',
    explainZh: 'OC（控制力 Objective Control）：每個模型對據點的控制權重；戰場震懾時自動歸 0。',
  },
};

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
  /** Values an Enhancement changed, shown like the other buffs */
  enhanced?: string[];
  battleShocked?: boolean;
  showLabels?: boolean;
}

/**
 * Official Warhammer 40,000 App-style 7-stat nameplate (M / T / Sv / InSv / W / Ld / OC).
 * Shows optional novice Chinese sub-labels and supports tapping any stat for a 1-sentence explanation.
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
  enhanced = [],
  battleShocked = false,
  showLabels = true,
}) => {
  const [selectedStat, setSelectedStat] = useState<StatCell['key'] | null>(null);
  const hasInvuln = Boolean(invuln && invuln !== '—' && invuln !== '-');
  const cells: StatCell[] = [
    { key: 'M', value: m, highlighted: moveBuffed || enhanced.includes('m') },
    { key: 'T', value: String(t), highlighted: enhanced.includes('t') },
    { key: 'Sv', value: sv, highlighted: enhanced.includes('sv') },
    {
      key: 'InSv',
      value: hasInvuln ? String(invuln) : '—',
      highlighted: (invulnBuffed || enhanced.includes('invuln')) && hasInvuln,
    },
    { key: 'W', value: String(w), highlighted: woundsBuffed || enhanced.includes('w'), title: woundsTitle },
    { key: 'Ld', value: ld },
    {
      key: 'OC',
      value: battleShocked ? '0' : String(oc),
      danger: battleShocked,
      highlighted: enhanced.includes('oc'),
    },
  ];

  return (
    <div className="space-y-1">
      <div className="rounded-xl overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-inset)]">
        <div className="grid grid-cols-7 divide-x divide-[var(--border-main)] text-center">
          {cells.map((st) => {
            const isDef = st.key === 'Sv' || (st.key === 'InSv' && hasInvuln);
            const isWound = st.key === 'W';
            const isSelected = selectedStat === st.key;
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
              <button
                key={st.key}
                type="button"
                onClick={() => setSelectedStat((prev) => (prev === st.key ? null : st.key))}
                aria-expanded={isSelected}
                aria-label={`${st.key} ${STAT_META[st.key].shortZh} ${st.value}，點此查看白話說明`}
                className={`min-w-0 flex flex-col cursor-pointer transition ${
                  isSelected ? 'ring-1 ring-inset ring-[var(--faction-primary)]' : 'hover:brightness-110'
                }`}
              >
                <div
                  className={`py-0.5 text-[11px] font-display font-bold tracking-wider leading-tight ${hdrBg}`}
                >
                  <div>{st.key}</div>
                  {showLabels && (
                    <div className="text-[11px] font-sans font-semibold opacity-90 leading-tight">
                      {STAT_META[st.key].shortZh}
                    </div>
                  )}
                </div>
                <div
                  title={st.title ?? STAT_META[st.key].explainZh}
                  className={`py-1.5 font-display text-sm sm:text-[15px] font-bold leading-none tabular-nums ${valColor}`}
                >
                  {st.value}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {selectedStat && (
        <div
          role="note"
          data-testid={`stat-explain-${selectedStat}`}
          onClick={() => setSelectedStat(null)}
          className="rounded-lg border border-[var(--faction-border)] bg-[var(--faction-soft)] px-2.5 py-1.5 text-[11px] text-[var(--text-main)] leading-snug cursor-pointer"
        >
          {STAT_META[selectedStat].explainZh}
          {selectedStat === 'Sv' && hasInvuln && '（本單位另有無敵豁免，遇到高 AP 武器可改用雙加號無敵豁免擲骰）'}
          <span className="ml-1.5 text-[11px] text-[var(--text-muted)]">點擊收合</span>
        </div>
      )}
    </div>
  );
};
