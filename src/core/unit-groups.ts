import type { LiveUnitState } from '../types/schema.ts';

/** 編在一起行動的一組，第一個是主隊；沒有帶隊角色的隊伍自己一組 */
export interface UnitGroup {
  id: string;
  nameZh: string;
  members: LiveUnitState[];
}

/** 把領袖和他帶的小隊合成一組。主隊不在清單裡（例如陣亡了）時，領袖自己一組。 */
export function groupAttachedUnits(units: LiveUnitState[]): UnitGroup[] {
  const isRoot = (u: LiveUnitState) => !units.some((x) => x.instanceId === u.attachedToInstanceId);
  return units.filter(isRoot).map((root) => {
    const members = [root, ...units.filter((u) => u.attachedToInstanceId === root.instanceId)];
    return { id: root.instanceId, nameZh: members.map((u) => u.nameZh).join('＋'), members };
  });
}

export interface ActingGroup extends UnitGroup {
  /** 這個階段有武器可以打的成員；擲骰和武器紀錄仍然各自分開 */
  acting: LiveUnitState[];
  /** 還沒打完的成員 */
  waiting: LiveUnitState[];
  status: 'todo' | 'partial' | 'done';
}

/** 射擊和近戰清單：一組一列，全部打完才算這隊打完。 */
export function getActingGroups(
  allUnits: LiveUnitState[],
  attackers: LiveUnitState[],
  actedKey: 'hasShot' | 'hasFought',
  weaponsLeft: (u: LiveUnitState) => number = () => 0
): ActingGroup[] {
  const canAct = new Set(attackers.map((u) => u.instanceId));
  const alive = allUnits.filter((u) => u.deploymentStatus === 'board' && u.currentModels > 0);
  return groupAttachedUnits(alive).flatMap((group) => {
    const acting = group.members.filter((u) => canAct.has(u.instanceId));
    if (acting.length === 0) return [];
    const waiting = acting.filter((u) => !u[actedKey] || weaponsLeft(u) > 0);
    const started = acting.some((u) => u[actedKey] || weaponsLeft(u) > 0);
    return [{ ...group, acting, waiting, status: waiting.length === 0 ? 'done' : started ? 'partial' : 'todo' } as const];
  });
}

/** 打到一半時說清楚剩誰：「還沒打：連長」「小隊還有 2 把武器沒打」 */
export function describeWaitingZh(group: ActingGroup, weaponsLeft: (u: LiveUnitState) => number = () => 0): string {
  return group.waiting
    .map((u) => {
      const left = weaponsLeft(u);
      const who = group.acting.length > 1 ? `${u.nameZh}：` : '';
      return left > 0 ? `${who}還有 ${left} 把武器沒打` : `${who}還沒打`;
    })
    .join('；');
}

/** 近戰下一個該打的：剛衝鋒的有先攻（Fights First），排在沒衝鋒的前面；都打完了就回到第一隊。 */
export const findNextToFight = (units: LiveUnitState[]): LiveUnitState | undefined =>
  units.find((u) => u.hasCharged && !u.hasFought) ?? units.find((u) => !u.hasFought) ?? units[0];
