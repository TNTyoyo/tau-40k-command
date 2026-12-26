/** 選手手上的手機：只按畫面上的按鈕操作 App，localStorage 只用來核對，不寫入。 */
import type { AttackResult } from './game.ts';
import type { Side, Unit } from './army.ts';

export interface Player {
  id: number; name: string; who: string; age: number; exp: 'new' | 'mid' | 'vet'; faction: string; code: string; device: [string, number, number]; theme: 'dark' | 'light'; mode: 'guided' | 'classic'; setup: 'quick' | 'wizard';
  /** 記錄習慣：full 兩邊的血都記；self 只記自己的血和對手陣亡 */ habit: 'full' | 'self'; coach: number; clumsy: number; forgetful: number; offline: boolean; style: { aggro: number; careful: number; greedy: number }; focus: string[];
}
export interface Friction { player: number; code: string; where: string; text: string; shot?: string; n: number }
const rem = (l: any) => (!l || l.currentModels <= 0 || l.deploymentStatus === 'destroyed' ? 0 : (l.currentModels - 1) * l.woundsPerModel + l.currentModelWounds);
const compLeft = (u: Unit, inst: string) => { const i = u.comps.findIndex((c) => c.inst === inst); return u.models.filter((m) => m.alive && m.c === i).reduce((n, m) => n + m.hp, 0); };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const T0 = Date.now();
export class Phone {
  p: Player; page: any; side: Side; shared: boolean; out: string; taps = 0; fails = 0; slow = 0; friction = new Map<string, Friction>(); shots: { name: string; file: string; round: number; label: string }[] = []; reads: string[] = []; when = '賽前'; index: Record<Side, string[]> = { A: [], B: [] }; coachUses = 0; pageErrors: string[] = []; actMs = 0; round = 0; checks = { state: 0, off: 0 };
  /** 這支手機的「玩家 A」是桌上的哪一邊 */ rng: () => number;
  constructor(p: Player, page: any, side: Side, shared: boolean, out: string, rng: () => number) { this.p = p; this.page = page; this.side = side; this.shared = shared; this.out = out; this.rng = rng; page.on('pageerror', (e: Error) => { this.pageErrors.push(e.message); this.gripe('頁面錯誤', e.message); }); }
  gripe(code: string, text: string, shot?: string) { const k = `${code}|${text}`; const f = this.friction.get(k); if (f) { f.n++; return; } this.friction.set(k, { player: this.p.id, code, where: this.when, text, shot, n: 1 }); }
  id(t: string) { return this.page.locator(`[data-testid="${t}"]:visible`); }
  btn(re: RegExp | string) { return this.page.locator('button:visible').filter({ hasText: re }); }
  private edge = new Map<string, number>(); // 學會「這顆鈕要按哪個邊角」
  async tap(loc: any, what: string, optional = false): Promise<boolean> {
    const key = what.replace(/[「」].*$/, ''); const known = this.edge.get(key);
    if (known !== undefined) { const bx = await loc.first().boundingBox({ timeout: 800 }).catch(() => null); if (bx) try { await loc.first().click({ timeout: 700, position: { x: bx.width * known, y: bx.height / 2 } }); this.taps++; this.gripe('按鈕互相疊住', `${key}：中央被別的按鈕蓋住，只能按露出來的邊角`); return true; } catch { this.edge.delete(key); } }
    const t = Date.now(); try { await loc.first().click({ timeout: optional ? 700 : 1500 }).catch(async (e: any) => { if (optional || !(await loc.count())) throw e; const toast = this.id('global-toast'); const had = (await toast.count()) > 0; if (had) await toast.first().getByRole('button').last().click({ timeout: 800 }).catch(() => {}); await this.page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })); await loc.first().click({ timeout: 1000 }); this.taps++; this.gripe(had ? '提示訊息蓋住按鈕' : '要捲回最上面才按得到', what.replace(/[「」].*$/, '')); }); this.taps++; const d = Date.now() - t; this.actMs += d; if (d > 1500) { this.slow++; } return true; }
    catch (e: any) {
      // 按鈕中央被別的東西疊住時，真人會改按還露在外面的邊角
      if (!optional && /intercepts pointer events/.test(String(e.message))) { const bx = await loc.first().boundingBox().catch(() => null); if (bx) for (const fx of [0.12, 0.88, 0.3]) { try { await loc.first().click({ timeout: 500, position: { x: bx.width * fx, y: bx.height / 2 } }); this.taps++; this.edge.set(key, fx); this.gripe('按鈕互相疊住', `${what.replace(/[「」].*$/, '')}：中央被別的按鈕蓋住，只能按露出來的邊角`, await this.snap('fail-overlap', `按鈕疊住：${what}`)); return true; } catch { /* 換下一個位置 */ } } }
      if (!optional) { this.fails++; const msg = String(e.message); if (process.env.DBG) console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s] R${this.round} 按不到 ${what}｜${msg.replace(/\s+/g, ' ').slice(-330)}`); const cover = msg.match(/<([a-z]+[^>]{0,80})>[^]*?(?:subtree )?intercepts pointer events/)?.[1]; const f = await this.snap(`fail-${this.fails}`, `按不到：${what}`); this.gripe('按不到', `${what}${cover ? `（被 ${cover.slice(0, 60)} 擋住）` : ''}`, f); } return false; }
  }
  tag = ''; gallery = true; private failShots = 0;
  async snap(name: string, label = name) { if (!this.gallery && (/^(fail|wide|coach-|score-cap|sec-opt|strat-|offline)/.test(name) ? this.failShots++ >= 3 : true)) return ''; const file = `${this.tag}${this.p.id}-${this.side}-${this.shots.length}-${name}.jpg`; await this.page.screenshot({ path: `${this.out}/${file}`, type: 'jpeg', quality: 60 }).catch(() => {}); this.shots.push({ name, file, round: this.round, label }); return file; }
  async text(): Promise<string> { return this.page.locator('main').last().innerText({ timeout: 4000 }).catch(() => ''); }
  async store(): Promise<any> { return this.page.evaluate(() => JSON.parse(localStorage.getItem('tau-tactical-command-store-v4') || '{}')?.state ?? {}); }
  async guided() { return (await this.id('guided-battle-view').count()) > 0; }
  async state() {
    const b = (await this.store()).battle; const foe: Side = this.side === 'A' ? 'B' : 'A'; const vk = (b.viewingPlayer ?? 'A') as 'A' | 'B'; const view: Side = vk === 'A' ? this.side : foe; const other: Side = view === 'A' ? 'B' : 'A';
    const cap = (k: string) => Math.min(45, b.roundScores.reduce((n: number, r: any) => n + r[k], 0)); const units = (s: Side): any[] => (s === view ? b.liveUnits : b.players?.[vk === 'A' ? 'B' : 'A']?.liveUnits ?? []);
    return { raw: b, view, round: b.round as number, phase: b.phase as string, turn: (b.activeTurn === 'mine' ? view : other) as Side, finished: !!b.isFinished, vp: { [view]: [cap('myPrimary'), cap('mySecondary')], [other]: [cap('oppPrimary'), cap('oppSecondary')] } as Record<Side, number[]>, cp: { [view]: b.myCp, [other]: b.oppCp } as Record<Side, number>, units };
  }
  /** 桌上單位的第 i 個組成 → App 活卡 */
  liveOf(st: any, u: Unit, inst: string) { return st.units(u.side)[this.index[u.side].indexOf(inst)]; }
  /** 共用一支手機：要記誰的事，就先切到誰的視角 */
  async view(s: Side) { if (!this.shared) return; const k = s === this.side ? 'A' : 'B'; const st = await this.state(); if (st.view === s) return; const g = await this.guided(); const b = this.id(`${g ? 'guided-switch-player' : 'dual-view-player'}-${k}`); if (await b.count()) await this.tap(b, `切到玩家 ${k} 視角`); else this.gripe('共用手機切不了視角', `${st.phase}`); }
  owns(s: Side) { return this.shared || s === this.side; }

  // ---------- 版面檢查：每種畫面看一次 ----------
  seen = new Set<string>();
  async inspect(step: string) {
    if (this.seen.has(step)) return; this.seen.add(step); const small = this.p.device[1];
    const r = await this.page.evaluate(() => {
      const W = innerWidth; const vis = (e: Element) => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && Number(s.opacity) > 0.05; };
      const over = document.documentElement.scrollWidth - W; const tiny: string[] = [], text: string[] = [], cut: string[] = [];
      for (const e of document.querySelectorAll('main button, main summary, main select, main input, main a')) if (vis(e)) { const b = e.getBoundingClientRect(); if ((b.height < 40 || b.width < 32) && !(e as any).closest('p,li,label') && getComputedStyle(e).display !== 'inline') tiny.push(`${((e as any).innerText || e.getAttribute('aria-label') || '').trim().slice(0, 14)} ${Math.round(b.width)}×${Math.round(b.height)}`); }
      for (const e of document.querySelectorAll('main *')) { if (e.children.length || !vis(e)) continue; const t = (e as any).innerText?.trim(); if (!t) continue; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 12 && t.length > 1) text.push(`${t.slice(0, 16)} ${fs}px`); if (getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) cut.push(t.slice(0, 20)); }
      return { over, tiny, text, cut, tall: document.documentElement.scrollHeight / innerHeight };
    }).catch(() => null);
    if (!r) return; if (r.over > 2) this.gripe('版面超出畫面', `${step}：內容比螢幕寬 ${r.over}px（${small}px 寬）`, await this.snap(`wide-${step}`, `${step} 超出螢幕`)); if (r.tiny.length) this.gripe('按鈕太小', `${step}：${r.tiny.slice(0, 2).join('、')}`); if (r.text.length && (this.p.age >= 45 || r.text.length > 8)) this.gripe('字太小', `${step}：${r.text.length} 處小於 12px，例如「${r.text[0]}」`); if (r.cut.length) this.gripe('文字被截斷', `${step}：「${r.cut[0]}…」`); if (r.tall > 4) this.gripe('要捲很久', `${step}：整頁有 ${r.tall.toFixed(1)} 個螢幕長`);
  }
  /** 當下的疑問畫面上有沒有答案 */
  async ask(step: string, qs: [string, RegExp][]) { const t = await this.text(); for (const [q, re] of qs) if (!re.test(t) && !this.seen.has(`q${q}`)) { this.seen.add(`q${q}`); this.gripe('畫面沒回答', `${step}：${q}`); } }

  // ---------- 開戰設定 ----------
  async open(url: string) { await this.page.goto(url, { timeout: 30000 }); await this.page.waitForTimeout(300); }
  /** 第一次打開：選陣營、貼自己的軍表 */
  async loadArmy(ready: boolean) {
    await this.tap(this.id('onboarding-owned-models'), '選「用我手上的模型組軍隊」'); await this.tap(this.id(`onboarding-faction-${this.p.faction}`), '選陣營'); await this.page.waitForTimeout(200);
    if (this.p.theme === 'light') { await this.tap(this.id('settings-menu-btn'), '打開設定', true); await this.tap(this.btn(/淺色|亮色|羊皮/), '切換淺色', true); await this.tap(this.id('settings-menu-btn'), '關閉設定', true); }
    if (ready) await this.tap(this.id('checklist-ready-2000'), '載入 2000 分軍表');
    else { if (await this.id('pick-paste-code').count()) await this.tap(this.id('pick-paste-code'), '貼上軍表代碼'); else { this.gripe('貼軍表的地方難找', '組軍畫面沒有「貼上軍表代碼」，要自己打開右上角「工具」才找得到'); await this.tap(this.id('header-tools-trigger'), '打開工具選單'); await this.tap(this.id('open-roster-manage'), '管理軍表'); } await this.id('roster-code-input').first().fill(this.p.code).catch(() => this.gripe('按不到', '貼上自己的軍表代碼')); await this.tap(this.id('import-as-mine'), '匯入成我的軍表'); await this.page.waitForTimeout(300); const c = this.page.getByLabel(/關閉/); if (await c.count()) await c.last().click({ timeout: 700 }).catch(() => {}); }
    await this.page.waitForTimeout(300); await this.inspect('組軍'); const s = await this.store(); if (s.roster?.factionId !== this.p.faction && s.currentRoster?.factionId !== this.p.faction) { const f = await this.snap('army', '組軍'); void f; }
  }
  async setup(o: { foeCode: string; foeFaction: string; attacker: Side; first: Side; layout: string; disp: Record<Side, string>; dispZh: Record<Side, string>; reserves: { side: Side; row: number; name: string; deep: boolean }[]; names: Record<Side, string> }) {
    const me = this.side, foe: Side = me === 'A' ? 'B' : 'A'; const rel = (s: Side) => (s === me ? 'A' : 'B'); await this.tap(this.id('checklist-primary-cta'), '下一步：選對手開戰'); await this.page.waitForTimeout(300); for (let i = 0; i < 2 && (await this.id('checklist-primary-cta').count()); i++) { await this.tap(this.id('checklist-primary-cta'), '下一步：選對手開戰', true); await this.page.waitForTimeout(300); }
    const paste = async () => { await this.page.getByLabel('對手軍表代碼輸入框').first().fill(o.foeCode, { timeout: 3000 }).catch(() => this.gripe('按不到', '貼上對手軍表代碼')); await this.tap(this.btn('匯入代碼'), '匯入對手代碼'); await this.page.waitForTimeout(250); };
    await this.inspect('快速開始');
    const pickMap = this.id(`quick-layout-${o.layout}`); const canHold = (await this.id('quick-reserves-A').count()) > 0; if (this.p.setup === 'quick' && (!this.shared || canHold) && (o.layout === 'A' || (await pickMap.count())) && (canHold || !o.reserves.length)) {
      if (await this.id('quick-change-opponent').count()) await this.tap(this.id('quick-change-opponent'), '換對手'); await this.tap(this.id('quick-start').locator('summary').first(), '展開貼代碼'); await paste(); await this.tap(this.id(this.shared ? 'quick-single-phone' : 'quick-own-phone'), this.shared ? '共用這一支手機' : '各用自己的手機'); await this.tap(this.id(`quick-attacker-${rel(o.attacker)}`), '設定進攻方'); await this.tap(this.id(`quick-first-${rel(o.first)}`), '設定先攻'); if (await pickMap.count()) await this.tap(pickMap, `選地圖 ${o.layout}`); for (const sd of [me, foe]) { const list = o.reserves.filter((r) => r.side === sd); if (!list.length || (sd === foe && !this.shared && this.p.habit === 'self')) continue; const box = this.id(`quick-reserves-${rel(sd)}`); await this.tap(box.locator('summary'), '展開預備隊'); for (const r of list) { const row = box.locator(`[data-unit-index="${r.row}"]`); const b = row.getByRole('button', { name: '深打', exact: true }); await this.tap(r.deep && (await b.count()) ? b : row.getByRole('button', { name: '策略預備', exact: true }), `${r.name} 放預備隊`); } } await this.inspect('快速開始填完'); await this.snap('setup', '快速開始'); await this.tap(this.id('quick-launch'), '開始對戰');
    } else {
      if (this.p.setup === 'quick') this.gripe('快速開始不能指定地圖', `${(await pickMap.count()) ? '' : `賽事指定 Layout ${o.layout}，`}${o.reserves.length ? '有單位要放預備隊，' : ''}${this.shared ? '兩人共用一支手機，' : ''}快速開始沒得選，只好改走 5 步精靈`);
      if (await this.id('quick-to-full').count()) await this.tap(this.id('quick-to-full'), '想自己選任務、地圖'); await paste();
      const disp = async (s: Side) => { const sec = this.page.locator('main').last().locator('button:visible').filter({ hasText: o.dispZh[s] }); const n = await sec.count(); if (n) await this.tap(sec.nth(rel(s) === 'A' ? 0 : n - 1), `選 ${o.dispZh[s]} 方針`); }; await disp(me); await disp(foe); await this.inspect('精靈 1'); await this.tap(this.btn('下一步：'), '精靈 1→2');
      await this.tap(this.btn(new RegExp(`^Layout ${o.layout}`)), `選 Layout ${o.layout}`); await this.inspect('精靈 2'); await this.snap('layout', `App 的 Layout ${o.layout} 地圖`); await this.tap(this.btn('下一步：'), '精靈 2→3');
      await this.tap(this.btn(new RegExp(`玩家 ${rel(o.attacker)}[^＝]*＝ 進攻方`)), '設定進攻方'); await this.tap(this.btn('下一步：'), '精靈 3→4'); await this.inspect('精靈 4');
      for (const sd of [me, foe]) { const list = o.reserves.filter((r) => r.side === sd); if (!list.length || (sd === foe && !this.shared && this.p.habit === 'self')) continue; await this.tap(this.btn(new RegExp(`^玩家 ${rel(sd)}（`)).last(), `看玩家 ${rel(sd)} 的編組`, true); for (const r of list) { const row = this.page.locator('[data-formation-unit-id]:visible').nth(r.row); const b = row.getByRole('button', { name: '深打', exact: true }); await this.tap(r.deep && (await b.count()) ? b : row.getByRole('button', { name: '策略預備', exact: true }), `${r.name} 放預備隊`); } }
      await this.tap(this.btn('下一步：'), '精靈 4→5'); await this.tap(this.btn(/擔任先手/).nth(rel(o.first) === 'A' ? 0 : 1), '設定先手'); await this.inspect('精靈 5'); if (this.shared) await this.tap(this.btn('單手機雙人帶打'), '共用一支手機'); await this.tap(this.btn('正式進入 Round 1'), '進入第 1 回合');
    }
    await this.page.waitForTimeout(350); if (this.p.mode === 'classic' && (await this.guided())) { await this.tap(this.id('switch-hud-classic'), '切到熟手清單'); await this.page.waitForTimeout(150); } if (this.p.mode === 'guided' && !(await this.guided())) await this.tap(this.page.locator('[data-testid=switch-hud-guided]:visible, [data-testid=switch-hud-guided-mobile]:visible'), '切到單步引導', true);
  }

  // ---------- 對戰中 ----------
  async next(what = '下一步') { await this.tap(this.id((await this.guided()) ? 'guided-primary-next' : 'next-phase-cta'), what); }
  /** 對齊到桌上的階段；多按幾次下一步直到 App 也到那裡 */
  async goto(round: number, turn: Side, phase: string) {
    const order = ['command', 'movement', 'shooting', 'charge', 'fight']; const pos = (r: number, t: Side, p: string, f: Side) => (r - 1) * 10 + (t === f ? 0 : 5) + order.indexOf(p);
    for (let i = 0; i < 8; i++) { const s = await this.state(); if (s.finished) return true; const g = await this.guided(); const dep = g && /第 1\/7 步/.test(await this.text()); const first = (s.raw.goingFirst ? s.view : s.view === 'A' ? 'B' : 'A') as Side; const a = pos(s.round, s.turn, s.phase, first), b = pos(round, turn, phase, first); if (a === b && !dep) return true; if (a > b) { this.gripe('階段對不上', `App 走得比桌上快：App 在 R${s.round} ${s.phase}，桌上 R${round} ${phase}`); return false; } await this.next(); await this.page.waitForTimeout(60); }
    this.gripe('階段對不上', `一直按下一步也到不了 R${round} ${phase}`); return false;
  }
  async claimCp() { await this.tap(this.page.locator('[data-testid=guided-claim-cp-btn]:visible, [data-testid=claim-command-cp-btn]:visible, [data-testid=claim-command-cp-opp-btn]:visible'), '領 CP'); }
  async board(open: boolean) { const sb = this.id('toggle-scoreboard-btn'); const is = (await this.page.locator('[aria-label="完整 100 分制計分板與次要任務"]').count()) > 0; if (is !== open) await this.tap(sb, open ? '展開計分板' : '收合計分板'); }
  async draw(redraw: (hand: string[]) => string | null): Promise<string[]> {
    const g = await this.guided(); if (g) await this.tap(this.id('guided-draw-secondary'), '抽次要任務'); else { await this.board(true); await this.tap(this.btn('抽 2 張次要任務牌'), '抽 2 張次要任務牌'); }
    for (let i = 0; i < 4; i++) { const h = (await this.state()).raw.activeSecondaries as string[]; const bad = redraw(h); if (!bad) break; const b = g ? this.id('secondary-card').filter({ hasText: bad }).locator('[data-testid=secondary-free-redraw]') : this.page.locator('.tac-inset:visible').filter({ hasText: bad }).getByRole('button', { name: /免費換/ }); if (!(await b.count())) { this.gripe('免費換牌找不到', `${g ? '引導' : '熟手清單'}：「${bad}」可以免費換，但畫面沒有按鈕`); break; } await this.tap(b, `免費換掉 ${bad}`); }
    if (!g) await this.board(false); return [...((await this.state()).raw.activeSecondaries as string[])];
  }
  /** 把某單位在 App 的血量調成和桌上一樣；這一步找不到地方記就回 false，留到之後補記 */
  async sync(u: Unit): Promise<boolean> {
    let ok = true; for (const c of u.comps) {
      const st = await this.state(); const l = this.liveOf(st, u, c.inst); if (!l) { this.gripe('App 找不到單位', c.nameZh); continue; } const want = compLeft(u, c.inst) + (l.totalMaxWounds - c.max * c.wpm); const real = compLeft(u, c.inst) === 0 ? 0 : want; let n = rem(l) - real; if (n === 0) continue; if (n < 0) { ok = (await this.heal(st, u, l, -n)) && ok; continue; }
      ok = ((await this.guided()) ? await this.hitGuided(st, u, l, n) : await this.hitClassic(st, u, l, n, real)) && ok;
    } return ok;
  }
  private async heal(st: any, u: Unit, l: any, n: number) { if (await this.guided()) { const pan = await this.panel(u.side === st.view); if (!pan) return false; for (; n > 0; n--) if (!(await this.tap(pan.getByLabel(`${l.nameZh} 補回 1 血`, { exact: true }), `${l.nameZh} 補血`))) return false; return true; } this.gripe('多扣的血不好補', l.nameZh); return false; }
  private async panel(mine: boolean) {
    const p = this.id(mine ? 'guided-my-wounds' : 'guided-opp-wounds'); if (await p.count()) { if ((await p.first().getAttribute('open')) === null) await this.tap(p.locator('summary').first(), '展開扣血面板'); return p.first(); }
    const step = (await this.text()).match(/第 (\d)\/7 步/)?.[1]; const zh = ['', '部署', '指揮', '移動', '射擊', '衝鋒', '近戰', '計分'][Number(step)] ?? '這一步';
    if (mine) { this.gripe('要繞路才能扣血', `${zh}：自己的單位這時也會掉血（致命爆炸、危險武器、監視射擊），要另開「我的部隊」才能記`); await this.tap(this.id('guided-lookup-mine'), '打開我的部隊'); const q = this.id('lookup-my-wounds'); if (!(await q.count())) return null; if ((await q.first().getAttribute('open')) === null) await this.tap(q.locator('summary').first(), '展開扣血'); return q.first(); }
    if (await this.id('guided-lookup-opponent').count()) { await this.tap(this.id('guided-lookup-opponent'), '打開對手的部隊'); const q = this.id('lookup-opp-wounds'); if (await q.count()) { if ((await q.first().getAttribute('open')) === null) await this.tap(q.locator('summary').first(), '展開對手扣血'); return q.first(); } await this.closeSheet(); }
    this.gripe('沒地方扣對手的血', `${zh}：對手單位掉血（監視射擊、爆裂物、猛烈衝擊、反擊），引導畫面沒有地方記`); return null;
  }
  async closeSheet() { const c = this.page.locator('[data-testid=lookup-mine], [data-testid=lookup-stratagems], [data-testid=lookup-opponent]'); if (await c.count()) { await c.first().getByLabel(/關閉/).first().click({ timeout: 800 }).catch(async () => { await this.page.keyboard.press('Escape'); }); this.taps++; } }
  private async hitGuided(st: any, u: Unit, l: any, n: number) {
    const mine = u.side === st.view; const pan = await this.panel(mine); if (!pan) return false; let ok = true;
    while (n > 0) { const cur = (st = await this.state(), st.units(u.side).find((x: any) => x.instanceId === l.instanceId).currentModelWounds); const m = pan.getByLabel(`${l.nameZh} 少 1 個模型`, { exact: true }); const whole = n >= cur && (await m.count()) > 0; const twice = this.p.clumsy > this.rng() * 60; if (!(await this.tap(whole ? m : pan.getByLabel(`${l.nameZh} 扣 1 血`, { exact: true }), `${l.nameZh} 扣血`))) { ok = false; break; } n -= whole ? cur : 1; if (twice && n === 0) await this.slip(u, l); }
    await this.closeSheet(); return ok;
  }
  /** 手滑多按一次，再試著用「復原」救回來 */
  private async slip(u: Unit, l: any) { const before = rem((await this.state()).units(u.side).find((x: any) => x.instanceId === l.instanceId)); if (before < 2) return; const g = await this.guided(); const b = g ? this.page.getByLabel(`${l.nameZh} 扣 1 血`, { exact: true }).locator('visible=true') : this.page.getByLabel(new RegExp(`^扣除(領袖)? ${esc(l.nameZh)} 1 (點生命|血)$`)).locator('visible=true'); if (!(await this.tap(b, '手滑多扣 1 血', true))) return; const sheet = await this.page.locator('[data-testid=lookup-mine], [data-testid=lookup-opponent]').count(); if (sheet) await this.closeSheet(); await this.tap(this.id(g ? 'guided-undo' : 'hud-undo'), '復原手滑'); await this.page.waitForTimeout(80); const after = rem((await this.state()).units(u.side).find((x: any) => x.instanceId === l.instanceId)); if (after !== before) this.gripe('復原沒有救回來', `${l.nameZh} 手滑多扣 1 血後按復原，血量 ${after}，原本 ${before}`); }
  private async hitClassic(st: any, u: Unit, l: any, n: number, left: number) {
    if (u.side === st.view) {
      await this.closeDrawer(); const one = this.page.getByLabel(new RegExp(`^扣除(領袖)? ${esc(l.nameZh)} 1 (點生命|血)$`)).locator('visible=true'); if (!(await one.count())) await this.tap(this.btn('完整部隊活卡與武器'), '展開部隊活卡', true); if (!(await one.count())) { this.gripe('找不到扣血按鈕', `熟手清單 ${st.phase}：${l.nameZh}`); return false; }
      const two = this.page.getByLabel(`扣除 ${l.nameZh} 2 血`, { exact: true }).locator('visible=true'); for (; n > 0; ) { const t2 = n >= 2 && (await two.count()) > 0; if (!(await this.tap(t2 ? two : one, `扣 ${l.nameZh} 血`))) return false; n -= t2 ? 2 : 1; } if (n > 14) this.gripe('扣很多血要一直按', l.nameZh); return true;
    }
    if (!(await this.page.getByLabel('關閉對手部隊活卡').isVisible().catch(() => false))) await this.tap(this.btn(/^對手(活卡)?\s*\d+\/\d+/), '開啟對手活卡'); if (left === 0) return this.tap(this.page.getByLabel(`標記 ${l.nameZh} 陣亡`, { exact: true }), `標記 ${l.nameZh} 陣亡`); for (; n > 0; n--) if (!(await this.tap(this.page.getByLabel(`${l.nameZh} 扣 1 傷`, { exact: true }), `${l.nameZh} 扣傷`))) return false; return true;
  }
  async closeDrawer() { const c = this.page.getByLabel('關閉對手部隊活卡'); if (await c.isVisible().catch(() => false)) { await c.click({ timeout: 800 }).catch(async (e: any) => { const t = this.id('global-toast'); const w = (await t.count()) ? (await t.first().innerText()).trim() : ''; if (process.env.DBG) console.log('抽屜關不掉', w || String(e.message).slice(-200)); if (w) { this.gripe('提示訊息蓋住按鈕', `對手部隊活卡的關閉鈕被「${w.slice(0, 30)}」蓋住`); await t.first().getByRole('button').last().click({ timeout: 800 }).catch(() => {}); } await c.click({ timeout: 1500 }).catch(() => {}); }); this.taps++; } }

  /** 逐步擲骰卡登錄一次攻擊；用不了就回 false，改用扣血面板 */
  async coach(r: AttackResult): Promise<boolean> {
    if (!(await this.guided())) return false; const st0 = await this.state(); if (st0.view !== r.att.side || st0.turn !== r.att.side) return false; const open = this.id(r.melee ? 'open-melee-dice-coach' : 'open-ranged-dice-coach'); if (!(await open.count())) return false; if (!(await this.tap(open, '開啟擲骰卡'))) return false;
    const sheet = this.page.locator('[data-testid=dice-step-coach-sheet]'); const close = async () => { if (await sheet.count()) await this.tap(sheet.getByLabel('關閉逐步擲骰卡'), '關閉擲骰卡'); };
    const pick = async (label: string, names: string[]) => { const o = sheet.getByLabel(label).locator('option'); const ts: string[] = await o.allInnerTexts(); const i = ts.findIndex((t) => names.some((n) => new RegExp(`(^\\s*|＋)${esc(n)}(（|＋|\\s|$|・|：)`).test(t))); if (i < 0) return false; await sheet.getByLabel(label).selectOption(await o.nth(i).getAttribute('value')); this.taps += 2; return true; };
    const zh = (u: Unit) => u.comps.map((c) => this.liveOf(st0, u, c.inst)?.nameZh ?? c.nameZh);
    if (!(await pick('選擇攻擊單位', [this.liveOf(st0, r.att, r.attComp.inst)?.nameZh ?? r.attComp.nameZh]))) { this.gripe('擲骰卡選不到單位', `${r.melee ? '近戰' : '射擊'}：${r.attComp.nameZh}`, await this.snap('coach-unit', '擲骰卡選不到單位')); await close(); return false; }
    if (!(await pick('選擇武器', [r.w.nameZh]))) { this.gripe('擲骰卡選不到武器', `${r.attComp.nameZh}「${r.w.nameZh}」`, await this.snap('coach-weapon', '擲骰卡選不到武器')); await close(); return false; }
    if (!(await pick('選取對手活卡套用傷害', zh(r.def)))) { this.gripe('擲骰卡選不到目標', `${r.def.name}`, await this.snap('coach-target', '擲骰卡選不到目標')); await close(); return false; }
    await this.inspect('擲骰卡'); if (!this.seen.has('coachshot')) { this.seen.add('coachshot'); await this.snap('coach', '逐步擲骰卡'); }
    const inst = r.def.comps.map((c) => c.inst); const total = async () => { const s = await this.state(); return inst.reduce((n, i) => n + rem(this.liveOf(s, r.def, i)), 0); }; const pre = await total(); const T = await sheet.innerText();
    const half = this.id('dice-toggle-half-range'); if (r.half && (await half.count()) && (await half.first().getAttribute('aria-pressed')) !== 'true') await this.tap(half, '勾選在一半射程內'); if (r.cover && !/掩體/.test(T)) this.gripe('擲骰卡沒提掩體', r.w.nameZh); if (r.half && /RAPID FIRE|MELTA/i.test(r.w.kw?.join?.(' ') ?? '') && !/半射程|一半射程|半程|速射|RAPID|熔/i.test(T)) this.gripe('擲骰卡沒提半射程', r.w.nameZh);
    for (const [name, n] of [['命中數', r.hits], ['致傷數', r.wounds], ['未擋下數', r.unsaved]] as [string, number][]) {
      for (const [label, dir] of [[`減少${name}`, -1], [`增加${name}`, 1]] as [string, number][]) { const b = sheet.getByLabel(label, { exact: true }); if (!(await b.count())) continue; const cur = async () => Number(await b.locator('xpath=../span').innerText().catch(() => String(n))); let need = (n - (await cur())) * dir; if (need > 12 && !(dir > 0 && (await sheet.getByLabel(`${name}加 5`, { exact: true }).count()))) this.gripe('大量骰子要一直按加號', `${name}要按 ${need} 下`); const five = sheet.getByLabel(`${name}加 5`, { exact: true }); while (dir > 0 && need >= 5 && (await five.count()) && (await five.isEnabled())) { await five.click({ timeout: 2000 }).catch(() => {}); this.taps++; const was = need; need = (n - (await cur())) * dir; if (need === was) break; } for (let i = 0; i < 80 && need > 0; i++) { if (!(await b.isEnabled())) { this.gripe('擲骰卡數字加不上去', `${name}要記 ${n}，加到 ${await cur()} 就不能再加（${r.w.nameZh}）`, await this.snap('coach-cap', '擲骰卡數字加不上去')); break; } await b.click({ timeout: 2000 }).catch(() => {}); this.taps++; need = (n - (await cur())) * dir; } }
      if (!(await this.tap(this.id('dice-coach-next-btn'), `擲骰卡：${name}`, true))) { if (n === 0) { await close(); return true; } await close(); return false; }
    }
    const fnpUi = (await this.id('dice-coach-fnp').count()) > 0; const ign = sheet.getByLabel('增加不知痛擋下數'); if (await ign.count()) for (let i = r.dmg.length - r.net.reduce((a, b) => a + b, 0); i > 0; i--) await this.tap(ign, '不知痛擋下 1 點');
    const D = fnpUi ? r.net : r.dmg; for (let i = 0; i < r.dmg.length; i++) { const d = sheet.getByLabel(`第 ${i + 1} 顆傷害`, { exact: true }); if (await d.count()) { await d.selectOption(String(D[i])).catch(() => this.gripe('擲骰卡選不到傷害值', `${r.w.nameZh} 傷害 ${r.dmg[i]}`)); this.taps += 2; } }
    await this.tap(this.id('dice-coach-next-btn'), '扣血，完成', true); await close(); await this.page.waitForTimeout(50); this.coachUses++; const lost = pre - (await total()); const before = r.def.comps.reduce((n, c, i) => { const l = this.liveOf(st0, r.def, c.inst); return n + compLeft(r.def, c.inst) + (compLeft(r.def, c.inst) && l ? l.totalMaxWounds - c.max * c.wpm : 0) + 0 * i; }, 0) + r.lost; if (before === pre && lost !== r.lost) this.gripe('擲骰卡扣的血和桌上不同', `${r.attComp.nameZh}「${r.w.nameZh}」→${r.def.name}：桌上扣 ${r.lost}，App 扣 ${lost}（未擋下 ${r.unsaved}，傷害 ${r.dmg.slice(0, 8).join('/')}${r.mortal ? `，含毀滅傷害 ${r.mortal}` : ''}${r.def.comps[0].fnp < 7 ? '，有不知痛' : ''}）`); return true;
  }

  async stratagem(id: string, zh: string, cp: number, mine: boolean, u?: Unit) {
    if (this.shared && u) await this.view(u.side);
    const st = await this.state(); const g = await this.guided();
    if (!mine) { // 對手花 CP：我的手機要跟著改
      if (g && (await this.id('guided-edit-cp').count())) { await this.tap(this.id('guided-edit-cp'), '修改 CP'); const sh = this.id('cp-edit-sheet'); for (let i = 0; i < cp; i++) await this.tap(sh.getByLabel(/CP 減 1/).last(), '對手 CP −1'); await sh.getByLabel(/關閉/).first().click({ timeout: 800 }).catch(() => this.page.keyboard.press('Escape')); this.taps++; return; }
      if (g) { this.gripe('記不了對手花的 CP', '引導模式沒有地方調整對手的 CP，對手一用計謀，兩支手機就不同'); return; } await this.tap(this.page.getByLabel('對手 CP 減 1').locator('visible=true'), '對手 CP −1'); if (cp > 1) await this.tap(this.page.getByLabel('對手 CP 減 1').locator('visible=true'), '對手 CP −1'); return; }
    if (g) {
      await this.tap(this.id('guided-lookup-stratagems'), '打開計謀'); const sh = this.id('lookup-stratagems'); const row = sh.locator('details').filter({ hasText: zh }); if (!(await row.count())) { this.gripe('計謀清單沒有要用的', `${st.phase}階段（${st.turn === st.view ? '我方' : '對手'}回合）找不到「${zh}」`, await this.snap('strat-missing', `計謀清單沒有「${zh}」`)); await this.closeSheet(); return; }
      await this.tap(row.locator('summary').first(), `展開 ${zh}`); await this.tap(row.getByRole('button', { name: /使用，花|CP 不夠/ }), `使用 ${zh}`); await this.closeSheet();
    } else {
      const quick = this.id(`reaction-${id}`); if (await quick.count()) { const why = (await quick.first().getAttribute('aria-disabled')) === 'true' ? await quick.first().getAttribute('title') : ''; if (why && id === 'core-rapid-ingress' && /沒有預備隊/.test(why)) { await this.tap(this.page.getByLabel('我方 CP 減 1').locator('visible=true'), '我方 CP −1', true); return; } if (why) { this.gripe('反應計謀被鎖住', `「${zh}」規則上可以用，App 說：${why}`, await this.snap('strat-lock', `「${zh}」被鎖住`)); await this.tap(this.page.getByLabel('我方 CP 減 1').locator('visible=true'), '我方 CP −1', true); return; } await this.tap(quick, `反應：${zh}`); } else { const card = () => this.page.locator('.tac-inset:visible').filter({ hasText: zh }).getByRole('button', { name: /發動/ }); if (!(await card().count())) await this.tap(this.btn(/計謀庫/), '展開計謀', true); if (!(await card().count())) { this.gripe('計謀清單沒有要用的', `熟手清單 ${st.phase}階段（${st.turn === st.view ? '我方' : '對手'}回合）找不到「${zh}」`, await this.snap('strat-missing', `找不到「${zh}」`)); await this.tap(this.page.getByLabel('我方 CP 減 1').locator('visible=true'), '我方 CP −1', true); return; } await this.tap(card(), `發動 ${zh}`); }
    }
    const now = await this.state(); if (st.cp[st.view] - now.cp[st.view] !== cp) this.gripe('計謀扣的 CP 不對', `「${zh}」應扣 ${cp}，App 扣 ${st.cp[st.view] - now.cp[st.view]}`); void u;
  }
  async shock(u: Unit, on: boolean) {
    const inst = u.comps[Math.max(0, u.comps.findIndex((_, c) => u.models.some((m) => m.alive && m.c === c)))].inst; // 護衛隊全滅時，App 列的是剩下的領袖
    await this.closeDrawer();
    const st = await this.state(); const l0 = this.liveOf(st, u, inst); const nb = this.id('battle-shock-list').getByLabel(`${l0.nameZh} ${on ? '震懾' : '通過'}`, { exact: true }).locator('visible=true'); if (await nb.count()) { await this.tap(nb, `${l0.nameZh} ${on ? '震懾' : '通過'}`); return; }
    if ((await this.id('battle-shock-list').count()) && !!l0.isBattleShocked === on) return; if (await this.guided()) { this.gripe('記不了戰鬥震懾', '引導模式會列出要測的單位，測完卻沒有地方記誰震懾了（OC 變 0、不能用計謀、不能做動作）'); return; } if (u.side !== st.view) { this.gripe('記不了對手的震懾', '熟手清單沒有地方標記對手單位震懾'); return; }
    const l = this.liveOf(st, u, inst); if (!!l.isBattleShocked === on) return; const b = this.btn(new RegExp(`${esc(l.nameZh)}：(點擊測震懾|已震懾)`)); if (await b.count()) await this.tap(b, `標記 ${l.nameZh} 震懾`); else this.gripe('震懾按鈕找不到', `${on ? '標記' : '解除'} ${l.nameZh}`);
  }
  async arrive(u: Unit) { const st = await this.state(); const l = this.liveOf(st, u, u.comps[0].inst); if (!l || l.deploymentStatus === 'board') return; const nb = this.page.getByLabel(`${l.nameZh} 進場`, { exact: true }).locator('visible=true'); if (await nb.count()) { await this.tap(nb, `${l.nameZh} 進場`); return; } if (await this.guided()) { this.gripe('預備隊進場沒有按鈕', '引導模式的移動階段沒有「預備隊進場」，進場的單位不會出現在射擊清單'); return; } if (u.side !== st.view) return; const b = this.btn(new RegExp(`${esc(l.nameZh)} 降落進場`)); if (await b.count()) await this.tap(b, `${l.nameZh} 進場`); else this.gripe('預備隊進場找不到按鈕', l.nameZh); }
  async tally(act: string) {
    await this.closeDrawer();
    const st = await this.state(); const box = this.id('action-tally').locator('visible=true'); if (!(await box.count())) { const sm = this.page.locator('summary:visible').filter({ hasText: /任務動作做了幾次|這階段可以做動作/ }); if (await sm.count()) await this.tap(sm, '展開任務動作'); }
    if (!(await box.count())) { this.gripe('動作做到哪沒地方記', `「${act}」（${st.phase}階段）做了幾次，App 沒有地方記`); return; }
    const mine = box.getByLabel(new RegExp(`${esc(act.slice(0, 2))}.*加 1 次$`)); await this.tap((await mine.count()) ? mine : box.getByLabel(/加 1 次$/), `「${act}」加 1 次`);
  }
  async markMoved(u: Unit) { if (!(await this.guided())) return; const st = await this.state(); const l = this.liveOf(st, u, u.comps[0].inst); const b = this.page.locator('button:visible').filter({ hasText: new RegExp(`^${esc(l.nameZh)}(＋[^\\n]*)?\\s*M \\d+`) }); if (await b.count()) await this.tap(b, `標記 ${l.nameZh} 已移動`, true); }

  /** 回合結束計分。pri/sec 依照桌上裁判的結果輸入 */
  async score(turnOf: Side, e: Record<Side, { pri: number; cards: { name: string; vp: number; raw: number }[]; end: number }>) {
    const g = await this.guided(); const st = await this.state(); if (g) await this.toScoring();
    for (const s of ['A', 'B'] as Side[]) {
      const mine = s === st.view, { cards, end } = e[s]; const pri = e[s].pri + end; const secTotal = cards.reduce((n, c) => n + c.vp, 0); if (!pri && !secTotal) continue; const active = turnOf === s;
      const own = mine; // 只有自己的手機上有自己的牌
      if (g) {
        const other = this.id('guided-score-other-side'); if (!active && (await other.count()) && (await other.first().getAttribute('open')) === null) await this.tap(other.locator('summary').first(), '展開另一方得分');
        const plus = async (k: string, n: number, zh: string) => { let done = 0; while (n > 0) { const d = n >= 5 ? 5 : 1; const b = this.id(`${k}-plus${d}`); if (!(await b.count())) { this.gripe('計分畫面缺欄位', zh); return done; } if (!(await b.first().isEnabled())) { this.gripe(end ? '終局分被 15 分上限擋住' : '分數加不上去', `${zh}：還差 ${n} 分，按鈕已變灰${end ? '（終局得分不受每回合 15 分限制）' : ''}`, await this.snap('score-cap', '分數加不上去')); return done; } const v0 = await this.val(b); await this.tap(b, `${zh} +${d}`); const v1 = await this.val(b); if (v1 - v0 !== d) { if (v1 - v0 > 0) n -= v1 - v0; else return done; this.gripe(end ? '終局分被 15 分上限擋住' : '分數被吃掉', `${zh}：按 +${d} 只加了 ${v1 - v0}`); } else n -= d; done += d; } return done; };
        await plus(mine ? 'guided-score-primary' : 'guided-score-opp-primary', pri, `${mine ? '我方' : '對手'}主要任務`);
        if (own) for (const c of cards) { const row = this.id('secondary-card').filter({ hasText: c.name }); if (!(await row.count())) { this.gripe('次要任務卡不見了', c.name); continue; } const b = row.getByRole('button', { name: `達成 +${c.raw} 分`, exact: true }); if (await b.count()) await this.tap(b, `${c.name} +${c.raw}`); else { this.gripe('次要任務分數選項不對', `「${c.name}」要記 ${c.raw} 分，選項只有 ${(await row.innerText()).match(/達成 \+\d 分/g)?.join('、') ?? '無'}`, await this.snap('sec-opt', '次要任務分數選項不對')); } } else if (secTotal) await plus('guided-score-opp-secondary', secTotal, '對手次要任務');
      } else {
        await this.board(true); if (own) for (const c of cards) { const b = this.page.locator('.tac-inset:visible').filter({ hasText: c.name }).getByRole('button', { name: `計 +${c.raw} VP`, exact: true }); if (await b.count()) await this.tap(b, `${c.name} +${c.raw}`); else this.gripe('次要任務分數選項不對', `熟手清單「${c.name}」沒有 +${c.raw}（${active ? '我方' : '對手'}回合結束）`, await this.snap('sec-opt', '次要任務分數選項不對')); } await this.board(false);
        const who = mine ? '我方' : '對手'; let n = pri + (own ? 0 : secTotal); const split = (await this.id('quick-vp-primary').count()) > 0; if (!split && !own && secTotal && pri) this.gripe('對手主次要分混在一起', '熟手清單上方只有一組對手 VP 加減，主要和次要分不開'); const parts = split ? [['primary', pri], ['secondary', own ? 0 : secTotal]] as [string, number][] : [['', n]] as [string, number][]; for (const [kind, amount] of parts) { n = amount; if (n > 0 && kind) await this.tap(this.id(`quick-vp-${kind}`).locator('visible=true'), kind === 'primary' ? '改記主要分' : '改記次要分'); while (n > 0) { const k = n >= 5 ? 5 : 1; const v0 = (await this.state()).vp[s].reduce((a, b) => a + b, 0); if (!(await this.tap(this.page.getByLabel(`${who} VP 加 ${k}`).locator('visible=true'), `${who} VP +${k}`))) break; const v1 = (await this.state()).vp[s].reduce((a, b) => a + b, 0); if (v1 - v0 < k) { this.gripe(end ? '終局分被 15 分上限擋住' : '分數被吃掉', `熟手清單 ${who} VP +${k} 只加了 ${v1 - v0}`); if (v1 === v0) break; } n -= k; } }
      }
    }
  }
  private async val(b: any) { return Number((await b.first().locator('xpath=..').locator('span').first().innerText().catch(() => '0')) || 0); }
  async toScoring() { for (let i = 0; i < 4; i++) { if (/第 7\/7 步/.test(await this.text())) return; await this.next('下一步（近戰→計分）'); await this.page.waitForTimeout(50); } }
  /** 手機被系統清掉再打開：位置和資料還在嗎？ */
  async interrupt(offline: boolean) {
    const g = await this.guided(); const where = async () => (await this.text()).match(/第 \d\/7 步/)?.[0] ?? ''; const sub = async () => (g ? await this.page.locator('[role=tab][aria-selected=true]:visible').first().innerText({ timeout: 300 }).catch(() => '') : ''); const a = await this.state(), wa = await where(), sa = await sub(); if (offline) await this.page.context().setOffline(true); await this.page.reload({ timeout: 15000 }).catch(() => {}); await this.page.waitForTimeout(700); if (offline && !(await this.page.evaluate(() => document.getElementById('root')?.innerHTML.length ?? 0).catch(() => 0))) { this.gripe('離線重開是空白', '場館沒訊號時重開 App 是空白畫面', await this.snap('offline', '離線重開')); await this.page.context().setOffline(false); await this.page.reload(); await this.page.waitForTimeout(700); return; } if (offline) await this.page.context().setOffline(false);
    const resume = this.id('onboarding-resume-battle'); if (await resume.count()) { this.gripe('重開要多按一次才回到對戰', '重新打開後先停在首頁'); await this.tap(resume, '回到對戰'); await this.page.waitForTimeout(200); } const b = await this.state(); const wb = await where(), sb = await sub(); if (a.round !== b.round || a.phase !== b.phase || a.cp.A !== b.cp.A) this.gripe('重開後進度不見', `${a.round}/${a.phase} → ${b.round}/${b.phase}`); if (g && (wa !== wb || sa !== sb)) this.gripe('重開後退回前面的步驟', `原本在「${wa} ${sa}」，重開變成「${wb} ${sb}」`); if (g !== (await this.guided())) this.gripe('重開後換了模式', g ? '引導→熟手' : '熟手→引導');
  }
}
