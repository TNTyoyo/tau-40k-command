import React, { useEffect, useState } from 'react';
import {
  changesChargeRoll,
  chargeInches,
  ENGAGEMENT_INCHES,
  getChargeReminders,
  getChargeUnits,
  isPaymentUndone,
  markCharge,
  mentionsChargeReroll,
  rollCharge,
  type ChargeUnit,
} from '../../core/charge-roll.ts';
import { moveLimitZh } from '../../core/move-kind.ts';
import { getWargearNotes } from '../../core/roll-reminders.ts';
import { getTeachingStages } from '../../core/teaching-stages.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState, ArmyRoster, FactionBaselineData } from '../../types/schema.ts';
import { CommandRerollHint } from './CommandRerollHint.tsx';

const RESULT_ZH = { charged: '✓ 衝到了', failed: '沒衝到' } as const;
const TOTALS = Array.from({ length: 11 }, (_, i) => i + 2);
const plainButton =
  'min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-black cursor-pointer';

interface Roll {
  total: number;
  /** 用手機擲的才有兩顆的點數 */
  dice?: [number, number];
  rerolled: boolean;
}

/** 選一隊 → 擲 2D6 → 看能衝多遠 → 記下有沒有衝到。 */
export const ChargeRollList: React.FC<{
  battle: ActiveBattleState;
  roster: ArmyRoster;
  baseline: FactionBaselineData;
}> = ({ battle, roster, baseline }) => {
  const { updateBattleWithUndo, touchLocked, showTouchLockedToast } = useAppStore();
  const [openId, setOpenId] = useState<string>();
  const [roll, setRoll] = useState<Roll>();
  const [ownDice, setOwnDice] = useState(false);
  const [rerolling, setRerolling] = useState(false);
  const [modifier, setModifier] = useState(0);
  /** 花 CP 重擲前的點數，按「復原」時放回去 */
  const [paid, setPaid] = useState<{ ledgerId: string; before: Roll }>();
  const undone = paid !== undefined && isPaymentUndone(paid.ledgerId, battle.cpLedger);
  useEffect(() => {
    if (!undone) return;
    setRoll(paid.before);
    setRerolling(false);
    setPaid(undefined);
  }, [undone]);

  const groups = getChargeUnits(battle.liveUnits);
  const guard = (fn: () => void) => () => (touchLocked ? showTouchLockedToast() : fn());
  const reset = () => {
    setRoll(undefined);
    setOwnDice(false);
    setRerolling(false);
    setModifier(0);
    setPaid(undefined);
  };
  const record = (group: ChargeUnit, result: ChargeUnit['result']) => {
    updateBattleWithUndo((b) => ({ ...b, liveUnits: markCharge(b.liveUnits, group, result) }));
    reset();
    if (result) setOpenId(undefined);
  };
  const phoneRoll = () => {
    const dice = rollCharge();
    setRoll({ total: dice[0] + dice[1], dice, rerolled: rerolling });
    setRerolling(false);
  };
  /** 重擲：用手機的直接再擲，自己擲的回去填新的總和 */
  const reroll = () => {
    if (roll?.dice) {
      const dice = rollCharge();
      setRoll({ total: dice[0] + dice[1], dice, rerolled: true });
      return;
    }
    setRoll(undefined);
    setRerolling(true);
    setOwnDice(true);
  };

  const commandReroll = () => {
    const entry = useAppStore.getState().battle?.cpLedger[0];
    if (entry && roll) setPaid({ ledgerId: entry.id, before: roll });
    reroll();
  };

  const renderPanel = (group: ChargeUnit) => {
    if (group.result) {
      return (
        <div className="space-y-2">
          <p className="text-sm leading-relaxed">
            {group.result === 'charged' ? '這隊近戰時會先打。' : '這隊這回合已經擲過衝鋒。'}
          </p>
          <button type="button" data-testid="charge-undo" onClick={guard(() => record(group, undefined))} className={plainButton}>
            記錯了，重來
          </button>
        </div>
      );
    }
    const all = getChargeReminders({
      battle,
      baseline,
      group,
      detachmentIds: getTeachingStages(battle).armyRules ? battle.selectedDetachmentIds : [],
      notesOf: (u) => getWargearNotes(roster, baseline, u),
    });
    // 擲完之後，「能不能衝鋒」已經不用看了
    const reminders = roll ? all.filter((r) => changesChargeRoll(r.textZh)) : all;
    const inches = roll ? chargeInches(roll.total, modifier) : 0;
    return (
      <div className="space-y-2.5">
        {!roll && !rerolling && (
          <p className="text-sm leading-relaxed">
            先確認：離敵人 12&quot; 內、還沒貼到敵人，這回合也沒有突進或撤退。
          </p>
        )}
        {reminders.length > 0 && (
          <div data-testid="charge-reminders" className="rounded-xl bg-[var(--bg-inset)] px-3 py-2 space-y-1 text-xs leading-relaxed">
            <b>這隊可能有的規則，請自行確認條件：</b>
            {reminders.map((r) => (
              <p key={r.id}>
                <b>{r.labelZh}：</b>
                {r.textZh}
              </p>
            ))}
          </div>
        )}
        {!roll && (
          <>
            <button
              type="button"
              data-testid="charge-roll"
              onClick={guard(phoneRoll)}
              className="w-full min-h-[48px] rounded-xl bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black cursor-pointer"
            >
              用手機擲 2D6
            </button>
            {ownDice ? (
              <div className="space-y-1.5">
                <p className="text-sm font-bold">{rerolling ? '重擲後，' : ''}兩顆加起來是多少？</p>
                <div className="grid grid-cols-6 gap-1.5">
                  {TOTALS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      data-testid={`charge-total-${n}`}
                      onClick={guard(() => {
                        setRoll({ total: n, rerolled: rerolling });
                        setRerolling(false);
                      })}
                      className={plainButton}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <button type="button" data-testid="charge-own-dice" onClick={() => setOwnDice(true)} className={`${plainButton} w-full`}>
                我自己擲，填總和
              </button>
            )}
          </>
        )}
        {roll && (
          <>
            <div data-testid="charge-result" aria-live="polite" className="space-y-1">
              <p className="text-sm">
                {roll.rerolled ? '重擲後：' : ''}
                {roll.dice ? `${roll.dice[0]} ＋ ${roll.dice[1]} ＝ ${roll.total}` : `擲出 ${roll.total}`}
                {modifier !== 0 && `，加成 ${modifier > 0 ? '+' : ''}${modifier}`}
              </p>
              <p className="text-xl font-black">最多衝 {inches}&quot;</p>
              <p className="text-sm leading-relaxed">
                離你 <b>{inches}&quot; 內</b>的敵人才能選來衝，不能先扣掉 {ENGAGEMENT_INCHES}&quot;。衝完要停在他 {ENGAGEMENT_INCHES}&quot;
                內才算成功；中間有地形要繞路，實際走的距離也算。
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-bold">規則加減</span>
              <span className="flex items-center gap-2">
                <button type="button" aria-label="衝鋒距離減 1" onClick={() => setModifier((m) => Math.max(-3, m - 1))} className={`${plainButton} min-w-[44px]`}>
                  −
                </button>
                <b data-testid="charge-modifier" className="w-8 text-center">{modifier > 0 ? `+${modifier}` : modifier}</b>
                <button type="button" aria-label="衝鋒距離加 1" onClick={() => setModifier((m) => Math.min(3, m + 1))} className={`${plainButton} min-w-[44px]`}>
                  ＋
                </button>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="charge-success"
                onClick={guard(() => record(group, 'charged'))}
                className="min-h-[48px] rounded-xl bg-[var(--faction-primary)] text-[var(--faction-on-primary)] font-black cursor-pointer"
              >
                衝到了
              </button>
              <button type="button" data-testid="charge-fail" onClick={guard(() => record(group, 'failed'))} className={plainButton}>
                沒衝到
              </button>
            </div>
            {roll.rerolled ? (
              <p className="text-xs leading-relaxed">已經重擲過，同一次衝鋒不能再重擲。</p>
            ) : (
              <>
                {mentionsChargeReroll(reminders) && (
                  <button type="button" data-testid="charge-ability-reroll" onClick={guard(reroll)} className={`${plainButton} w-full`}>
                    用上面的規則，兩顆一起重擲
                  </button>
                )}
                <CommandRerollHint
                  battle={battle}
                  by="mine"
                  targetInstanceId={group.id}
                  titleZh="不夠遠？"
                  howZh="兩顆要一起重擲，不能只挑一顆。"
                  afterZh={roll.dice ? '已經幫你重擲。' : '把新的總和填進來。'}
                  checkZh="剛擲完、還沒移動；這隊沒有在震懾中，這階段也沒用過別的計謀。"
                  onUsed={commandReroll}
                />
              </>
            )}
          </>
        )}
      </div>
    );
  };

  if (groups.length === 0) return null;
  return (
    <div data-testid="charge-roll-list" className="space-y-1.5">
      <div className="text-xs font-bold text-[var(--text-muted)]">點要衝鋒的隊伍，一次一隊；不衝的不用點</div>
      {groups.map((group) => {
        const open = openId === group.id;
        const limitZh = group.result ? undefined : moveLimitZh(group.members, 'charge');
        return (
          <div key={group.id} data-testid="charge-unit" data-result={group.result ?? ''} className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)]">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => {
                reset();
                setOpenId(open ? undefined : group.id);
              }}
              className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left text-sm font-semibold cursor-pointer"
            >
              <span>
                {group.nameZh}
                {limitZh && (
                  <span data-testid="charge-unit-limit" className="block text-[13px] font-bold text-[var(--status-warn-text)]">
                    {limitZh}
                  </span>
                )}
              </span>
              {group.result && (
                <span className={`shrink-0 text-xs font-bold ${group.result === 'charged' ? 'text-emerald-500' : 'text-[var(--text-muted)]'}`}>
                  {RESULT_ZH[group.result]}
                </span>
              )}
            </button>
            {open && <div className="px-3 pb-3 pt-2 border-t border-[var(--border-main)] bg-[var(--bg-surface)] rounded-b-xl">{renderPanel(group)}</div>}
          </div>
        );
      })}
    </div>
  );
};
