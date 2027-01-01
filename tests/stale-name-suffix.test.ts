import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// 內文照官方更正過（76cdc1d），名稱後面的括號卻還寫舊效果，例如「迷宮詭計（指揮階段拿 CP）」。
// 改名稱括號前，先和同一筆的內文對照。
const FIXED: Record<string, string> = {
  'admech-ab-ss-line': '衝鋒破陣',
  'ae-ab-cvr-sc': '虛空掠奪者',
  'ae-st-seer-truth': '揭露真相',
  'am-ab-cat-jungle': '叢林戰士',
  'am-ab-cyc-boom': '遙控自爆',
  'am-ab-dr-screen': '偵騎警戒線',
  'am-ab-man-barrage': '狂怒齊射',
  'am-ab-one-man-army': '一人軍隊',
  'am-ab-shoot-sharp': '打了就跑',
  'am-designation-force': '標定部隊（1 DP・互斥 RECON）',
  'am-enh-ca-drill-commander': '操練指揮官',
  'as-ab-auto-tapestry': '帝皇審判織錦',
  'as-ab-litany-deeds': '聖蹟禱詞',
  'cd-ab-epi': '疫病點算',
  'cd-ab-fl': '彈跳飛躍',
  'cd-ab-masq': '永恆之舞',
  'cd-ab-sbp': '歡快腸笛',
  'cd-ab-scr': '俯衝斬擊',
  'cd-ab-skm': '毀滅衝鋒',
  'cd-ab-tw': '迷醉先攻',
  'ch-guard': '指揮護衛',
  'dg-ab-pestilent-fallout': '惡疫沉降',
  'dr-enh-rr-cunning': '迷宮詭計',
  'drukhari-tools-of-torment': '折磨之器（1 DP · [COVENS 互斥]）',
  'gsc-ab-abo-chosen': '天選巨獸',
  'gsc-ab-pri-dema': '教派煽動家',
  'gsc-ab-psg-swift': '迅捷致命',
  'gsc-biosanctic-broodsurge': '聖血基因浪潮（2 DP）',
  'lov-ab-hp-out': '迂迴磁浮騎手',
  'lov-ab-hy-prag': '務實獵手',
  'lov-ab-kd-opp': '伺機機動',
  'lov-enh-ha-mantle': '長老披風',
  'lov-enh-pp-sab': '外科破壞',
  'lov-enh-pp-writ': '收購令狀',
  'lov-persecution-prospect': '追獵勘探隊（2 DP）',
  'lov-st-ha-first': '首要考量',
  'lov-st-pp-disp': '分散陣型',
  'nec-ab-ancient-collector': '遠古收藏家',
  'nec-ab-quantum-invader': '量子入侵',
  'nec-ab-self-destruction': '自爆干擾',
  'nec-ab-united-destruction': '毀滅同心',
  'ts-strat-ht-tempest': '萬花筒風暴',
  'tyr-ab-foul-spores': '毒霧掩護光環',
  'tyr-ab-hive-def': '蟲巢防禦',
  'tyr-ab-spawn-termagants': '孵化槍蟲',
};

const names = new Map<string, Set<string>>();
const walk = (o: unknown): void => {
  if (!o || typeof o !== 'object') return;
  const { id, nameZh } = o as { id?: unknown; nameZh?: unknown };
  if (typeof id === 'string' && typeof nameZh === 'string') names.set(id, (names.get(id) ?? new Set()).add(nameZh));
  Object.values(o).forEach(walk);
};
const root = new URL('../src/', import.meta.url).pathname;
for (const f of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
  if (f.endsWith('.json')) walk(JSON.parse(readFileSync(join(root, f), 'utf8')));
}

test('和內文矛盾的舊括號說明不再出現在名稱上', () => {
  for (const [id, nameZh] of Object.entries(FIXED)) assert.deepEqual([...(names.get(id) ?? [])], [nameZh], id);
});
