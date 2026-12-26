import { getFactionConfig, listFactionConfigs } from '../../src/core/faction-registry.ts';
import { getReadyRoster } from '../../src/core/ready-rosters.ts';
import { encodeRosterShareCode } from '../../src/core/rosz-parser.ts';
import { makeRng } from './setup.ts';
import type { Player } from './phone.ts';
const SUR = '陳林黃張李王吳劉蔡楊許鄭謝洪郭邱曾廖賴徐周葉蘇莊呂江何蕭羅高'; const GIV = '安哲宇涵庭瑜翔睿凱柏彥品傑雅婷怡君志明家豪冠廷思齊子晴承恩宛柔育誠佩珊俊宏心怡';
const DEV: [string, number, number][] = [['小螢幕舊機', 320, 568], ['一般 Android', 360, 740], ['iPhone SE', 375, 667], ['iPhone 標準', 390, 844], ['iPhone 標準', 390, 844], ['Pixel', 412, 915], ['大螢幕手機', 430, 932], ['平板', 768, 1024]];
const WHO = [['第一次參賽的大學生', 'new'], ['帶孩子來玩的家長', 'new'], ['剛入坑三個月', 'new'], ['從別的戰棋轉來', 'new'], ['高中生', 'new'], ['久違回鍋的老玩家', 'mid'], ['每月打店賽', 'mid'], ['塗裝派，不常打', 'mid'], ['跟朋友一起報名', 'mid'], ['上班族週末玩家', 'mid'], ['桌遊店店員', 'mid'], ['賽事常客', 'vet'], ['規則裁判出身', 'vet'], ['衝排名的競技玩家', 'vet'], ['規則魔人', 'vet']] as const;
export function makePlayers(n = 100): Player[] {
  const rng = makeRng(20261226); const pick = <T,>(a: readonly T[]) => a[Math.floor(rng() * a.length)]; const f = listFactionConfigs().map((c: any) => c.id as string); const used = new Set<string>();
  return Array.from({ length: n }, (_, i) => {
    const faction = f[i % f.length]; const who = WHO[(i * 7 + Math.floor(rng() * 3)) % WHO.length]; const exp = who[1]; let name = ''; do name = pick([...SUR]) + pick([...GIV]) + pick([...GIV]); while (used.has(name) || name[1] === name[2]); used.add(name); const roster = getReadyRoster(getFactionConfig(faction), '2000'); const age = who[0].includes('高中') ? 17 : who[0].includes('大學') ? 21 : who[0].includes('家長') || who[0].includes('回鍋') ? 45 + Math.floor(rng() * 15) : 22 + Math.floor(rng() * 28);
    return { id: i + 1, name, who: who[0], age, exp, faction, code: encodeRosterShareCode(roster), readyName: roster.name, device: pick(DEV), theme: rng() < 0.25 ? 'light' : 'dark', mode: exp === 'new' ? (rng() < 0.92 ? 'guided' : 'classic') : exp === 'mid' ? (rng() < 0.55 ? 'guided' : 'classic') : rng() < 0.2 ? 'guided' : 'classic', setup: exp === 'vet' ? 'wizard' : rng() < 0.7 ? 'quick' : 'wizard', habit: rng() < (exp === 'vet' ? 0.7 : 0.5) ? 'full' : 'self', coach: exp === 'new' ? 0.75 : exp === 'mid' ? 0.3 : 0.05, clumsy: exp === 'new' ? 1.5 : 0.6, forgetful: rng(), offline: rng() < 0.4, style: { aggro: rng(), careful: rng(), greedy: rng() }, focus: [] } as Player;
  });
}
