import React, { useState } from 'react';
import { BOARD_H, BOARD_W, describeArea, getBattlefieldMap, type Pt } from '../../core/battlefield-map.ts';
import type { BattleLayoutId, ForceDispositionId } from '../../types/schema.ts';

interface BattlefieldLayoutSvgProps {
  dispositions: [ForceDispositionId, ForceDispositionId];
  layout: BattleLayoutId;
  attackerLabel?: string;
  defenderLabel?: string;
}

const pts = (poly: Pt[]) => poly.map(([x, y]) => `${x},${y}`).join(' ');
const OBJECTIVE = {
  'home-attacker': { fill: '#F59E0B', mark: '家' },
  'home-defender': { fill: '#38BDF8', mark: '家' },
  central: { fill: '#F43F5E', mark: '中' },
  expansion: { fill: '#C084FC', mark: '擴' },
} as const;

/** The official map for this pair of dispositions, drawn upright (44" wide) so it fits a phone next to the table. */
export const BattlefieldLayoutSvg: React.FC<BattlefieldLayoutSvgProps> = ({
  dispositions,
  layout,
  attackerLabel = '進攻方',
  defenderLabel = '防守方',
}) => {
  const [picked, setPicked] = useState<number | null>(null);
  const map = getBattlefieldMap(dispositions[0], dispositions[1], layout);
  if (!map) return null;
  const objectiveGroups = new Set(map.objectives.map((o) => o.group));
  const pickedArea = picked !== null ? map.areas[picked] : undefined;

  return (
    <div className="space-y-2" data-testid="battlefield-map" data-map={map.id}>
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-amber-400" />
          {attackerLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-sky-400" />
          {defenderLabel}
        </span>
      </div>
      <div className="rounded-xl border border-[var(--border-main)] bg-[#0E131D] p-2">
        <svg
          data-map-id={map.id}
          viewBox={`-3.4 -3 ${BOARD_W + 4.4} ${BOARD_H + 4}`}
          role="img"
          aria-label={`Layout ${layout} 戰場地圖，寬 44 吋、長 60 吋`}
          className="block w-full max-w-md mx-auto h-auto"
        >
          <rect width={BOARD_W} height={BOARD_H} fill="#131926" stroke="#64748B" strokeWidth="0.3" />
          {Array.from({ length: 7 }, (_, i) => (i + 1) * 6).map((x) => (
            <line key={`x${x}`} x1={x} x2={x} y1="0" y2={BOARD_H} stroke="#243044" strokeWidth="0.12" />
          ))}
          {Array.from({ length: 9 }, (_, i) => (i + 1) * 6).map((y) => (
            <line key={`y${y}`} x1="0" x2={BOARD_W} y1={y} y2={y} stroke="#243044" strokeWidth="0.12" />
          ))}
          {[0, 12, 24, 36].map((x) => (
            <text key={x} x={x} y="-0.8" fontSize="1.7" fill="#94A3B8" textAnchor="middle">
              {x}
            </text>
          ))}
          {[12, 24, 36, 48, 60].map((y) => (
            <text key={y} x="-0.6" y={y + 0.6} fontSize="1.7" fill="#94A3B8" textAnchor="end">
              {y}
            </text>
          ))}
          <polygon points={pts(map.attackerZone)} fill="rgba(245,158,11,0.2)" stroke="#F59E0B" strokeWidth="0.25" />
          <polygon points={pts(map.defenderZone)} fill="rgba(56,189,248,0.2)" stroke="#38BDF8" strokeWidth="0.25" />
          <line
            x1={map.territoryLine[0][0]}
            y1={map.territoryLine[0][1]}
            x2={map.territoryLine[1][0]}
            y2={map.territoryLine[1][1]}
            stroke="#CBD5E1"
            strokeWidth="0.25"
            strokeDasharray="1.2 0.8"
          />
          {map.areas.map((poly, i) => (
            <polygon
              key={i}
              data-testid="map-area"
              points={pts(poly)}
              onClick={() => setPicked((v) => (v === i ? null : i))}
              fill={objectiveGroups.has(map.groups[i]) ? 'rgba(244,244,245,0.3)' : 'rgba(148,163,184,0.2)'}
              stroke={picked === i ? '#FDE047' : objectiveGroups.has(map.groups[i]) ? '#F4F4F5' : '#94A3B8'}
              strokeWidth={picked === i ? 0.6 : 0.25}
              className="cursor-pointer"
            />
          ))}
          {map.features.map((f, i) => (
            <g key={i} pointerEvents="none">
              <polygon
                points={pts(f.poly)}
                fill={f.kind === 'dense' ? 'rgba(16,185,129,0.5)' : 'rgba(250,204,21,0.4)'}
                stroke={f.kind === 'dense' ? '#34D399' : '#FACC15'}
                strokeWidth="0.18"
              />
              {f.walls.map((w, k) => (
                <polyline key={k} points={pts(w)} fill="none" stroke="#ECFDF5" strokeWidth="0.35" />
              ))}
            </g>
          ))}
          {map.objectives.map((o) => (
            <g key={o.group} pointerEvents="none">
              <circle cx={o.x} cy={o.y} r="1.6" fill={OBJECTIVE[o.kind].fill} stroke="#0F172A" strokeWidth="0.3" />
              <text x={o.x} y={o.y + 0.7} fontSize="2" fontWeight="800" textAnchor="middle" fill="#0F172A">
                {OBJECTIVE[o.kind].mark}
              </text>
            </g>
          ))}
        </svg>
      </div>
      {pickedArea ? (
        <p data-testid="map-area-corners" className="rounded-xl bg-[var(--bg-inset)] px-3 py-2 text-sm leading-relaxed">
          這塊地形區的角（離左邊、離上邊）：{describeArea(pickedArea)}
        </p>
      ) : (
        <p className="text-xs text-[var(--text-muted)]">擺桌子：點一塊地形區，就會列出每個角離桌邊幾吋。</p>
      )}
      <p className="text-xs leading-relaxed text-[var(--text-muted)]">
        白框的地形區就是據點：「家」是本陣、「中」是中央、「擴」是擴張。綠色是密集地形、黃色是輕型地形、白線是牆，虛線分開雙方領土。位置量自官方
        Event Companion，正式比賽請以官方圖為準。
      </p>
    </div>
  );
};
