import React, { useEffect, useRef } from 'react';
import { Biohazard, CheckCircle2, Radio, Sparkles } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import type { NurglesGiftPlagueId } from '../../types/schema.ts';
import {
  createInitialNurglesGiftState,
  getContagionRangeInches,
  getPlagueDefinition,
  NURGLES_GIFT_PLAGUES,
  selectNurglesGiftPlague,
  togglePlaguesurgeForRound,
} from './nurgles-gift-engine.ts';

/**
 * Interactive 11th Edition Death Guard "Nurgle's Gift (納垢之賜)" Battle HUD Widget.
 * - Automatically displays live Contagion Range by Battle Round (R1: 3" -> R2: 6" -> R3+: 9", +3" surge max 12").
 * - Always highlights universal Afflicted debuff (-1 Toughness) + active Plague effect.
 * - 1-click Plague selector (Rattlejoint Ague / Skullsquirm Blight / Scabrous Soulrot).
 */
export const NurglesGiftWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();
  const prevRoundRef = useRef<number | null>(battle?.round ?? null);
  const ng = battle?.nurglesGift ?? createInitialNurglesGiftState();
  const hasSurgeThisRound = Boolean(battle && ng.plaguesurgeBonusRound === battle.round);
  const rangeInfo = getContagionRangeInches(battle?.round ?? 1, hasSurgeThisRound ? 3 : 0);

  useEffect(() => {
    if (!battle || battle.factionId !== 'death-guard') return;
    if (prevRoundRef.current !== null && prevRoundRef.current !== battle.round) {
      const nextRange = getContagionRangeInches(battle.round, hasSurgeThisRound ? 3 : 0);
      triggerFactionFx({
        primitive: 'plague-aura',
        primary: '#84CC16',
        secondary: '#65A30D',
        titleZh: `納垢瘟疫光環擴散 (${nextRange.totalInches}")`,
        subtitleEn: "NURGLE'S GIFT · CONTAGION",
      });
    }
    prevRoundRef.current = battle.round;
  }, [battle?.round, battle?.factionId, hasSurgeThisRound, triggerFactionFx]);

  if (!battle || battle.factionId !== 'death-guard') return null;

  const activePlague = getPlagueDefinition(ng.selectedPlague);

  const isVirulent = battle.selectedDetachmentIds.includes('dg-virulent-vectorium');
  const isChampions = battle.selectedDetachmentIds.includes('dg-champions-of-contagion');
  const isParagons = battle.selectedDetachmentIds.includes('dg-paragons-of-putrescence');
  const isMortarionsHammer = battle.selectedDetachmentIds.includes('dg-mortarions-hammer');

  const handleSelectPlague = (plagueId: NurglesGiftPlagueId) => {
    if (ng.selectedPlague === plagueId) return;
    const def = getPlagueDefinition(plagueId);
    updateBattleWithUndo((cur) => selectNurglesGiftPlague(cur, plagueId));
    triggerFactionFx({
      primitive: 'plague-aura',
      primary: '#84CC16',
      secondary: '#65A30D',
      titleZh: `納垢瘟疫：${def.nameZh}`,
      subtitleEn: `NURGLE'S GIFT · ${def.nameEn}`,
    });
    showToast(`☣️ 已切換納垢瘟疫：${def.nameZh} (${def.shortTagZh})`, 'success');
  };

  const handleToggleSurge = () => {
    updateBattleWithUndo((cur) => togglePlaguesurgeForRound(cur));
    if (!hasSurgeThisRound) {
      triggerFactionFx({
        primitive: 'plague-aura',
        primary: '#84CC16',
        secondary: '#65A30D',
        titleZh: `瘟疫湧動 +3" (${Math.min(12, rangeInfo.totalInches + 3)}")`,
        subtitleEn: "NURGLE'S GIFT · PLAGUESURGE",
      });
    }
    showToast(
      hasSurgeThisRound ? '已關閉本輪 +3" 瘟疫光環加成' : '☣️ 已啟動 +3" 瘟疫湧動光環加成！',
      'info'
    );
  };

  return (
    <section
      aria-label="死亡守衛納垢之賜光環面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#84CC16]/65 bg-gradient-to-br from-[#65A30D]/12 via-transparent to-[#84CC16]/8"
    >
      {/* Header + Live Contagion Range Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#65A30D] text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
            <Biohazard className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#A3E635] leading-tight">
                納垢之賜 (Nurgle&apos;s Gift)
              </h3>
              <span
                data-testid="dg-contagion-range-badge"
                className="px-2.5 py-0.5 rounded-full bg-[#84CC16] text-slate-950 font-mono-hud text-xs font-black inline-flex items-center gap-1 shadow-sm"
              >
                <Radio className="w-3.5 h-3.5" />
                第 {battle.round} 輪光環 {rangeInfo.totalInches}&quot;
              </span>
              <span className="px-2 py-0.5 rounded-full bg-red-500/20 border border-red-400/50 text-red-300 font-mono-hud text-[11px] font-black">
                固定：受染敵軍 -1 耐力 (T)
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
              自動追蹤回合距離（R1 3&quot; → R2 6&quot; → R3+ 9&quot;，上限 12&quot;）。光環內敵軍自動陷入 <b>[受染 (Afflicted)]</b>！
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleSurge}
          aria-pressed={hasSurgeThisRound}
          className={`px-2.5 py-1.5 rounded-xl border text-xs font-black inline-flex items-center gap-1 cursor-pointer transition shrink-0 ${
            hasSurgeThisRound
              ? 'border-[#A3E635] bg-[#84CC16]/25 text-[#D9F99D]'
              : 'border-[var(--border-strong)] bg-[var(--bg-inset)] hover:border-[#84CC16] text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          {hasSurgeThisRound ? '瘟疫湧動 +3" 啟用中' : '+3" 瘟疫湧動'}
        </button>
      </div>

      {/* Active Debuff Summary Strip */}
      <div className="rounded-xl border border-[#84CC16]/45 bg-[#65A30D]/15 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-[#ECFCCB]">
          ☣️ 當前生效減益：
          <span className="text-red-300 font-black"> -1 耐力 (T)</span> ＋{' '}
          <span className="text-[#BEF264] font-black">
            {activePlague.nameZh} ({activePlague.shortTagZh})
          </span>
        </div>
        <span className="text-[11px] text-[#D9F99D]/80 font-mono-hud">
          {activePlague.nameEn}
        </span>
      </div>

      {/* 3-Plague 1-Click Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {NURGLES_GIFT_PLAGUES.map((plague) => {
          const isSelected = ng.selectedPlague === plague.id;
          return (
            <button
              key={plague.id}
              type="button"
              onClick={() => handleSelectPlague(plague.id)}
              aria-pressed={isSelected}
              className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${
                isSelected
                  ? 'border-[#84CC16] bg-[#84CC16]/18 ring-2 ring-[#84CC16]/25'
                  : 'border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[#84CC16]/55'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-black text-[var(--text-main)]">
                  {plague.nameZh}
                </span>
                {isSelected && (
                  <CheckCircle2 className="w-4 h-4 text-[#A3E635] shrink-0" />
                )}
              </div>
              <div className="text-[11px] font-bold text-[#A3E635] mt-0.5">
                {plague.shortTagZh}
              </div>
              <div className="text-[10px] text-[var(--text-muted)] mt-1">
                {plague.recommendedVsZh}
              </div>
            </button>
          );
        })}
      </div>

      {/* Contextual Detachment Synergy Tip */}
      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border-main)] text-[11px] text-[var(--text-muted)]">
        {isVirulent && (
          <span>
            ✦ <b>劇毒病媒軍團</b>：我方佔領的黏性據點本身也散播瘟疫，進點敵軍即刻 <b>[受染]</b>！
          </span>
        )}
        {isChampions && (
          <span>
            ✦ <b>瘟疫冠軍</b>：每輪戰鬥開始皆可自由點上方按鈕切換本輪生效瘟疫！
          </span>
        )}
        {isParagons && (
          <span>
            ✦ <b>腐敗典範</b>：所有死亡守衛角色單位光環距離自動額外 <b>+3&quot;</b>（上限 12&quot;）！
          </span>
        )}
        {isMortarionsHammer && (
          <span>
            ✦ <b>莫塔里安之錘</b>：每輪開始別忘遠距點名距我軍 &gt;12&quot; 的敵軍直接陷入 <b>[受染]</b>！
          </span>
        )}
      </div>
    </section>
  );
};
