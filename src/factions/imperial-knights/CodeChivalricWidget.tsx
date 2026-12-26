import React from 'react';
import { Award, Check, Dices, Link2, Shield, Sparkles } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  IK_DEEDS,
  IK_QUALITIES,
  createInitialCodeChivalricState,
  fulfilCodeChivalricOath,
  isOathChosen,
  rollRandomCodeChivalricOath,
  selectCodeChivalricDeed,
  selectCodeChivalricQuality,
} from './code-chivalric-engine.ts';

/**
 * Interactive 11th Edition Imperial Knights Battle HUD Widget:
 * - Select or D6-roll 1 Deed + 1 Quality (Quality is always active army-wide).
 * - One-click "Fulfil Oath -> Honoured" button granting +1 CP (+2 CP if randomized, exempt from +1 CP/round cap, v1.7).
 * - Command-phase Bondsman (12", or 15" up to 3 Armigers in Spearhead-at-Arms) quick reminder.
 */
export const CodeChivalricWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();

  if (!battle || battle.factionId !== 'imperial-knights') return null;

  const state = battle.codeChivalric ?? createInitialCodeChivalricState();
  const activeDeed = IK_DEEDS.find((d) => d.id === state.selectedDeed);
  const activeQuality = IK_QUALITIES.find((q) => q.id === state.selectedQuality);
  const chosen = isOathChosen(state);
  // The Oath is sworn as the battle starts; rolling again later would swap it mid-game
  const canRoll = !state.isHonoured && (!chosen || (battle.round === 1 && battle.phase === 'command'));
  const isSpearhead = battle.selectedDetachmentIds.includes('ik-spearhead-at-arms');
  const expectedCp = state.wasRandomized ? 2 : 1;

  const handleRandomRoll = () => {
    let summary = '';
    updateBattleWithUndo((cur) => {
      const res = rollRandomCodeChivalricOath(cur);
      summary = `功績【${res.deed.nameZh}】＋ 美德【${res.quality.nameZh}】（達標 +2 CP！）`;
      return res.nextBattle;
    });
    showToast(`🎲 已隨機擲出騎士誓言：${summary}`, 'success');
  };

  const handleFulfil = () => {
    if (state.isHonoured || !chosen) return;
    let gained = 0;
    updateBattleWithUndo((cur) => {
      const res = fulfilCodeChivalricOath(cur);
      gained = res.cpGained;
      return res.nextBattle;
    });
    triggerFactionFx({
      primitive: 'gold-flare',
      primary: '#F59E0B',
      secondary: '#3B82F6',
      titleZh: '誓言達成・榮耀降臨',
      subtitleEn: 'CODE CHIVALRIC · HONOURED',
    });
    showToast(`🏆 誓言達成！全軍進入【榮耀狀態 Honoured】，已自動加發 +${gained} CP！`, 'success');
  };

  return (
    <section
      aria-label="帝國騎士騎士法典互動面板"
      className={`tac-card p-3.5 sm:p-4 space-y-3 border-2 transition-all ${
        state.isHonoured
          ? 'border-[#F59E0B] bg-gradient-to-br from-[#F59E0B]/20 via-transparent to-[#2563EB]/14 ring-2 ring-[#F59E0B]/35 fx-ambient-honoured'
          : 'border-[#2563EB] bg-gradient-to-br from-[#2563EB]/16 via-transparent to-[#EAB308]/10 ring-2 ring-[#2563EB]/20'
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
              state.isHonoured ? 'bg-[#F59E0B] text-slate-950' : 'bg-[#2563EB] text-white'
            }`}
          >
            {state.isHonoured ? <Award className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#93C5FD] leading-tight">
                騎士法典 (Code Chivalric · 誓言與榮耀)
              </h3>
              <span
                data-testid="ik-honoured-badge"
                data-honoured={state.isHonoured ? 'true' : 'false'}
                className={`px-2 py-0.5 rounded-full text-[11px] font-black border ${
                  state.isHonoured
                    ? 'bg-[#F59E0B]/25 border-[#FBBF24]/80 text-[#FEF3C7]'
                    : 'bg-[#2563EB]/20 border-[#60A5FA]/60 text-[#DBEAFE]'
                }`}
              >
                {state.isHonoured
                  ? `🏆 榮耀狀態 Honoured（已領 +${state.bonusCpAwarded} CP）`
                  : chosen
                    ? `誓言進行中（達標 +${expectedCp} CP）`
                    : '還沒選誓言'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              開局決定 <b>1 項功績 (Deed)</b> ＋ <b>1 項美德 (Quality)</b>（美德常駐全軍；v1.7 隨機擲骰達標可獲 <b>+2 CP</b>，自選 <b>+1 CP</b>，皆豁免每輪 +1 CP 上限）。
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {canRoll && (
            <button
              type="button"
              data-testid="ik-roll-oath-btn"
              onClick={handleRandomRoll}
              className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:border-[#60A5FA] border border-[var(--border-main)] text-xs font-bold text-[#BFDBFE] inline-flex items-center gap-1 cursor-pointer"
            >
              <Dices className="w-3.5 h-3.5" /> 隨機擲誓言 (+2 CP)
            </button>
          )}
          {(chosen || state.isHonoured) && (
          <button
            type="button"
            data-testid="ik-fulfil-oath-btn"
            disabled={state.isHonoured}
            onClick={handleFulfil}
            className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-black inline-flex items-center gap-1 transition-all ${
              state.isHonoured
                ? 'bg-[#F59E0B]/25 border border-[#FBBF24]/60 text-[#FDE68A] cursor-default'
                : 'bg-[#F59E0B] hover:bg-[#D97706] text-slate-950 shadow-sm cursor-pointer'
            }`}
          >
            {state.isHonoured ? (
              <>
                <Check className="w-3.5 h-3.5" /> 已達榮耀狀態
              </>
            ) : (
              <>
                <Award className="w-3.5 h-3.5" /> 達成誓言（榮耀 +{expectedCp} CP）
              </>
            )}
          </button>
          )}
        </div>
      </div>

      {!chosen && !state.isHonoured && (
        <p data-testid="ik-oath-missing" className="rounded-xl border border-[#F59E0B]/60 bg-[#F59E0B]/12 px-3 py-2 text-sm font-bold">
          開打前先選：{[!state.selectedDeed && '1 項功績', !state.selectedQuality && '1 項美德'].filter(Boolean).join('和')}。不想選就按「隨機擲誓言」。
        </p>
      )}

      {/* Deed & Quality Selectors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        {/* Deed */}
        <div className="rounded-xl border border-[#2563EB]/45 bg-[var(--bg-surface)]/75 p-2.5 space-y-2">
          <div className="text-[11px] font-black text-[#93C5FD] flex items-center justify-between">
            <span>⚔️ 功績 (Deed · 達標觸發榮耀)</span>
            <span className="text-[10px] text-[var(--text-muted)]">
              {state.wasRandomized ? '🎲 隨機（+2 CP）' : '自選（+1 CP）'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {IK_DEEDS.map((d) => {
              const active = state.selectedDeed === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  data-testid={`ik-deed-${d.id}`}
                  disabled={state.isHonoured}
                  onClick={() => updateBattleWithUndo((cur) => selectCodeChivalricDeed(cur, d.id))}
                  className={`min-h-[44px] px-3 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer disabled:cursor-default ${
                    active
                      ? 'bg-[#2563EB] border-[#60A5FA] text-white'
                      : 'bg-[var(--bg-elevated)] border-[var(--border-main)] text-[var(--text-secondary)] hover:border-[#60A5FA]'
                  }`}
                >
                  {d.nameZh} ({d.d6Range})
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
            {activeDeed ? (
              <>
                <b>{activeDeed.nameZh} ({activeDeed.nameEn})：</b>
                {activeDeed.conditionZh}
              </>
            ) : (
              '還沒選功績，點上面看條件。'
            )}
          </p>
        </div>

        {/* Quality */}
        <div className="rounded-xl border border-[#F59E0B]/45 bg-[var(--bg-surface)]/75 p-2.5 space-y-2">
          <div className="text-[11px] font-black text-[#FCD34D] flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> 美德 (Quality · 開局常駐全軍生效)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {IK_QUALITIES.map((q) => {
              const active = state.selectedQuality === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  data-testid={`ik-quality-${q.id}`}
                  onClick={() => updateBattleWithUndo((cur) => selectCodeChivalricQuality(cur, q.id))}
                  className={`min-h-[44px] px-3 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D97706] border-[#FBBF24] text-white'
                      : 'bg-[var(--bg-elevated)] border-[var(--border-main)] text-[var(--text-secondary)] hover:border-[#FBBF24]'
                  }`}
                >
                  {q.nameZh} ({q.d6Range})
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
            {activeQuality ? (
              <>
                <b>{activeQuality.nameZh} ({activeQuality.nameEn})：</b>
                {activeQuality.effectZh}
              </>
            ) : (
              '還沒選美德，點上面看效果。'
            )}
          </p>
        </div>
      </div>

      {/* Command Phase Bondsman Reminder */}
      <div className="rounded-lg border border-[#3B82F6]/35 bg-[#2563EB]/10 px-2.5 py-1.5 text-[11px] text-[#DBEAFE] flex items-start gap-1.5">
        <Link2 className="w-3.5 h-3.5 text-[#60A5FA] shrink-0 mt-0.5" />
        <span>
          <b>指揮階段侍從誓約 (Bondsman)：</b>
          {isSpearhead
            ? `侍從先鋒矛陣強化！每名大騎士可一次連結 ${state.isHonoured ? '15"' : '12"'} 內至多 3 台友軍侍從騎士 (ARMIGER)！`
            : '每名具 Bondsman 能力的大騎士可連結 12" 內 1 台友軍侍從騎士 (ARMIGER) 至下回合指揮階段（每台侍從同時僅受 1 個 Bondsman）。'}
        </span>
      </div>
    </section>
  );
};
