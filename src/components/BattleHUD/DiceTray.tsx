import React, { useEffect, useState } from 'react';
import { Dices } from 'lucide-react';
import { isTrayPass, pickDie, rerollableFails, type CommandReroll, type TrayCheck, type TrayDie } from '../../core/dice-tray.ts';

const SMALL_BUTTON =
  'min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

export const TrayStepper: React.FC<{
  labelZh: string;
  value: number;
  max: number;
  min?: number;
  signed?: boolean;
  onChange: (v: number) => void;
}> = ({ labelZh, value, max, min = 0, signed, onChange }) => (
  <div className="flex items-center justify-between gap-2">
    <span className="min-w-0 flex-1 text-[13px] font-bold leading-snug">{labelZh}</span>
    <span className="flex items-center gap-1.5 shrink-0">
      <button type="button" aria-label={`${labelZh}：減 1`} disabled={value <= min} onClick={() => onChange(value - 1)} className={`${SMALL_BUTTON} min-w-[44px]`}>
        −
      </button>
      <span className="w-8 text-center text-base font-black tabular-nums">{signed && value > 0 ? `+${value}` : value}</span>
      <button type="button" aria-label={`${labelZh}：加 1`} disabled={value >= max} onClick={() => onChange(value + 1)} className={`${SMALL_BUTTON} min-w-[44px]`}>
        +
      </button>
    </span>
  </div>
);

/** 用手機擲這一步的骰子：每顆標過或沒過，點選就能只重擲那幾顆，成功數由外面自動填。 */
export const DiceTray: React.FC<{
  /** 還沒擲就是 null */
  dice: TrayDie[] | null;
  check: TrayCheck;
  rollZh: string;
  /** 過了叫什麼：命中、致傷、擋下 */
  passZh: string;
  /** 暴擊有額外效果時才標出來 */
  markCrits: boolean;
  /** 擲完的一句總結 */
  summaryZh?: string;
  /** 這把武器本來就能重擲時說清楚 */
  rerollNoteZh?: string;
  /** 這把武器本來就能重擲好幾顆；不是的話，要先說有別的規則才給按 */
  freeReroll?: boolean;
  /** 花了「指揮重擲」：只能挑 1 顆，擲完全部鎖住 */
  commandReroll?: CommandReroll;
  /** 還沒擲時，按鈕上面先說或先填的東西 */
  beforeRoll?: React.ReactNode;
  /** 少用的調整（±1、改顆數），放在最下面；擲完再改會重新判定 */
  options?: React.ReactNode;
  onRoll: () => void;
  onReroll: (picked: ReadonlySet<number>) => void;
}> = ({ dice, check, rollZh, passZh, markCrits, summaryZh, rerollNoteZh, freeReroll = false, commandReroll, beforeRoll, options, onRoll, onReroll }) => {
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set());
  const [hasRule, setHasRule] = useState(freeReroll);
  // 付點數之前選好的幾顆不能帶進來
  useEffect(() => setPicked(new Set()), [commandReroll]);
  const canPick = commandReroll ? commandReroll === 'ready' : hasRule;
  const roll = () => {
    setPicked(new Set());
    setHasRule(freeReroll);
    onRoll();
  };
  if (!dice) {
    return (
      <div className="space-y-2">
        {beforeRoll}
        <button
          type="button"
          data-testid="dice-tray-roll"
          onClick={roll}
          className="w-full min-h-[48px] rounded-xl bg-[var(--faction-primary)] text-[var(--faction-on-primary)] px-3 text-base font-black inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Dices className="w-5 h-5 shrink-0" /> {rollZh}
        </button>
        {options}
      </div>
    );
  }

  const reroll = (which: ReadonlySet<number>) => {
    setPicked(new Set());
    onReroll(which);
  };
  const fails = rerollableFails(dice, check);
  const ones = new Set([...fails].filter((i) => dice[i].value === 1));
  const { critNeeded } = check;

  return (
    <div data-testid="dice-tray" className="rounded-xl bg-[var(--bg-inset)] p-2.5 space-y-2">
      {dice.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={canPick ? '擲出的骰子，點一下選起來重擲' : '擲出的骰子'}>
          {dice.map((d, i) => {
            const pass = isTrayPass(d.value, check);
            const crit = markCrits && critNeeded !== undefined && d.value >= critNeeded;
            const chosen = picked.has(i);
            return (
              <button
                key={i}
                type="button"
                data-testid="dice-tray-die"
                data-pass={pass}
                aria-pressed={chosen}
                aria-label={`第 ${i + 1} 顆擲出 ${d.value}，${pass ? passZh : `沒${passZh}`}${crit ? '，暴擊' : ''}${d.rerolled ? '，已重擲過' : ''}`}
                disabled={d.rerolled || !canPick}
                onClick={() => setPicked(pickDie(picked, i, commandReroll))}
                className={`relative h-11 w-11 rounded-lg border-2 text-lg font-black tabular-nums cursor-pointer disabled:cursor-default ${
                  pass
                    ? `bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] ${crit ? 'border-[var(--accent-gold)]' : 'border-[var(--status-ok-border)]'}`
                    : 'border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                } ${chosen ? 'outline-3 outline-offset-1 outline-[var(--faction-primary)]' : ''}`}
              >
                {d.value}
                <span aria-hidden="true" className="absolute right-0.5 bottom-0 text-[10px] leading-tight">
                  {pass ? '✓' : '✗'}
                </span>
                {d.rerolled && (
                  <span aria-hidden="true" className="absolute left-0.5 top-0 text-[10px] leading-tight">
                    ↻
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {summaryZh && (
        <p data-testid="dice-tray-summary" aria-live="polite" className="text-sm font-bold leading-relaxed">
          {summaryZh}
        </p>
      )}
      {commandReroll && (
        <p data-testid="dice-tray-command-reroll" aria-live="polite" className="rounded-lg border border-[var(--accent-gold)]/60 bg-[var(--accent-gold-bg)] px-2.5 py-2 text-sm font-bold leading-relaxed">
          {commandReroll === 'ready' ? '指揮重擲：點 1 顆骰子，只能選 1 顆。' : '指揮重擲用掉了，骰子已鎖住。'}
        </p>
      )}
      {picked.size > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          <button type="button" data-testid="dice-tray-reroll-picked" onClick={() => reroll(picked)} className={`${SMALL_BUTTON} flex-1 border-[var(--faction-primary)] bg-[var(--faction-soft)]`}>
            重擲選的 {picked.size} 顆
          </button>
          <button type="button" onClick={() => setPicked(new Set())} className={SMALL_BUTTON}>
            不選了
          </button>
        </div>
      ) : (
        !commandReroll && hasRule && fails.size > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <button type="button" data-testid="dice-tray-reroll-fails" onClick={() => reroll(fails)} className={`${SMALL_BUTTON} flex-1`}>
              重擲沒{passZh}的 {fails.size} 顆
            </button>
            {ones.size > 0 && ones.size < fails.size && (
              <button type="button" data-testid="dice-tray-reroll-ones" onClick={() => reroll(ones)} className={`${SMALL_BUTTON} flex-1`}>
                只重擲 1（{ones.size} 顆）
              </button>
            )}
          </div>
        )
      )}
      {dice.length > 0 && !commandReroll && (
        <div className="flex items-center justify-between gap-2 text-xs leading-relaxed text-[var(--text-muted)]">
          {hasRule ? (
            <span className="min-w-0 flex-1">
              {rerollNoteZh ?? '照那條規則重擲。只重擲其中幾顆，就先點那幾顆。'}每顆只能重擲一次。
            </span>
          ) : (
            <button type="button" data-testid="dice-tray-has-rule" onClick={() => setHasRule(true)} className="min-h-[44px] min-w-0 flex-1 text-left font-bold underline underline-offset-4 cursor-pointer">
              有單位或武器的規則讓你重擲？
            </button>
          )}
          <button type="button" data-testid="dice-tray-again" onClick={roll} className="min-h-[44px] shrink-0 px-1 font-bold underline underline-offset-4 cursor-pointer">
            全部重來
          </button>
        </div>
      )}
      {options}
    </div>
  );
};
