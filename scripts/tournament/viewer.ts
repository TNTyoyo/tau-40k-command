/** 把賽事結果做成可播放的網頁：node … viewer.ts --in=<結果資料夾> --out=<網頁資料夾> [--old=1]（--old：用舊版 App 的輪數） */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getBattlefieldMap } from '../../src/core/battlefield-map.ts';
import { getFactionConfig } from '../../src/core/faction-registry.ts';
import rules from '../../src/data/core-rules-11e.json' with { type: 'json' };
import { makePlayers } from './players.ts';
const arg = (k: string, d = '') => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const IN = arg('in'), OUT = arg('out'), OLD = Number(arg('old', '0'));
mkdirSync(`${OUT}/shots`, { recursive: true });
const json = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const notes = existsSync(`${IN}/notes.json`) ? json(`${IN}/notes.json`) : { lead: '', cmp: '', notes: [], pains: {} };
const players = makePlayers(100).map((p) => ({ name: p.name, who: p.who, army: getFactionConfig(p.faction).nameZh }));
const ids = readdirSync(IN).filter((f) => /^R\d-T\d+\.json$/.test(f)).map((f) => f.slice(0, -5)).sort();
const maps: Record<string, unknown> = {}; const tables: any[] = []; const chunks: Record<string, any> = {}; const count: Record<string, [Set<string>, Set<string>]> = {}; const seats = [0, 0];
for (const id of ids) {
  const d = json(`${IN}/${id}.json`), rp = json(`${IN}/${id}.replay.json`); const f = `${d.job.round}-${Math.ceil(d.job.table / 10)}`;
  const [a, b, l] = d.map.split('__'); const m = getBattlefieldMap(a, b, l)!; const r2 = (p: number[]) => p.map((v) => Math.round(v * 100) / 100);
  maps[d.map] ??= { att: m.attackerZone.map(r2), def: m.defenderZone.map(r2), areas: m.areas.map((p) => p.map(r2)), obj: m.objectives.map((o) => r2([o.x, o.y])), feat: m.features.map((x) => ({ k: x.kind, p: x.poly.map(r2), w: x.walls.map((w) => w.map(r2)) })) };
  const shots: any[] = [];
  for (const p of d.phones) { const g = d.job.round > OLD ? 1 : 0; seats[g]++; for (const x of p.friction) (count[x.code] ??= [new Set(), new Set()])[g].add(`${id}/${p.id}`); }
  if (d.job.gallery) for (const s of d.phones[0].shots) { if (!existsSync(`${IN}/shots/${s.file}`) || /^(fail|wide|coach-|score-cap|sec-opt|strat-|offline)/.test(s.name)) continue; const to = `shots/${id}-${shots.length}.jpg`; if (!existsSync(`${OUT}/${to}`)) copyFileSync(`${IN}/shots/${s.file}`, `${OUT}/${to}`); shots.push({ f: to, r: s.round, t: s.label, p: d.phones[0].id }); }
  tables.push({ id, r: d.job.round, t: d.job.table, fl: d.job.flight, p: d.job.players, v: [d.final.A, d.final.B], f, shots }); (chunks[f] ??= {})[id] = rp;
}
for (const [f, c] of Object.entries(chunks)) writeFileSync(`${OUT}/replays-${f}.json`, JSON.stringify(c));
const pct = (n: number, k: number) => (seats[k] ? Math.round((n / seats[k]) * 100) : 0);
const pains = Object.entries(count).map(([k, v]) => ({ k, t: notes.pains?.[k] ?? k, o: pct(v[0].size, 0), n: pct(v[1].size, 1) })).filter((p) => Math.max(p.o, p.n) >= 5 && notes.pains?.[p.k] !== '').sort((x, y) => y.o - y.n - (x.o - x.n));
writeFileSync(`${OUT}/pains.json`, JSON.stringify({ seats, pains }, null, 1));
const strats = Object.fromEntries((rules as any).coreStratagems.map((s: any) => [s.id, s.nameZh]));
const rounds = [...new Set(tables.map((t) => t.r))].map((n) => ({ n, app: n <= OLD ? '舊版 App' : '新版 App' }));
for (const t of tables) if (t.shots.length) writeFileSync(`${OUT}/shots-${t.id}.json`, JSON.stringify(Object.fromEntries(t.shots.map((x: any) => [x.f, `data:image/jpeg;base64,${readFileSync(`${OUT}/${x.f}`).toString('base64')}`]))));
writeFileSync(`${OUT}/index.json`, JSON.stringify({ lead: notes.lead, cmp: notes.cmp, notes: notes.notes, players, maps, tables, strats, rounds, pains, rank: json(`${IN}/standings.json`).map((x: any) => ({ id: x.id, w: x.w, vp: x.vp })), start: arg('start', tables.find((t) => t.shots.length)?.id) }));
copyFileSync(fileURLToPath(new URL('./viewer.html', import.meta.url)), `${OUT}/index.html`);
console.log(tables.length, '桌', seats);
