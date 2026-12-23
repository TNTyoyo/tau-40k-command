import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Crosshair,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
} from 'lucide-react';
import { getFactionFxPalette } from '../../core/faction-fx.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { CombatDoctrineId } from '../../types/schema.ts';
import {
  activateCombatDoctrine,
  COMBAT_DOCTRINES,
  COMBAT_DOCTRINE_MAP,
  createInitialCombatDoctrinesState,
  getCombatDoctrineAllowances,
  getDoctrineAvailability,
  hasTranshumanStrategistWarlord,
  isSpaceMarinesFamily,
  resetCombatDoctrinesState,
} from './combat-doctrines-engine.ts';

const DOCTRINE_ICON: Record<CombatDoctrineId, React.ComponentType<{ className?: string }>> = {
  assault: Swords,
  devastator: Crosshair,
  tactical: Shield,
};

const SW_GREAT_WOLF_RIDERS: Record<CombatDoctrineId, string> = {
  assault: '合圍之顎：非巨獸／載具突進與衝鋒擲骰 +1',
  devastator: '獵手之眼：非巨獸／載具遠程攻擊重骰命中 1',
  tactical: '猛烈打擊：攻擊 9" 內目標獲得 [連擊 1]',
};

const DW_BLACK_SPEAR_RIDERS: Record<CombatDoctrineId, string> = {
  devastator: '暴怒戰術 (Furor)：殺戮小隊全攻擊獲得 [持續命中 1]',
  tactical: '巨錘戰術 (Malleus)：殺戮小隊全攻擊獲得 [致命命中]',
  assault: '淨化戰術 (Purgatus)：殺戮小隊攻擊 9" 內目標獲得 [精準]',
};

const BT_TEMPLAR_VOWS = [
  {
    id: 'accept',
    nameZh: '迎接一切挑戰',
    nameEn: 'Accept Any Challenge',
    effectZh: '近戰攻擊目標韌性 T > 力量 S 時，致傷擲骰 +1',
  },
  {
    id: 'uphold',
    nameZh: '捍衛帝皇榮耀',
    nameEn: 'Uphold the Honour',
    effectZh: '步兵移動結束鎖定已控據點 (Sticky)，且突進後仍可執行動作',
  },
  {
    id: 'abhor',
    nameZh: '憎恨巫術',
    nameEn: 'Abhor the Witch',
    effectZh: '近戰攻擊靈能者 (PSYKER) 單位獲得 [精準] 與 [長槍]',
  },
] as const;

/**
 * Interactive 11th Edition Space Marines "Combat Doctrines (戰術準則)" ArmyRuleWidget.
 * - Automatically inherited by all Space Marine Chapters via `extends: 'space-marines'`.
 * - Command phase (my turn): 1-tap doctrine activation with remaining uses & Gladius/Brethren bonus tracking.
 * - Movement / Shooting / Charge / Fight phases: concise active doctrine reminder banner.
 * - Displays Transhuman Strategist (+1 CP when Warlord alive) reminder strip.
 */
export const CombatDoctrinesWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();
  const [selectedVowId, setSelectedVowId] = useState<'accept' | 'uphold' | 'abhor'>('accept');

  const factionConfig = useMemo(
    () => (battle ? getFactionConfig(battle.factionId) : getFactionConfig('space-marines')),
    [battle?.factionId]
  );

  if (!battle || !isSpaceMarinesFamily(battle.factionId)) return null;

  const hasGreatWolf = battle.selectedDetachmentIds.includes('sw-saga-of-the-great-wolf');
  const hasBlackSpear = battle.selectedDetachmentIds.includes('dw-black-spear-task-force');
  const hasVowSworn = battle.selectedDetachmentIds.includes('bt-vow-sworn-crusaders');
  const activeVow = BT_TEMPLAR_VOWS.find((v) => v.id === selectedVowId) ?? BT_TEMPLAR_VOWS[0];

  const state = battle.combatDoctrines ?? createInitialCombatDoctrinesState();
  const allowances = getCombatDoctrineAllowances(battle.selectedDetachmentIds);
  const activeMeta = state.activeDoctrine ? COMBAT_DOCTRINE_MAP[state.activeDoctrine] : null;
  const strategistActive = hasTranshumanStrategistWarlord(battle, factionConfig.baseline);
  const isMyCommand = battle.activeTurn === 'mine' && battle.phase === 'command';
  const flexibleRemaining = Math.max(
    0,
    allowances.flexibleBonus - (state.gladiusBonusUsed ? 1 : 0)
  );
  const isPhaseHighlighted = activeMeta
    ? activeMeta.highlightPhases.includes(battle.phase)
    : false;

  const handleActivate = (doctrineId: CombatDoctrineId) => {
    const res = activateCombatDoctrine(battle, doctrineId);
    if (!res.ok) {
      showToast(res.error ?? '該戰術準則次數已用盡', 'warn');
      return;
    }
    updateBattleWithUndo((cur) => {
      const next = activateCombatDoctrine(cur, doctrineId);
      return next.ok ? next.nextBattle : cur;
    });
    const meta = COMBAT_DOCTRINE_MAP[doctrineId];
    const pal = getFactionFxPalette(battle.factionId);
    triggerFactionFx({
      primitive: 'tactical-sweep',
      primary: pal.primary,
      secondary: pal.secondary,
      titleZh: `戰術準則：${meta.nameZh}`,
      subtitleEn: `COMBAT DOCTRINES · ${meta.nameEn}`,
    });
    showToast(`已啟動「${meta.nameZh}」：${meta.shortBenefitZh}`, 'success');
  };

  const handleReset = () => {
    updateBattleWithUndo((cur) => resetCombatDoctrinesState(cur));
    showToast('已重設戰術準則使用次數', 'info');
  };

  return (
    <section
      aria-label="星際戰士戰術準則互動面板"
      className={`tac-card p-3.5 sm:p-4 space-y-3 border-2 transition ${
        activeMeta
          ? isPhaseHighlighted
            ? 'border-[#3B82F6] bg-[#3B82F6]/10 ring-2 ring-[#3B82F6]/30 fx-ambient-doctrine'
            : 'border-[#3B82F6]/60 bg-[#3B82F6]/5 fx-ambient-doctrine'
          : 'border-[#3B82F6]/40'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
              activeMeta
                ? 'bg-[#3B82F6] border-[#3B82F6] text-white shadow-sm'
                : 'bg-[#3B82F6]/15 border-[#3B82F6]/50 text-[#3B82F6]'
            }`}
          >
            <Sparkles className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#3B82F6] leading-tight">
                戰術準則 (Combat Doctrines)
              </h3>
              {activeMeta ? (
                <span
                  className="px-2 py-0.5 rounded-full text-white font-mono-hud text-[11px] font-black"
                  style={{ backgroundColor: activeMeta.accentColor }}
                >
                  ● 啟動中：{activeMeta.nameZh}（R{state.activatedRound ?? battle.round}）
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-[var(--bg-inset)] border border-[var(--border-main)] text-[var(--text-muted)] font-mono-hud text-[11px] font-bold">
                  本回合尚未啟動準則
                </span>
              )}
              {flexibleRemaining > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/50 text-amber-400 font-mono-hud text-[10px] font-black">
                  短劍彈性 +{flexibleRemaining} 次
                </span>
              )}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {activeMeta
                ? `${activeMeta.nameZh} (${activeMeta.nameEn})：${activeMeta.detailZh}`
                : '我方指揮階段開始可擇一啟動至下個我方指揮階段開始（預設每項全場限 1 次）。'}
            </div>
          </div>
        </div>

        {(state.history.length > 0 || state.activeDoctrine) && (
          <button
            type="button"
            onClick={handleReset}
            title="若為誤觸可手動重設本場戰術準則紀錄"
            className="px-2.5 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] hover:border-[#3B82F6] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer transition"
          >
            <RefreshCw className="w-3.5 h-3.5" /> 重設
          </button>
        )}
      </div>

      {/* Command Phase Selector OR Compact Status Strip for Other Phases */}
      {isMyCommand ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {COMBAT_DOCTRINES.map((doc) => {
            const Icon = DOCTRINE_ICON[doc.id];
            const avail = getDoctrineAvailability(state, doc.id, battle.selectedDetachmentIds);
            const isActive = state.activeDoctrine === doc.id;
            const remainingDirect = Math.max(0, avail.baseMax - avail.used);

            return (
              <button
                key={doc.id}
                type="button"
                disabled={!avail.canUse || isActive}
                onClick={() => handleActivate(doc.id)}
                className={`rounded-xl border p-3 text-left transition flex flex-col justify-between gap-1.5 ${
                  isActive
                    ? 'border-[#3B82F6] bg-[#3B82F6]/15 ring-1 ring-[#3B82F6]/50 cursor-default'
                    : avail.canUse
                      ? 'border-[var(--border-strong)] bg-[var(--bg-inset)] hover:border-[#3B82F6] hover:bg-[#3B82F6]/10 cursor-pointer'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)]/50 opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 font-black text-xs sm:text-sm text-[var(--text-main)]">
                    <Icon className="w-4 h-4 shrink-0" />
                    {doc.nameZh}
                  </span>
                  <span className="font-mono-hud text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] text-[var(--text-muted)]">
                    {isActive
                      ? '啟動中'
                      : remainingDirect > 0
                        ? `剩 ${remainingDirect}/${avail.baseMax}`
                        : avail.usesFlexibleBonus
                          ? '短劍彈性'
                          : '已用完'}
                  </span>
                </div>
                <div className="text-[11px] font-bold text-[#3B82F6]">{doc.shortBenefitZh}</div>
                <div className="text-[10px] text-[var(--text-muted)] leading-snug">
                  {doc.nameEn}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5">
          {COMBAT_DOCTRINES.map((doc) => {
            const avail = getDoctrineAvailability(state, doc.id, battle.selectedDetachmentIds);
            const isActive = state.activeDoctrine === doc.id;
            return (
              <div
                key={doc.id}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-1 ${
                  isActive
                    ? 'border-[#3B82F6] bg-[#3B82F6]/15 text-[var(--text-main)] font-black'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
                }`}
              >
                <span className="truncate">{doc.nameZh}</span>
                <span className="font-mono-hud text-[10px] shrink-0">
                  {isActive ? 'ON' : `${avail.used}/${avail.baseMax}`}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Black Templars Vow-Sworn Crusaders Active Vow Selector & Summary */}
      {battle.factionId === 'black-templars' && hasVowSworn && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/8 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-black text-red-400">
              ⚔ 誓言十字軍・本場生效聖殿誓言 (Templar Vow)：{activeVow.nameZh}
            </span>
            <div className="flex flex-wrap gap-1">
              {BT_TEMPLAR_VOWS.map((vow) => (
                <button
                  key={vow.id}
                  type="button"
                  onClick={() => {
                    setSelectedVowId(vow.id);
                    triggerFactionFx({
                      primitive: 'gold-flare',
                      primary: '#E2E8F0',
                      secondary: '#EF4444',
                      titleZh: `聖殿誓言：${vow.nameZh}`,
                      subtitleEn: 'TEMPLAR VOW',
                    });
                    showToast(`已切換聖殿誓言「${vow.nameZh}」：${vow.effectZh}`, 'info');
                  }}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                    selectedVowId === vow.id
                      ? 'bg-red-500 text-white border-red-400'
                      : 'bg-[var(--bg-inset)] text-[var(--text-muted)] border-[var(--border-main)] hover:border-red-400/60'
                  }`}
                >
                  {vow.nameZh}
                </button>
              ))}
            </div>
          </div>
          <div className="text-[11px] text-[var(--text-main)] leading-snug">
            {activeVow.effectZh}
          </div>
        </div>
      )}

      {/* Transhuman Strategist & Active Phase Reminder Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-main)] text-[11px]">
        <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" />
          {activeMeta
            ? `當前生效：${activeMeta.nameZh}（${activeMeta.shortBenefitZh}）`
            : '小提醒：戰術準則為 11 版星際戰士核心（已取代 10 版時刻誓言），可保留至關鍵衝鋒／射擊回合啟動。'}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {battle.factionId === 'blood-angels' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/45 text-[#EF4444] font-black">
              聖血戰團：但丁小隊常駐突擊＋戰術準則 · 天使繼承者可用計謀單獨啟動
            </span>
          )}
          {battle.factionId === 'dark-angels' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#16A34A]/15 border border-[#16A34A]/45 text-[#16A34A] font-black">
              暗黑戰團：雄獅每回合可額外啟動 1 項準則 · 巨石之怒可用「戰術精通」切換
            </span>
          )}
          {battle.factionId === 'space-wolves' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/45 text-[#38BDF8] font-black">
              {hasGreatWolf && activeMeta
                ? `巨狼傳奇聯動：${SW_GREAT_WOLF_RIDERS[activeMeta.id]}`
                : '太空野狼：巨狼傳奇三準則附加野狼加成（突擊 +1 突進衝鋒／毀滅遠程重骰 1／戰術 9" 內連擊 1）'}
            </span>
          )}
          {battle.factionId === 'black-templars' && !hasVowSworn && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-200/15 border border-slate-300/45 text-slate-200 font-black">
              黑色聖殿：11 版統一採用戰術準則 · 嚴禁任何 PSYKER 智庫
            </span>
          )}
          {battle.factionId === 'deathwatch' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-red-500/15 border border-red-400/45 text-red-300 font-black">
              {hasBlackSpear && activeMeta
                ? `黑矛任務戰術聯動：${DW_BLACK_SPEAR_RIDERS[activeMeta.id]}`
                : '死亡守望・黑矛任務戰術：毀滅 [持續命中 1]／戰術 [致命命中]／突擊 9" 內 [精準]'}
            </span>
          )}
          {(() => {
            const wl = battle.liveUnits.find((u) => u.isWarlord);
            const wlDestroyed = Boolean(wl && wl.deploymentStatus === 'destroyed');
            if (strategistActive) {
              return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--accent-gold-bg)] border border-[var(--accent-gold)]/45 text-[var(--accent-gold)] font-black">
                  <Crown className="w-3.5 h-3.5 shrink-0" /> 超人戰略家：戰帥存活，每戰輪開始 +1 CP
                </span>
              );
            }
            if (wlDestroyed) {
              return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-main)] text-[var(--text-muted)] opacity-70 font-bold">
                  <Crown className="w-3.5 h-3.5 shrink-0" /> 超人戰略家：戰帥已陣亡，無法領取 +1 CP（v1.7）
                </span>
              );
            }
            return null;
          })()}
        </div>
      </div>
    </section>
  );
};
