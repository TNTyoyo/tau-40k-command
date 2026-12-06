import React from 'react';
import { BookOpen, Crown, Rocket, Sparkles } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';

/**
 * Compact 11th Edition Ultramarines Battle HUD Widget (displayed alongside inherited CombatDoctrinesWidget):
 * - Highlights Blade of Ultramar "Mastered Doctrines" (+1 reuse to Assault / Devastator / Tactical when Marneus Calgar is in army).
 * - Highlights Roboute Guilliman (Author of the Codex 12" extra doctrine & Primarch of the XIII 6" reroll 1s) if fielded.
 * - Highlights Marneus Calgar (Master Tactician 9" extra doctrine & Thunderhawk Insertion Deep Strike grant) if fielded.
 */
export const UltramarinesCodexWidget: React.FC = () => {
  const { battle } = useAppStore();

  if (!battle || battle.factionId !== 'ultramarines') return null;

  const isBladeOfUltramar = battle.selectedDetachmentIds.includes('um-blade-of-ultramar');
  const activeUnitIds = new Set(
    battle.liveUnits.filter((u) => u.deploymentStatus !== 'destroyed').map((u) => u.unitId)
  );
  const allUnitIds = new Set(battle.liveUnits.map((u) => u.unitId));
  const hasGuilliman = activeUnitIds.has('sm-roboute-guilliman');
  const hasCalgarAlive = activeUnitIds.has('sm-marneus-calgar');
  const hasCalgarInArmy = allUnitIds.has('sm-marneus-calgar');

  return (
    <section
      aria-label="極限戰士阿斯塔特聖典互動提醒面板"
      data-testid="um-codex-widget"
      className="tac-card p-3 sm:p-3.5 space-y-2 border-2 border-[#1D4ED8] bg-gradient-to-br from-[#1D4ED8]/18 via-transparent to-[#F59E0B]/12 ring-1 ring-[#1D4ED8]/25"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[#1D4ED8] text-[#FDE68A] flex items-center justify-center shrink-0 shadow-sm">
            <BookOpen className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-black text-[#93C5FD] leading-tight">
              極限戰士 · 聖典精研與基因原體光環 (Sons of Guilliman)
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              與上方「作戰準則 (Combat Doctrines)」連動：精通準則可額外複用，原體與戰團長可為周圍單位開啟第二準則！
            </p>
          </div>
        </div>
        {isBladeOfUltramar && (
          <span
            data-testid="um-mastered-doctrines-badge"
            className={`px-2 py-0.5 rounded-full text-[11px] font-black border shrink-0 ${
              hasCalgarInArmy
                ? 'bg-[#F59E0B]/25 border-[#FBBF24]/70 text-[#FEF3C7]'
                : 'bg-[var(--bg-elevated)] border-[var(--border-main)] text-[var(--text-muted)]'
            }`}
          >
            {hasCalgarInArmy
              ? '⚔️ 奧特拉瑪之刃：三準則皆 +1 次（2/2）'
              : '⚠️ 奧特拉瑪之刃：未編入卡爾加（無額外次數）'}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {/* Guilliman Card */}
        <div
          className={`rounded-lg border px-2.5 py-2 text-[11px] ${
            hasGuilliman
              ? 'border-[#F59E0B]/60 bg-[#F59E0B]/10 text-[var(--text-primary)]'
              : 'border-[var(--border-main)] bg-[var(--bg-surface)]/70 text-[var(--text-muted)]'
          }`}
        >
          <div className="font-black text-[#FCD34D] flex items-center gap-1 mb-0.5">
            <Crown className="w-3.5 h-3.5" /> 羅伯特·基里曼 (Roboute Guilliman)
            {hasGuilliman && (
              <span className="ml-auto text-[10px] px-1.5 py-0.2 rounded bg-[#F59E0B]/25 text-[#FEF3C7]">
                在場生效
              </span>
            )}
          </div>
          <p className="leading-snug">
            <b>聖典著者 (Author of the Codex)：</b>12&quot; 內友軍可於指揮階段額外獲得 1 項準則；
            <b>第十三軍團原體：</b>6&quot; 內友軍攻擊重擲命中 1 與致傷 1（具 5+ FNP、W16 OC4）。
          </p>
        </div>

        {/* Calgar Card */}
        <div
          className={`rounded-lg border px-2.5 py-2 text-[11px] ${
            hasCalgarAlive
              ? 'border-[#3B82F6]/60 bg-[#1D4ED8]/15 text-[var(--text-primary)]'
              : 'border-[var(--border-main)] bg-[var(--bg-surface)]/70 text-[var(--text-muted)]'
          }`}
        >
          <div className="font-black text-[#93C5FD] flex items-center gap-1 mb-0.5">
            <Sparkles className="w-3.5 h-3.5" /> 馬爾涅烏斯·卡爾加 (Marneus Calgar)
            {hasCalgarAlive && (
              <span className="ml-auto text-[10px] px-1.5 py-0.2 rounded bg-[#1D4ED8]/35 text-[#DBEAFE]">
                在場生效
              </span>
            )}
          </div>
          <p className="leading-snug">
            <b>戰術大師 (Master Tactician)：</b>9&quot; 內 1 隊友軍額外享有 1 項準則；
            <span className="inline-flex items-center gap-0.5 font-bold text-[#BFDBFE]">
              <Rocket className="w-3 h-3 inline" /> 雷鷹空降 (Thunderhawk Insertion)：
            </span>
            宣告編制階段指定 1 隊重甲/幽影/戰術小隊獲得深打！
          </p>
        </div>
      </div>
    </section>
  );
};
