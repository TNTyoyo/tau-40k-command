/** 傷害骰每個結果的機率，例如 D3+2 → 3、4、5 各 1/3；看不懂的寫法回傳 null，不猜。 */
export function getDamageDistribution(expr: string, bonus = 0): Map<number, number> | null {
  const m = expr.trim().toUpperCase().replace(/\s+/g, '').match(/^(?:(\d*)D(\d+))?([+-]?\d+)?$/);
  if (!m || (!m[2] && !m[3])) return null;
  let dist = new Map([[Number(m[3] ?? 0) + bonus, 1]]);
  for (let i = 0; m[2] && i < Number(m[1] || 1); i += 1) {
    const next = new Map<number, number>();
    for (const [v, p] of dist)
      for (let face = 1; face <= Number(m[2]); face += 1) next.set(v + face, (next.get(v + face) ?? 0) + p / Number(m[2]));
    dist = next;
  }
  return new Map([...dist].map(([v, p]) => [Math.max(1, v), p]));
}

/** 每 1 點傷害各擲一顆不知痛，剩下幾點的機率 */
function afterFeelNoPain(dist: Map<number, number>, fnp: number | null): Map<number, number> {
  if (fnp === null) return dist;
  const lost = (fnp - 1) / 6;
  const out = new Map<number, number>();
  for (const [damage, p] of dist) {
    let row = [1];
    for (let i = 0; i < damage; i += 1)
      row = Array.from({ length: row.length + 1 }, (_, k) => (row[k] ?? 0) * (1 - lost) + (row[k - 1] ?? 0) * lost);
    row.forEach((q, k) => out.set(k, (out.get(k) ?? 0) + p * q));
  }
  return out;
}

export interface LossEstimate {
  modelsLost: number;
  woundsLost: number;
  woundsLeft: number;
  modelsLeft: number;
}

/**
 * 平均會死幾個模型、扣幾點血。每顆攻擊只傷一個模型，多的傷害浪費掉；已受傷的先承受。
 * squads 照承受順序排：先護衛隊，再到帶隊的角色。
 */
export function estimateLosses(input: {
  attacks: number;
  damage: Map<number, number>;
  feelNoPain: number | null;
  squads: { models: number; woundsPerModel: number; currentWounds: number }[];
}): LossEstimate {
  // 每個模型剩幾血，依承受的先後排成一列
  const line = input.squads.flatMap((s) =>
    Array.from({ length: s.models }, (_, i) => (i === 0 ? s.currentWounds : s.woundsPerModel))
  );
  const hit = afterFeelNoPain(input.damage, input.feelNoPain);
  const total = line.reduce((n, w) => n + w, 0);
  // state：[死了幾個, 下一個模型已扣幾血] → 機率
  let states = new Map<string, number>([['0,0', 1]]);
  for (let i = 0; i < input.attacks; i += 1) {
    const next = new Map<string, number>();
    const add = (key: string, p: number) => next.set(key, (next.get(key) ?? 0) + p);
    for (const [key, p] of states) {
      const [dead, hurt] = key.split(',').map(Number);
      if (dead >= line.length) add(key, p);
      else for (const [d, q] of hit) add(hurt + d >= line[dead] ? `${dead + 1},0` : `${dead},${hurt + d}`, p * q);
    }
    states = next;
  }
  let modelsLost = 0;
  let woundsLost = 0;
  for (const [key, p] of states) {
    const [dead, hurt] = key.split(',').map(Number);
    modelsLost += dead * p;
    woundsLost += (line.slice(0, dead).reduce((n, w) => n + w, 0) + hurt) * p;
  }
  return { modelsLost, woundsLost, modelsLeft: line.length - modelsLost, woundsLeft: total - woundsLost };
}

/** 「大約死 2 隻，剩 3 隻」；只有一個模型時改說剩幾血 */
export function describeEstimateZh(e: LossEstimate): string {
  const models = Math.round(e.modelsLost + e.modelsLeft);
  if (models === 1) {
    const total = Math.round(e.woundsLost + e.woundsLeft);
    const lost = Math.round(e.woundsLost);
    if (lost >= total) return '照平均，大約剛好打倒';
    return lost === 0 ? '照平均，扣不到 1 血' : `照平均，大約扣 ${lost} 血，剩 ${total - lost} 血`;
  }
  const dead = Math.round(e.modelsLost);
  if (dead === 0) return `照平均，死不到 1 隻，大約扣 ${Math.round(e.woundsLost)} 血`;
  return dead === models ? '照平均，大約整隊打光' : `照平均，大約死 ${dead} 隻，剩 ${models - dead} 隻`;
}
