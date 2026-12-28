/**
 * 看目標關鍵字才生效的武器能力：[ANTI-X Y+]（24.03），以及「致命命中：步兵」這種限定目標的寫法。
 * 目標的關鍵字一律用大寫英文；不知道目標是什麼時給 undefined。
 */

const norm = (k: string) => k.toUpperCase().replace(/[‑–]/g, '-').trim();

/** "MONSTER/VEHICLE" 只要其中一個；"NON-MONSTER/VEHICLE" 是兩個都沒有 */
export function matchesTarget(condition: string, targetKeywords: string[]): boolean {
  const own = new Set(targetKeywords.map(norm));
  const cond = norm(condition);
  const negative = cond.startsWith('NON-');
  const hit = cond.replace(/^NON-/, '').split('/').some((k) => own.has(k.trim()));
  return negative ? !hit : hit;
}

export interface AntiKeyword {
  /** 例如 INFANTRY、MONSTER/VEHICLE、NON-MONSTER/VEHICLE */
  target: string;
  /** 未修正擲出這個數字以上就是暴擊致傷 */
  value: number;
}

export function getAntiKeywords(keywords: string[]): AntiKeyword[] {
  return keywords.flatMap((k) => {
    const m = norm(k).match(/^ANTI-(.+?)\s+(\d)\+$/);
    return m ? [{ target: m[1], value: parseInt(m[2], 10) }] : [];
  });
}

/** 未修正擲出多少以上是暴擊致傷。沒有合用的 [ANTI] 就是 6；同時有好幾個時只能選一個，選最好的（24.02）。 */
export function getCritWoundNeeded(keywords: string[], targetKeywords: string[] | undefined): number {
  if (!targetKeywords) return 6;
  return Math.min(
    6,
    ...getAntiKeywords(keywords)
      .filter((a) => matchesTarget(a.target, targetKeywords))
      .map((a) => a.value)
  );
}

/** [SUSTAINED HITS D3]、[RAPID FIRE D6+3] 後面的數字或骰子；沒有這個能力就是空字串 */
export function getKeywordAmount(keywords: string[], name: string): string {
  const found = keywords.map(norm).find((k) => k === name || k.startsWith(`${name} `));
  return found === undefined ? '' : found.slice(name.length).trim() || '1';
}

/** 「致命命中：非怪獸／載具」：目標符合就當成一般的致命命中，不符合就拿掉。不知道目標時照原樣。 */
export function applyTargetKeywords(keywords: string[], targetKeywords: string[] | undefined): string[] {
  if (!targetKeywords) return keywords;
  return keywords.flatMap((k) => {
    const [name, condition] = norm(k).split(/\s*:\s*/);
    if (!condition) return [k];
    return matchesTarget(condition, targetKeywords) ? [name] : [];
  });
}

const TARGET_ZH: Record<string, string> = {
  INFANTRY: '步兵',
  VEHICLE: '載具',
  MONSTER: '怪獸',
  FLY: '飛行',
  PSYKER: '靈能者',
  CHARACTER: '角色',
  TITANIC: '泰坦',
  WALKER: '步行機甲',
  DAEMON: '惡魔',
  CHAOS: '混沌',
};

/** ANTI 的對象用中文說，例如「步兵」「怪獸或載具」「怪獸、載具以外」 */
export function describeTargetZh(condition: string): string {
  const cond = norm(condition);
  const names = cond.replace(/^NON-/, '').split('/').map((k) => TARGET_ZH[k.trim()] ?? k.trim());
  return cond.startsWith('NON-') ? `${names.join('、')}以外的部隊` : names.join('或');
}
