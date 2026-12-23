import React from 'react';
import { Check, Dices, Flame, Radio, Skull } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import {
  CK_DREAD_ABILITIES,
  createInitialHarbingersState,
  isDreadActivationRound,
  rollRandomDreadPair,
  toggleDreadAbility,
} from './harbingers-engine.ts';

/**
 * Interactive 11th Edition Chaos Knights Battle HUD Widget:
 * - Always highlights permanent Deathly Terror (9" Aura: enemy Ld -1; 12" if Dominion active).
 * - Prompts at Battle Rounds 1, 2, 4 to either pick 1 Dread ability manually OR roll 2D6 for 2 random abilities.
 * - Displays all 6 Dread abilities (Despair/Doom/Darkness/Dismay/Delirium/Dominion) illuminated until end of battle.
 */
export const HarbingersOfDreadWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();

  if (!battle || battle.factionId !== 'chaos-knights') return null;

  const state = battle.harbingersOfDread ?? createInitialHarbingersState();
  const isTraitoris = battle.selectedDetachmentIds.includes('ck-traitoris-lance');
  const isInfernal = battle.selectedDetachmentIds.includes('ck-infernal-lance');
  const hasDominion = state.activeDreadIds.includes('dominion');
  const auraInches = hasDominion ? '12"' : '9"';
  const roundNeedsPick =
    isDreadActivationRound(battle.round) && !state.resolvedRounds.includes(battle.round);

  const handleRandom2D6 = () => {
    let summary = '';
    updateBattleWithUndo((cur) => {
      const res = rollRandomDreadPair(cur);
      const names =
        res.added.length > 0
          ? res.added.map((d) => `${d.dieValue} ${d.nameZh}`).join(' ＋ ')
          : '重複項目（無額外效果）';
      summary = `2D6=${res.rolls[0]}, ${res.rolls[1]} → ${names}`;
      return res.nextBattle;
    });
    triggerFactionFx({
      primitive: 'plague-aura',
      primary: '#7C3AED',
      secondary: '#DC2626',
      titleZh: '恐懼使者降臨',
      subtitleEn: 'HARBINGERS OF DREAD',
    });
    showToast(`🎲 恐懼使者隨機覺醒：${summary}`, 'success');
  };

  return (
    <section
      aria-label="混沌騎士恐懼使者互動面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#991B1B] bg-gradient-to-br from-[#581C87]/22 via-transparent to-[#991B1B]/18 ring-2 ring-[#991B1B]/25"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#991B1B] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Skull className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#FCA5A5] leading-tight">
                恐懼使者 (Harbingers of Dread · R{battle.round})
              </h3>
              <span
                data-testid="ck-dread-count-badge"
                className="px-2 py-0.5 rounded-full bg-[#7F1D1D]/35 border border-[#EF4444]/65 text-[#FECACA] text-[11px] font-black"
              >
                已啟動恐懼：{state.activeDreadIds.length} / 6
              </span>
              {roundNeedsPick && (
                <span
                  data-testid="ck-round-prompt-badge"
                  className="px-2 py-0.5 rounded-full bg-[#9333EA]/30 border border-[#C084FC]/70 text-[#F3E8FF] text-[10px] font-black animate-pulse"
                >
                  ⚡ R{battle.round} 可新增恐懼（自選 1 或擲 2D6 拿 2！）
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              於 <b>R1、R2、R4</b> 戰輪開始時，選擇「點擊卡片自選 1 項」或「隨機擲 2D6 拿 2 項」恐懼能力，亮燈後持續生效至終局（不重複疊加）！
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="ck-roll-2d6-btn"
          onClick={handleRandom2D6}
          className="px-3 py-1.5 rounded-lg bg-[#9333EA] hover:bg-[#7E22CE] text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
        >
          <Dices className="w-3.5 h-3.5" /> 隨機擲 2D6 拿 2 項
        </button>
      </div>

      {/* Permanent Passive: Deathly Terror */}
      <div className="rounded-xl border border-[#EF4444]/55 bg-[#7F1D1D]/20 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-[#F87171] shrink-0" />
          <span className="font-black text-[#FECACA]">
            常駐生效：致命恐懼 Deathly Terror（{auraInches} 光環）
          </span>
          <span className="text-[var(--text-secondary)]">
            — {auraInches} 內敵軍領導力 Ld 惡化 1{state.activeDreadIds.includes('despair') ? '（疊加絕望為 -2 Ld！）' : ''}
          </span>
        </div>
        {state.lastRandomRoll && (
          <span
            data-testid="ck-last-roll"
            className="px-2 py-0.5 rounded bg-black/30 border border-white/15 font-mono-hud text-[10px] text-[#E9D5FF]"
          >
            上次 2D6：{state.lastRandomRoll[0]} ＋ {state.lastRandomRoll[1]}
          </span>
        )}
      </div>

      {/* 6 Dread Abilities Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {CK_DREAD_ABILITIES.map((dread) => {
          const active = state.activeDreadIds.includes(dread.id);
          return (
            <button
              key={dread.id}
              type="button"
              data-testid={`ck-dread-${dread.id}`}
              data-active={active ? 'true' : 'false'}
              onClick={() => {
                updateBattleWithUndo((cur) => toggleDreadAbility(cur, dread.id));
                if (!active) {
                  triggerFactionFx({
                    primitive: 'plague-aura',
                    primary: '#7C3AED',
                    secondary: '#DC2626',
                    titleZh: `恐懼覺醒：${dread.nameZh}`,
                    subtitleEn: `HARBINGERS OF DREAD · ${dread.nameEn}`,
                  });
                }
              }}
              className={`text-left rounded-xl p-2.5 border-2 transition-all cursor-pointer ${
                active
                  ? 'border-[#C084FC] bg-gradient-to-br from-[#7E22CE]/25 to-[#991B1B]/20 ring-1 ring-[#C084FC]/40 shadow-sm'
                  : 'border-[var(--border-main)] bg-[var(--bg-surface)]/70 opacity-75 hover:opacity-100 hover:border-[#EF4444]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-black text-[var(--text-primary)]">
                  [{dread.dieValue}] {dread.nameZh}{' '}
                  <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                    {dread.nameEn}
                  </span>
                </span>
                {active ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#9333EA] text-white text-[10px] font-black inline-flex items-center gap-0.5 shrink-0">
                    <Check className="w-3 h-3" /> 生效中
                  </span>
                ) : (
                  <span className="text-[10px] text-[var(--text-muted)] font-bold shrink-0">
                    點擊自選
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-secondary)] leading-snug">
                {dread.effectZh}
              </p>
            </button>
          );
        })}
      </div>

      {/* Contextual Detachment Reminder */}
      {isTraitoris && (
        <div className="text-[11px] font-bold text-[#E9D5FF] bg-[#7E22CE]/20 border border-[#A855F7]/50 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
          <Skull className="w-3.5 h-3.5 text-[#C084FC] shrink-0" />
          叛徒矛陣特權 (Paragons of Terror)：第 1 戰輪開始決定完恐懼能力後，可額外免費自選 +1 項不重複恐懼能力！
        </div>
      )}
      {isInfernal && (
        <div className="text-[11px] font-bold text-[#FECACA] bg-[#991B1B]/20 border border-[#EF4444]/45 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
          <Flame className="w-3.5 h-3.5 text-[#F87171] shrink-0" />
          煉獄矛陣 (Malefic Surge)：指揮階段可讓單位檢定 Ld（失敗扣 D3 致命傷）取得賦能標記，三選一爆發：+3&quot; M ／ 致命或連擊 1 ／ 5++ 或 6+ FNP！
        </div>
      )}
    </section>
  );
};
