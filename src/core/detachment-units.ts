import type { UnitDatasheet, Detachment } from '../types/schema.ts';

type UnitTags = Pick<UnitDatasheet, 'nameEn'> & Partial<Pick<UnitDatasheet, 'keywords' | 'factionKeywords'>>;

const norm = (s: string) => s.trim().toUpperCase().replace(/’/g, "'");

function hasTag(unit: UnitTags, raw: string): boolean {
  const tag = raw.trim();
  if (tag === '*') return true;
  if (tag.startsWith('!')) return !hasTag(unit, tag.slice(1));
  if (tag.startsWith('n:')) return norm(unit.nameEn).includes(norm(tag.slice(2)));
  if (tag.startsWith('=')) return norm(unit.nameEn) === norm(tag.slice(1));
  return [...(unit.keywords ?? []), ...(unit.factionKeywords ?? [])].some((k) => norm(k) === norm(tag));
}

/** 分遣隊規則寫明的部隊裡，有沒有這一隊 */
export const detachmentAppliesTo = (det: Pick<Detachment, 'appliesTo'>, unit: UnitTags): boolean =>
  (det.appliesTo ?? []).some((entry) => entry.split('&').every((tag) => hasTag(unit, tag)));

export interface DetachmentUnits {
  /** all：整支軍隊；some：其中幾隊；none：一隊都沒有 */
  kind: 'all' | 'some' | 'none';
  textZh: string;
}

/** 名字照順序列，同名的合併成「×2」，太多就寫「等 N 隊」 */
const MAX_NAMES = 4;

/** 「你的軍隊裡用得到它的」。規則沒寫清楚、或還沒加部隊時不回答 */
export function getDetachmentUnits(
  det: Pick<Detachment, 'appliesTo'>,
  army: (UnitTags & { nameZh?: string })[]
): DetachmentUnits | undefined {
  if (!det.appliesTo?.length || army.length === 0) return undefined;
  const hits = army.filter((u) => detachmentAppliesTo(det, u));
  if (hits.length === 0) return { kind: 'none', textZh: '你的軍隊裡沒有它要的部隊' };
  if (hits.length === army.length) return { kind: 'all', textZh: '你的每一隊都和它有關' };
  const counts = new Map<string, number>();
  for (const u of hits) counts.set(u.nameZh ?? u.nameEn, (counts.get(u.nameZh ?? u.nameEn) ?? 0) + 1);
  const names = [...counts].map(([name, n]) => (n > 1 ? `${name}×${n}` : name));
  const shown = names.slice(0, MAX_NAMES).join('、');
  return { kind: 'some', textZh: `你的軍隊裡和它有關的：${shown}${names.length > MAX_NAMES ? ` 等 ${hits.length} 隊` : ''}` };
}
