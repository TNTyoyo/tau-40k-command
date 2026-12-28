import type { FactionBaselineData, LiveUnitState } from '../types/schema.ts';
import { findEnhancement } from './enhancement-stats.ts';

export interface ScoutMove {
  instanceId: string;
  nameZh: string;
  inches: number;
  /** 有額外條件（例如要先坐在載具裡）時，把條件寫出來 */
  noteZh?: string;
}

/**
 * 開打前可以先動一次的部隊。整隊（含帶隊的領袖）都有「斥候 X"」才能動，距離取最短的；
 * 強化給的斥候算整隊都有。
 */
export function getScoutMoves(units: LiveUnitState[], baseline: FactionBaselineData): ScoutMove[] {
  const own = (u: LiveUnitState) => {
    const ds = baseline.units.find((x) => x.id === u.unitId);
    const hit = ds?.abilities.map((a) => a.nameEn?.match(/^Scouts (\d+)"/)).find(Boolean);
    return hit ? Number(hit[1]) : null;
  };
  const enhText = (u: LiveUnitState) => {
    const enh = findEnhancement(baseline, u.enhancementId);
    return enh ? enh.textZh ?? enh.textEn ?? '' : '';
  };
  const granted = (u: LiveUnitState) => {
    const hit = enhText(u).match(/(?:斥候|偵察|Scouts) (\d+)"/i);
    return hit ? Number(hit[1]) : null;
  };
  /** 給運輸載具的、或只給持有者自己的，不算整隊都有 */
  const forTransport = (u: LiveUnitState) => /搭乘|登乘|Transport gains/i.test(enhText(u));
  const bearerOnly = (u: LiveUnitState) => /^(持有者|裝備者)獲得|共享/.test(enhText(u));

  return units
    .filter((u) => !u.attachedToInstanceId && u.deploymentStatus !== 'destroyed')
    .flatMap((root): ScoutMove[] => {
      const group = [root, ...units.filter((u) => u.attachedToInstanceId === root.instanceId)];
      const rider = group.find((u) => granted(u) !== null && forTransport(u));
      if (rider) return [{ instanceId: root.instanceId, nameZh: root.nameZh, inches: granted(rider)!, noteZh: enhText(rider) }];
      const forAll = group.filter((u) => !bearerOnly(u)).map(granted).find((n) => n !== null) ?? null;
      const each = group.map((u) => own(u) ?? forAll ?? (bearerOnly(u) ? granted(u) : null));
      if (each.some((n) => n === null)) return [];
      return [{ instanceId: root.instanceId, nameZh: root.nameZh, inches: Math.min(...(each as number[])) }];
    });
}
