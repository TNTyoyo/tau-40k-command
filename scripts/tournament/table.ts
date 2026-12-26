/** 一張賽桌：引擎打一局，兩位選手的手機同步記錄，裁判逐回合核對。 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { getBattlefieldMap } from '../../src/core/battlefield-map.ts';
import { getWarlordBonusCpAbility } from '../../src/core/battle-engine.ts';
import { getFactionConfig } from '../../src/core/faction-registry.ts';
import { decodeRosterShareCode } from '../../src/core/rosz-parser.ts';
import { getSecondaryObjectiveMeta } from '../../src/data/battle-presets.ts';
import CORE_RULES from '../../src/data/core-rules-11e.json' with { type: 'json' };
import { getPrimaryMissionForPairing, getUnlockedDispositionsForRoster } from '../../src/data/mission-deck-11e.ts';
import { buildArmy, type Side, type Unit } from './army.ts';
import { Board } from './board.ts';
import { Game, alive, other, type AttackResult } from './game.ts';
import { cardKey, type Score } from './missions.ts';
import { Phone, type Player } from './phone.ts';
import { makeRng } from './setup.ts';

const require = createRequire(import.meta.url);
export const DISP_ZH: Record<string, string> = { 'take-and-hold': '佔領固守', 'purge-the-foe': '殲滅敵軍', disruption: '干擾破壞', reconnaissance: '偵察機動', 'priority-assets': '關鍵資源' };
export interface TableJob { id: string; round: number; table: number; layout: 'A' | 'B' | 'C'; players: [Player, Player]; seed: number; shared: boolean; gallery?: boolean }

export async function runTable(browser: any, url: string, job: TableJob, out: string, stateDir: string) {
  const t0 = Date.now(); mkdirSync(`${out}/shots`, { recursive: true }); mkdirSync(stateDir, { recursive: true }); const rng = makeRng(job.seed); const [pa, pb] = job.players; const P: Record<Side, Player> = { A: pa, B: pb };
  const rosters = { A: decodeRosterShareCode(pa.code), B: decodeRosterShareCode(pb.code) }; const cfg = { A: getFactionConfig(pa.faction), B: getFactionConfig(pb.faction) };
  const disp = { A: getUnlockedDispositionsForRoster(rosters.A, cfg.A.baseline)[0], B: getUnlockedDispositionsForRoster(rosters.B, cfg.B.baseline)[0] }; const map = getBattlefieldMap(disp.A as any, disp.B as any, job.layout)!;
  const armies = { A: buildArmy('A', rosters.A), B: buildArmy('B', rosters.B) }; const bonus = (s: Side) => { const w = rosters[s].units.find((u) => u.isWarlord); return !!getWarlordBonusCpAbility(cfg[s].baseline.units.find((u) => u.id === w?.unitId)); };
  const attacker: Side = rng() < 0.5 ? 'A' : 'B', first: Side = rng() < 0.5 ? 'A' : 'B'; const phones: Phone[] = []; const missing = new Map<Phone, Set<Unit>>(); const history: any[] = []; const errors: string[] = [];
  const g = new Game({ board: new Board(map), armies, rng, attacker, first, missionIds: { A: getPrimaryMissionForPairing(disp.A as any, disp.B as any)!.id, B: getPrimaryMissionForPairing(disp.B as any, disp.A as any)!.id }, style: { A: pa.style, B: pb.style }, bonusCp: { A: bonus('A'), B: bonus('B') } });
  const all = (f: (p: Phone) => Promise<any>) => Promise.all(phones.map((p) => f(p).catch((e) => { errors.push(`${p.p.id} R${g.round} ${g.phase}: ${String(e.message).split('\n')[0]}`); p.gripe('操作中斷', `${g.phase}：${String(e.message).split('\n')[0].slice(0, 90)}`); })));
  const dirty = new Map<Phone, Set<Unit>>(); const mark = (u: Unit) => phones.forEach((p) => { if (p.p.habit === 'self' && !p.owns(u.side) && alive(u)) return; dirty.get(p)!.add(u); });
  const flush = async (p: Phone) => { const d = dirty.get(p)!; if (!d.size) return; for (const u of [...d]) if (await p.sync(u)) d.delete(u); if (!(await p.guided())) await p.closeDrawer(); };
  const strats = (CORE_RULES as any).coreStratagems as any[]; const zhOf = (id: string) => strats.find((s) => s.id === id)?.nameZh ?? id; const pend: { u: Unit | null } = { u: null };
  const at = () => `R${g.round} ${g.active === 'A' ? pa.name : pb.name}回合・${{ command: '指揮', movement: '移動', shooting: '射擊', charge: '衝鋒', fight: '近戰', end: '計分' }[g.phase]}`;
  const setWhen = () => phones.forEach((p) => { p.when = at(); p.round = g.round; });

  g.hooks = {
    hand: async (s) => {
      const p = phones.find((q) => q.owns(s))!; const foe = other(s); const big = g.of(foe).some((u) => u.start >= 13), tough = g.of(foe).some((u) => u.comps.some((c) => c.wpm >= 10)); let used = 0;
      return p.draw((h) => { if (used++ >= 3) return null; const pair = h.filter((n) => getSecondaryObjectiveMeta(n)?.freeRedraw?.when === 'pair'); return h.find((n) => { const k = cardKey(n); return !g.missions.used[s].includes(n) && ((k === 'A Grievous Blow' && !big) || (k === 'Bring It Down' && !tough) || (g.round === 1 && getSecondaryObjectiveMeta(n)?.freeRedraw?.when === 'round1')) && !g.missions.hand[s].includes(n); }) ?? (pair.length > 1 ? pair.find((n) => !g.missions.hand[s].includes(n)) ?? null : null); });
    },
    on: async (stage, d) => {
      setWhen();
      if (stage === 'deployed') await all(async (p) => { await p.snap('deploy', '部署步驟'); await p.inspect('部署'); if (p.p.exp !== 'vet') await p.ask('部署', [['據點在桌上哪裡、地形怎麼擺？', /據點.*位置|地圖/], ['本輪用哪張官方配置圖？', /Layout [ABC]|地圖 [ABC]/]]); if (await p.guided()) { await p.tap(p.id('guided-open-map').or(p.id('guided-lookup-map')).first(), '看地圖', true); await p.page.waitForTimeout(150); await p.snap('map', `App 地圖（賽桌是 ${map.id.replace('__', ' × ').replace('__', '・')}）`); const svg = await p.page.locator('[data-map-id]').first().getAttribute('data-map-id').catch(() => null); if (svg !== map.id) p.gripe('地圖和賽桌不同', 'App 只有 3 張示意圖，對不上官方 45 張配置圖：據點、地形、部署區的位置都不一樣，排桌子和部署時不能照著看'); await p.page.getByLabel('關閉任務與地圖速查').click({ timeout: 800 }).catch(() => {}); } });
      else if (stage === 'turn') await all(async (p) => { await flush(p); await p.goto(g.round, g.active, 'command'); if (g.round === 1) await p.inspect(p.owns(g.active) ? '指揮' : '對手指揮'); });
      else if (stage === 'cp') await all((p) => p.claimCp());
      else if (stage === 'shock') await all(async (p) => { if (p.owns(d.u.side) || p.p.habit === 'full') await p.shock(d.u, d.on); });
      else if (stage === 'commandEnd') await all(async (p) => { if (p.owns(g.active) && g.round === 1) { await p.snap('command', '指揮階段'); await p.inspect('指揮抽牌後'); } await p.goto(g.round, g.active, 'movement'); if (p.owns(g.active)) await p.inspect('移動'); });
      else if (stage === 'moved') { const p = phones.find((q) => q.owns(g.active))!; if (p.p.forgetful < rng() && g.round <= 2 && d.mode !== 'stay') await p.markMoved(d.u).catch(() => {}); }
      else if (stage === 'arrive') await all(async (p) => { await p.view(d.u.side); await p.arrive(d.u); await p.view(g.active); });
      else if (stage === 'phaseEnd') { const nx: any = { movement: 'shooting', shooting: 'charge', charge: 'fight' }[d.phase as string]; await all(async (p) => { await flush(p); if (d.phase === 'shooting' && g.round === 1 && p.owns(g.active)) await p.snap('shooting', '射擊階段'); if (p.p.exp === 'new' && g.round === 2 && d.phase === 'movement' && !p.seen.has('int')) { p.seen.add('int'); await p.interrupt(p.p.offline); } if (nx) { await p.goto(g.round, g.active, nx); if (g.round <= 2) await p.inspect(`${p.owns(g.active) ? '' : '對手'}${{ shooting: '射擊', charge: '衝鋒', fight: '近戰' }[nx as string]}`); if (nx === 'fight' && (await p.guided())) await p.tap(p.page.getByRole('tab', { name: '2.交替搏鬥' }), '到交替搏鬥', true); } }); }
      else if (stage === 'fire') { if (pend.u && pend.u !== d.u) await all(flush); pend.u = d.u; }
      else if (stage === 'attack') { const r = d as AttackResult; if (!r.lost) return; const p = phones.find((q) => q.owns(r.att.side)); let did = false; if (p && r.att.side === g.active && g.phase !== 'movement' && p.p.coach > rng() && !(dirty.get(p)!.has(r.def))) { did = await p.coach(r).catch((e) => { errors.push(`coach ${String(e.message).split('\n')[0]}`); return false; }); if (!did && (await p.page.locator('[data-testid=dice-step-coach-sheet]').count())) await p.tap(p.page.getByLabel('關閉逐步擲骰卡'), '關閉擲骰卡', true); } mark(r.def); if (p && did) { if (await p.sync(r.def)) dirty.get(p)!.delete(r.def); } }
      else if (stage === 'losses') { for (const x of d.lost) mark(x.u); await all(flush); }
      else if (stage === 'strat') await all((p) => (async () => { await p.stratagem(d.id, zhOf(d.id), d.cp, p.owns(d.side), d.u); if (p.shared) await p.view(g.active); })());
      else if (stage === 'action') await all(async (p) => { if (p.owns(d.u.side)) await p.tally(d.act); });
      else if (stage === 'turnEnd') {
        const sc = g.missions.drain(); const e: any = { A: { pri: 0, cards: [], end: 0 }, B: { pri: 0, cards: [], end: 0 } }; for (const x of sc as Score[]) if (x.kind === 'primary') { if (x.at === 'final') e[x.side].end += x.vp; else e[x.side].pri += x.vp; } else e[x.side].cards.push({ name: x.card!, vp: x.vp, raw: x.raw });
        await all(async (p) => { await flush(p); await p.score(g.active, e); if (g.round === 1 || (g.round === 5 && g.active !== first)) { await p.snap('score', '計分'); await p.inspect('計分'); } if (p.p.exp === 'mid' && g.round === 3 && !p.seen.has('int2')) { p.seen.add('int2'); await p.interrupt(p.p.offline); if (await p.guided()) await p.toScoring(); } }); await audit(); if (g.round === 5 && g.active !== first) await all(async (p) => { await p.next('最後一回合結束'); await p.page.waitForTimeout(200); });
      }
    },
  };
  async function audit() {
    await all(async (p) => { const s = await p.state(); const row: any = { p: p.p.id, r: g.round, t: g.active, vp: [g.missions.sum('A', 'primary') + g.missions.sum('A', 'secondary'), g.missions.sum('B', 'primary') + g.missions.sum('B', 'secondary')], app: [s.vp.A[0] + s.vp.A[1], s.vp.B[0] + s.vp.B[1]], cp: [g.cp.A, g.cp.B], appCp: [s.cp.A, s.cp.B] }; p.checks.state++;
      row.off = g.units.filter((u) => p.p.habit === 'full' || p.owns(u.side) || !alive(u)).filter((u) => u.comps.some((c, i) => { const l = p.liveOf(s, u, c.inst); const w = u.models.filter((m) => m.alive && m.c === i).reduce((n, m) => n + m.hp, 0); const a = !l || l.currentModels <= 0 ? 0 : (l.currentModels - 1) * l.woundsPerModel + l.currentModelWounds - (l.totalMaxWounds - c.max * c.wpm); return Math.max(0, a) !== w; })).length;
      const last = history.filter((h) => h.p === p.p.id).at(-1); if (row.vp[0] !== row.app[0] || row.vp[1] !== row.app[1]) { p.checks.off++; if (!last || last.vp[0] === last.app[0] && last.vp[1] === last.app[1]) p.gripe('分數和桌上不同', `R${g.round} 起 App ${row.app.join(':')}，桌上 ${row.vp.join(':')}`); } if ((row.cp[0] !== row.appCp[0] || row.cp[1] !== row.appCp[1]) && (!last || (last.cp[0] === last.appCp[0] && last.cp[1] === last.appCp[1]))) p.gripe('CP 和桌上不同', `R${g.round} 起 App ${row.appCp.join('/')}，桌上 ${row.cp.join('/')}`); history.push(row); });
  }

  // ---------- 開機、設定、開打 ----------
  const ctxs: any[] = []; const names = { A: pa.name, B: pb.name };
  const reserveNames: Record<Side, string[]> = { A: [], B: [] };
  for (const s of (job.shared ? ['A'] : ['A', 'B']) as Side[]) {
    const p = P[s]; const file = `${stateDir}/${p.id}.json`; const { existsSync } = require('node:fs'); const again = existsSync(file); const ctx = await browser.newContext({ viewport: { width: p.device[1], height: p.device[2] }, deviceScaleFactor: 1, reducedMotion: 'reduce', ...(again ? { storageState: file } : {}) }); ctxs.push(ctx); const page = await ctx.newPage(); page.setDefaultTimeout(4000); const ph = new Phone(p, page, s, job.shared, `${out}/shots`, makeRng(job.seed + p.id)); (ph as any).again = again; ph.tag = `${job.id}-`; ph.gallery = job.gallery !== false; phones.push(ph); dirty.set(ph, new Set());
  }
  g.pickReserves(); const reserves = g.units.filter((u) => u.reserve).map((u) => ({ side: u.side, row: rosters[u.side].units.findIndex((r) => r.instanceId === u.comps[0].inst), name: u.comps[0].nameZh, deep: u.deepStrike })); void missing; void reserveNames;
  await all(async (p) => {
    await p.open(url); const again = (p as any).again; if (!again) await p.loadArmy(rosters[p.side].name === (p.p as any).readyName && p.p.exp !== 'vet'); else { const b = p.taps; if (await p.id('onboarding-gate').count()) { p.gripe('下一輪開局', '回來後又看到首頁，要重新找自己的軍表'); await p.tap(p.id('onboarding-owned-models'), '回到組軍', true); } if (!(await p.id('checklist-primary-cta').count())) await p.tap(p.btn(/^軍表建構$/), '回到軍表'); void b; }
    const st = await p.store(); void st; const t1 = p.taps; const foe = other(p.side); await p.setup({ foeCode: P[foe].code, foeFaction: P[foe].faction, attacker, first, layout: job.layout, disp: disp as any, dispZh: { A: DISP_ZH[disp.A], B: DISP_ZH[disp.B] }, reserves, names }); (p as any).setupTaps = p.taps - t1;
    const s = await p.state(); for (const x of ['A', 'B'] as Side[]) { const ids = armies[x].flatMap((u) => u.comps.map((c) => c.inst)); const lv = s.units(x); const order = rosters[x].units.map((u) => u.instanceId); p.index[x] = lv.map((_: any, i: number) => order[i]); if (lv.length !== ids.length) p.gripe('單位數和軍表不同', `${x} App ${lv.length} 隊，軍表 ${ids.length} 隊`); }
    const ms = s.raw.missionSetup; const mine = p.side; if (ms.layout !== job.layout) p.gripe('地圖設定不同', `App ${ms.layout}，本輪 ${job.layout}`); const want = [disp[mine], disp[other(mine)]]; if (ms.dispositionA !== want[0] || ms.dispositionB !== want[1]) p.gripe('任務配對不同', `App ${ms.dispositionA}×${ms.dispositionB}，桌上 ${want.join('×')}`);
  });
  for (const p of phones) if (!(await p.store()).battle) throw new Error(`${p.p.id} 沒有成功開戰：${errors.join('；')}；${[...p.friction.values()].map((f) => f.code + ' ' + f.text).join('；')}`);
  await g.play();
  const reports: any[] = [];
  await all(async (p) => {
    await p.snap('finish', '結束畫面'); const t = await p.text(); if (await p.id('finish-painted-mine').count()) { for (const w of ['mine', 'opponent']) await p.tap(p.id(`finish-painted-${w}`), '塗裝 +10'); } else { const det = p.id('battle-finished-card').locator('summary').filter({ hasText: '塗裝' }); p.gripe('塗裝分藏在修改裡', '比賽有 10 分塗裝分，結束畫面的總分沒算，要點開「分數不對？」一路往下找才能加'); await p.tap(det, '展開修改分數'); for (const who of ['我方', '對手']) await p.tap(p.page.getByLabel(new RegExp(`${who}戰備塗裝`)), `${who}塗裝 +10`); }
    if (!(await p.tap(p.id('finish-save-report'), '存成戰報'))) p.gripe('存不了戰報', '打完找不到存戰報'); await p.page.waitForTimeout(400); await p.snap('report', '戰報'); await p.inspect('戰報'); const rec = (await p.store()).matchHistory?.[0]; reports.push({ p: p.p.id, vp: rec ? [rec.myTotalVp, rec.oppTotalVp] : null }); { const v = p.side === 'A' ? [g.missions.total('A'), g.missions.total('B')] : [g.missions.total('B'), g.missions.total('A')]; if (rec && (rec.myTotalVp !== v[0] || rec.oppTotalVp !== v[1])) p.gripe('戰報比分不對', `戰報 ${rec.myTotalVp}:${rec.oppTotalVp}，桌上 ${v.join(':')}${(v[0] - v[1]) * (rec.myTotalVp - rec.oppTotalVp) <= 0 ? '，連勝負都記錯' : ''}`); } if (await p.id('report-copy-result').count()) await p.tap(p.id('report-copy-result'), '複製成績文字'); else if (!/回報|賽事|主辦/.test(await p.text())) p.gripe('成績回報不方便', '比完要向主辦回報桌次、雙方姓名和主次要分數，戰報沒有一段可以直接貼出去的成績'); await p.page.context().storageState({ path: `${stateDir}/${p.p.id}.json` });
  });
  await Promise.all(ctxs.map((c) => c.close().catch(() => {})));
  const fin = { A: g.missions.total('A'), B: g.missions.total('B') };
  const res = { job: { ...job, players: job.players.map((p) => p.id) }, map: map.id, attacker, first, missions: g.missions.id, final: fin, split: g.missions.snapshot(), seconds: Math.round((Date.now() - t0) / 1000), violations: g.violations, checks: g.checks, stats: g.stats, actions: g.missions.actionLog, spent: g.spent.map((s) => ({ ...s, u: undefined })), history, reports, errors, scores: g.missions.scores, phones: phones.map((p) => ({ id: p.p.id, taps: p.taps, setupTaps: (p as any).setupTaps, again: (p as any).again, fails: p.fails, slow: p.slow, coach: p.coachUses, checks: p.checks, pageErrors: p.pageErrors, friction: [...p.friction.values()], shots: p.shots })) };
  writeFileSync(`${out}/${job.id}.json`, JSON.stringify(res)); writeFileSync(`${out}/${job.id}.replay.json`, JSON.stringify({ map: map.id, layout: job.layout, attacker, first, names, units: g.units.map((u) => ({ id: u.id, side: u.side, name: u.name, models: u.models.map((m) => [m.id, m.r, u.comps[m.c].wpm, m.c]) })), log: g.log })); return res;
}
