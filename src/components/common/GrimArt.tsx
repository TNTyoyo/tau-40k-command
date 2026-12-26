import React, { useEffect, useRef, useState } from 'react';
import type { UnitSigilId } from '../../core/unit-sigil.ts';

/**
 * 原創美術元件。所有圖形都是自己畫的幾何圖案，沒有使用或臨摹官方標誌。
 * 裝飾一律 aria-hidden、pointer-events: none；動態效果由 styles/grimdark.css 統一關閉
 * （設定裡的特效開關，或系統的「減少動態效果」）。
 */

const DIE_SKULL_FACE =
  'M17 11h30a7 7 0 0 1 7 7v16l-7 7v3l-4 2v8H21v-8l-4-2v-3l-7-7V18a7 7 0 0 1 7-7Z';

/** 主標誌：一顆長得像骷髏的骰子 */
export const DieSkull: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="8 10 48 48" fill="currentColor" aria-hidden="true" className={className}>
    <path
      fillRule="evenodd"
      d={`${DIE_SKULL_FACE}M15 25l13 3-2 9-8 1-4-5ZM49 25l-13 3 2 9 8 1 4-5ZM32 36l-3.5 7h7ZM26 47v7h2v-7ZM31 47v7h2v-7ZM36 47v7h2v-7Z`}
    />
  </svg>
);

/** 盾徽：骰子骷髏壓在交叉的劍上 */
export const CommandEmblem: React.FC<{ className?: string }> = ({
  className = 'w-8 h-8 shrink-0',
}) => (
  <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
    <path
      d="M32 2 59 11v23c0 14-11 23-27 28C16 57 5 48 5 34V11L32 2Z"
      fill="var(--gd-iron)"
      stroke="var(--gd-trim-hi)"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <path
      d="M32 7.5 54 14.8V34c0 11.2-8.7 18.6-22 23-13.3-4.4-22-11.8-22-23V14.8L32 7.5Z"
      stroke="var(--faction-primary)"
      strokeWidth="1.5"
      strokeOpacity="0.8"
    />
    <path
      d="M15 13 46 48M49 13 18 48M12.5 43l9 9M51.5 43l-9 9"
      stroke="var(--gd-trim-hi)"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <g transform="translate(9.6 8.6) scale(.7)">
      <path d={DIE_SKULL_FACE} fill="var(--gd-bone)" stroke="var(--gd-iron)" strokeWidth="3" />
      <path d="m15 25 13 3-2 9-8 1-4-5ZM49 25l-13 3 2 9 8 1 4-5ZM32 36l-3.5 7h7ZM27 47v7M32 47v7M37 47v7" fill="var(--gd-iron)" stroke="var(--gd-iron)" strokeWidth="1.5" />
      <circle cx="22" cy="32" r="2.6" fill="var(--faction-primary)" />
      <circle cx="42" cy="32" r="2.6" fill="var(--faction-primary)" />
    </g>
  </svg>
);

export type PhaseSigilId =
  | 'deploy'
  | 'command'
  | 'movement'
  | 'shooting'
  | 'charge'
  | 'fight'
  | 'scoring';

const SIGILS: Record<PhaseSigilId, React.ReactNode> = {
  // 空投艙落在標線上
  deploy: (
    <>
      <path d="M16 3v13M10.5 11.5 16 17l5.5-5.5" />
      <path d="M4 21v7h24v-7M10 24.5h12" />
    </>
  ),
  // 掛著骷髏骰的軍旗
  command: (
    <>
      <path d="M7 3v26M4 6h22" />
      <path d="M10 6v16l6.5-4 6.5 4V6" />
      <path d="M14 11h.01M19 11h.01" strokeWidth="3.5" />
    </>
  ),
  // 行軍箭頭
  movement: <path d="m6 12 10-8 10 8M6 20l10-8 10 8M6 28l10-8 10 8" />,
  // 準星與彈頭
  shooting: (
    <>
      <circle cx="16" cy="16" r="10" />
      <path d="M16 2v7M16 23v7M2 16h7M23 16h7" />
      <path d="M14 19v-4l2-3 2 3v4Z" fill="currentColor" strokeWidth="1" />
    </>
  ),
  // 向前突刺的劍
  charge: (
    <>
      <path d="M11 16h14l4 0-5-4M29 16l-5 4" />
      <path d="M11 10v12M7 16h4" />
      <path d="M2 9h5M2 23h5" />
    </>
  ),
  // 交叉的劍
  fight: (
    <>
      <path d="M5 4 23 22M27 4 9 22" />
      <path d="m18.5 25.5 7-7M13.5 25.5l-7-7M23.5 23.5 28 28M8.5 23.5 4 28" />
    </>
  ),
  // 插在據點上的旗
  scoring: (
    <>
      <path d="M12 26V4l13 5-13 6" />
      <path d="M4 26c3-3 6-3 8-3s5 0 8 3M2 29h22" />
    </>
  ),
};

export const PhaseSigil: React.FC<{ id: PhaseSigilId; className?: string }> = ({
  id,
  className = 'w-6 h-6',
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="square"
    strokeLinejoin="miter"
    aria-hidden="true"
    className={className}
  >
    {SIGILS[id]}
  </svg>
);

/** 階段標題：換階段時紋章燒紅一次、光掃過標題，不蓋住任何內容 */
export const PhaseHeading: React.FC<{ id: PhaseSigilId; titleZh: string; en: string }> = ({
  id,
  titleZh,
  en,
}) => (
  <h2 key={id} className="gd-phase-head text-2xl font-black text-[var(--text-main)]">
    <span className="gd-phase-sigil">
      <PhaseSigil id={id} className="w-6 h-6" />
    </span>
    {/* 階段旗幟：同一個圖案放大壓印在標題後面 */}
    <PhaseSigil id={id} className="gd-phase-banner" />
    <span className="min-w-0">
      {titleZh}階段{' '}
      <span className="text-xs font-bold font-mono-hud tracking-[0.14em] text-[var(--text-muted)]">{en}</span>
    </span>
  </h2>
);

/** 換邊、換回合時，畫面四周亮一圈光。用 key 重新觸發 */
export const TurnFlare: React.FC = () => <div aria-hidden="true" className="gd-fx gd-turn-flare no-print" />;

const EMBERS = [6, 14, 23, 31, 42, 50, 59, 68, 77, 85, 92, 36];

/** 往上飄的火星。只放在首頁和結算這種不需要操作的背景 */
export const Embers: React.FC = () => (
  <div aria-hidden="true" className="gd-fx gd-embers">
    {EMBERS.map((left, i) => (
      <i
        key={left}
        style={{
          left: `${left}%`,
          animationDelay: `${-((i * 1.7) % 7).toFixed(1)}s`,
          animationDuration: `${6 + (i % 4) * 1.3}s`,
        }}
      />
    ))}
  </div>
);

/** 尖塔廢墟的剪影 */
export const Skyline: React.FC = () => (
  <svg
    viewBox="0 0 400 240"
    preserveAspectRatio="xMidYMax slice"
    aria-hidden="true"
    className="gd-skyline"
  >
    <path
      className="gd-skyline-far"
      d="M0 240V150h12l5-28 5 28h16v-34l8-40 8 40v26h20v-20l6-14 6 14v24h18V96l5-9V62l5-34 5 34v25l5 9v46h22v-28h8l6-26 6 26h8v36h20v-54l7-12 4-40 4 40 7 12v44h18v-22l8-30 8 30v30h20v-44l5-24 5 24v36h18v-26l9-22 9 22v40h12V240Z"
    />
    <defs>
      <linearGradient id="gd-fog" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" className="gd-fog-top" />
        <stop offset="1" className="gd-fog-low" />
      </linearGradient>
    </defs>
    <rect y="70" width="400" height="170" fill="url(#gd-fog)" />
    <path
      className="gd-skyline-near"
      d="M0 240v-52l10-6 6 4 8-12 5 8v-30h4l6-32 6 32h4v34h18l5-10 8 4 6-9v-42h5V97l4-8 5-47 5 47 4 8v32h5v52l9-6 7 9 10-13 12 7h14v-22l6-8v-20l7-36 7 36v20l6 8v26l12 5 9-12 8 8h16v-50h5V97l5-10 6-55 6 55 5 10v26h5v54h14l7-9 9 6 6-14v-26h4l6-30 6 30h4v38l9-7 8 9 10-6h6v-24l7-14 7 14v20l12-7 9 8 14-10 20 6V240Z"
    />
    <g className="gd-skyline-lit">
      <path d="M97 122l3-6 3 6v14h-6ZM303 118l3-6 3 6v16h-6ZM195 142l3-6 3 6v12h-6ZM38 158l2-4 2 4v9h-4ZM361 158l2-4 2 4v9h-4Z" />
    </g>
  </svg>
);

/** 扣血時，那一列閃一道紅色斬痕。只在數值變少時出現 */
export const HitFlash: React.FC<{ total: number }> = ({ total }) => {
  const prev = useRef(total);
  const [hits, setHits] = useState(0);
  useEffect(() => {
    if (total < prev.current) setHits((n) => n + 1);
    prev.current = total;
  }, [total]);
  return hits > 0 ? <span key={hits} aria-hidden="true" className="gd-fx gd-hit" /> : null;
};

/** 兵種徽記：一眼分出步兵、載具、怪獸、騎乘、飛行器、工事和野獸 */
const UNIT_SIGILS: Record<UnitSigilId, React.ReactNode> = {
  // 戴盔的士兵
  infantry: (
    <>
      <path d="M8 16V11a8 8 0 0 1 16 0v5l-3 3H11Z" />
      <path d="M8 14h16M16 14v5M6 28c0-4 3-6 6-6h8c3 0 6 2 6 6" />
    </>
  ),
  // 履帶和砲塔
  vehicle: (
    <>
      <path d="M4 20h24l-3 7H7ZM8 20v-6h12v6M20 16h9" />
      <path d="M11 23.5h.01M16 23.5h.01M21 23.5h.01" strokeWidth="3" />
    </>
  ),
  // 張開的利齒
  monster: (
    <>
      <path d="M3 7c4 4 22 4 26 0v7l-4 5-3-5-3 6-3-6-3 6-3-6-3 5-4-5Z" />
      <path d="M7 25c5 4 13 4 18 0" />
    </>
  ),
  // 馬蹄鐵
  mounted: (
    <>
      <path d="M8 28 5 15C4 8 9 4 16 4s12 4 11 11l-3 13h-5l3-13c0-4-2-6-6-6s-6 2-6 6l3 13Z" />
    </>
  ),
  // 俯衝的機翼
  aircraft: <path d="m16 3 3 11 10 7-11-1-2 9-2-9-11 1 10-7Z" />,
  // 碉堡
  fortification: <path d="M4 28V10h5v4h4v-4h6v4h4v-4h5v18ZM13 28v-7h6v7" />,
  // 爪痕
  beast: <path d="M8 4c3 8 1 16-3 22M17 4c3 9 1 17-3 24M26 4c3 8 1 16-3 22" />,
};

export const UnitSigil: React.FC<{ id: UnitSigilId }> = ({ id }) => (
  <span aria-hidden="true" className="gd-unit-sigil">
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinejoin="miter"
      className="w-5 h-5"
    >
      {UNIT_SIGILS[id]}
    </svg>
  </span>
);
