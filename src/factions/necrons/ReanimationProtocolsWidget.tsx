import React from 'react';
import { CheckCircle2, Dices, HeartPulse, Sparkles } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  applyReanimationHealing,
  getDamagedBoardUnits,
  getUnitTotalCurrentWounds,
} from './reanimation-engine.ts';

/**
 * Interactive 11th Edition Necrons Battle HUD Widget (Command Phase · My Turn):
 * - Displays the official 11E Reanimation Protocols timing & rule reminder (end of Command phase,
 *   after Battle-shock tests; D3 wounds / resurrect models; Warriors re-roll).
 * - Automatically lists all currently damaged on-board units with 1-click `+1`, `+2`, `+3`,
 *   and `🎲 擲 D3 復生` buttons that heal wounds / resurrect models directly on Live Units and log events.
 */
export const ReanimationProtocolsWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, activeFx, triggerFactionFx } = useAppStore();

  if (!battle || battle.factionId !== 'necrons') return null;

  const damagedUnits = getDamagedBoardUnits(battle);
  const hasReanimator = battle.liveUnits.some(
    (u) => u.unitId === 'nec-canoptek-reanimator' && u.deploymentStatus === 'board'
  );
  const hasGhostArk = battle.liveUnits.some(
    (u) => u.unitId === 'nec-ghost-ark' && u.deploymentStatus === 'board'
  );
  const isAwakened = battle.selectedDetachmentIds.includes('nec-awakened-dynasty');

  const handleHeal = (instanceId: string, amount: number, isRolledD3 = false) => {
    const preview = applyReanimationHealing(battle, instanceId, amount, isRolledD3);
    if (!preview.ok) {
      showToast(preview.error ?? '無法執行復生協議', 'warn');
      return;
    }
    updateBattleWithUndo((cur) => {
      const next = applyReanimationHealing(cur, instanceId, amount, isRolledD3);
      return next.ok ? next.nextBattle : cur;
    });
    triggerFactionFx({
      primitive: 'gauss-scan',
      primary: '#10B981',
      secondary: '#6EE7B7',
      titleZh: `復生協議：${preview.unitNameZh} +${preview.healedWounds}W`,
      subtitleEn: 'REANIMATION PROTOCOLS',
      targetUnitInstanceId: instanceId,
    });
    const resMsg =
      preview.resurrectedModels > 0 ? `，復活 ${preview.resurrectedModels} 名模型！` : '！';
    showToast(
      `⚡ ${preview.unitNameZh} ${isRolledD3 ? `D3 擲出 ${amount}` : `回復 +${amount}`}：恢復 ${preview.healedWounds}W${resMsg}`,
      'success'
    );
  };

  const handleRollD3 = (instanceId: string) => {
    const rolled = Math.floor(Math.random() * 3) + 1;
    handleHeal(instanceId, rolled, true);
  };

  return (
    <section
      aria-label="太空死靈復生協議互動面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#10B981] bg-gradient-to-br from-[#10B981]/14 via-transparent to-[#059669]/8 ring-2 ring-[#10B981]/20"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#10B981] text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
            <HeartPulse className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#34D399] leading-tight">
                復生協議 (Reanimation Protocols)
              </h3>
              <span
                data-testid="nec-reanim-count"
                className="px-2 py-0.5 rounded-full bg-[#10B981]/20 border border-[#10B981]/50 text-[#A7F3D0] font-mono-hud text-[11px] font-black"
              >
                {damagedUnits.length > 0 ? `待復生 ${damagedUnits.length} 隊` : '全員滿血'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              <b>時機：我方指揮階段結束時（戰鬥震懾後）</b>：場上每支受損單位自動回復 <b>D3</b> 血量（先補滿殘血模型，溢出血量直接復活陣亡模型；死靈戰士可重擲復生骰！）。
            </p>
          </div>
        </div>
      </div>

      {/* Aura / Synergy Reminders */}
      {(hasReanimator || hasGhostArk || isAwakened) && (
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {hasReanimator && (
            <span className="px-2 py-0.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 text-[#A7F3D0] font-bold">
              ✦ 冥工復生獸在場：3&quot; 內復生額外 +D3！
            </span>
          )}
          {hasGhostArk && (
            <span className="px-2 py-0.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 text-[#A7F3D0] font-bold">
              ✦ 幽魂方舟在場：死靈戰士挨打後免費立即觸發復生
            </span>
          )}
          {isAwakened && (
            <span className="px-2 py-0.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 text-[#A7F3D0] font-bold">
              ✦ 覺醒王朝：1 CP「不死軍團協議」可於敵方射擊/近戰後立刻復生！
            </span>
          )}
        </div>
      )}

      {/* Damaged Units Quick-Heal List */}
      {damagedUnits.length === 0 ? (
        <div
          data-testid="nec-reanim-empty"
          className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-3 flex items-center gap-2 text-xs text-[var(--text-muted)]"
        >
          <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" />
          <span>
            目前場上所有太空死靈單位皆處於滿員滿血狀態！當下方部隊活卡扣血或減員後，將自動出現於此處供一鍵復生。
          </span>
        </div>
      ) : (
        <div className="space-y-2" data-testid="nec-reanim-list">
          {damagedUnits.map((u) => {
            const curW = getUnitTotalCurrentWounds(u);
            const missingW = u.totalMaxWounds - curW;
            const isWarriors = u.unitId === 'nec-necron-warriors';
            const isScanning =
              activeFx?.primitive === 'gauss-scan' &&
              activeFx.targetUnitInstanceId === u.instanceId;
            return (
              <div
                key={u.instanceId}
                data-testid={`nec-reanim-unit-${u.instanceId}`}
                className={`rounded-xl border border-[#10B981]/45 bg-[var(--bg-surface)] p-2.5 flex flex-wrap items-center justify-between gap-2 ${
                  isScanning ? 'fx-unit-gauss-scan' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-black text-[var(--text-main)] truncate">
                      {u.nameZh}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-300 font-mono-hud text-[10px] font-bold">
                      {u.currentModels}/{u.maxModels} 模型 · 缺 {missingW}W
                    </span>
                    {isWarriors && (
                      <span className="px-1.5 py-0.5 rounded bg-[#10B981]/20 text-[#6EE7B7] text-[10px] font-bold inline-flex items-center gap-0.5">
                        <Sparkles className="w-3 h-3" /> 可重擲復生骰
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] font-mono-hud mt-0.5">
                    總血量 {curW} / {u.totalMaxWounds}W
                    {u.woundsPerModel > 1
                      ? `（當前傷員 ${u.currentModelWounds}/${u.woundsPerModel}W）`
                      : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {[1, 2, 3].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => handleHeal(u.instanceId, amt, false)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#10B981]/50 bg-[#10B981]/12 hover:bg-[#10B981] hover:text-slate-950 text-[#6EE7B7] font-mono-hud text-xs font-black cursor-pointer transition"
                    >
                      +{amt}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleRollD3(u.instanceId)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-slate-950 text-xs font-black inline-flex items-center gap-1 cursor-pointer shadow-sm transition"
                  >
                    <Dices className="w-3.5 h-3.5" /> 擲 D3 復生
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
