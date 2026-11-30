import React from 'react';
import { BATTLEFIELD_LAYOUTS_11E } from '../../data/mission-deck-11e.ts';
import type { BattleLayoutId } from '../../types/schema.ts';

interface BattlefieldLayoutSvgProps {
  layout: BattleLayoutId;
  attackerLabel?: string;
  defenderLabel?: string;
  compact?: boolean;
}

export const BattlefieldLayoutSvg: React.FC<BattlefieldLayoutSvgProps> = ({
  layout,
  attackerLabel = '進攻方部署區',
  defenderLabel = '防守方部署區',
  compact = false,
}) => {
  const spec = BATTLEFIELD_LAYOUTS_11E[layout];
  const [dx1, dy1, dx2, dy2] = spec.territoryDivider;

  return (
    <div className="space-y-2">
      <div className="rounded-xl border border-[var(--border-main)] bg-[#0E131D] p-2.5 overflow-hidden">
        <svg
          viewBox="0 0 60 44"
          role="img"
          aria-label={`戰場佈局 ${spec.nameZh}（44 吋 × 60 吋）`}
          className={`w-full h-auto block rounded-lg ${compact ? 'max-h-56' : 'max-h-72'}`}
        >
          {/* Battlefield Base 60" x 44" */}
          <rect x="0" y="0" width="60" height="44" fill="#131926" stroke="#334155" strokeWidth="0.6" />

          {/* Subtle 6" grid lines */}
          {[12, 24, 36, 48].map((gx) => (
            <line
              key={`gx-${gx}`}
              x1={gx}
              y1="0"
              x2={gx}
              y2="44"
              stroke="#1E293B"
              strokeWidth="0.2"
            />
          ))}
          {[11, 22, 33].map((gy) => (
            <line
              key={`gy-${gy}`}
              x1="0"
              y1={gy}
              x2="60"
              y2={gy}
              stroke="#1E293B"
              strokeWidth="0.2"
            />
          ))}

          {/* Attacker Deployment Zone */}
          <polygon
            points={spec.attackerZonePoints}
            fill="rgba(245, 158, 11, 0.18)"
            stroke="rgba(245, 158, 11, 0.7)"
            strokeWidth="0.45"
          />

          {/* Defender Deployment Zone */}
          <polygon
            points={spec.defenderZonePoints}
            fill="rgba(56, 189, 248, 0.18)"
            stroke="rgba(56, 189, 248, 0.7)"
            strokeWidth="0.45"
          />

          {/* Territory Divider (Dashed Centerline) */}
          <line
            x1={dx1}
            y1={dy1}
            x2={dx2}
            y2={dy2}
            stroke="#94A3B8"
            strokeWidth="0.35"
            strokeDasharray="1.4 1.1"
          />

          {/* Terrain Areas (Green = Dense, Yellow = Light per GW 11e Key) */}
          {spec.terrains.map((t, idx) => (
            <rect
              key={`t-${idx}`}
              x={t.x}
              y={t.y}
              width={t.w}
              height={t.h}
              rx="0.6"
              fill={t.kind === 'dense' ? 'rgba(16, 185, 129, 0.28)' : 'rgba(250, 204, 21, 0.22)'}
              stroke={t.kind === 'dense' ? '#34D399' : '#FACC15'}
              strokeWidth="0.35"
            />
          ))}

          {/* Objective Markers */}
          {spec.objectives.map((obj, idx) => {
            const fill =
              obj.kind === 'central'
                ? '#F43F5E'
                : obj.kind === 'expansion'
                  ? '#A855F7'
                  : obj.kind === 'home-a'
                    ? '#F59E0B'
                    : '#38BDF8';
            return (
              <g key={`obj-${idx}`}>
                <circle
                  cx={obj.x}
                  cy={obj.y}
                  r="3"
                  fill={fill}
                  fillOpacity="0.16"
                  stroke={fill}
                  strokeWidth="0.3"
                  strokeDasharray="0.7 0.5"
                />
                <circle cx={obj.x} cy={obj.y} r="1.15" fill={fill} stroke="#0F172A" strokeWidth="0.35" />
                <text
                  x={obj.x}
                  y={obj.y + 4.8}
                  textAnchor="middle"
                  fontSize="2.2"
                  fontWeight="700"
                  fill="#E2E8F0"
                >
                  {obj.label}
                </text>
              </g>
            );
          })}

          {/* Corner Dimensions */}
          <text x="1.2" y="2.8" fontSize="2.1" fontWeight="700" fill="#FBBF24">
            {attackerLabel}
          </text>
          <text x="58.8" y="42.4" textAnchor="end" fontSize="2.1" fontWeight="700" fill="#38BDF8">
            {defenderLabel}
          </text>
          <text x="58.8" y="2.8" textAnchor="end" fontSize="1.9" fill="#94A3B8">
            60&quot; × 44&quot;
          </text>
        </svg>
      </div>

      {/* Compact Color Key matching GW Deployment Card Key */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-400/40 border border-amber-400" />
          進攻方區
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-sky-400/40 border border-sky-400" />
          防守方區
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400/40 border border-emerald-400" />
          密集地形 (Dense)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-yellow-400/35 border border-yellow-400" />
          輕掩地形 (Light)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
          中央據點
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
          擴張據點
        </span>
      </div>
    </div>
  );
};
