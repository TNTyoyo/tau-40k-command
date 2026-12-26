/** 不開手機、只跑引擎：檢查速度與違規數。用法：node --experimental-strip-types headless.ts 起始種子 局數 */
import { DEFAULT } from './setup.ts';
const [from, n] = process.argv.slice(2).map(Number); let bad = 0, checks = 0; const all: any = {}; const vp: number[] = [];
for (let i = from; i < from + n; i++) { const t = Date.now(); const { g, names } = DEFAULT(i); try { await g.play(); } catch (e) { console.log(i, names, e); bad++; continue; } bad += g.violations.length; checks += g.checks; for (const [k, v] of Object.entries(g.stats)) all[k] = (all[k] ?? 0) + v; vp.push(g.missions.total('A'), g.missions.total('B')); console.log(i, names, `${g.missions.total('A')}-${g.missions.total('B')}`, JSON.stringify(g.missions.snapshot()), `${((Date.now() - t) / 1000).toFixed(1)}s`, 'left', g.of('A').length, g.of('B').length, g.violations.slice(0, 3)); }
console.log({ bad, checks, all, avgVp: vp.reduce((a, b) => a + b, 0) / vp.length });
