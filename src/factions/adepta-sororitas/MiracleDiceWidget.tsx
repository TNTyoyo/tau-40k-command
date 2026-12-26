import React from 'react';
import { Dices, Flame, Sparkles } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  addMiracleDie,
  createInitialMiracleDiceState,
  rollAndAddMiracleDie,
  spendMiracleDie,
} from './miracle-dice-engine.ts';

const DIE_VALUES: (1 | 2 | 3 | 4 | 5 | 6)[] = [1, 2, 3, 4, 5, 6];

/**
 * Interactive 11th Edition Adepta Sororitas Battle HUD Widget:
 * - Always-on Miracle Dice Pool card at the top of the Battle HUD across all phases.
 * - Reminds gain timing (start of each turn +1, each destroyed Sisters unit +1) and 1 Act of Faith
 *   per unit per phase (2 in Army of Faith).
 * - Provides 1-click "🎲 擲 1D6 入池", manual 1–6 add buttons, and clickable pool dice that
 *   immediately consume the die and log to Battle Events (with Undo support).
 */
export const MiracleDiceWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();

  if (!battle || battle.factionId !== 'adepta-sororitas') return null;

  const md = battle.miracleDice ?? createInitialMiracleDiceState();
  const isArmyOfFaith = battle.selectedDetachmentIds.includes('as-army-of-faith');
  const hasTriumph = battle.liveUnits.some(
    (u) => u.unitId === 'as-triumph-of-st-katherine' && u.deploymentStatus === 'board'
  );
  const hasDialogus = battle.liveUnits.some(
    (u) => u.unitId === 'as-dialogus' && u.deploymentStatus === 'board'
  );

  const handleRollAdd = () => {
    const rolled = (Math.floor(Math.random() * 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
    updateBattleWithUndo((cur) => rollAndAddMiracleDie(cur, rolled).nextBattle);
    showToast(`🎲 奇蹟骰入池：擲出【${rolled}】點！`, 'success');
  };

  const handleManualAdd = (val: 1 | 2 | 3 | 4 | 5 | 6) => {
    updateBattleWithUndo((cur) => addMiracleDie(cur, val, '手動加入'));
    showToast(`✨ 已手動加入奇蹟骰【${val}】點！`, 'info');
  };

  const handleSpend = (dieId: string, value: number) => {
    updateBattleWithUndo((cur) => {
      const res = spendMiracleDie(cur, dieId);
      return res.ok ? res.nextBattle : cur;
    });
    triggerFactionFx({
      primitive: 'gold-flare',
      primary: '#F59E0B',
      secondary: '#E11D48',
      titleZh: `信仰奇蹟 [${value}]`,
      subtitleEn: 'ACT OF FAITH · MIRACLE DIE',
    });
    showToast(`🔥 已消耗奇蹟骰【${value}】發動信仰奇蹟！`, 'success');
  };

  return (
    <section
      aria-label="戰鬥修女信仰奇蹟骰池面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#E11D48] bg-gradient-to-br from-[#E11D48]/14 via-transparent to-[#F59E0B]/10 ring-2 ring-[#E11D48]/20"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#E11D48] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Flame className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#FDA4AF] leading-tight">
                信仰奇蹟 (Acts of Faith · 奇蹟骰池)
              </h3>
              <span
                data-testid="as-miracle-count"
                className="px-2 py-0.5 rounded-full bg-[#E11D48]/22 border border-[#E11D48]/55 text-[#FFE4E6] font-mono-hud text-[11px] font-black"
              >
                池中 {md.pool.length} 顆 · 已用 {md.totalSpent}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              <b>獲取時機：每回合開始 +1 顆、每次修女單位被殲滅 +1 顆</b>；每單位每階段限用{' '}
              <b>{isArmyOfFaith ? '2 次（信仰軍團）' : '1 次'}</b>{' '}
              替換擲骰（命中／致傷／傷害／豁免／突進／衝鋒單顆／戰鬥震懾單顆）。
            </p>
          </div>
        </div>
      </div>

      {/* Add Miracle Die Controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          data-testid="as-roll-miracle-btn"
          onClick={handleRollAdd}
          className="px-3 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition"
        >
          <Dices className="w-3.5 h-3.5" /> 擲 1D6 入池
        </button>

        <span className="text-[11px] text-[var(--text-muted)] mx-1">或手動加點：</span>

        <div className="flex flex-wrap items-center gap-1">
          {DIE_VALUES.map((val) => (
            <button
              key={val}
              type="button"
              data-testid={`as-add-die-${val}`}
              onClick={() => handleManualAdd(val)}
              className={`w-8 h-8 rounded-lg border font-mono-hud text-xs font-black cursor-pointer transition ${
                val >= 5
                  ? 'border-[#F59E0B]/60 bg-[#F59E0B]/15 text-[#FDE68A] hover:bg-[#F59E0B] hover:text-slate-950'
                  : 'border-[#E11D48]/45 bg-[#E11D48]/12 text-[#FDA4AF] hover:bg-[#E11D48] hover:text-white'
              }`}
              aria-label={`手動新增 ${val} 點奇蹟骰`}
            >
              +{val}
            </button>
          ))}
        </div>
      </div>

      {/* Miracle Dice Pool Chips (Click any die to spend!) */}
      <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span className="font-bold text-[var(--text-main)] inline-flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
            當前奇蹟骰池（點擊任一骰子立即「消耗使用」並寫入事件流）：
          </span>
        </div>

        {md.pool.length === 0 ? (
          <div data-testid="as-miracle-empty" className="text-xs text-[var(--text-muted)] py-1">
            目前奇蹟骰池為空，點上方「🎲 擲 1D6 入池」或「+1～+6」加入本回合獲得的奇蹟骰。
          </div>
        ) : (
          <div className="flex flex-wrap gap-2" data-testid="as-miracle-pool">
            {md.pool.map((die) => {
              const isHigh = die.value >= 5;
              return (
                <button
                  key={die.id}
                  type="button"
                  data-testid={`as-die-chip-${die.value}`}
                  onClick={() => handleSpend(die.id, die.value)}
                  title={`點擊消耗此 ${die.value} 點奇蹟骰（R${die.addedRound} 獲得）`}
                  className={`group relative w-11 h-11 rounded-xl border-2 font-mono-hud text-base font-black flex flex-col items-center justify-center cursor-pointer transition hover:scale-105 ${
                    isHigh
                      ? 'border-[#F59E0B] bg-gradient-to-b from-[#F59E0B]/30 to-[#E11D48]/25 text-[#FEF08A] shadow-sm'
                      : 'border-[#E11D48]/70 bg-[#E11D48]/18 text-[#FFE4E6]'
                  }`}
                >
                  <span>{die.value}</span>
                  <span className="text-[11px] font-normal opacity-80 leading-none">點擊消耗</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Contextual Synergy Reminders */}
      {(hasTriumph || hasDialogus) && (
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {hasTriumph && (
            <span className="px-2 py-0.5 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/45 text-[#FDE68A] font-bold">
              ✦ 聖凱瑟琳凱旋儀仗在場：我方回合開始獲得的奇蹟骰固定為 6 點！
            </span>
          )}
          {hasDialogus && (
            <span className="px-2 py-0.5 rounded-lg bg-[#E11D48]/15 border border-[#E11D48]/45 text-[#FDA4AF] font-bold">
              ✦ 傳道修女在場：帶隊單位消耗任一點數奇蹟骰直接變成 6 點！
            </span>
          )}
        </div>
      )}
    </section>
  );
};
