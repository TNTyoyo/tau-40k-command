import React from 'react';
import { Check, Crosshair, Eye, Flag, Shield } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  IA_ORDO_XENOS_TACTICS,
  activateOrdoXenosTactic,
  createInitialAssignedAgentsState,
  setAtAllCostsMode,
  setAtAllCostsTarget,
  setShadowAssignmentNote,
  toggleShadowAssignment,
} from './assigned-agents-engine.ts';

/**
 * Interactive 11th Edition Imperial Agents Battle HUD Widget:
 * - Pre-game Shadow Assignment assassin replacement tracker (swap Officio Assassinorum unit before Declare Battle Formations).
 * - Imperialis Fleet "At All Costs" mode switcher (Eliminate +1 Hit vs Acquire 5++/OC+1/Ld+1) + marked target input.
 * - Ordo Xenos Alien Hunters Mission Tactics 1/battle buttons when `ia-ordo-xenos` is active.
 */
export const AssignedAgentsWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();

  if (!battle || battle.factionId !== 'imperial-agents') return null;

  const state = battle.assignedAgents ?? createInitialAssignedAgentsState();
  const isFleet = battle.selectedDetachmentIds.includes('ia-imperialis-fleet');
  const isOrdoXenos = battle.selectedDetachmentIds.includes('ia-ordo-xenos');
  const usedTactics = state.usedOrdoXenosTactics ?? [];

  const handleToggleShadow = () => {
    const nextUsed = !state.shadowAssignmentUsed;
    updateBattleWithUndo((cur) => toggleShadowAssignment(cur));
    if (nextUsed) {
      triggerFactionFx({
        primitive: 'target-lock',
        primary: '#DC2626',
        secondary: '#EAB308',
        titleZh: '暗影指派・刺客替換',
        subtitleEn: 'SHADOW ASSIGNMENT',
      });
    }
    showToast(
      nextUsed
        ? '🗡️ 已記錄「暗影指派 (Shadow Assignment)」戰前刺客替換'
        : '已重置「暗影指派」標記',
      nextUsed ? 'success' : 'info'
    );
  };

  return (
    <section
      aria-label="帝國特勤派遣特工互動面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#B91C1C] bg-gradient-to-br from-[#B91C1C]/16 via-transparent to-[#D97706]/12 ring-2 ring-[#B91C1C]/20"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#B91C1C] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Eye className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#FCA5A5] leading-tight">
                審判庭特勤指令 (Assigned Agents · 暗影指派)
              </h3>
              <span
                data-testid="ia-shadow-status-badge"
                data-used={state.shadowAssignmentUsed ? 'true' : 'false'}
                className={`px-2 py-0.5 rounded-full text-[11px] font-black border ${
                  state.shadowAssignmentUsed
                    ? 'bg-[#D97706]/25 border-[#FBBF24]/70 text-[#FEF3C7]'
                    : 'bg-[#B91C1C]/20 border-[#F87171]/60 text-[#FEE2E2]'
                }`}
              >
                {state.shadowAssignmentUsed ? '🗡️ 暗影指派已執行' : '戰前刺客替換待命'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              審判庭與帝國海軍特遣部隊：宣告編制前可發動 <b>Shadow Assignment</b> 更換同點或更低點數的帝國刺客！
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="ia-shadow-toggle-btn"
          onClick={handleToggleShadow}
          className={`px-3 py-1.5 rounded-lg text-xs font-black inline-flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
            state.shadowAssignmentUsed
              ? 'bg-[#D97706] hover:bg-[#B45309] text-white'
              : 'bg-[var(--bg-surface)] hover:border-[#FBBF24] border border-[var(--border-main)] text-[#FDE68A]'
          }`}
        >
          {state.shadowAssignmentUsed ? (
            <>
              <Check className="w-3.5 h-3.5" /> 已替換刺客（點擊取消）
            </>
          ) : (
            <>🗡️ 標記已發動暗影指派</>
          )}
        </button>
      </div>

      {/* Shadow Assignment Note + Fleet / Ordo Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        {/* Pre-game Shadow Assignment quick swap note */}
        <div className="rounded-xl border border-[#D97706]/45 bg-[var(--bg-surface)]/75 p-2.5 space-y-1.5">
          <div className="text-[11px] font-black text-[#FCD34D]">
            🗡️ 暗影指派 (Shadow Assignment · 刺客臨陣替換紀錄)
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
            在「宣告編制」前，將軍表中 1 名 <b>OFFICIO ASSASSINORUM</b>（如 Callidus 100 分）替換為點數 ≤ 原刺客的另一名刺客（如 Eversor 100 / Culexus 85）。
          </p>
          <input
            type="text"
            aria-label="暗影指派刺客替換備註"
            value={state.swappedAssassinNote ?? ''}
            onChange={(e) => updateBattleWithUndo((cur) => setShadowAssignmentNote(cur, e.target.value))}
            placeholder="選填紀錄：例如 Callidus → Culexus（反靈能局）"
            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-main)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#F59E0B]"
          />
        </div>

        {/* Imperialis Fleet: At All Costs (or General Tactical Directive) */}
        <div className="rounded-xl border border-[#B91C1C]/45 bg-[var(--bg-surface)]/75 p-2.5 space-y-2">
          <div className="text-[11px] font-black text-[#FCA5A5] flex items-center justify-between gap-2">
            <span>⚓ {isFleet ? '帝國艦隊 · 不計代價 (At All Costs)' : '特勤行動目標標記 (At All Costs)'}</span>
            <span className="text-[10px] text-[var(--text-muted)]">指令階段指定</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              data-testid="ia-aac-eliminate-btn"
              data-active={state.atAllCostsMode === 'eliminate' ? 'true' : 'false'}
              onClick={() => {
                updateBattleWithUndo((cur) => setAtAllCostsMode(cur, 'eliminate'));
                triggerFactionFx({
                  primitive: 'target-lock',
                  primary: '#DC2626',
                  secondary: '#EAB308',
                  titleZh: '審判庭鎖定：殲滅目標',
                  subtitleEn: 'AT ALL COSTS · ELIMINATE',
                });
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 transition-colors cursor-pointer ${
                state.atAllCostsMode === 'eliminate'
                  ? 'bg-[#B91C1C] border-[#F87171] text-white'
                  : 'bg-[var(--bg-elevated)] border-[var(--border-main)] text-[var(--text-secondary)] hover:border-[#F87171]'
              }`}
            >
              <Crosshair className="w-3 h-3" /> 殲滅目標 (+1 Hit)
            </button>
            <button
              type="button"
              data-testid="ia-aac-acquire-btn"
              data-active={state.atAllCostsMode === 'acquire' ? 'true' : 'false'}
              onClick={() => {
                updateBattleWithUndo((cur) => setAtAllCostsMode(cur, 'acquire'));
                triggerFactionFx({
                  primitive: 'target-lock',
                  primary: '#EAB308',
                  secondary: '#DC2626',
                  titleZh: '審判庭鎖定：奪取據點',
                  subtitleEn: 'AT ALL COSTS · ACQUIRE',
                });
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 transition-colors cursor-pointer ${
                state.atAllCostsMode === 'acquire'
                  ? 'bg-[#D97706] border-[#FBBF24] text-white'
                  : 'bg-[var(--bg-elevated)] border-[var(--border-main)] text-[var(--text-secondary)] hover:border-[#FBBF24]'
              }`}
            >
              <Flag className="w-3 h-3" /> 奪取據點 (5++ / +1 OC / +1 Ld)
            </button>
          </div>
          <input
            type="text"
            aria-label="不計代價標記目標或據點"
            value={state.markedTargetLabel}
            onChange={(e) => updateBattleWithUndo((cur) => setAtAllCostsTarget(cur, e.target.value))}
            placeholder={
              state.atAllCostsMode === 'eliminate'
                ? '輸入指定殲滅的敵軍單位（如：敵方戰帥 / 重坦）'
                : '輸入指定奪取的據點名稱（如：中央無主之地據點）'
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-main)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#F87171]"
          />
        </div>
      </div>

      {/* Optional Ordo Xenos Alien Hunters Mission Tactics */}
      {isOrdoXenos && (
        <div
          data-testid="ia-ordo-xenos-bar"
          className="rounded-xl border border-[#F59E0B]/45 bg-[#D97706]/10 p-2.5 space-y-2"
        >
          <div className="text-[11px] font-black text-[#FDE68A] flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" /> 異形審判庭 · 死亡守望任務戰術（每場對戰各限 1 次）
          </div>
          <div className="flex flex-wrap gap-1.5">
            {IA_ORDO_XENOS_TACTICS.map((t) => {
              const isUsed = usedTactics.includes(t.id);
              const isActive = state.activeOrdoXenosTactic === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`ia-ox-${t.id}`}
                  disabled={isUsed}
                  onClick={() => {
                    updateBattleWithUndo((cur) => activateOrdoXenosTactic(cur, t.id));
                    triggerFactionFx({
                      primitive: 'target-lock',
                      primary: '#EAB308',
                      secondary: '#DC2626',
                      titleZh: `任務戰術：${t.nameZh}`,
                      subtitleEn: `ORDO XENOS · ${t.nameEn}`,
                    });
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer disabled:cursor-default ${
                    isActive
                      ? 'bg-[#D97706] border-[#FBBF24] text-white'
                      : isUsed
                        ? 'bg-[var(--bg-elevated)] border-[var(--border-main)] text-[var(--text-muted)] line-through opacity-60'
                        : 'bg-[var(--bg-surface)] border-[var(--border-main)] text-[var(--text-primary)] hover:border-[#FBBF24]'
                  }`}
                >
                  {t.nameZh} ({t.nameEn})
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
