import React, { useMemo } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  RefreshCw,
  Shield,
  Sparkles,
} from 'lucide-react';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  createInitialGateOfInfinityState,
  deployUnitFromGateOfInfinity,
  getGateOfInfinityLimit,
  getGatePickupEligibleUnits,
  pickupUnitViaGateOfInfinity,
  resetGateOfInfinityRoundCount,
} from './gate-of-infinity-engine.ts';

/**
 * Interactive 11th Edition Grey Knights "Gate of Infinity (無限之門)" ArmyRuleWidget for Battle HUD.
 * - Shows per-round pickup limit by Battle Size (1,000 pts = 2 / 2,000 pts = 3 / 3,000 pts = 4, +1 with Tome of Forbidden Ways).
 * - During opponent's turn / end of Fight phase (and available anytime for tabletop catch-up): 1-tap pickup of unengaged units into Strategic Reserves.
 * - During my turn Movement phase: prominent drop-in reminder for all units waiting in Gate Reserves with 1-tap deploy back to board.
 * - When Warpbane Task Force is active: displays concise Hallowed Ground (聖化之地) reminder strip.
 */
export const GateOfInfinityWidget: React.FC = () => {
  const { battle, roster, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();
  const factionConfig = useMemo(() => getFactionConfig('grey-knights'), []);
  const faction = factionConfig.baseline;

  if (!battle || battle.factionId !== 'grey-knights') return null;

  const gate = battle.gateOfInfinity ?? createInitialGateOfInfinityState();
  const currentRoundPicked =
    gate.lastPickupRound === battle.round ? gate.pickedUpCountThisRound : 0;
  const limitInfo = getGateOfInfinityLimit(roster?.battleSize, battle);

  const eligibleUnits = getGatePickupEligibleUnits(battle, faction);
  const inGateUnits = battle.liveUnits.filter(
    (lu) =>
      gate.inGateUnitIds.includes(lu.instanceId) &&
      lu.deploymentStatus === 'strategic-reserves'
  );

  const isPickupWindow = battle.activeTurn === 'opponent' && battle.phase === 'fight';
  const isDeployWindow = battle.activeTurn === 'mine' && battle.phase === 'movement';
  const hasWarpbane = battle.selectedDetachmentIds.includes('gk-warpbane-task-force');
  const hasAugurium = battle.selectedDetachmentIds.includes('gk-augurium-task-force');
  const limitReached = currentRoundPicked >= limitInfo.totalLimit;

  const handlePickup = (instanceId: string) => {
    const res = pickupUnitViaGateOfInfinity(battle, instanceId, faction, roster?.battleSize);
    if (!res.ok) {
      showToast(res.error ?? '無法透過無限之門收起該單位', 'warn');
      return;
    }
    updateBattleWithUndo((cur) => {
      const next = pickupUnitViaGateOfInfinity(cur, instanceId, faction, roster?.battleSize);
      return next.ok ? next.nextBattle : cur;
    });
    const u = battle.liveUnits.find((lu) => lu.instanceId === instanceId);
    triggerFactionFx({
      primitive: 'electric-surge',
      primary: '#38BDF8',
      secondary: '#A855F7',
      titleZh: `無限之門收起：${u?.nameZh ?? '單位'}`,
      subtitleEn: 'GATE OF INFINITY',
    });
    showToast(`🌀 「${u?.nameZh ?? '單位'}」已透過無限之門收起進戰略預備隊`, 'success');
  };

  const handleDeploy = (instanceId: string) => {
    const u = battle.liveUnits.find((lu) => lu.instanceId === instanceId);
    updateBattleWithUndo((cur) => {
      const next = deployUnitFromGateOfInfinity(cur, instanceId);
      return next.ok ? next.nextBattle : cur;
    });
    triggerFactionFx({
      primitive: 'electric-surge',
      primary: '#38BDF8',
      secondary: '#A855F7',
      titleZh: `無限之門傳送：${u?.nameZh ?? '單位'}`,
      subtitleEn: 'GATE OF INFINITY · DEPLOY',
    });
    showToast(`✨ 「${u?.nameZh ?? '單位'}」已由無限之門降落重返戰場！`, 'success');
  };

  const handleResetRound = () => {
    updateBattleWithUndo((cur) => resetGateOfInfinityRoundCount(cur));
    showToast('已重設本回合無限之門收起計數', 'info');
  };

  return (
    <section
      aria-label="灰騎士無限之門互動面板"
      className={`tac-card p-3.5 sm:p-4 space-y-3 border-2 transition ${
        isPickupWindow || (isDeployWindow && inGateUnits.length > 0)
          ? 'border-[#38BDF8] bg-[#38BDF8]/10 ring-2 ring-[#38BDF8]/30'
          : 'border-[#94A3B8]/45'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
              isPickupWindow || (isDeployWindow && inGateUnits.length > 0)
                ? 'bg-[#38BDF8] border-[#38BDF8] text-slate-950 shadow-sm'
                : 'bg-[#38BDF8]/15 border-[#38BDF8]/45 text-[#38BDF8]'
            }`}
          >
            <Sparkles className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#38BDF8] leading-tight">
                無限之門 (Gate of Infinity)
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-[#38BDF8]/15 border border-[#38BDF8]/45 text-[#38BDF8] font-mono-hud text-[11px] font-black">
                本輪已收起 {currentRoundPicked} / {limitInfo.totalLimit} 隊（{limitInfo.sizeLabelZh}）
              </span>
              {limitInfo.bonusFromTome > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/50 text-amber-400 font-mono-hud text-[10px] font-black">
                  禁忌法典 +1
                </span>
              )}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              對手近戰階段結束時，勾選未接戰單位收起進戰略預備隊；下個我方移動階段可空降進場（含第 1 回合）。
            </div>
          </div>
        </div>

        {currentRoundPicked > 0 && (
          <button
            type="button"
            onClick={handleResetRound}
            title="若為誤觸可重設本輪收起計數"
            className="px-2.5 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] hover:border-[#38BDF8] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer transition"
          >
            <RefreshCw className="w-3.5 h-3.5" /> 重設本輪計數
          </button>
        )}
      </div>

      {/* Deploy Reminder Banner when units are waiting in Gate Reserves */}
      {inGateUnits.length > 0 && (
        <div
          className={`rounded-xl border p-3 space-y-2 ${
            isDeployWindow
              ? 'border-emerald-400/60 bg-emerald-500/12'
              : 'border-[#38BDF8]/35 bg-[#38BDF8]/8'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black text-emerald-400 inline-flex items-center gap-1.5">
              <ArrowDownToLine className="w-4 h-4 shrink-0" />
              {isDeployWindow
                ? `✨ 移動階段進場提醒：${inGateUnits.length} 隊待由無限之門空降降落（距敵 >9"，聖化信標可 >6"）`
                : `待進場預備單位（${inGateUnits.length} 隊 · 下個我方移動階段降落）`}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {inGateUnits.map((lu) => (
              <button
                key={lu.instanceId}
                type="button"
                onClick={() => handleDeploy(lu.instanceId)}
                className="px-2.5 py-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 text-xs font-bold text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                {lu.nameZh} · 降落戰場
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Pickup Selector (Always expanded on Opponent Turn / Fight Phase, compact toggleable list otherwise) */}
      <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-black text-[var(--text-main)] inline-flex items-center gap-1.5">
            <ArrowUpFromLine className="w-3.5 h-3.5 text-[#38BDF8]" />
            {isPickupWindow
              ? '🔥 對手近戰結束收起時機：點選未接戰單位收入戰略預備隊'
              : '一鍵收起單位進戰略預備隊（正式時機：對手近戰階段結束）'}
          </span>
          <span className="font-mono-hud text-[11px] text-[var(--text-muted)]">
            場上可選 {eligibleUnits.length} 隊
          </span>
        </div>

        {eligibleUnits.length === 0 ? (
          <div className="text-[11px] text-[var(--text-muted)]">
            目前場上無未登車且具「無限之門」的在場單位。
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {eligibleUnits.map((lu) => (
              <button
                key={lu.instanceId}
                type="button"
                disabled={limitReached}
                onClick={() => handlePickup(lu.instanceId)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition ${
                  limitReached
                    ? 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)] opacity-50 cursor-not-allowed'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[#38BDF8] hover:bg-[#38BDF8]/15 text-[var(--text-main)] cursor-pointer'
                }`}
              >
                <ArrowUpFromLine className="w-3.5 h-3.5 text-[#38BDF8]" />
                {lu.nameZh}
                <span className="font-mono-hud text-[10px] text-[var(--text-muted)]">
                  ({lu.currentModels}/{lu.maxModels})
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Warpbane Hallowed Ground / Augurium Reminder Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-main)] text-[11px]">
        {hasWarpbane ? (
          <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
            <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            ✦ 聖化之地 (Hallowed Ground)：我方部署區／淨化者 6" 內／控半數中場或敵區據點 → 命中改「全重擲」（其餘重擲 1）
          </span>
        ) : hasAugurium ? (
          <span className="inline-flex items-center gap-1.5 font-bold text-[#38BDF8]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
            預兆特遣隊：R2+ 我方移動階段開始若上輪未收滿，可於得分後補收 1 隊立即重降！
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
            小提醒：無限之門收起的單位下個我方移動階段即可空降（第 1 回合亦不例外）。
          </span>
        )}
      </div>
    </section>
  );
};
