import type { Enhancement, UnitDatasheet } from '../types/schema.ts';

export interface EnhancementStatChanges {
  sv?: string;
  invuln?: string;
  oc?: { set: number } | { add: number };
  m?: number;
  t?: number;
  w?: number;
  /** Feel No Pain, e.g. 5 for 5+ */
  fnp?: number;
}

/** Anything that is not simply "the bearer always has this" is left to the player, never guessed. */
const CONDITIONAL = /每場|每戰|若|時|期間|階段|回合|光環|限|帶領|半血|遠程 \d|近戰 \d\+/;
const BEARER = /^(裝備者|持有者|攜帶者)(?!小隊|所屬|隊)/;

const first = (text: string, ...patterns: RegExp[]): string | undefined => {
  for (const p of patterns) {
    const hit = text.match(p);
    if (hit) return hit[1];
  }
  return undefined;
};

/** Permanent changes to the bearer's own characteristics; empty when the text needs a judgement call. */
export function getEnhancementStatChanges(
  enh: Pick<Enhancement, 'textZh'> | undefined
): EnhancementStatChanges {
  const text = enh?.textZh ?? '';
  if (!BEARER.test(text) || CONDITIONAL.test(text)) return {};
  const sv = first(text, /護甲(?:豁免)?(?:值)?(?:提升為|改善為|改為|變為) ?(\d)\+/, /(\d)\+ 護甲豁免/);
  const invuln = first(text, /(\d)\+ 無敵豁免/);
  const ocSet = first(text, /OC (?:變為|改為) ?(\d+)/);
  const ocAdd = first(text, /OC \+(\d+)/);
  const m = first(text, /移動力 ?M? ?\+(\d+)"/);
  const t = first(text, /韌性 ?T? ?\+(\d+)/);
  const w = first(text, /(?:血量|生命值) ?\(?W?\)? ?\+(\d+)/);
  const fnp = first(text, /(?:無懼傷痛|不知痛) ?(\d)\+/, /(\d)\+ (?:無懼傷痛|不知痛)/);
  return {
    ...(sv ? { sv: `${sv}+` } : {}),
    ...(invuln ? { invuln: `${invuln}+` } : {}),
    ...(ocSet ? { oc: { set: Number(ocSet) } } : ocAdd ? { oc: { add: Number(ocAdd) } } : {}),
    ...(m ? { m: Number(m) } : {}),
    ...(t ? { t: Number(t) } : {}),
    ...(w ? { w: Number(w) } : {}),
    ...(fnp ? { fnp: Number(fnp) } : {}),
  };
}

const roll = (value: string | undefined): number => parseInt(value ?? '', 10) || 7;

export interface EffectiveStats {
  m: string;
  t: number;
  sv: string;
  invuln?: string;
  w: number;
  oc: number;
  /** Feel No Pain from the Enhancement alone */
  fnp?: number;
  /** What the Enhancement changed, for highlighting and the line under the table */
  changed: ('m' | 't' | 'sv' | 'invuln' | 'w' | 'oc')[];
}

/** The datasheet with the bearer's Enhancement worked in. A worse save than the unit already has changes nothing. */
export function applyEnhancementStats(
  base: { m: string; w: number; invuln?: string },
  stats: Pick<UnitDatasheet['stats'], 't' | 'sv' | 'oc'>,
  enh: Pick<Enhancement, 'textZh'> | undefined
): EffectiveStats {
  const c = getEnhancementStatChanges(enh);
  const out: EffectiveStats = { ...base, t: Number(stats.t), sv: stats.sv, oc: Number(stats.oc), changed: [] };
  if (c.sv && roll(c.sv) < roll(stats.sv)) {
    out.sv = c.sv;
    out.changed.push('sv');
  }
  if (c.invuln && roll(c.invuln) < roll(base.invuln)) {
    out.invuln = c.invuln;
    out.changed.push('invuln');
  }
  if (c.oc) {
    out.oc = 'set' in c.oc ? c.oc.set : out.oc + c.oc.add;
    out.changed.push('oc');
  }
  if (c.m && /^\d+"/.test(base.m)) {
    out.m = base.m.replace(/^\d+/, (n) => String(Number(n) + c.m!));
    out.changed.push('m');
  }
  if (c.t) {
    out.t += c.t;
    out.changed.push('t');
  }
  if (c.w) {
    out.w += c.w;
    out.changed.push('w');
  }
  if (c.fnp) out.fnp = c.fnp;
  return out;
}

export function findEnhancement(
  baseline: { detachments: { enhancements: Enhancement[] }[] },
  id: string | undefined
): Enhancement | undefined {
  return id ? baseline.detachments.flatMap((d) => d.enhancements).find((e) => e.id === id) : undefined;
}
