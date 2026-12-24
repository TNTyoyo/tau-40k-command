import React, { useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore.ts';

/**
 * Lightweight, pointer-events-none overlay that plays pure CSS Faction Ritual FX
 * (0.7s–1.4s auto-dismiss). Automatically suppressed when factionFxEnabled is false.
 */
export const FactionFxOverlay: React.FC = () => {
  const factionFxEnabled = useAppStore((s) => s.factionFxEnabled);
  const activeFx = useAppStore((s) => s.activeFx);
  const clearFactionFx = useAppStore((s) => s.clearFactionFx);

  useEffect(() => {
    if (!activeFx) return;
    const timer = window.setTimeout(() => {
      clearFactionFx(activeFx.id);
    }, activeFx.durationMs);
    return () => window.clearTimeout(timer);
  }, [activeFx, clearFactionFx]);

  if (!factionFxEnabled || !activeFx) return null;

  const isBacklash = activeFx.variant === 'backlash';
  const styleVars = {
    '--fx-primary': activeFx.primary,
    '--fx-secondary': activeFx.secondary,
    '--fx-duration': `${activeFx.durationMs}ms`,
  } as React.CSSProperties;

  return (
    <div
      key={activeFx.id}
      aria-hidden="true"
      data-testid="faction-fx-overlay"
      data-fx-primitive={activeFx.primitive}
      data-fx-variant={activeFx.variant ?? 'default'}
      style={styleVars}
      className={`fixed inset-0 z-[60] pointer-events-none overflow-hidden ${
        isBacklash ? 'fx-variant-backlash' : ''
      }`}
    >
      {/* Primitive-specific pure CSS / minimal SVG layers */}
      {activeFx.primitive === 'impact-shake' && (
        <>
          <div className="fx-impact-ring" />
          <div className="fx-impact-ring fx-impact-ring-sec" />
        </>
      )}

      {activeFx.primitive === 'warp-ripple' && (
        <>
          <div className="fx-warp-backdrop" />
          <div className="fx-warp-ring" />
          <div className="fx-warp-ring fx-warp-ring-2" />
          <div className="fx-warp-ring fx-warp-ring-3" />
        </>
      )}

      {activeFx.primitive === 'target-lock' && (
        <>
          <div className="fx-target-scanline" />
          <svg
            className="fx-target-reticle"
            viewBox="0 0 200 200"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="100" cy="100" r="68" stroke="var(--fx-primary)" strokeWidth="2" strokeDasharray="18 10" opacity="0.9" />
            <circle cx="100" cy="100" r="42" stroke="var(--fx-secondary)" strokeWidth="1.5" opacity="0.85" />
            <path d="M100 18v26M100 156v26M18 100h26M156 100h26" stroke="var(--fx-primary)" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M36 56V36h20M144 36h20v20M164 144v20h-20M56 164H36v-20" stroke="var(--fx-secondary)" strokeWidth="3" strokeLinecap="square" />
            <circle cx="100" cy="100" r="4" fill="var(--fx-secondary)" />
          </svg>
        </>
      )}

      {activeFx.primitive === 'gauss-scan' && (
        <div className="fx-gauss-overlay-beam" />
      )}

      {activeFx.primitive === 'tactical-sweep' && (
        <div className="fx-tactical-band" />
      )}

      {activeFx.primitive === 'gold-flare' && (
        <>
          <div className="fx-gold-halo" />
          <div className="fx-gold-beam-h" />
          <div className="fx-gold-beam-v" />
        </>
      )}

      {activeFx.primitive === 'plague-aura' && (
        <>
          <div className="fx-plague-ring" />
          <div className="fx-plague-ring fx-plague-ring-2" />
        </>
      )}

      {activeFx.primitive === 'electric-surge' && (
        <>
          <div className="fx-electric-wash" />
          <svg
            className="fx-electric-svg"
            viewBox="0 0 480 180"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M20 120 L110 74 L146 98 L240 42 L276 86 L360 54 L460 112"
              stroke="var(--fx-primary)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M60 144 L152 108 L194 128 L292 66 L338 110 L424 72"
              stroke="var(--fx-secondary)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.9"
            />
          </svg>
        </>
      )}

      {/* Non-blocking bilingual ritual banner fixed cleanly below top navbar */}
      <div className="fixed top-[72px] inset-x-0 z-10 flex justify-center px-4 pointer-events-none">
        <div className="fx-banner px-5 py-2.5 text-center max-w-[92vw]">
          <div
            className="font-display text-base sm:text-xl font-bold tracking-wide leading-tight"
            style={{ color: isBacklash ? '#FECACA' : '#FFFFFF' }}
          >
            {activeFx.titleZh}
          </div>
          {activeFx.subtitleEn && (
            <div
              className="font-display text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] mt-0.5"
              style={{ color: isBacklash ? '#E9D5FF' : 'var(--fx-primary)' }}
            >
              {activeFx.subtitleEn}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
