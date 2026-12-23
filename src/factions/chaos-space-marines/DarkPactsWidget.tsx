import React, { useState } from 'react';
import { Flame, ShieldAlert, Skull, Sparkles, Zap } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';

type DarkPactChoice = 'lethal' | 'sustained';

/**
 * Interactive 11th Edition Chaos Space Marines "Dark Pacts (黑暗契約)" Battle HUD Widget.
 * Appears in Shooting & Fight phases:
 * - 1-tap choice between [LETHAL HITS] (anti-armor) and [SUSTAINED HITS 1] (anti-horde/volume).
 * - Crisp Leadership test reminder (fail = D3 MW, Chaos Icon re-rolls, still gain the buff!).
 * - Context-aware detachment strip (Veterans Focus of Hatred / Pactbound 5+ Crits / Renegade Warband notice).
 */
export const DarkPactsWidget: React.FC = () => {
  const { battle, updateBattleWithUndo, showToast, triggerFactionFx } = useAppStore();
  const [selectedPact, setSelectedPact] = useState<DarkPactChoice>('sustained');

  if (!battle || battle.factionId !== 'chaos-space-marines') return null;

  const isRenegadeWarband = battle.selectedDetachmentIds.includes('csm-renegade-warband');
  const isVeterans = battle.selectedDetachmentIds.includes('csm-veterans-of-the-long-war');
  const isPactbound = battle.selectedDetachmentIds.includes('csm-pactbound-zealots');
  const isSoulforged = battle.selectedDetachmentIds.includes('csm-soulforged-warpack');
  const hasHelbrute = battle.liveUnits.some(
    (lu) => lu.unitId === 'csm-helbrute' && lu.deploymentStatus === 'board'
  );

  const handleLogPact = () => {
    const label =
      selectedPact === 'lethal'
        ? '[致命命中 (LETHAL HITS)]'
        : '[持續命中 1 (SUSTAINED HITS 1)]';
    updateBattleWithUndo((cur) => ({
      ...cur,
      logs: [
        {
          id: `log-dark-pact-${Date.now()}`,
          round: cur.round,
          turn: cur.activeTurn,
          phase: cur.phase,
          timestamp: new Date().toISOString(),
          message: `🔥 黑暗契約發動：選擇 ${label}（請先擲領導力檢定；失敗受 D3 致命傷，仍照常獲得增益！）`,
        },
        ...cur.logs,
      ],
    }));
    triggerFactionFx({
      primitive: 'electric-surge',
      primary: '#DC2626',
      secondary: '#F59E0B',
      titleZh: `黑暗契約啟動：${selectedPact === 'lethal' ? '致命命中' : '持續命中 1'}`,
      subtitleEn: 'DARK PACTS',
    });
    showToast(`🔥 已於戰報記錄黑暗契約：${label}`, 'success');
  };

  if (isRenegadeWarband) {
    return (
      <section
        aria-label="叛徒戰幫棄絕契約提示"
        className="tac-card p-3.5 sm:p-4 border-2 border-amber-500/50 bg-amber-500/10 space-y-1.5"
      >
        <div className="flex items-center gap-2 text-amber-400 font-black text-sm">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          叛徒戰幫 (Renegade Warband) · 不為人奴
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          本分遣隊已棄絕「黑暗契約」，改享全遠程 [突擊] 與每回合指定「血仇目標」全重擲命中；若需 [致命命中] 或 [持續命中 1]，可花 1 CP 發動計謀「火力不落人後 (Never Outgunned)」。
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="混沌星際戰士黑暗契約互動面板"
      className="tac-card p-3.5 sm:p-4 space-y-3 border-2 border-[#DC2626]/65 bg-gradient-to-br from-[#DC2626]/10 via-transparent to-[#F59E0B]/10"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#DC2626] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Flame className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#F59E0B] leading-tight">
                黑暗契約 (Dark Pacts)
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-[#DC2626]/20 border border-[#DC2626]/50 text-[#FCA5A5] font-mono-hud text-[11px] font-black">
                {battle.phase === 'shooting' ? '射擊階段觸發' : '近戰階段觸發'}
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              每次宣告射擊或近戰皆可二選一！先擲領導力檢定（具 <b>混沌聖徽</b> 可重擲），失敗受 D3 致命傷但<b>仍照常獲得增益</b>。
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogPact}
          className="px-3 py-1.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" /> 記錄本次契約
        </button>
      </div>

      {/* 1-Tap Choice Toggle */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setSelectedPact('lethal');
            triggerFactionFx({
              primitive: 'electric-surge',
              primary: '#DC2626',
              secondary: '#F59E0B',
              titleZh: '黑暗契約：致命命中',
              subtitleEn: 'DARK PACTS · LETHAL HITS',
            });
          }}
          aria-pressed={selectedPact === 'lethal'}
          className={`p-3 rounded-xl border-2 text-left transition cursor-pointer ${
            selectedPact === 'lethal'
              ? 'border-[#F59E0B] bg-[#F59E0B]/15 ring-2 ring-[#F59E0B]/30'
              : 'border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[#F59E0B]/50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-black text-[#F59E0B] inline-flex items-center gap-1.5">
              <Skull className="w-4 h-4 shrink-0" />
              [致命命中 (LETHAL HITS)]
            </span>
            {selectedPact === 'lethal' && (
              <span className="px-1.5 py-0.5 rounded bg-[#F59E0B] text-slate-950 font-mono-hud text-[10px] font-black">
                已選定
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] mt-1">
            命中擲出 <b>6</b> 直接自動致傷！打高耐坦克／巨獸（需 5+ 才致傷）時首選。
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedPact('sustained');
            triggerFactionFx({
              primitive: 'electric-surge',
              primary: '#DC2626',
              secondary: '#F59E0B',
              titleZh: '黑暗契約：持續命中 1',
              subtitleEn: 'DARK PACTS · SUSTAINED HITS 1',
            });
          }}
          aria-pressed={selectedPact === 'sustained'}
          className={`p-3 rounded-xl border-2 text-left transition cursor-pointer ${
            selectedPact === 'sustained'
              ? 'border-[#DC2626] bg-[#DC2626]/15 ring-2 ring-[#DC2626]/30'
              : 'border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[#DC2626]/50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-black text-[#F87171] inline-flex items-center gap-1.5">
              <Zap className="w-4 h-4 shrink-0" />
              [持續命中 1 (SUSTAINED HITS 1)]
            </span>
            {selectedPact === 'sustained' && (
              <span className="px-1.5 py-0.5 rounded bg-[#DC2626] text-white font-mono-hud text-[10px] font-black">
                已選定
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] mt-1">
            命中擲出 <b>6</b> 額外多送 <b>+1 命中</b>！掃蕩步兵、海量攻擊或高力量武器首選。
          </p>
        </button>
      </div>

      {/* Contextual Synergy Strip */}
      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border-main)] text-[11px] text-[var(--text-muted)]">
        {hasHelbrute && (
          <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/50 text-amber-300 font-bold">
            ⚡ 地獄蠻獸 6&quot; 光環在場：範圍內友軍同時享有 [致命命中] ＋ [持續命中 1]！
          </span>
        )}
        {isVeterans && (
          <span>
            ✦ <b>漫長戰爭老兵</b>：攻擊本回合「仇恨焦點」全重擲命中，可放膽撈 6 爆擊！
          </span>
        )}
        {isPactbound && (
          <span>
            ✦ <b>契約狂熱者</b>：四神印記通過領導檢定即可解鎖 <b>5+ 爆擊</b>（無分重擲命中 1）！
          </span>
        )}
        {isSoulforged && (
          <span>
            ✦ <b>魂鑄戰群</b>：惡魔載具可追加「契約超載」（領導 -1）換取遠程致傷 +1／近戰攻擊 +2！
          </span>
        )}
      </div>
    </section>
  );
};
