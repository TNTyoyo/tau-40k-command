/** 擲骰卡裡的擲骰器：只管骰子本身，不碰畫面。rng 給 0–1 的亂數，測試時可以換成固定的。 */

export interface TrayDie {
  value: number;
  /** 同一顆骰最多重擲一次（核心規則 01.05.02） */
  rerolled: boolean;
}

export type Rng = () => number;

/** 一次最多擲這麼多顆，再多畫面也看不完 */
export const TRAY_MAX_DICE = 120;

export const rollDie = (sides: number, rng: Rng = Math.random): number => 1 + Math.floor(rng() * sides);

/** 由大到小排好，過的和沒過的才不會混在一起 */
export function rollDice(count: number, rng: Rng = Math.random): TrayDie[] {
  const n = Math.min(TRAY_MAX_DICE, Math.max(0, Math.floor(count)));
  return Array.from({ length: n }, () => ({ value: rollDie(6, rng), rerolled: false })).sort((a, b) => b.value - a.value);
}

/** 只重擲指定的那幾顆，已經重擲過的不動 */
export function rerollDice(dice: TrayDie[], picked: ReadonlySet<number>, rng: Rng = Math.random): TrayDie[] {
  return dice.map((d, i) => (picked.has(i) && !d.rerolled ? { value: rollDie(6, rng), rerolled: true } : d));
}

/**
 * 花了「指揮重擲」之後的狀態。一次擲好幾顆時只能挑 1 顆重擲（核心規則 15.02），
 * ready＝點數花了、還沒挑；done＝那一顆擲完了，其他骰子都鎖住。
 */
export type CommandReroll = 'ready' | 'done';

/** 點一顆骰子之後選了哪些：指揮重擲只留最後點的那一顆，擲完就不能再選 */
export function pickDie(picked: ReadonlySet<number>, i: number, commandReroll?: CommandReroll): Set<number> {
  if (commandReroll === 'done') return new Set();
  const next = commandReroll ? new Set([...picked].filter((p) => p === i)) : new Set(picked);
  if (!next.delete(i)) next.add(i);
  return next;
}

/** 自己擲實體骰、用按鈕改數字時：重擲 1 顆最多讓好結果多 1，連擊再加上它多給的命中 */
export function commandRerollRange(before: number, better: 1 | -1, sustained = 0): { min: number; max: number } {
  return better === 1 ? { min: before, max: before + 1 + sustained } : { min: Math.max(0, before - 1), max: before };
}

export interface TrayCheck {
  /** 門檻，例如 4 代表 4+ */
  need: number;
  /** 這次擲骰的加減，命中和致傷最多 ±1 */
  modifier?: number;
  /** 未修正擲出這個以上是暴擊，一定成功。豁免沒有暴擊，不給 */
  critNeeded?: number;
}

/** 未修正 1 一定失敗，暴擊一定成功，其他加完修正再比門檻 */
export function isTrayPass(value: number, { need, modifier = 0, critNeeded }: TrayCheck): boolean {
  if (value === 1) return false;
  if (critNeeded !== undefined && value >= critNeeded) return true;
  return value + modifier >= need;
}

export const countPasses = (dice: TrayDie[], check: TrayCheck): number =>
  dice.filter((d) => isTrayPass(d.value, check)).length;

export const countCrits = (dice: TrayDie[], critNeeded: number): number =>
  dice.filter((d) => d.value >= critNeeded).length;

/** 可以重擲的：沒過、而且還沒重擲過 */
export const rerollableFails = (dice: TrayDie[], check: TrayCheck): Set<number> =>
  new Set(dice.flatMap((d, i) => (!d.rerolled && !isTrayPass(d.value, check) ? [i] : [])));

/** 擲一個「D6」「2D3+1」「4」這種寫法 */
export function rollExpression(expr: string, rng: Rng = Math.random): number {
  const clean = expr.trim().toUpperCase().replace(/\s+/g, '');
  if (/^\d+$/.test(clean)) return parseInt(clean, 10);
  const m = clean.match(/^(\d*)D(\d+)([+-]\d+)?$/);
  if (!m) return 1;
  let total = m[3] ? parseInt(m[3], 10) : 0;
  for (let i = 0; i < (m[1] ? parseInt(m[1], 10) : 1); i++) total += rollDie(parseInt(m[2], 10), rng);
  return Math.max(1, total);
}

/** 每 1 點傷害擲 1 顆不知痛，回傳擋掉幾點 */
export function rollIgnoredWounds(damage: number, feelNoPain: number, rng: Rng = Math.random): number {
  let ignored = 0;
  for (let i = 0; i < damage; i++) if (rollDie(6, rng) >= feelNoPain) ignored++;
  return ignored;
}

/** 這一步有幾顆不用擲（致命命中直接致傷、毀滅創傷不能擋），剩下幾顆才要擲。 */
export function splitDiceToRoll(total: number, skipped: number): { toRoll: number; skipped: number } {
  const skip = Math.min(Math.max(skipped, 0), total);
  return { toRoll: total - skip, skipped: skip };
}
