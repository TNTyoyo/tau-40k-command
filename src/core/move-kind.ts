import type { LiveUnitState, MoveKind } from '../types/schema.ts';

export const MOVE_KINDS: { id: MoveKind; labelZh: string }[] = [
  { id: 'normal', labelZh: '移動' },
  { id: 'advance', labelZh: '突進' },
  { id: 'fall-back', labelZh: '撤退' },
  { id: 'stay', labelZh: '沒動' },
];

export const moveKindZh = (kind: MoveKind): string => MOVE_KINDS.find((k) => k.id === kind)!.labelZh;

/** 這一隊怎麼走的已經記了；舊存檔和熟手清單只有「已移動」 */
export const isMoveDone = (u: LiveUnitState): boolean => u.hasMoved || u.moveKind !== undefined;

export const moveDoneZh = (u: LiveUnitState): string => (u.moveKind ? moveKindZh(u.moveKind) : u.hasMoved ? '已移動' : '');

/** 領袖和小隊一起走，記在整組身上；undefined 是取消記錄 */
export function markMove(units: LiveUnitState[], ids: string[], kind: MoveKind | undefined): LiveUnitState[] {
  const inGroup = new Set(ids);
  return units.map((u) =>
    inGroup.has(u.instanceId) ? { ...u, hasMoved: kind !== undefined && kind !== 'stay', moveKind: kind } : u
  );
}

/** 熟手清單只切換做完沒有，不分怎麼走；已經記了「突進」之類的，再點就是取消 */
export const toggleMoved = (u: LiveUnitState): Pick<LiveUnitState, 'hasMoved' | 'moveKind'> => ({
  hasMoved: !isMoveDone(u),
  moveKind: undefined,
});

/**
 * 這一隊剛才的走法讓它這一步不能做什麼（核心規則 09.06、09.07、10.04、10.05、11.02）。
 * 只提醒，不鎖按鈕：有些能力可以例外，App 判斷不了。
 */
export function moveLimitZh(units: LiveUnitState[], phase: 'shooting' | 'charge'): string | undefined {
  const kind = (['fall-back', 'advance'] as const).find((k) => units.some((u) => u.moveKind === k));
  if (!kind) return undefined;
  if (phase === 'charge') return `${moveKindZh(kind)}過：不能衝鋒，除非有能力允許`;
  return kind === 'advance' ? '突進過：只有「突擊」武器能射，除非有能力允許' : '撤退過：不能射擊，除非有能力允許';
}
