import React from 'react';
import { Flame, Minus, Plus, ShieldAlert, Sparkles } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  adjustFluxTokens,
  createInitialShadowOfChaosState,
  toggleShadowZone,
} from './shadow-of-chaos-engine.ts';

/**
 * Interactive 11th Edition Chaos Daemons Battle HUD Widget:
 * - 3-zone Shadow of Chaos bar: Your Deployment (Always ON), No Man's Land (toggle), Opponent Deployment (toggle).
 * - Quick reference for Daemonic Manifestation (+1 Ld, recover D3 W / D3 models on passed Battle-shock)
 *   and Daemonic Terror (-1 Ld, suffer D3 mortal wounds on failed Battle-shock).
 * - Greater Daemon 6" Shadow of Chaos aura reminder (and Be'lakor Dark Master aura).
 * - Scintillating Legion Flux token tracker when `cd-scintillating-legion` is active.
 */
export const ShadowOfChaosWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();

  if (!battle || battle.factionId !== 'chaos-daemons') return null;

  const state = battle.shadowOfChaos ?? createInitialShadowOfChaosState();
  const isScintillating = battle.selectedDetachmentIds.includes('cd-scintillating-legion');
  const isDaemonicIncursion = battle.selectedDetachmentIds.includes('cd-daemonic-incursion');
  const activeZonesCount =
    1 + (state.noMansLandActive ? 1 : 0) + (state.opponentDeploymentActive ? 1 : 0);
  const hasExpandedShadow = state.noMansLandActive || state.opponentDeploymentActive;

  const handleToggleZone = (zone: 'no-mans-land' | 'opponent-deployment') => {
    const turningOn =
      zone === 'no-mans-land' ? !state.noMansLandActive : !state.opponentDeploymentActive;
    updateBattleWithUndo((cur) => toggleShadowZone(cur, zone));
    if (turningOn) {
      triggerFactionFx({
        primitive: 'electric-surge',
        primary: '#8B5CF6',
        secondary: '#EC4899',
        titleZh: `混沌陰影蔓延：${zone === 'no-mans-land' ? '無主之地' : '敵方部署區'}`,
        subtitleEn: 'THE SHADOW OF CHAOS',
      });
    }
    showToast(
      `🌑 ${zone === 'no-mans-land' ? '無主之地' : '敵方部署區'} 混沌之影已${
        turningOn ? '開啟 (ON)' : '關閉 (OFF)'
      }`,
      turningOn ? 'success' : 'info'
    );
  };

  return (
    <section
      aria-label="混沌惡魔混沌之影互動面板"
      className={`tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#7C3AED] bg-gradient-to-br from-[#7C3AED]/18 via-transparent to-[#DC2626]/12 ring-2 ring-[#7C3AED]/20 ${
        hasExpandedShadow ? 'fx-ambient-shadow' : ''
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Flame className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#C4B5FD] leading-tight">
                混沌之影 (The Shadow of Chaos · 三區追蹤)
              </h3>
              <span
                data-testid="cd-shadow-count-badge"
                className="px-2 py-0.5 rounded-full text-[11px] font-black border bg-[#7C3AED]/25 border-[#A78BFA]/70 text-[#EDE9FE]"
              >
                涵蓋 {activeZonesCount} / 3 戰區
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              控制該戰區至少半數據點即點亮混沌之影；大魔與貝拉科 6" 光環亦自動投射混沌之影！
            </p>
          </div>
        </div>
      </div>

      {/* 3-Zone Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {/* Zone 1: Always ON */}
        <div
          data-testid="cd-zone-home"
          className="rounded-xl border border-[#A78BFA]/70 bg-[#7C3AED]/20 px-3 py-2 flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <div className="text-xs font-black text-[#EDE9FE]">我方部署區</div>
            <div className="text-[10px] text-[#DDD6FE]">常駐生效 (被動)</div>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#7C3AED] text-white shrink-0">
            常駐 ON
          </span>
        </div>

        {/* Zone 2: No Man's Land */}
        <button
          type="button"
          data-testid="cd-zone-nml-btn"
          data-active={state.noMansLandActive ? 'true' : 'false'}
          onClick={() => handleToggleZone('no-mans-land')}
          className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-left transition-all cursor-pointer ${
            state.noMansLandActive
              ? 'border-[#A78BFA] bg-[#7C3AED]/28 shadow-sm'
              : 'border-[var(--border-main)] bg-[var(--bg-surface)] hover:border-[#A78BFA]/60'
          }`}
        >
          <div className="min-w-0">
            <div className="text-xs font-black text-[var(--text-primary)]">無主之地</div>
            <div className="text-[10px] text-[var(--text-muted)]">No Man&apos;s Land (≥半數)</div>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
              state.noMansLandActive
                ? 'bg-[#7C3AED] text-white'
                : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
            }`}
          >
            {state.noMansLandActive ? 'ON' : 'OFF'}
          </span>
        </button>

        {/* Zone 3: Opponent Deployment */}
        <button
          type="button"
          data-testid="cd-zone-opp-btn"
          data-active={state.opponentDeploymentActive ? 'true' : 'false'}
          onClick={() => handleToggleZone('opponent-deployment')}
          className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-left transition-all cursor-pointer ${
            state.opponentDeploymentActive
              ? 'border-[#F87171] bg-[#DC2626]/22 shadow-sm'
              : 'border-[var(--border-main)] bg-[var(--bg-surface)] hover:border-[#F87171]/60'
          }`}
        >
          <div className="min-w-0">
            <div className="text-xs font-black text-[var(--text-primary)]">敵方部署區</div>
            <div className="text-[10px] text-[var(--text-muted)]">Opponent Zone (≥半數)</div>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
              state.opponentDeploymentActive
                ? 'bg-[#DC2626] text-white'
                : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
            }`}
          >
            {state.opponentDeploymentActive ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>

      {/* Manifestation & Terror Quick Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        <div className="rounded-lg border border-[#7C3AED]/40 bg-[var(--bg-surface)]/75 px-2.5 py-2 text-[11px] text-[var(--text-secondary)]">
          <div className="font-black text-[#C4B5FD] flex items-center gap-1 mb-0.5">
            <Sparkles className="w-3.5 h-3.5" /> 惡魔顯化 (Daemonic Manifestation · 影內友軍)
          </div>
          <p className="leading-snug">
            戰鬥震懾檢定 <b>+1</b>；通過檢定時，單模型單位回復 <b>D3 W</b>，多模型單位復活總傷 ≤ <b>D3</b> 的陣亡惡魔！
            {isDaemonicIncursion && (
              <span className="text-[#DDD6FE] font-bold">
                {' '}
                （惡魔入侵：影內深打可落於距敵 &gt;6&quot;！）
              </span>
            )}
          </p>
        </div>

        <div className="rounded-lg border border-[#DC2626]/40 bg-[var(--bg-surface)]/75 px-2.5 py-2 text-[11px] text-[var(--text-secondary)]">
          <div className="font-black text-[#FCA5A5] flex items-center gap-1 mb-0.5">
            <ShieldAlert className="w-3.5 h-3.5" /> 惡魔恐懼 (Daemonic Terror · 影內敵軍)
          </div>
          <p className="leading-snug">
            處於混沌之影內的敵方單位戰鬥震懾檢定 <b>-1</b>；檢定失敗時額外承受 <b>D3 致命傷害 (Mortal Wounds)</b>！
          </p>
        </div>
      </div>

      {/* Optional Scintillating Legion Flux Token Bar */}
      {isScintillating && (
        <div
          data-testid="cd-flux-bar"
          className="rounded-lg border border-[#38BDF8]/45 bg-[#0EA5E9]/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="font-black text-[#7DD3FC]">
            ✨ 幻變軍團 · 流變標記 (Flux Tokens)
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[var(--text-secondary)]">我方：</span>
              <button
                type="button"
                aria-label="減少我方流變標記"
                onClick={() => updateBattleWithUndo((cur) => adjustFluxTokens(cur, 'mine', -1))}
                className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span data-testid="cd-flux-mine" className="font-black text-[#E0F2FE] min-w-[1.2rem] text-center">
                {state.myFluxTokens}
              </span>
              <button
                type="button"
                aria-label="增加我方流變標記"
                onClick={() => updateBattleWithUndo((cur) => adjustFluxTokens(cur, 'mine', 1))}
                className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[var(--text-secondary)]">敵方：</span>
              <button
                type="button"
                aria-label="減少敵方流變標記"
                onClick={() => updateBattleWithUndo((cur) => adjustFluxTokens(cur, 'opponent', -1))}
                className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span data-testid="cd-flux-opp" className="font-black text-[#FCA5A5] min-w-[1.2rem] text-center">
                {state.oppFluxTokens}
              </span>
              <button
                type="button"
                aria-label="增加敵方流變標記"
                onClick={() => updateBattleWithUndo((cur) => adjustFluxTokens(cur, 'opponent', 1))}
                className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
