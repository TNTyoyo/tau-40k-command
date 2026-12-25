import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, ChevronUp, Megaphone, X } from 'lucide-react';
import { isLedUnitAlive } from '../../core/formation-engine.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { GuardOrderId } from '../../types/schema.ts';
import {
  clearGuardOrderForUnit,
  createInitialVoiceOfCommandState,
  GUARD_ORDERS,
  GUARD_ORDER_BY_ID,
  issueGuardOrder,
} from './voice-of-command-engine.ts';

/**
 * Interactive 11th Edition Astra Militarum Battle HUD Widget:
 * - Full interactive Order assignment drawer in My Command Phase (with explicit 11E reminder:
 *   issue AFTER Battle-shock tests; Battle-shocked units CANNOT receive Orders).
 * - Compact active-orders summary bar in Movement / Shooting / Charge / Fight / Opponent phases
 *   so active Orders remain visible during rolls, with 1-click expand for disembark/reinforcement Orders.
 */
export const VoiceOfCommandWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();
  const [selectedOrderId, setSelectedOrderId] = useState<GuardOrderId>('take-aim');
  const [expandedOutsideCommand, setExpandedOutsideCommand] = useState(false);

  const factionConfig = useMemo(() => getFactionConfig('astra-militarum'), []);
  const unitMap = useMemo(
    () => new Map(factionConfig.units.map((u) => [u.id, u])),
    [factionConfig]
  );

  if (!battle || battle.factionId !== 'astra-militarum') return null;

  const voc = battle.voiceOfCommand ?? createInitialVoiceOfCommandState();
  const isMyCommand = battle.phase === 'command' && battle.activeTurn === 'mine';
  const showAssignPanel = isMyCommand || expandedOutsideCommand;

  // Surviving on-board top-level units (exclude attached leaders already merged into bodyguards)
  const boardUnits = battle.liveUnits.filter(
    (u) => u.deploymentStatus === 'board' && !isLedUnitAlive(u, battle.liveUnits) && !u.isFortification
  );

  const officerCount = battle.liveUnits.filter((u) => {
    if (u.deploymentStatus !== 'board') return false;
    const ds = unitMap.get(u.unitId);
    return ds?.keywords.some((k) => k.toUpperCase() === 'OFFICER');
  }).length;

  const activeEntries = boardUnits
    .map((u) => {
      const orderId = !u.isBattleShocked ? voc.activeOrders[u.instanceId] : undefined;
      return orderId ? { unit: u, order: GUARD_ORDER_BY_ID[orderId] } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const selectedMeta = GUARD_ORDER_BY_ID[selectedOrderId];

  const handleAssign = (instanceId: string) => {
    const check = issueGuardOrder(battle, instanceId, selectedOrderId);
    if (!check.ok) {
      showToast(check.error ?? '無法下達號令', 'warn');
      return;
    }
    updateBattleWithUndo((cur) => {
      const res = issueGuardOrder(cur, instanceId, selectedOrderId);
      return res.ok ? res.nextBattle : cur;
    });
    const unit = battle.liveUnits.find((u) => u.instanceId === instanceId);
    triggerFactionFx({
      primitive: 'tactical-sweep',
      primary: '#84CC16',
      secondary: '#D97706',
      titleZh: `指揮號令：${selectedMeta.nameZh}`,
      subtitleEn: 'VOICE OF COMMAND',
    });
    showToast(
      `📢 已對「${unit?.nameZh ?? instanceId}」下達【${selectedMeta.nameZh} (${selectedMeta.shortZh})】`,
      'success'
    );
  };

  const handleClear = (instanceId: string) => {
    updateBattleWithUndo((cur) => clearGuardOrderForUnit(cur, instanceId));
  };

  return (
    <section
      aria-label="星界軍指揮號令互動面板"
      className={`tac-card p-3.5 sm:p-4 space-y-3 border-2 transition ${
        isMyCommand
          ? 'border-[#65A30D] bg-gradient-to-br from-[#65A30D]/16 via-transparent to-[#D6C08A]/10 ring-2 ring-[#65A30D]/25'
          : 'border-[#65A30D]/55 bg-gradient-to-br from-[#65A30D]/8 via-transparent to-[#D6C08A]/5'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#65A30D] text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
            <Megaphone className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#A3E635] leading-tight">
                指揮號令 (Voice of Command)
              </h3>
              <span
                data-testid="am-order-count"
                className="px-2 py-0.5 rounded-full bg-[#65A30D]/20 border border-[#65A30D]/50 text-[#D9F99D] font-mono-hud text-[11px] font-black"
              >
                生效中 {activeEntries.length} 隊 · 場上軍官 {officerCount}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              <b>11 版時機：我方指揮階段「戰鬥震懾測試之後」下達</b>（已震懾單位無法領令；下車／增援落地亦可補發），每隊限 1 道（新令覆蓋舊令），持續至下個我方指揮階段清空。
            </p>
          </div>
        </div>

        {!isMyCommand && (
          <button
            type="button"
            onClick={() => setExpandedOutsideCommand((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg border border-[#65A30D]/50 bg-[#65A30D]/12 text-[#D9F99D] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            {expandedOutsideCommand ? (
              <>
                收合指派 <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                下車／增援補發號令 <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        )}
      </div>

      {/* Active Orders Summary Chips (always visible across all phases!) */}
      {activeEntries.length > 0 && (
        <div className="flex flex-wrap gap-1.5" data-testid="am-active-orders-bar">
          {activeEntries.map(({ unit, order }) => (
            <span
              key={unit.instanceId}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#65A30D]/55 bg-[#65A30D]/18 text-xs font-bold text-[var(--text-main)]"
            >
              <span className="truncate max-w-[140px]">{unit.nameZh}</span>
              <span
                className="px-1.5 py-0.5 rounded font-mono-hud text-[10px] font-black text-slate-950"
                style={{ backgroundColor: order.badgeColor }}
              >
                {order.nameZh} · {order.shortZh}
              </span>
              <button
                type="button"
                aria-label={`移除 ${unit.nameZh} 的號令`}
                onClick={() => handleClear(unit.instanceId)}
                className="text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Interactive Order Assignment Panel (Auto-open in My Command Phase) */}
      {showAssignPanel && (
        <div className="space-y-2.5 pt-2 border-t border-[var(--border-main)]">
          {/* Step 1: Select 1 of 6 Standard Orders */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-black text-[#D6C08A]">
              ① 選擇要下達的 6 大標準號令（再點下方單位一鍵套用）：
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {GUARD_ORDERS.map((ord) => {
                const isSelected = selectedOrderId === ord.id;
                return (
                  <button
                    key={ord.id}
                    type="button"
                    data-testid={`am-order-btn-${ord.id}`}
                    onClick={() => setSelectedOrderId(ord.id)}
                    className={`text-left px-2.5 py-2 rounded-xl border text-xs transition cursor-pointer ${
                      isSelected
                        ? 'border-[#A3E635] bg-[#65A30D]/28 ring-1 ring-[#A3E635]/60 text-[var(--text-main)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[#65A30D]/60 text-[var(--text-muted)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-black text-[var(--text-main)] truncate">
                        {ord.nameZh}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded font-mono-hud text-[10px] font-black text-slate-950 shrink-0"
                        style={{ backgroundColor: ord.badgeColor }}
                      >
                        {ord.shortZh}
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5 truncate">
                      {ord.effectZh}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Tap an eligible on-board unit to assign */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-black text-[#D6C08A]">
              ② 點選我方未震懾單位套用【{selectedMeta.nameZh} · {selectedMeta.shortZh}】：
            </div>
            <div className="flex flex-wrap gap-1.5" data-testid="am-order-targets">
              {boardUnits.map((u) => {
                const currentOrderId = !u.isBattleShocked ? voc.activeOrders[u.instanceId] : undefined;
                const currentOrder = currentOrderId ? GUARD_ORDER_BY_ID[currentOrderId] : undefined;
                return (
                  <button
                    key={u.instanceId}
                    type="button"
                    disabled={u.isBattleShocked}
                    data-testid={`am-order-unit-${u.instanceId}`}
                    onClick={() => handleAssign(u.instanceId)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition ${
                      u.isBattleShocked
                        ? 'border-rose-500/35 bg-rose-500/10 text-rose-300/70 opacity-65 cursor-not-allowed'
                        : currentOrder
                          ? 'border-[#A3E635]/70 bg-[#65A30D]/22 text-[var(--text-main)] cursor-pointer hover:bg-[#65A30D]/32'
                          : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-main)] cursor-pointer hover:border-[#A3E635]'
                    }`}
                  >
                    {u.isBattleShocked ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : currentOrder ? (
                      <Check className="w-3.5 h-3.5 text-[#A3E635] shrink-0" />
                    ) : null}
                    <span className="truncate max-w-[140px]">{u.nameZh}</span>
                    {u.isBattleShocked ? (
                      <span className="text-[10px] text-rose-300 font-normal">震懾禁令</span>
                    ) : currentOrder ? (
                      <span className="px-1 py-0.2 rounded bg-black/35 text-[#D9F99D] font-mono-hud text-[10px]">
                        {currentOrder.shortZh}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
