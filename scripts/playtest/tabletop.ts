/**
 * 桌面模擬器：代替「真的擺模型、擲骰」的部分。
 * 單位數值取自專案的陣營資料；移動、地形與武器配置有簡化（見 README），
 * 目的是產生合理的傷亡與得分去操作 App，不是用來驗證平衡性。
 */
import { getFactionConfig } from '../../src/core/faction-registry.ts';
import { resolveUnitLoadout } from '../../src/core/wargear-engine.ts';

export type Side = 'A' | 'B';

export function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Weapon { nameZh: string; range: number; attacks: string; skill: number; s: number; ap: number; d: string }
export interface Unit {
  side: Side; id: string; nameZh: string; models: number; maxModels: number; wpm: number; cur: number;
  m: number; t: number; sv: number; inv: number; ld: number; oc: number;
  character: boolean; vehicle: boolean; warlord: boolean; markerlight: boolean;
  ranged?: Weapon; melee?: Weapon; x: number; y: number; goal: number; shocked: boolean; charged: boolean;
}
export const wounds = (u: Unit) => (u.models <= 0 ? 0 : (u.models - 1) * u.wpm + u.cur);
export const alive = (u: Unit) => u.models > 0;
const maxWounds = (u: Unit) => u.maxModels * u.wpm;
export const belowHalf = (u: Unit) =>
  alive(u) && (u.maxModels === 1 ? u.cur < u.wpm / 2 : u.models < u.maxModels / 2);

const num = (v: unknown) => parseInt(String(v ?? '0'), 10) || 0;
/** 有多種武器的單位，指定實戰主武器；其餘用軍表裝備的第一把 */
const MAIN_GUN: Record<string, string> = {
  'Riptide Battlesuit': 'Ion Accelerator - Standard',
  'Broadside Battlesuits': 'Heavy Rail Rifle',
  'Ballistus Dreadnought': 'Ballistus Lascannon',
};

const OBJECTIVES = [
  { name: 'A 本陣', x: 30, y: 6 }, { name: '左擴張', x: 12, y: 22 }, { name: '中央', x: 30, y: 22 },
  { name: '右擴張', x: 48, y: 22 }, { name: 'B 本陣', x: 30, y: 38 },
];
const HOME: Record<Side, number> = { A: 0, B: 4 };

export class Tabletop {
  units: Unit[] = [];
  rng: () => number;
  control: (Side | null)[] = ['A', null, null, null, 'B'];
  constructor(factionA: string, factionB: string, seed: number) {
    this.rng = makeRng(seed);
    for (const [side, fid] of [['A', factionA], ['B', factionB]] as const) {
      const cfg = getFactionConfig(fid);
      const roster = cfg.starter1000Roster!;
      roster.units.forEach((ru, i) => {
        const ds = cfg.baseline.units.find((u) => u.id === ru.unitId)!;
        const st = ds.stats as any;
        const conv = (w: any): Weapon | undefined => w && {
          nameZh: w.nameZh ?? w.nameEn, range: num(w.range), attacks: String(w.attacks),
          skill: num(w.skill), s: num(w.strength), ap: Math.abs(num(w.ap)), d: String(w.damage),
        };
        // 只用軍表實際裝備的武器，和擲骰卡列出的一致
        const loadout = resolveUnitLoadout(ds, ru, fid);
        const guns = loadout.rangedWeapons.length ? loadout.rangedWeapons.map((e) => e.weapon) : ds.rangedWeapons;
        const blades = loadout.meleeWeapons.length ? loadout.meleeWeapons.map((e) => e.weapon) : ds.meleeWeapons;
        const gun = guns.find((w) => w.nameEn === MAIN_GUN[ds.nameEn]) ?? guns[0];
        const kws = ds.keywords.map((k) => k.toUpperCase());
        const wpm = num(st.w);
        this.units.push({
          side, id: ru.instanceId, nameZh: ds.nameZh ?? ds.nameEn, models: ru.modelCount, maxModels: ru.modelCount,
          wpm, cur: wpm, m: num(st.m), t: num(st.t), sv: num(st.sv), inv: num(st.invuln) || 7, ld: num(st.ld), oc: num(st.oc),
          character: kws.includes('CHARACTER'), vehicle: kws.includes('VEHICLE') || kws.includes('MONSTER'),
          warlord: !!ru.isWarlord, markerlight: kws.includes('MARKERLIGHT'),
          ranged: conv(gun), melee: conv(blades[0]),
          x: 6 + (i * 48) / Math.max(1, roster.units.length - 1), y: side === 'A' ? 7 : 37,
          goal: i % 5 === 0 ? HOME[side] : 1 + (i % 3), shocked: false, charged: false,
        });
      });
    }
  }
  d6() { return 1 + Math.floor(this.rng() * 6); }
  roll(expr: string): number {
    const m = /^(\d*)D(\d)(?:\+(\d+))?$/i.exec(expr.trim());
    if (!m) return num(expr);
    let t = num(m[3]);
    for (let i = 0; i < (num(m[1]) || 1); i++) t += Math.ceil(this.rng() * num(m[2]));
    return t;
  }
  of(side: Side) { return this.units.filter((u) => u.side === side && alive(u)); }
  dist(a: { x: number; y: number }, b: { x: number; y: number }) { return Math.hypot(a.x - b.x, a.y - b.y); }

  battleShock(side: Side) {
    const out: { unit: Unit; failed: boolean }[] = [];
    for (const u of this.of(side)) {
      u.shocked = false;
      if (belowHalf(u)) { u.shocked = this.d6() + this.d6() < u.ld; out.push({ unit: u, failed: u.shocked }); }
    }
    return out;
  }
  move(side: Side) {
    for (const u of this.of(side)) {
      if (this.of(side === 'A' ? 'B' : 'A').some((e) => this.dist(u, e) < 3)) continue;
      const g = OBJECTIVES[u.goal]; const d = this.dist(u, g);
      if (d < 2) continue;
      const step = Math.min(u.m, d - 1);
      u.x += ((g.x - u.x) / d) * step; u.y += ((g.y - u.y) / d) * step;
    }
  }
  /** 回傳目標失去的血量 */
  attack(att: Unit, def: Unit, w: Weapon, hitBonus = 0) {
    const before = wounds(def); let hits = 0, wnd = 0, unsaved = 0; const dmg: number[] = [];
    for (let m = 0; m < att.models; m++) for (let a = this.roll(w.attacks); a > 0 && alive(def); a--) {
      const h = this.d6(); if (h === 1 || (h !== 6 && h < w.skill - hitBonus)) continue; hits++;
      const need = w.s >= def.t * 2 ? 2 : w.s > def.t ? 3 : w.s === def.t ? 4 : w.s * 2 <= def.t ? 6 : 5;
      if (this.d6() < need) continue; wnd++;
      const s = this.d6(); if (s !== 1 && s >= Math.min(def.sv + w.ap, def.inv)) continue; unsaved++;
      const d = this.roll(w.d); dmg.push(d); def.cur -= d;
      if (def.cur <= 0) { def.models--; def.cur = def.models > 0 ? def.wpm : 0; }
    }
    const after = wounds(def);
    return { att, def, w, hits, wnd, unsaved, dmg, before, after, lost: before - after, killed: !alive(def) };
  }
  shoot(side: Side, guided = false) {
    const res = [];
    for (const u of this.of(side)) {
      if (!u.ranged) continue;
      const t = this.of(side === 'A' ? 'B' : 'A').filter((e) => this.dist(u, e) - 2 <= u.ranged!.range)
        .sort((a, b) => this.dist(u, a) - this.dist(u, b))[0];
      if (t) res.push(this.attack(u, t, u.ranged, guided ? 1 : 0));
    }
    return res;
  }
  charge(side: Side) {
    const res: { unit: Unit; roll: number; need: number; ok: boolean }[] = [];
    for (const u of this.of(side)) {
      u.charged = false;
      if (side === 'A' || u.vehicle || !u.melee) continue; // 鈦帝國新手不主動衝鋒
      const t = this.of('A').sort((a, b) => this.dist(u, a) - this.dist(u, b))[0];
      if (!t) continue;
      const need = Math.ceil(this.dist(u, t) - 2);
      if (need > 12 || need <= 0) continue;
      const roll = this.d6() + this.d6(); const ok = roll >= need;
      if (ok) { u.x = t.x; u.y = t.y + 1.5; u.charged = true; }
      res.push({ unit: u, roll, need, ok });
    }
    return res;
  }
  fight(active: Side) {
    const res = [];
    const order = [...this.of(active), ...this.of(active === 'A' ? 'B' : 'A')].sort((a, b) => Number(b.charged) - Number(a.charged));
    for (const u of order) {
      if (!alive(u) || !u.melee) continue;
      const t = this.of(u.side === 'A' ? 'B' : 'A').find((e) => this.dist(u, e) < 3);
      if (t) res.push(this.attack(u, t, u.melee));
    }
    return res;
  }
  updateControl() {
    this.control = OBJECTIVES.map((o, i) => {
      const oc = (s: Side) => this.of(s).filter((u) => this.dist(u, o) <= 4).reduce((n, u) => n + (u.shocked ? 0 : u.oc * u.models), 0);
      const a = oc('A'), b = oc('B');
      return a > b ? 'A' : b > a ? 'B' : a === 0 ? this.control[i] : null;
    });
  }
  nonHome(side: Side) { return this.control.filter((c, i) => c === side && i !== HOME[side]).length; }
  quadrants(side: Side) {
    return new Set(this.of(side).filter((u) => this.dist(u, { x: 30, y: 22 }) > 6).map((u) => `${u.x < 30}${u.y < 22}`)).size;
  }
  /** 依手牌條件判斷可得幾分；需要「任務動作」的卡片新手沒有執行，一律 0 分 */
  secondaryVp(card: string, side: Side, kills: Unit[], tookFromEnemy: boolean) {
    const foe: Side = side === 'A' ? 'B' : 'A';
    const cards = this.of(side); const foes = this.of(foe);
    const c = { x: 30, y: 22 };
    if (/Centre Ground/.test(card)) {
      if (!cards.some((u) => this.dist(u, c) <= 3)) return 0;
      const near = Math.min(99, ...foes.map((u) => this.dist(u, c)));
      return near > 6 ? 5 : near > 3 ? 3 : 0;
    }
    if (/No Prisoners/.test(card)) return Math.min(5, kills.length * 2);
    if (/Assassination/.test(card)) return kills.some((k) => k.character) ? 5 : 0;
    if (/Bring It Down/.test(card)) return kills.some((k) => k.vehicle && maxWounds(k) >= 10) ? 5 : 0;
    if (/Engage/.test(card)) { const q = this.quadrants(side); return q >= 4 ? 5 : q === 3 ? 3 : 0; }
    if (/Secure No Man/.test(card)) return [1, 2, 3].filter((i) => this.control[i] === side).length >= 2 ? 5 : 0;
    if (/Forward Position/.test(card)) return this.control[HOME[foe]] === side ? 5 : 0;
    if (/Behind Enemy/.test(card)) {
      const n = cards.filter((u) => (side === 'A' ? u.y > 34 : u.y < 10)).length; return Math.min(5, n * 3);
    }
    return 0;
  }
}
