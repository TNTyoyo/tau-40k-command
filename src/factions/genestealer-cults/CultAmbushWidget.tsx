import React from 'react';
import { Dna, MapPin, Minus, Plus, RotateCcw, Zap } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  GSC_RESURGENCE_PRESETS,
  adjustAmbushMarkers,
  adjustResurgencePoints,
  createInitialCultAmbushState,
  deployFromAmbushMarker,
  spendResurgencePoints,
} from './cult-ambush-engine.ts';

/**
 * Interactive 11th Edition Genestealer Cults Battle HUD Widget:
 * - Resurgence Points pool auto-initialized by battle size (1k=6 / 2k=10 / 3k=14, +2 Deeds enhancement).
 * - Quick revive buttons with official 11E unit Resurgence Point costs (2 / 3 / 4 / 6 / 8 RP).
 * - Active 32mm Cult Ambush Marker counter (>9" placement, enemy >8" guard, 11E Round 1 ingress allowed!).
 */
export const CultAmbushWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();

  if (!battle || battle.factionId !== 'genestealer-cults') return null;

  const state = battle.cultAmbush ?? createInitialCultAmbushState('strike-force', false);

  const handleRevive = (cost: number, labelZh: string) => {
    let errMsg = '';
    updateBattleWithUndo((cur) => {
      const res = spendResurgencePoints(cur, cost, labelZh, true);
      if (!res.ok) {
        errMsg = res.reason ?? '復甦點數不足';
        return cur;
      }
      return res.nextBattle;
    });
    if (errMsg) {
      showToast(errMsg, 'error');
    } else {
      triggerFactionFx({
        primitive: 'target-lock',
        primary: '#EA580C',
        secondary: '#A855F7',
        titleZh: `伏擊標記部署：${labelZh}`,
        subtitleEn: 'CULT AMBUSH',
      });
      showToast(`🧬 消耗 ${cost} 點復甦【${labelZh}】並放置 1 枚伏擊標記！`, 'success');
    }
  };

  const handleDeployMarker = () => {
    let errMsg = '';
    updateBattleWithUndo((cur) => {
      const res = deployFromAmbushMarker(cur);
      if (!res.ok) {
        errMsg = res.reason ?? '目前沒有可用伏擊標記';
        return cur;
      }
      return res.nextBattle;
    });
    if (errMsg) {
      showToast(errMsg, 'error');
    } else {
      triggerFactionFx({
        primitive: 'target-lock',
        primary: '#EA580C',
        secondary: '#A855F7',
        titleZh: '教派伏擊降落！',
        subtitleEn: 'CULT AMBUSH · DEPLOY',
      });
      showToast(`⚡ 已自伏擊標記 3" 內部署 1 隊（11 版第 1 戰輪即可降落！）`, 'success');
    }
  };

  return (
    <section
      aria-label="基因竊取者教派伏擊復甦互動面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#EA580C] bg-gradient-to-br from-[#EA580C]/16 via-transparent to-[#9333EA]/12 ring-2 ring-[#EA580C]/20"
    >
      {/* Header + RP & Marker Counters */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#EA580C] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Dna className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#FDBA74] leading-tight">
                教派伏擊 (Cult Ambush · 復甦點數池)
              </h3>
              <span
                data-testid="gsc-rp-badge"
                className="px-2 py-0.5 rounded-full bg-[#EA580C]/25 border border-[#EA580C]/65 text-[#FFEDD5] font-mono-hud text-[11px] font-black"
              >
                復甦點 {state.remainingPoints} / {state.initialPoints}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              開局自動給點（1k 6 點／2k 10 點／3k 14 點）；標記距敵 <b>&gt;9"</b> 放置、敵停 <b>8"</b> 內踩除，<b>v1.7：第 1 回合即可從戰略預備隊部署，且第 3 輪結束不會被摧毀！</b>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* RP +/- Stepper */}
          <div className="flex items-center gap-1.5 rounded-xl border border-[#EA580C]/55 bg-[#EA580C]/14 px-2.5 py-1.5">
            <span className="text-[11px] font-black text-[#FED7AA]">復甦點</span>
            <button
              type="button"
              data-testid="gsc-rp-minus"
              onClick={() => updateBattleWithUndo((cur) => adjustResurgencePoints(cur, -1))}
              disabled={state.remainingPoints <= 0}
              aria-label="減少復甦點數"
              className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center text-xs disabled:opacity-40 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span
              data-testid="gsc-rp-count"
              className="min-w-[1.5rem] text-center font-mono-hud text-sm font-black text-[#FFEDD5]"
            >
              {state.remainingPoints}
            </span>
            <button
              type="button"
              data-testid="gsc-rp-plus"
              onClick={() => updateBattleWithUndo((cur) => adjustResurgencePoints(cur, 1))}
              aria-label="增加復甦點數"
              className="w-6 h-6 rounded-md bg-[#EA580C] hover:bg-[#C2410C] text-white flex items-center justify-center text-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 32mm Ambush Marker Stepper */}
          <div className="flex items-center gap-1.5 rounded-xl border border-[#9333EA]/55 bg-[#9333EA]/14 px-2.5 py-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#D8B4FE]" />
            <span className="text-[11px] font-black text-[#E9D5FF]">伏擊標記</span>
            <button
              type="button"
              data-testid="gsc-marker-minus"
              onClick={() =>
                updateBattleWithUndo((cur) => adjustAmbushMarkers(cur, -1, '敵進 8" 踩除'))
              }
              disabled={state.activeMarkers <= 0}
              aria-label="移除伏擊標記"
              className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center text-xs disabled:opacity-40 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span
              data-testid="gsc-marker-count"
              className="min-w-[1.25rem] text-center font-mono-hud text-sm font-black text-[#F3E8FF]"
            >
              {state.activeMarkers}
            </span>
            <button
              type="button"
              data-testid="gsc-marker-plus"
              onClick={() =>
                updateBattleWithUndo((cur) => adjustAmbushMarkers(cur, 1, '手動放置 >9"'))
              }
              aria-label="新增伏擊標記"
              className="w-6 h-6 rounded-md bg-[#9333EA] hover:bg-[#7E22CE] text-white flex items-center justify-center text-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Quick Ambush Ingress CTA when markers exist */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#9333EA]/40 bg-[#9333EA]/10 px-3 py-2 text-[11px]">
        <div className="text-[#E9D5FF]">
          場上留存標記 <b className="font-mono-hud text-white">{state.activeMarkers}</b> 枚 · 待降落伏擊隊伍{' '}
          <b className="font-mono-hud text-white">{state.unitsInAmbush}</b> 隊（第 1 回合可從戰略預備隊進場，第 3 輪結束不會被摧毀）
        </div>
        <button
          type="button"
          data-testid="gsc-deploy-marker-btn"
          onClick={handleDeployMarker}
          disabled={state.activeMarkers <= 0}
          className="px-2.5 py-1 rounded-lg bg-[#9333EA] hover:bg-[#7E22CE] text-white font-black inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5" /> 消耗 1 標記降落進場
        </button>
      </div>

      {/* Quick Resurgence Point Revive Buttons (Official 11E Cost Table) */}
      <div>
        <div className="text-[11px] font-bold text-[#FDBA74] mb-1.5 flex items-center gap-1">
          <RotateCcw className="w-3.5 h-3.5" /> 單位陣亡快捷復活（自動扣復甦點 ＋ 放置 1 枚伏擊標記並寫入事件流）：
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {GSC_RESURGENCE_PRESETS.map((preset) => {
            const affordable = state.remainingPoints >= preset.cost;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`gsc-revive-${preset.id}`}
                disabled={!affordable}
                onClick={() => handleRevive(preset.cost, preset.labelZh)}
                className={`text-left rounded-xl p-2.5 border transition-colors cursor-pointer ${
                  affordable
                    ? 'border-[#EA580C]/45 bg-[var(--bg-surface)] hover:border-[#F97316] hover:bg-[#EA580C]/10'
                    : 'border-[var(--border-main)] bg-[var(--bg-elevated)]/40 opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[var(--text-primary)] leading-tight">
                    {preset.labelZh}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#EA580C]/25 border border-[#EA580C]/55 text-[#FDBA74] font-mono-hud text-[10px] font-black shrink-0">
                    -{preset.cost} 點
                  </span>
                </div>
                <p className="text-[10px] text-[var(--text-muted)] mt-1 leading-snug">
                  {preset.examplesZh}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
