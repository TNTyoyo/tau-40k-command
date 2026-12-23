import React from 'react';
import { Check, Cog, Radio, Shield, Swords } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import type { AdmechDoctrinaId, AdmechHaloOverrideId } from '../../types/schema.ts';
import {
  ADMECH_DOCTRINAS,
  ADMECH_HALO_OVERRIDES,
  createInitialDoctrinaState,
  selectDoctrinaImperative,
  selectHaloOverride,
} from './doctrina-engine.ts';

/**
 * Interactive 11th Edition Adeptus Mechanicus Battle HUD Widget:
 * - Free-switch 2-card toggle for Doctrina Imperatives (Protector vs Conqueror, unlimited per-battle uses!).
 * - Clear 6" BATTLELINE Aura callout inside each card.
 * - Contextual Haloscreed Battle Clade Override quick bar when that detachment is active.
 */
export const DoctrinaImperativesWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();

  if (!battle || battle.factionId !== 'adeptus-mechanicus') return null;

  const state = battle.doctrinaImperatives ?? createInitialDoctrinaState(battle.round);
  const activeDef = ADMECH_DOCTRINAS[state.activeImperative];
  const isHaloscreed = battle.selectedDetachmentIds.includes('admech-haloscreed-battle-clade');
  const isEradication = battle.selectedDetachmentIds.includes('admech-eradication-cohort');

  const handleSelect = (id: AdmechDoctrinaId) => {
    if (state.activeImperative === id && state.selectedRound === battle.round) return;
    updateBattleWithUndo((cur) => selectDoctrinaImperative(cur, id));
    const def = ADMECH_DOCTRINAS[id];
    triggerFactionFx({
      primitive: 'tactical-sweep',
      primary: '#DC2626',
      secondary: '#D97706',
      titleZh: `教條指令：${def.nameZh}`,
      subtitleEn: `DOCTRINA IMPERATIVES · ${def.nameEn}`,
    });
    showToast(`⚙️ 已切換至【${def.nameZh} (${def.nameEn})】！`, 'success');
  };

  const handleHalo = (oid: AdmechHaloOverrideId) => {
    updateBattleWithUndo((cur) => selectHaloOverride(cur, oid));
    const def = ADMECH_HALO_OVERRIDES.find((o) => o.id === oid);
    if (def) {
      triggerFactionFx({
        primitive: 'tactical-sweep',
        primary: '#D97706',
        secondary: '#DC2626',
        titleZh: `光環覆寫：${def.nameZh}`,
        subtitleEn: 'HALOSCREED OVERRIDE',
      });
      showToast(`🔆 光環覆寫已啟動：${def.nameZh} (${def.shortEffectZh})！`, 'success');
    }
  };

  return (
    <section
      aria-label="機械修會教條指令互動面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#DC2626] bg-gradient-to-br from-[#DC2626]/16 via-transparent to-[#D97706]/12 ring-2 ring-[#DC2626]/20"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#DC2626] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Cog className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#FCA5A5] leading-tight">
                教條指令 (Doctrina Imperatives · R{battle.round})
              </h3>
              <span
                data-testid="admech-active-doctrina-badge"
                className={`px-2 py-0.5 rounded-full text-[11px] font-black border ${
                  state.activeImperative === 'conqueror'
                    ? 'bg-[#DC2626]/25 border-[#EF4444]/75 text-[#FECACA]'
                    : 'bg-[#D97706]/25 border-[#F59E0B]/75 text-[#FEF3C7]'
                }`}
              >
                本輪生效：{activeDef.nameZh} ({activeDef.nameEn})
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              每戰輪開始自由二選一（無次數限制）！記得讓核心輸出緊貼友軍 <b>BATTLELINE 戰線 6" 內</b>觸發強化光環。
            </p>
          </div>
        </div>
      </div>

      {/* Dual Imperative Toggle Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {(['protector', 'conqueror'] as AdmechDoctrinaId[]).map((did) => {
          const def = ADMECH_DOCTRINAS[did];
          const isActive = state.activeImperative === did;
          const isConqueror = did === 'conqueror';
          return (
            <button
              key={did}
              type="button"
              data-testid={`admech-doctrina-${did}`}
              data-active={isActive ? 'true' : 'false'}
              onClick={() => handleSelect(did)}
              className={`text-left rounded-xl p-3 border-2 transition-all cursor-pointer ${
                isActive
                  ? isConqueror
                    ? 'border-[#EF4444] bg-[#DC2626]/20 ring-2 ring-[#EF4444]/30 shadow-sm'
                    : 'border-[#F59E0B] bg-[#D97706]/20 ring-2 ring-[#F59E0B]/30 shadow-sm'
                  : 'border-[var(--border-main)] bg-[var(--bg-surface)]/75 opacity-75 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {isConqueror ? (
                    <Swords className="w-4 h-4 text-[#FCA5A5] shrink-0" />
                  ) : (
                    <Shield className="w-4 h-4 text-[#FCD34D] shrink-0" />
                  )}
                  <span className="text-xs sm:text-sm font-black text-[var(--text-primary)]">
                    {def.nameZh}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)] font-semibold hidden sm:inline">
                    {def.nameEn}
                  </span>
                </div>
                {isActive ? (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black inline-flex items-center gap-0.5 shrink-0 ${
                      isConqueror ? 'bg-[#DC2626] text-white' : 'bg-[#D97706] text-white'
                    }`}
                  >
                    <Check className="w-3 h-3" /> 生效中
                  </span>
                ) : (
                  <span className="text-[10px] text-[var(--text-muted)] font-bold shrink-0">
                    點擊切換
                  </span>
                )}
              </div>

              <p className="mt-1.5 text-[11px] text-[var(--text-secondary)] leading-snug">
                {def.coreEffectZh}
              </p>
              <div className="mt-2 rounded-lg bg-black/20 border border-white/10 px-2 py-1 text-[10px] font-bold text-[#FDE68A] leading-snug">
                📡 戰線 6&quot; 光環：{def.battlelineAuraZh}
              </div>
            </button>
          );
        })}
      </div>

      {/* Contextual Detachment Strip */}
      {isHaloscreed && (
        <div className="rounded-xl border border-[#D97706]/50 bg-[#D97706]/10 p-2.5 space-y-1.5">
          <div className="text-[11px] font-black text-[#FCD34D] flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5" /> 光環信條覆寫模組 (HALO OVERRIDE · 1k 選 1 隊／2k 選 2 隊／3k 選 3 隊)：
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ADMECH_HALO_OVERRIDES.map((ov) => {
              const selected = state.activeHaloOverride === ov.id;
              return (
                <button
                  key={ov.id}
                  type="button"
                  data-testid={`admech-halo-${ov.id}`}
                  onClick={() => handleHalo(ov.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#D97706] border-[#F59E0B] text-white'
                      : 'bg-[var(--bg-surface)] border-[var(--border-main)] text-[var(--text-secondary)] hover:border-[#D97706]'
                  }`}
                >
                  {ov.nameZh} ({ov.shortEffectZh})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isEradication && (
        <div className="text-[11px] font-bold text-[#FECACA] bg-[#DC2626]/15 border border-[#DC2626]/40 rounded-lg px-2.5 py-1.5">
          ✦ 殲滅大隊加成：全軍護教軍 (SKITARII) 於護衛指令重擲命中 1、征服指令重擲致傷 1！
        </div>
      )}
    </section>
  );
};
