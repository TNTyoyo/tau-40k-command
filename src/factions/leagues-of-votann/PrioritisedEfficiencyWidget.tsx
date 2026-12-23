import React, { useState } from 'react';
import { Check, Coins, Minus, Plus, Shield, Swords, Zap } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import type { VotannStanceId } from '../../types/schema.ts';
import {
  VOTANN_FORTIFY_YP_THRESHOLD,
  VOTANN_STANCES,
  adjustYieldPoints,
  createInitialPrioritisedEfficiencyState,
  setVotannActiveStance,
  settleCommandPhaseYieldPoints,
} from './prioritised-efficiency-engine.ts';

/**
 * Interactive 11th Edition Leagues of Votann Battle HUD Widget:
 * - Prioritised Efficiency replaces 10E Judgement Tokens completely!
 * - Yield Points (YP) counter (+1/-1 + quick skill spend buttons -1/-2/-3 YP).
 * - Command Phase 4-condition YP quick settlement bar (DZ +1; R2+: 1+ non-DZ +1, 2+ non-DZ +1, More Objs +1).
 * - Auto-illuminating Dual Stance cards: 0–6 YP Hostile Acquisition vs 7+ YP Fortify Takeover.
 */
export const PrioritisedEfficiencyWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();
  const [chkDz, setChkDz] = useState(true);
  const [chkOut1, setChkOut1] = useState(false);
  const [chkOut2, setChkOut2] = useState(false);
  const [chkMore, setChkMore] = useState(false);

  if (!battle || battle.factionId !== 'leagues-of-votann') return null;

  const state = battle.prioritisedEfficiency ?? createInitialPrioritisedEfficiencyState();
  const isR2Plus = battle.round >= 2;
  const isNeedgaard = battle.selectedDetachmentIds.includes('lov-needgaard-oathband');
  const isMercenary = battle.selectedDetachmentIds.includes('lov-mercenary-oathband');
  const hasMemnyr = battle.liveUnits.some(
    (u) => u.unitId === 'lov-memnyr-strategist' && u.deploymentStatus !== 'destroyed'
  );

  const plannedGain =
    (chkDz ? 1 : 0) +
    (isR2Plus && chkOut1 ? 1 : 0) +
    (isR2Plus && chkOut2 ? 1 : 0) +
    (isR2Plus && chkMore ? 1 : 0);

  const handleSettle = () => {
    const reasons: string[] = [];
    if (chkDz) reasons.push('本陣控點');
    if (isR2Plus && chkOut1) reasons.push('場外 1+ 點');
    if (isR2Plus && chkOut2) reasons.push('場外 2+ 點');
    if (isR2Plus && chkMore) reasons.push('多於對手');
    const detail = reasons.length > 0 ? reasons.join('＋') : '無控點進帳';
    const prevYp = state.yieldPoints;
    updateBattleWithUndo((cur) => settleCommandPhaseYieldPoints(cur, plannedGain, detail));
    if (prevYp < VOTANN_FORTIFY_YP_THRESHOLD && prevYp + plannedGain >= VOTANN_FORTIFY_YP_THRESHOLD) {
      triggerFactionFx({
        primitive: 'tactical-sweep',
        primary: '#0EA5E9',
        secondary: '#F59E0B',
        titleZh: '效率姿態：鞏固接管 (7+ YP)',
        subtitleEn: 'FORTIFY TAKEOVER',
      });
    }
    showToast(`⛏️ 指揮結算 +${plannedGain} YP（${detail}）！`, 'success');
  };

  const handleManualStance = (target: VotannStanceId) => {
    if (state.activeStance === target) return;
    const cost = isMercenary ? 3 : 0;
    let errMsg = '';
    updateBattleWithUndo((cur) => {
      const res = setVotannActiveStance(cur, target, cost);
      if (!res.ok) {
        errMsg = res.reason ?? '無法切換姿態';
        return cur;
      }
      return res.nextBattle;
    });
    if (errMsg) {
      showToast(errMsg, 'error');
    } else {
      triggerFactionFx({
        primitive: 'tactical-sweep',
        primary: target === 'fortify-takeover' ? '#0EA5E9' : '#F59E0B',
        secondary: target === 'fortify-takeover' ? '#F59E0B' : '#0EA5E9',
        titleZh: `效率姿態：${VOTANN_STANCES[target].nameZh}`,
        subtitleEn: 'PRIORITISED EFFICIENCY',
      });
      showToast(`🛡️ 已切換全軍姿態：【${VOTANN_STANCES[target].nameZh}】！`, 'success');
    }
  };

  const activeDef = VOTANN_STANCES[state.activeStance];

  return (
    <section
      aria-label="沃坦聯盟效率優先互動面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#D97706] bg-gradient-to-br from-[#D97706]/16 via-transparent to-[#0D9488]/12 ring-2 ring-[#D97706]/20"
    >
      {/* Header + YP Pool Counter */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#D97706] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Coins className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#FCD34D] leading-tight">
                效率優先 (Prioritised Efficiency · YP 與雙姿態)
              </h3>
              <span
                data-testid="lov-active-stance-badge"
                className={`px-2 py-0.5 rounded-full text-[11px] font-black border ${
                  state.activeStance === 'fortify-takeover'
                    ? 'bg-[#0D9488]/25 border-[#14B8A6]/70 text-[#99F6E4]'
                    : 'bg-[#D97706]/25 border-[#F59E0B]/70 text-[#FEF3C7]'
                }`}
              >
                目前生效：{activeDef.nameZh} ({state.yieldPoints} YP)
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              11 版已取代審判標記！0–6 YP 亮燈<b>「敵意收購」</b>、達 <b>{VOTANN_FORTIFY_YP_THRESHOLD}+ YP</b> 自動亮燈<b>「鞏固接管」</b>（點擊卡片亦可手動切換／鎖定）。
            </p>
          </div>
        </div>

        {/* Manual +/- YP Stepper */}
        <div className="flex items-center gap-1.5 rounded-xl border border-[#D97706]/60 bg-[#D97706]/14 px-2.5 py-1.5 shrink-0">
          <span className="text-[11px] font-black text-[#FDE68A]">產出點 YP</span>
          <button
            type="button"
            data-testid="lov-yp-minus"
            onClick={() => updateBattleWithUndo((cur) => adjustYieldPoints(cur, -1, '技能／計謀消耗'))}
            disabled={state.yieldPoints <= 0}
            aria-label="消耗 1 點 YP"
            className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center text-xs disabled:opacity-40 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span
            data-testid="lov-yp-count"
            className="min-w-[1.5rem] text-center font-mono-hud text-sm font-black text-[#FEF08A]"
          >
            {state.yieldPoints}
          </span>
          <button
            type="button"
            data-testid="lov-yp-plus"
            onClick={() => {
              const prev = state.yieldPoints;
              updateBattleWithUndo((cur) => adjustYieldPoints(cur, 1, '控點／殺敵獲得'));
              if (prev < VOTANN_FORTIFY_YP_THRESHOLD && prev + 1 >= VOTANN_FORTIFY_YP_THRESHOLD) {
                triggerFactionFx({
                  primitive: 'tactical-sweep',
                  primary: '#0EA5E9',
                  secondary: '#F59E0B',
                  titleZh: '效率姿態：鞏固接管 (7+ YP)',
                  subtitleEn: 'FORTIFY TAKEOVER',
                });
              }
            }}
            aria-label="獲得 1 點 YP"
            className="w-6 h-6 rounded-md bg-[#D97706] hover:bg-[#B45309] text-white flex items-center justify-center text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick YP Gain / Spend Pills + Faction Reminders */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <button
          type="button"
          data-testid="lov-yp-spend-1"
          disabled={state.yieldPoints < 1}
          onClick={() => updateBattleWithUndo((cur) => adjustYieldPoints(cur, -1, '技能花費 1 YP'))}
          className="px-2 py-1 rounded-lg border border-[#D97706]/50 bg-[var(--bg-surface)] hover:bg-[#D97706]/15 font-bold disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
        >
          <Zap className="w-3 h-3 text-[#F59E0B]" /> 花 1 YP
        </button>
        <button
          type="button"
          data-testid="lov-yp-spend-2"
          disabled={state.yieldPoints < 2}
          onClick={() => updateBattleWithUndo((cur) => adjustYieldPoints(cur, -2, '計謀花費 2 YP'))}
          className="px-2 py-1 rounded-lg border border-[#D97706]/50 bg-[var(--bg-surface)] hover:bg-[#D97706]/15 font-bold disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
        >
          <Zap className="w-3 h-3 text-[#F59E0B]" /> 花 2 YP
        </button>
        <button
          type="button"
          data-testid="lov-yp-spend-3"
          disabled={state.yieldPoints < 3}
          onClick={() => updateBattleWithUndo((cur) => adjustYieldPoints(cur, -3, '強化計謀花費 3 YP'))}
          className="px-2 py-1 rounded-lg border border-[#D97706]/50 bg-[var(--bg-surface)] hover:bg-[#D97706]/15 font-bold disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
        >
          <Zap className="w-3 h-3 text-[#F59E0B]" /> 花 3 YP
        </button>
        {isNeedgaard && (
          <span className="px-2 py-0.5 rounded-lg bg-[#D97706]/18 border border-[#D97706]/45 text-[#FDE68A] font-bold">
            ✦ 需求守衛誓約團：每殲滅 1 隊敵軍立刻 +1 YP！
          </span>
        )}
        {hasMemnyr && (
          <span className="px-2 py-0.5 rounded-lg bg-[#0D9488]/18 border border-[#14B8A6]/45 text-[#99F6E4] font-bold">
            ✦ 記憶智者在場：指揮末控點可額外 ±1 YP 精準控姿態！
          </span>
        )}
      </div>

      {/* Command Phase Quick Settlement Bar */}
      <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)]/80 p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-black text-[#FCD34D]">雙方指揮末結算：</span>
          <label className="inline-flex items-center gap-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={chkDz}
              onChange={(e) => setChkDz(e.target.checked)}
              className="accent-[#D97706]"
            />
            <span>本陣控點 (+1)</span>
          </label>
          <label
            className={`inline-flex items-center gap-1 select-none ${
              isR2Plus ? 'cursor-pointer' : 'opacity-45 cursor-not-allowed'
            }`}
          >
            <input
              type="checkbox"
              disabled={!isR2Plus}
              checked={isR2Plus && chkOut1}
              onChange={(e) => setChkOut1(e.target.checked)}
              className="accent-[#D97706]"
            />
            <span>R2+ 場外 1 點 (+1)</span>
          </label>
          <label
            className={`inline-flex items-center gap-1 select-none ${
              isR2Plus ? 'cursor-pointer' : 'opacity-45 cursor-not-allowed'
            }`}
          >
            <input
              type="checkbox"
              disabled={!isR2Plus}
              checked={isR2Plus && chkOut2}
              onChange={(e) => setChkOut2(e.target.checked)}
              className="accent-[#D97706]"
            />
            <span>場外 2+ 點 (+1)</span>
          </label>
          <label
            className={`inline-flex items-center gap-1 select-none ${
              isR2Plus ? 'cursor-pointer' : 'opacity-45 cursor-not-allowed'
            }`}
          >
            <input
              type="checkbox"
              disabled={!isR2Plus}
              checked={isR2Plus && chkMore}
              onChange={(e) => setChkMore(e.target.checked)}
              className="accent-[#D97706]"
            />
            <span>多於對手 (+1)</span>
          </label>
        </div>
        <button
          type="button"
          data-testid="lov-settle-yp-btn"
          onClick={handleSettle}
          className="px-2.5 py-1 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white font-black cursor-pointer shrink-0"
        >
          結算 +{plannedGain} YP
        </button>
      </div>

      {/* Dual Stance Auto-Illuminating Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {(['hostile-acquisition', 'fortify-takeover'] as VotannStanceId[]).map((sid) => {
          const def = VOTANN_STANCES[sid];
          const isActive = state.activeStance === sid;
          const isFortify = sid === 'fortify-takeover';
          return (
            <button
              key={sid}
              type="button"
              data-testid={`lov-stance-card-${sid}`}
              data-active={isActive ? 'true' : 'false'}
              onClick={() => handleManualStance(sid)}
              className={`text-left rounded-xl p-3 border-2 transition-all cursor-pointer ${
                isActive
                  ? isFortify
                    ? 'border-[#14B8A6] bg-[#0D9488]/20 ring-2 ring-[#14B8A6]/30 shadow-sm'
                    : 'border-[#F59E0B] bg-[#D97706]/20 ring-2 ring-[#F59E0B]/30 shadow-sm'
                  : 'border-[var(--border-main)] bg-[var(--bg-surface)]/70 opacity-75 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {isFortify ? (
                    <Shield className="w-4 h-4 text-[#5EEAD4] shrink-0" />
                  ) : (
                    <Swords className="w-4 h-4 text-[#FCD34D] shrink-0" />
                  )}
                  <span className="text-xs sm:text-sm font-black text-[var(--text-primary)]">
                    {def.ypRangeZh}｜{def.nameZh}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)] font-semibold hidden sm:inline">
                    {def.nameEn}
                  </span>
                </div>
                {isActive ? (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black inline-flex items-center gap-0.5 shrink-0 ${
                      isFortify
                        ? 'bg-[#0D9488] text-white'
                        : 'bg-[#D97706] text-white'
                    }`}
                  >
                    <Check className="w-3 h-3" /> 生效中
                  </span>
                ) : (
                  <span className="text-[10px] text-[var(--text-muted)] font-bold shrink-0">
                    {isMercenary ? '花 3 YP 切換' : '待機'}
                  </span>
                )}
              </div>
              <ul className="mt-1.5 space-y-1 text-[11px] text-[var(--text-secondary)]">
                {def.effectsZh.map((eff) => (
                  <li key={eff} className="leading-snug">
                    • {eff}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
    </section>
  );
};
