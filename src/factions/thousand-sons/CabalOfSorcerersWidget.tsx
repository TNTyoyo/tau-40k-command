import React from 'react';
import { AlertTriangle, Check, Dices, Sparkles, Wand2, Zap } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import type { TsRitualId } from '../../types/schema.ts';
import {
  TS_RITUALS,
  TS_RITUAL_MAP,
  channelWarpThirdDie,
  commitRitualAttempt,
  createInitialCabalRitualsState,
  evaluateRitualRoll,
  rollRitual2D6,
  setCabalRitualModifier,
} from './cabal-rituals-engine.ts';

const MODIFIER_OPTIONS = [
  { value: 0, label: '+0 標準巫師' },
  { value: 1, label: '+1 阿里曼／漩渦獸' },
  { value: 2, label: '+2 瑪格努斯' },
];

/**
 * Interactive 11th Edition Thousand Sons Battle HUD Widget (Shooting Phase):
 * - Strictly 11th Edition Cabal of Sorcerers (NO 10E Cabal Points pool!).
 * - Displays all 4 official Rituals with Normal & Enhanced Warp Charge thresholds.
 * - Supports quick 2D6 Psychic Test roll (with +0 / +1 / +2 modifier), "+1D6 導引亞空間 (Channel the Warp)"
 *   with automatic double/triple D3 Mortal Wounds alert, and manual tabletop marking.
 * - Resets automatically at the start of the Thousand Sons player's next turn.
 */
export const CabalOfSorcerersWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();

  if (!battle || battle.factionId !== 'thousand-sons') return null;

  const state = battle.cabalRituals ?? createInitialCabalRitualsState(battle.round);
  const pending = state.pendingRoll;
  const pendingEval = pending ? evaluateRitualRoll(pending) : null;
  const pendingDef = pending ? TS_RITUAL_MAP[pending.ritualId] : null;

  const hasMagnus = battle.liveUnits.some(
    (u) => u.unitId === 'ts-magnus-the-red' && u.deploymentStatus === 'board'
  );
  const hasMutalith = battle.liveUnits.some(
    (u) => u.unitId === 'ts-mutalith-vortex-beast' && u.deploymentStatus === 'board'
  );

  const handleSetMod = (mod: number) => {
    updateBattleWithUndo((cur) => setCabalRitualModifier(cur, mod));
  };

  const handleRoll2D6 = (ritualId: TsRitualId) => {
    let errMsg = '';
    updateBattleWithUndo((cur) => {
      const res = rollRitual2D6(cur, ritualId);
      if (!res.ok) {
        errMsg = res.reason ?? '無法擲骰';
        return cur;
      }
      return res.nextBattle;
    });
    if (errMsg) {
      showToast(errMsg, 'error');
    } else {
      triggerFactionFx({
        primitive: 'electric-surge',
        primary: '#3B82F6',
        secondary: '#F59E0B',
        titleZh: `巫師儀式：${TS_RITUAL_MAP[ritualId].nameZh}`,
        subtitleEn: 'CABAL OF SORCERERS',
      });
    }
  };

  const handleChannelWarp = () => {
    let mwAlert = false;
    let errMsg = '';
    updateBattleWithUndo((cur) => {
      const res = channelWarpThirdDie(cur);
      if (!res.ok) {
        errMsg = res.reason ?? '無法導引亞空間';
        return cur;
      }
      mwAlert = Boolean(res.roll?.mortalWoundsTriggered);
      return res.nextBattle;
    });
    if (errMsg) {
      showToast(errMsg, 'error');
    } else if (mwAlert) {
      triggerFactionFx({
        primitive: 'electric-surge',
        primary: '#DC2626',
        secondary: '#A855F7',
        variant: 'backlash',
        titleZh: '⚠️ 亞空間反噬！D3 致命傷',
        subtitleEn: 'PERILS OF THE WARP',
      });
      showToast('⚠️ 導引亞空間擲出對子／三條！施法單位承受 D3 致命傷！', 'error');
    } else {
      triggerFactionFx({
        primitive: 'electric-surge',
        primary: '#3B82F6',
        secondary: '#F59E0B',
        titleZh: '導引亞空間成功',
        subtitleEn: 'CHANNEL THE WARP',
      });
      showToast('⚡ 導引亞空間成功加擲 +1D6，安全未觸發反噬！', 'success');
    }
  };

  const handleCommit = (ritualId: TsRitualId, manualOutcome?: 'normal' | 'enhanced' | 'failed') => {
    let errMsg = '';
    updateBattleWithUndo((cur) => {
      const res = commitRitualAttempt(cur, ritualId, manualOutcome);
      if (!res.ok) {
        errMsg = res.reason ?? '無法記錄儀式';
        return cur;
      }
      return res.nextBattle;
    });
    if (errMsg) {
      showToast(errMsg, 'error');
    } else {
      triggerFactionFx({
        primitive: 'electric-surge',
        primary: '#3B82F6',
        secondary: '#F59E0B',
        titleZh: `儀式完成：${TS_RITUAL_MAP[ritualId].nameZh}`,
        subtitleEn: 'CABAL OF SORCERERS',
      });
      showToast(`🔮 已記錄【${TS_RITUAL_MAP[ritualId].nameZh}】施放結果並寫入事件流！`, 'success');
    }
  };

  return (
    <section
      aria-label="千子巫師秘會四大儀式面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#2563EB] bg-gradient-to-br from-[#2563EB]/16 via-transparent to-[#F59E0B]/10 ring-2 ring-[#2563EB]/20"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Wand2 className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#93C5FD] leading-tight">
                巫師秘會 (Cabal of Sorcerers · 11 版四大儀式)
              </h3>
              <span
                data-testid="ts-rituals-count"
                className="px-2 py-0.5 rounded-full bg-[#2563EB]/25 border border-[#2563EB]/60 text-[#DBEAFE] font-mono-hud text-[11px] font-black"
              >
                本回合已施放 {state.attemptedRituals.length} / {TS_RITUALS.length}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              11 版已取消舊版 Cabal Points！<b>射擊階段開始時</b>每名巫師可發動 1 項儀式（每項每回合限 1 次）：擲 <b>2D6</b>，可選 <b>+1D6 導引亞空間</b>（擲出任意對子／三條即承受 <b>D3 致命傷</b>）。
            </p>
          </div>
        </div>

        {/* Psychic Test Modifier Selector */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/12 p-1 shrink-0">
          {MODIFIER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              data-testid={`ts-mod-${opt.value}`}
              onClick={() => handleSetMod(opt.value)}
              className={`px-2 py-1 rounded-lg text-[11px] font-black cursor-pointer transition ${
                state.modifier === opt.value
                  ? 'bg-[#F59E0B] text-slate-950 shadow-sm'
                  : 'text-[#FDE68A] hover:bg-[#F59E0B]/20'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Contextual Aura Reminders */}
      {(hasMagnus || hasMutalith) && (
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {hasMagnus && (
            <span className="px-2 py-0.5 rounded-lg bg-[#F59E0B]/16 border border-[#F59E0B]/45 text-[#FDE68A] font-bold">
              ✦ 猩紅之王・瑪格努斯在場：自身靈能檢定 +2！
            </span>
          )}
          {hasMutalith && (
            <span className="px-2 py-0.5 rounded-lg bg-[#2563EB]/18 border border-[#2563EB]/45 text-[#BFDBFE] font-bold">
              ✦ 變異漩渦巨獸在場：6" 內友軍靈能檢定 +1（且儀式射程加倍）！
            </span>
          )}
        </div>
      )}

      {/* Pending Ritual Psychic Test Console */}
      {pending && pendingEval && pendingDef && (
        <div
          data-testid="ts-pending-roll-panel"
          className={`rounded-xl border-2 p-3 space-y-2.5 ${
            pending.mortalWoundsTriggered
              ? 'border-[#EF4444] bg-[#EF4444]/14'
              : 'border-[#F59E0B]/70 bg-[var(--bg-inset)]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black text-[#93C5FD] inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                檢定中：【{pendingDef.nameZh} ({pendingDef.nameEn})】
              </span>
              <span
                data-testid="ts-pending-total"
                className={`px-2 py-0.5 rounded-lg font-mono-hud text-xs font-black ${
                  pendingEval.outcome === 'enhanced'
                    ? 'bg-[#F59E0B] text-slate-950'
                    : pendingEval.outcome === 'normal'
                      ? 'bg-[#16A34A] text-white'
                      : 'bg-[#64748B] text-white'
                }`}
              >
                總點數 {pendingEval.total}（
                {pendingEval.outcome === 'enhanced'
                  ? `強化成功 ${pendingDef.enhancedWc}+`
                  : pendingEval.outcome === 'normal'
                    ? `一般成功 ${pendingDef.normalWc}+`
                    : `未達 ${pendingDef.normalWc}+`}
                ）
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {pending.dice.map((d, i) => (
                <span
                  key={`${i}-${d}`}
                  data-testid={`ts-roll-die-${i}`}
                  className={`w-8 h-8 rounded-lg border-2 font-mono-hud text-sm font-black flex items-center justify-center ${
                    i === 2
                      ? 'border-[#F59E0B] bg-[#F59E0B]/25 text-[#FEF08A]'
                      : 'border-[#2563EB] bg-[#2563EB]/25 text-[#DBEAFE]'
                  }`}
                >
                  {d}
                </span>
              ))}
              {pending.modifier !== 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/20 text-[#FDE68A] font-mono-hud text-xs font-black">
                  {pending.modifier > 0 ? `+${pending.modifier}` : pending.modifier}
                </span>
              )}
            </div>
          </div>

          {/* Channel the Warp Double/Triple Mortal Wounds Alert */}
          {pending.mortalWoundsTriggered && (
            <div
              data-testid="ts-warp-mw-alert"
              role="alert"
              className="rounded-lg bg-[#DC2626] text-white px-3 py-2 text-xs font-black flex items-center gap-2 shadow-sm"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>⚠️ 擲出對子／三條！導引亞空間反噬：施法單位承受 D3 致命傷（Mortal Wounds）！</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {!pending.channeledWarp && (
              <button
                type="button"
                data-testid="ts-channel-warp-btn"
                onClick={handleChannelWarp}
                className="px-3 py-1.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition"
              >
                <Zap className="w-3.5 h-3.5" /> ⚡ +1D6 導引亞空間 (Channel the Warp)
              </button>
            )}

            <button
              type="button"
              data-testid="ts-commit-ritual-btn"
              onClick={() => handleCommit(pending.ritualId)}
              className="px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition"
            >
              <Check className="w-3.5 h-3.5" /> 確認並標記本回合已施放
            </button>
          </div>
        </div>
      )}

      {/* 4 Official 11E Rituals Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {TS_RITUALS.map((ritual) => {
          const isAttempted = state.attemptedRituals.includes(ritual.id);
          const isPending = pending?.ritualId === ritual.id;

          return (
            <div
              key={ritual.id}
              data-testid={`ts-ritual-card-${ritual.id}`}
              className={`rounded-xl border p-2.5 space-y-2 transition ${
                isAttempted
                  ? 'border-[#16A34A]/50 bg-[#16A34A]/10 opacity-70'
                  : isPending
                    ? 'border-[#F59E0B] bg-[#2563EB]/18 ring-2 ring-[#F59E0B]/30'
                    : 'border-[#2563EB]/50 bg-[var(--bg-surface)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-black text-[var(--text-main)]">
                    {ritual.nameZh}{' '}
                    <span className="text-[10px] font-normal text-[var(--text-muted)]">
                      {ritual.nameEn}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] font-mono-hud font-black">
                    <span className="px-1.5 py-0.5 rounded bg-[#2563EB]/20 text-[#93C5FD]">
                      一般 {ritual.normalWc}+
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/20 text-[#FDE68A]">
                      強化 {ritual.enhancedWc}+
                    </span>
                  </div>
                </div>

                {isAttempted && (
                  <span
                    data-testid={`ts-ritual-done-${ritual.id}`}
                    className="px-2 py-0.5 rounded-md bg-[#16A34A] text-white text-[10px] font-black shrink-0 inline-flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" /> 已施放
                  </span>
                )}
              </div>

              <div className="space-y-1 text-[11px] text-[var(--text-muted)] leading-snug">
                <p>
                  <b className="text-[var(--text-main)]">一般：</b>
                  {ritual.normalEffectZh}
                </p>
                <p>
                  <b className="text-[#F59E0B]">強化：</b>
                  {ritual.enhancedEffectZh}
                </p>
              </div>

              {!isAttempted && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    data-testid={`ts-roll-2d6-${ritual.id}`}
                    onClick={() => handleRoll2D6(ritual.id)}
                    className="px-2.5 py-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                  >
                    <Dices className="w-3.5 h-3.5" /> 擲 2D6 檢定
                  </button>
                  <button
                    type="button"
                    data-testid={`ts-manual-done-${ritual.id}`}
                    onClick={() => handleCommit(ritual.id, 'normal')}
                    className="px-2 py-1 rounded-lg border border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[#2563EB] text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer transition"
                  >
                    實體骰標記已用
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
