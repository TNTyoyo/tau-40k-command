import React, { useState } from 'react';
import { CORE_RULES } from '../../core/builder-engine.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { RAPID_INGRESS_ID, getStratagemBlockZh } from '../../core/reaction-bar.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { LiveUnitState } from '../../types/schema.ts';

const RAPID_INGRESS = CORE_RULES.coreStratagems.find((s) => s.id === RAPID_INGRESS_ID);

/**
 * Reserves of one army; a unit that arrives shows up in the shooting and fighting lists from then on.
 * askRapidIngress: whose CP pays when a unit arrives in the other player's turn. Once it is on the table the
 * Stratagem no longer counts as usable, so its CP has to be offered at the moment the unit arrives.
 */
export const ReservesList: React.FC<{
  owner: string;
  round: number;
  units: LiveUnitState[];
  onArrive: (instanceId: string) => void;
  askRapidIngress?: 'mine' | 'opponent' | false;
}> = ({ owner, round, units, onArrive, askRapidIngress = false }) => {
  const { asOneStep, battle, castStratagem, adjustCp, showToast, touchLocked, showTouchLockedToast } = useAppStore();
  const [askingId, setAskingId] = useState<string | null>(null);
  const waiting = units.filter(
    (u) => (u.deploymentStatus === 'strategic-reserves' || u.deploymentStatus === 'deep-strike') && !u.attachedToInstanceId
  );
  if (waiting.length === 0) return null;

  // 帶隊的領袖跟著同一隊進場，算一步
  const arrive = (id: string) =>
    units.filter((x) => x.instanceId === id || x.attachedToInstanceId === id).forEach((x) => onArrive(x.instanceId));
  const theirs = askRapidIngress === 'opponent';
  const cost = RAPID_INGRESS?.cp ?? 1;
  const cp = (theirs ? battle?.oppCp : battle?.myCp) ?? 0;
  const blockedZh = !askRapidIngress || !battle || !RAPID_INGRESS
    ? undefined
    : theirs
      ? cp < cost
        ? `CP 不足，需要 ${cost}，目前 ${cp}`
        : undefined
      : getStratagemBlockZh(battle, getFactionConfig(battle.factionId).baseline, RAPID_INGRESS);

  const arriveWithIngress = (u: LiveUnitState) => {
    if (!RAPID_INGRESS) return;
    if (touchLocked) {
      showTouchLockedToast();
      return;
    }
    asOneStep(() => {
      const res: { ok: boolean; error?: string } = theirs ? { ok: true } : castStratagem(RAPID_INGRESS, u.instanceId);
      if (theirs) adjustCp('opponent', -cost, `${owner}「快速介入」`);
      if (!res.ok) {
        showToast(`「快速介入」：${res.error ?? '現在不能用'}`, 'warn');
        return;
      }
      arrive(u.instanceId);
      showToast(`「${u.nameZh}」用「快速介入」進場，${theirs ? owner : ''}花 ${cost} CP`, 'success');
    });
    setAskingId(null);
  };

  return (
    <div data-testid="guided-reserves" className="rounded-xl border border-[var(--status-warn-border)] bg-[var(--bg-inset)] p-3 space-y-2">
      <div className="text-sm font-bold">{owner}還有 {waiting.length} 隊在預備隊</div>
      <p className="text-xs leading-relaxed text-[var(--text-muted)]">
        {round < 2
          ? '第 2 回合起才能進場。'
          : askRapidIngress
            ? `${theirs ? '在你的回合' : '在對手的回合'}進場，要用「快速介入」花 ${cost} CP。按「進場」會先問。`
            : '放上桌之後按「進場」，後面的步驟才會出現這一隊。'}
      </p>
      {waiting.map((u) => (
        <div key={u.instanceId} className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 text-sm font-semibold">
              {u.nameZh}
              <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">
                {u.deploymentStatus === 'deep-strike' ? '深打' : '策略預備隊'}
              </span>
            </span>
            <button
              type="button"
              disabled={round < 2}
              aria-label={`${u.nameZh} 進場`}
              aria-expanded={askRapidIngress ? askingId === u.instanceId : undefined}
              onClick={() =>
                askRapidIngress
                  ? setAskingId((id) => (id === u.instanceId ? null : u.instanceId))
                  : asOneStep(() => arrive(u.instanceId))
              }
              className="min-h-[44px] px-4 shrink-0 rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)] text-sm font-black cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              進場
            </button>
          </div>
          {askRapidIngress && askingId === u.instanceId && (
            <div data-testid="rapid-ingress-ask" className="space-y-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3">
              <p className="text-sm font-bold leading-relaxed">
                {blockedZh ? `現在不能用「快速介入」：${blockedZh}。` : `用「快速介入」進場嗎？${owner}目前有 ${cp} CP。`}
              </p>
              {!blockedZh && (
                <button
                  type="button"
                  data-testid="rapid-ingress-pay"
                  onClick={() => arriveWithIngress(u)}
                  className="w-full min-h-[48px] rounded-xl gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-sm font-black cursor-pointer"
                >
                  花 {cost} CP 進場
                </button>
              )}
              <button
                type="button"
                data-testid="rapid-ingress-free"
                onClick={() => {
                  asOneStep(() => arrive(u.instanceId));
                  setAskingId(null);
                }}
                className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] text-sm font-bold cursor-pointer"
              >
                已經付過，或用別的規則進場
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
