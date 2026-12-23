import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Crown,
  Flame,
  Minus,
  Plus,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  COTERIE_PACT_TIERS,
  addTargetedEnemyThisPhase,
  adjustCoterieDestroyed,
  adjustCoteriePactPoints,
  createInitialThrillSeekersState,
  removeTargetedEnemyThisPhase,
  setCoteriePledge,
  settleCoterieRound,
} from './thrill-seekers-engine.ts';

/**
 * Interactive 11th Edition Emperor's Children Battle HUD Widget:
 * - Always displays Thrill Seekers core ability (Advance/Fall Back -> Shoot & Charge)
 *   + the 2 novice-critical restrictions + phase-scoped target lock guard.
 * - When Coterie of the Conceited is active, also renders the Pledge & Pact Points counter
 *   with auto-illuminating 1+ / 3+ / 5+ / 7+ cumulative buff tiers!
 */
export const ThrillSeekersWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();
  const [targetInput, setTargetInput] = useState('');

  if (!battle || battle.factionId !== 'emperors-children') return null;

  const state = battle.thrillSeekers ?? createInitialThrillSeekersState();
  const isCoterie = battle.selectedDetachmentIds.includes('ec-coterie-of-the-conceited');
  const isCarnival = battle.selectedDetachmentIds.includes('ec-carnival-of-excess');

  const handleAddTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const label = targetInput.trim();
    if (!label) return;
    updateBattleWithUndo((cur) => addTargetedEnemyThisPhase(cur, label));
    setTargetInput('');
    triggerFactionFx({
      primitive: 'electric-surge',
      primary: '#D946EF',
      secondary: '#F59E0B',
      titleZh: `快感追尋鎖定：${label}`,
      subtitleEn: 'THRILL SEEKERS',
    });
  };

  const handleQuickMark = () => {
    const idx = state.targetedEnemiesThisPhase.length + 1;
    updateBattleWithUndo((cur) => addTargetedEnemyThisPhase(cur, `敵軍目標 #${idx}`));
    triggerFactionFx({
      primitive: 'electric-surge',
      primary: '#D946EF',
      secondary: '#F59E0B',
      titleZh: `快感追尋鎖定 #${idx}`,
      subtitleEn: 'THRILL SEEKERS',
    });
  };

  const handleSettleCoterie = () => {
    let met = false;
    let gained = 0;
    const pledgeSnap = state.coteriePledge;
    updateBattleWithUndo((cur) => {
      const res = settleCoterieRound(cur);
      met = res.met;
      gained = res.gained;
      return res.nextBattle;
    });
    if (pledgeSnap <= 0) {
      showToast('本輪尚未設定誓約數（請先按 ＋ 設定本輪立誓殲滅數）！', 'info');
    } else if (met) {
      triggerFactionFx({
        primitive: 'electric-surge',
        primary: '#D946EF',
        secondary: '#F59E0B',
        titleZh: `色孽誓約達成 +${gained}`,
        subtitleEn: 'COTERIE · PACT POINTS',
      });
      showToast(`💜 誓約達成！獲得 +${gained} 契約點數 (Pact Points)！`, 'success');
    } else {
      triggerFactionFx({
        primitive: 'electric-surge',
        primary: '#DC2626',
        secondary: '#D946EF',
        variant: 'backlash',
        titleZh: '誓約未達標！D3 致命傷',
        subtitleEn: 'SLAANESH DISPLEASED',
      });
      showToast('💀 誓約未達標！戰帥承受 D3 致命傷（記得於下方活卡扣血）！', 'error');
    }
  };

  return (
    <section
      aria-label="帝皇之子快感追尋者互動面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#C026D3] bg-gradient-to-br from-[#C026D3]/16 via-transparent to-[#F59E0B]/12 ring-2 ring-[#C026D3]/20"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#C026D3] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Flame className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#F0ABFC] leading-tight">
                快感追尋者 (Thrill Seekers · 突進／撤退照樣射衝！)
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-[#C026D3]/25 border border-[#E879F9]/65 text-[#FAE8FF] text-[11px] font-black">
                Advance / Fall Back → Shoot &amp; Charge
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              帝皇之子全軍單位於<b>突進 (Advance)</b> 或 <b>撤退 (Fall Back)</b> 當回合皆可射擊與宣告衝鋒，但發動時必須嚴守下方 2 條目標紅線：
            </p>
          </div>
        </div>
      </div>

      {/* Two Critical Thrill Seekers Restrictions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-xl border border-rose-500/45 bg-rose-500/10 p-2.5 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-black text-rose-200">限制 ①：禁止回打原接戰敵軍</div>
            <p className="text-[var(--text-secondary)] mt-0.5 leading-snug">
              不可指定<b>本回合開始時</b>已與該單位處於接戰範圍內的敵方單位（撤退必須換打別隊！）。
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-2.5 flex items-start gap-2">
          <Target className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <div>
            <div className="font-black text-amber-200">限制 ②：禁止集火已被他隊鎖定敵軍</div>
            <p className="text-[var(--text-secondary)] mt-0.5 leading-snug">
              不可指定<b>本階段已被其他友軍攻擊或衝鋒</b>過的敵方單位（突進／撤退的單位請先打或分頭單挑！）。
            </p>
          </div>
        </div>
      </div>

      {/* Phase Target-Lock Quick Guard */}
      <div className="rounded-xl border border-[#C026D3]/40 bg-[var(--bg-surface)]/80 p-2.5 space-y-2 text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-black text-[#F0ABFC]">
            🎯 本階段已被他隊攻擊／衝鋒的敵軍（換階段自動清空，突進／撤退單位不可選這些目標）：
          </span>
          <button
            type="button"
            data-testid="ec-quick-lock-target"
            onClick={handleQuickMark}
            className="px-2 py-0.5 rounded-md bg-[#C026D3]/25 hover:bg-[#C026D3]/40 border border-[#E879F9]/50 text-[#FAE8FF] font-bold cursor-pointer"
          >
            ＋快速標記目標
          </button>
        </div>

        <form onSubmit={handleAddTarget} className="flex items-center gap-1.5">
          <input
            type="text"
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            placeholder="輸入敵方單位名稱防誤射／誤衝（如 終結者、蘭德車）..."
            className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-main)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#E879F9]"
          />
          <button
            type="submit"
            className="px-2.5 py-1 rounded-lg bg-[#C026D3] hover:bg-[#A21CAF] text-white font-bold text-xs cursor-pointer shrink-0"
          >
            鎖定記錄
          </button>
        </form>

        {state.targetedEnemiesThisPhase.length > 0 && (
          <div className="flex flex-wrap gap-1.5" data-testid="ec-locked-targets-list">
            {state.targetedEnemiesThisPhase.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-100 font-bold"
              >
                ⛔ {t}
                <button
                  type="button"
                  onClick={() => updateBattleWithUndo((cur) => removeTargetedEnemyThisPhase(cur, t))}
                  aria-label={`移除 ${t}`}
                  className="hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Contextual Coterie of the Conceited Pledge & Pact Points Counter */}
      {isCoterie && (
        <div
          data-testid="ec-coterie-panel"
          className="rounded-xl border-2 border-[#F59E0B]/65 bg-gradient-to-br from-[#F59E0B]/15 via-transparent to-[#C026D3]/15 p-3 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-[#FCD34D]" />
              <span className="text-xs sm:text-sm font-black text-[#FDE68A]">
                傲慢秘會：色孽誓約 (Pledge) ＋ 契約點數 (Pact Points)
              </span>
            </div>
            <span
              data-testid="ec-pact-points-badge"
              className="px-2.5 py-0.5 rounded-full bg-[#F59E0B]/25 border border-[#F59E0B]/70 text-[#FEF3C7] font-mono-hud text-xs font-black"
            >
              累計契約點：{state.coteriePactPoints} 點
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {/* Pledge Stepper */}
            <div className="flex items-center gap-1.5 rounded-lg border border-[#C026D3]/55 bg-[#C026D3]/15 px-2 py-1">
              <span className="font-bold text-[#F5D0FE]">本輪立誓</span>
              <button
                type="button"
                data-testid="ec-pledge-minus"
                onClick={() => updateBattleWithUndo((cur) => setCoteriePledge(cur, -1))}
                disabled={state.coteriePledge <= 0}
                className="w-5 h-5 rounded bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span data-testid="ec-pledge-count" className="min-w-[1.25rem] text-center font-mono-hud font-black text-white">
                {state.coteriePledge}
              </span>
              <button
                type="button"
                data-testid="ec-pledge-plus"
                onClick={() => updateBattleWithUndo((cur) => setCoteriePledge(cur, 1))}
                className="w-5 h-5 rounded bg-[#C026D3] text-white flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            {/* Destroyed This Round Stepper */}
            <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/12 px-2 py-1">
              <span className="font-bold text-emerald-200">本輪已殲滅</span>
              <button
                type="button"
                data-testid="ec-destroyed-minus"
                onClick={() => updateBattleWithUndo((cur) => adjustCoterieDestroyed(cur, -1))}
                disabled={state.coterieDestroyedThisRound <= 0}
                className="w-5 h-5 rounded bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span data-testid="ec-destroyed-count" className="min-w-[1.25rem] text-center font-mono-hud font-black text-white">
                {state.coterieDestroyedThisRound}
              </span>
              <button
                type="button"
                data-testid="ec-destroyed-plus"
                onClick={() => updateBattleWithUndo((cur) => adjustCoterieDestroyed(cur, 1))}
                className="w-5 h-5 rounded bg-emerald-600 text-white flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            {/* Direct Pact Points Adjustment */}
            <div className="flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/55 bg-[#F59E0B]/12 px-2 py-1">
              <span className="font-bold text-[#FDE68A]">契約點微調</span>
              <button
                type="button"
                data-testid="ec-pact-minus"
                onClick={() => updateBattleWithUndo((cur) => adjustCoteriePactPoints(cur, -1))}
                disabled={state.coteriePactPoints <= 0}
                className="w-5 h-5 rounded bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span data-testid="ec-pact-count" className="min-w-[1.25rem] text-center font-mono-hud font-black text-[#FEF08A]">
                {state.coteriePactPoints}
              </span>
              <button
                type="button"
                data-testid="ec-pact-plus"
                onClick={() => updateBattleWithUndo((cur) => adjustCoteriePactPoints(cur, 1))}
                className="w-5 h-5 rounded bg-[#D97706] text-white flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            <button
              type="button"
              data-testid="ec-settle-coterie-btn"
              onClick={handleSettleCoterie}
              className="ml-auto px-2.5 py-1 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-slate-950 font-black cursor-pointer"
            >
              結算本輪誓約
            </button>
          </div>

          {/* 4 Cumulative Pact Point Tiers */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
            {COTERIE_PACT_TIERS.map((tier) => {
              const unlocked = state.coteriePactPoints >= tier.threshold;
              return (
                <div
                  key={tier.threshold}
                  data-testid={`ec-pact-tier-${tier.threshold}`}
                  data-unlocked={unlocked ? 'true' : 'false'}
                  className={`rounded-lg px-2 py-1.5 border text-[10px] transition-all ${
                    unlocked
                      ? 'border-[#F59E0B] bg-[#F59E0B]/20 text-[#FEF3C7] shadow-sm'
                      : 'border-[var(--border-main)] bg-[var(--bg-surface)]/60 text-[var(--text-muted)] opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between font-black">
                    <span>{tier.labelZh}</span>
                    {unlocked && <Check className="w-3 h-3 text-[#FCD34D]" />}
                  </div>
                  <div className="mt-0.5 leading-snug">{tier.effectZh}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isCarnival && (
        <div className="text-[11px] font-bold text-[#F5D0FE] bg-[#C026D3]/15 border border-[#C026D3]/45 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#E879F9] shrink-0" />
          極樂狂歡節賦能：帝皇之子與色孽惡魔互距 6&quot; 內時，雙方全武器獲 [連擊 1]（原已有連擊 1 者升為 5+ 暴擊）！
        </div>
      )}
    </section>
  );
};
