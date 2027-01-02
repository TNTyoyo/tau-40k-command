/**
 * 三人實測模擬：兩名新手各拿一支手機打完一局，老手觀賽並核對。
 *   node --experimental-strip-types scripts/playtest/run.ts [--url=網址] [--seed=數字] [--out=資料夾]
 * 只透過畫面上的按鈕操作 App；讀取 localStorage 只用於老手核對，不會寫入。
 */
import { DOUBLE_TAP_MS } from '../../src/core/double-tap.ts';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { getWarlordBonusCpAbility } from '../../src/core/battle-engine.ts';
import { getFactionConfig } from '../../src/core/faction-registry.ts';
import { Tabletop, alive, wounds, type Side, type Unit } from './tabletop.ts';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const arg = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const URL_ = arg('url', 'https://tntyoyo.github.io/tau-40k-command/');
const SEED = Number(arg('seed', '11'));
const OUT = arg('out', 'playtest-results');
mkdirSync(OUT, { recursive: true });

const NAME: Record<Side, string> = { A: '新手小安', B: '新手阿哲' };
const FACTION: Record<Side, string> = { A: '鈦帝國', B: '星際戰士' };
type Entry = { who: string; where: string; kind: 'stuck' | 'answered' | 'deeper' | 'mistake' | 'bug' | 'mismatch' | 'note'; text: string };
const journal: Entry[] = [];
const story: string[] = [];
const seen = new Set<string>();
const log = (who: string, where: string, kind: Entry['kind'], text: string, onceKey = '') => {
  if (onceKey) { if (seen.has(onceKey)) return; seen.add(onceKey); }
  journal.push({ who, where, kind, text });
};

class Phone {
  taps = 0; fails: string[] = []; waits: string[] = []; shot = 0;
  side: Side; page: any;
  constructor(side: Side, page: any) { this.side = side; this.page = page; }
  get who() { return NAME[this.side]; }
  get foe(): Side { return this.side === 'A' ? 'B' : 'A'; }
  async tap(loc: any, what: string, optional = false): Promise<boolean> {
    const t = Date.now();
    try { await loc.first().click({ timeout: optional ? 500 : 4500 }); this.taps++; if (Date.now() - t > 1200) this.waits.push(`${what}（${((Date.now() - t) / 1000).toFixed(1)} 秒）`);
      // App 把太快的第二下「下一步」當成手滑；真人會先看一眼新畫面
      if (what.includes('下一步')) await this.page.waitForTimeout(DOUBLE_TAP_MS);
      return true; }
    catch (e: any) { if (!optional) { this.fails.push(`${what}：${String(e.message).split('\n')[0]}`); await this.snap(`fail-${this.fails.length}`); } return false; }
  }
  id(t: string) { return this.page.locator(`[data-testid="${t}"]:visible`); }
  btn(re: RegExp | string) { return this.page.locator('button:visible').filter({ hasText: re }); }
  async text() { return (await this.page.locator('main').last().innerText()) as string; }
  async snap(name: string) { await this.page.screenshot({ path: `${OUT}/${this.side}-${String(++this.shot).padStart(2, '0')}-${name}.png` }); }
  async store(): Promise<any> { return this.page.evaluate(() => JSON.parse(localStorage.getItem('tau-tactical-command-store-v4') || '{}')?.state ?? {}); }
  /** 把 App 狀態換算成「桌上的鈦帝國 A／星際戰士 B」，不受目前視角影響 */
  async state() {
    const b = (await this.store()).battle;
    const view: Side = (b.viewingPlayer ?? 'A') === 'A' ? this.side : this.foe; // 每支手機的「玩家 A」都是機主
    const other: Side = view === 'A' ? 'B' : 'A';
    const cap = (k: string) => Math.min(45, b.roundScores.reduce((n: number, r: any) => n + r[k], 0));
    const slot = (s: Side) => (s === view ? b.liveUnits : b.players?.[(b.viewingPlayer ?? 'A') === 'A' ? 'B' : 'A']?.liveUnits ?? []);
    return {
      raw: b, view, round: b.round as number, phase: b.phase as string, turn: (b.activeTurn === 'mine' ? view : other) as Side,
      vp: { [view]: cap('myPrimary') + cap('mySecondary'), [other]: cap('oppPrimary') + cap('oppSecondary') } as Record<Side, number>,
      cp: { [view]: b.myCp, [other]: b.oppCp } as Record<Side, number>, units: slot,
    };
  }
  async guided() { return (await this.id('guided-battle-view').count()) > 0; }
  /** 新手當下心裡的疑問：目前畫面的文字答得出來嗎？ */
  ask(where: string, text: string, qs: [string, RegExp][]) {
    for (const [q, re] of qs) {
      const key = `${this.side}|${where}|${q}`;
      if (re.test(text)) log(this.who, where, seen.has(key) ? 'deeper' : 'answered', q, `${key}|yes`);
      else log(this.who, where, 'stuck', q, key);
    }
  }
}

const Q: Record<string, [string, RegExp][]> = {
  home: [['我該從哪裡開始？', /你現在想做什麼|新手 3 步/], ['這遊戲怎麼算贏、要準備什麼（骰子、量尺）？', /獲勝|怎麼贏|勝利條件|需要準備|量尺/]],
  deploy: [['我的模型要擺在桌上哪裡？', /部署區/], ['要擺多大的桌子、據點放哪？', /據點.*(放|位置)|60["”]? ?[x×]/]],
  command: [['CP 可以拿來做什麼？', /CP.{0,12}(可|用來|發動|花)|計謀/], ['這場的任務是什麼？', /主要任務|專屬任務/], ['次要任務是什麼、去哪抽卡？', /抽.{0,12}次要任務/]],
  movement: [['每隊能走多遠？', /M \d+/], ['「突進」怎麼擲、有什麼代價？', /突進.{0,16}D6|D6.{0,16}突進/], ['要多近才算佔到據點？', /據點.{0,40}地形區/]],
  shooting: [['我要擲幾顆骰、幾點算命中？', /擲 ?\d+ ?顆|命中門檻|\d\+/], ['這把槍打得到嗎（射程）？', /射程/], ['對手怎麼擋、傷害怎麼算？', /豁免/]],
  charge: [['離多近才能衝鋒？', /12["”]/], ['衝鋒要擲什麼骰？', /2D6/]],
  fight: [['近戰先後順序是什麼？', /先打|輪流/]],
  foeTurn: [['現在是對手回合，我要做什麼？', /扣血|防禦|豁免.*(擲|骰)/], ['被打掉的血記在哪裡？', /扣血/]],
  scoring: [['這回合憑什麼拿分？條件寫在哪？', /回合結束.{0,40}VP|控制.{0,30}VP/], ['3 分、4 分要怎麼記？', /\+1(?!\d)|\+3/]],
  end: [['打完了嗎？誰贏？', /對戰結束|對局結束|獲勝|勝利|最終比分/]],
};

async function setup(A: Phone, B: Phone) {
  const codes: Record<Side, string> = { A: '', B: '' };
  await Promise.all([A, B].map(async (p) => {
    p.ask('首頁', await p.page.locator('[data-testid=onboarding-gate]').innerText(), Q.home); await p.snap('home');
    await p.tap(p.id('onboarding-owned-models'), '選「用我手上的模型組軍隊」');
    await p.tap(p.id(`onboarding-faction-${p.side === 'A' ? 'tau' : 'space-marines'}`), '選陣營');
    await p.snap('checklist');
    if (!(await p.tap(p.id('checklist-ready-1000'), '載入 1000 分範本'))) throw new Error('無法載入 1000 分範本');
    await p.page.waitForTimeout(400);
    await p.snap('configure');
  }));
  for (const p of [A, B]) { // 同一個瀏覽器共用剪貼簿，要輪流複製
    await p.page.bringToFront(); await p.tap(p.btn(/複製.*代碼/), '複製軍表代碼'); await p.page.waitForTimeout(300);
    codes[p.side] = await p.page.evaluate(() => navigator.clipboard.readText());
    if (!/^40K11E:/.test(codes[p.side])) throw new Error(`${p.who}複製不到軍表代碼：剪貼簿「${codes[p.side].slice(0, 30)}」；${p.fails.join('；')}；畫面 ${(await p.text()).slice(0, 200)}`);
    story.push(`${p.who}（${FACTION[p.side]}）套用 1000 分範本，複製出 ${codes[p.side].length} 字的軍表代碼。`);
  }
  let firstIsA = true;
  for (const p of [A, B]) {
    await p.tap(p.id('checklist-primary-cta'), '下一步：選對手開戰'); await p.page.waitForTimeout(200);
    if (p.side === 'A') { // 小安用一頁式快速開始，阿哲走完整 5 步，兩條路都測到
      await p.snap('quick-start');
      if ((await p.id('quick-launch').innerText()).includes('開始對戰')) log(VET, '快速開始', 'bug', '還沒選對手就能開打');
      await p.tap(p.id('quick-start').locator('summary'), '展開貼代碼'); await p.page.getByLabel('對手軍表代碼輸入框').fill(codes[p.foe]);
      await p.tap(p.btn('匯入代碼'), '匯入對手代碼'); await p.page.waitForTimeout(300);
      if ((await p.store()).opponentRoster?.factionId !== 'space-marines') throw new Error(`${p.who}沒有成功匯入對手代碼`);
      await p.tap(p.id('quick-own-phone'), '各用自己的手機'); await p.tap(p.id('quick-roll'), '幫我們擲骰');
      await p.tap(p.id('quick-attacker-A'), '約定鈦帝國＝進攻方');
      firstIsA = (await p.id('quick-first-A').getAttribute('aria-pressed')) === 'true';
      story.push(`${p.who}用快速開始：貼代碼、擲骰，${firstIsA ? FACTION.A : FACTION.B}先手。`);
      await p.snap('quick-ready'); await p.tap(p.id('quick-launch'), '開始對戰'); await p.page.waitForTimeout(300);
      continue;
    }
    await p.tap(p.id('quick-to-full'), '想自己選任務');
    await p.page.getByLabel('對手軍表代碼輸入框').fill(codes[p.foe]);
    await p.tap(p.btn('匯入代碼'), '匯入對手代碼'); await p.page.waitForTimeout(300);
    if ((await p.store()).opponentRoster?.factionId !== (p.foe === 'A' ? 'tau' : 'space-marines')) throw new Error(`${p.who}沒有成功匯入對手代碼`);
    story.push(`${p.who}貼上代碼，成功載入對手的${FACTION[p.foe]}。`);
    await p.tap(p.btn('下一步：'), '精靈 1→2'); await p.snap('wizard-mission');
    const m = await p.text();
    if (/第 1.5 輪回合結束/.test(m)) r1Scores = true;
    await p.tap(p.btn('下一步：'), '精靈 2→3');
    await p.tap(p.btn(/鈦帝國.*＝ 進攻方/), '設定進攻方'); // 約定鈦帝國＝進攻方
    await p.tap(p.btn('下一步：'), '精靈 3→4'); await p.tap(p.btn('下一步：'), '精靈 4→5');
    const t5 = await p.text();
    {
      if (/玩家 B（[^）]*鈦帝國/.test(t5)) log(VET, '開戰精靈', 'mistake', '兩支手機都把機主叫「玩家 A」。小安說「玩家 A 進攻、先手」，阿哲照著按就會設成自己，兩支手機從第一步就不一樣');
      await p.tap(p.btn(/擔任先手/).filter({ hasText: firstIsA ? FACTION.A : FACTION.B }), '手動設定先手');
    }
    await p.snap('wizard-start'); await p.tap(p.btn('正式進入 Round 1'), '進入 R1'); await p.page.waitForTimeout(300);
  }
  return firstIsA;
}

const VET = '觀賽老手'; let r1Scores = false;
const rem = (l: any) => (!l || l.currentModels <= 0 ? 0 : (l.currentModels - 1) * l.woundsPerModel + l.currentModelWounds);
/** 手機上的血量扣掉無人機等配件加成後，應該等於桌上剩餘血量 */
const phoneWounds = (l: any, u: Unit) => Math.max(0, rem(l) - (l.totalMaxWounds - u.maxModels * u.wpm));

/** 引導模式：用逐步擲骰卡登錄一次攻擊 */
async function coach(p: Phone, r: any, melee: boolean) {
  // 先等按鈕出現，再用正常時限點：短時限在機器忙時會「點到了卻回報沒點到」，擲骰卡就一直蓋住畫面
  const open = p.id(melee ? 'open-melee-dice-coach' : 'open-ranged-dice-coach').first();
  if (!(await open.waitFor({ timeout: 500 }).then(() => true, () => false))) return;
  if (!(await p.tap(open, '開啟擲骰卡'))) return;
  const sheet = p.page.locator('[data-testid=dice-step-coach-sheet]');
  // 剛打開就有骰子，代表上一次攻擊的結果跑進來了
  if (await sheet.locator('[data-testid=dice-tray-die]').count()) log(VET, `R${(await p.state()).round} ${melee ? '近戰' : '射擊'}`, 'bug', '擲骰卡一打開就有上一次的骰子');
  const pick = async (label: string, name: string) => {
    const o = sheet.getByLabel(label).locator('option').filter({ hasText: new RegExp(`(^\\s*|＋)${name}(（|＋|\\s)`) });
    if (!(await o.count())) return false;
    await sheet.getByLabel(label).selectOption(await o.first().getAttribute('value')); p.taps += 2; return true;
  };
  await pick('選擇攻擊單位', r.att.nameZh); if (!(await pick('選擇武器', r.w.nameZh))) coachOff.push(`${r.att.nameZh}：擲骰卡沒有「${r.w.nameZh}」可選`);
  const done = async () => { if (await sheet.count()) await p.tap(sheet.getByLabel('關閉逐步擲骰卡'), '關閉擲骰卡'); };
  const targets = await sheet.getByLabel('選取對手活卡套用傷害').locator('option').allInnerTexts();
  // 帶隊角色不能單獨當目標（24.28）；桌上直接打到角色時，改用扣血面板記
  if (targets.some((t: string) => t.includes(`＋${r.def.nameZh}`))) { await done(); return; }
  if (!(await pick('選取對手活卡套用傷害', r.def.nameZh))) {
    const names = (await sheet.getByLabel('選取對手活卡套用傷害').locator('option').allInnerTexts()).slice(1, 4).join('、');
    log(VET, `R${(await p.state()).round} 射擊`, 'bug', `擲骰卡的「對手單位」清單找不到${FACTION[r.def.side as Side]}「${r.def.nameZh}」（清單前幾個：${names}），血扣不了`, 'coach-list');
    await p.snap('coach-wrong-list'); await done(); return;
  }
  const unit = async () => (await p.state()).units(r.def.side).find((l: any) => l.nameZh === r.def.nameZh);
  const pre = await unit();
  if (!seen.has(`coach-${p.side}`)) { seen.add(`coach-${p.side}`); let t = await sheet.innerText(); await p.tap(p.id('dice-step-tab-2'), '看豁免'); t += await sheet.innerText(); await p.tap(p.id('dice-step-tab-0'), '回命中'); p.ask('射擊階段', t, Q.shooting); await p.snap('dice-coach'); }
  for (const [name, n] of [['命中數', r.hits], ['致傷數', r.wnd], ['未擋下數', r.unsaved]] as const) {
    for (const [label, dir] of [[`減少${name}`, -1], [`增加${name}`, 1]] as const) {
      const b = sheet.getByLabel(label, { exact: true });
      const cur = async () => Number(await b.locator('xpath=../span').innerText());
      for (let i = 0; i < 40 && (n - (await cur())) * dir > 0 && (await b.isEnabled()); i++) await p.tap(b, label);
    }
    // 平均不到 1 顆而且真的擲出 0：App 會先要玩家確認
    if (n === 0 && (await p.id('dice-confirm-zero').count())) await p.tap(p.id('dice-confirm-zero'), `確認${name} 0`);
    await p.tap(p.id('dice-coach-next-btn'), `擲骰卡：${name}`);
  }
  for (let i = 0; i < r.dmg.length; i++) {
    const d = sheet.getByLabel(`第 ${i + 1} 顆傷害`, { exact: true });
    if (await d.count()) { await d.selectOption(String(r.dmg[i])); p.taps += 2; }
  }
  if (!(await p.tap(p.id('dice-coach-next-btn'), '扣血，完成', true))) { await done(); return; }
  await p.page.waitForTimeout(60); const now = await unit(); coachUses++;
  if (rem(pre) - rem(now) !== Math.min(rem(pre), r.lost)) coachOff.push(`${r.att.nameZh}「${r.w.nameZh}」→${r.def.nameZh}：桌上扣 ${r.lost}，App 扣 ${rem(pre) - rem(now)}（未擋下 ${r.unsaved}，傷害 ${r.dmg}；桌上原有 ${r.before} 血，App 原有 ${rem(pre)} 血、首模 ${pre.currentModelWounds} 血）`);
}

let coachUses = 0; const coachOff: string[] = [];

/** 引導模式：用扣血面板把某單位調成和桌上一樣 */
async function syncGuided(p: Phone, u: Unit) {
  const st = await p.state(); const l = st.units(u.side).find((x: any) => x.nameZh === u.nameZh); if (!l) return;
  let n = wounds(u) === 0 ? rem(l) : phoneWounds(l, u) - wounds(u); if (n <= 0) return;
  const panel = p.id(u.side === p.side ? 'guided-my-wounds' : 'guided-opp-wounds');
  if (!(await panel.count())) { log(p.who, `R${st.round}`, 'stuck', `${u.nameZh}（${FACTION[u.side]}）掉了血，這一步的引導畫面找不到地方記`, `nopanel-${p.side}-${u.side}`); return; }
  if ((await panel.getAttribute('open')) === null) await p.tap(panel.locator('summary'), '展開扣血面板');
  while (n > 0) {
    const cur = (await p.state()).units(u.side).find((x: any) => x.nameZh === u.nameZh).currentModelWounds;
    const model = panel.getByLabel(`${u.nameZh} 少 1 個模型`, { exact: true });
    const whole = n >= cur && (await model.count()) > 0;
    if (!(await p.tap(whole ? model : panel.getByLabel(`${u.nameZh} 扣 1 血`, { exact: true }), `${u.nameZh} 扣血`))) return;
    n -= whole ? cur : 1;
  }
}

/** 熟手清單：把某單位的血量調成和桌上一樣 */
async function syncClassic(p: Phone, u: Unit) {
  const st = await p.state(); const l = st.units(u.side).find((x: any) => x.nameZh === u.nameZh); if (!l) return;
  let n = phoneWounds(l, u) - wounds(u); if (n === 0) return;
  if (u.side === st.view) {
    await closeDrawer(p); // 對手抽屜會蓋住自己的部隊
    const one = p.page.getByLabel(new RegExp(`^扣除(領袖)? ${u.nameZh} 1 (點生命|血)$`));
    if (!(await one.first().isVisible().catch(() => false))) await p.tap(p.btn('完整部隊活卡與武器'), '展開部隊活卡', true);
    if (wounds(u) === 0) n = rem(l);
    for (; n > 0; n--) if (!(await p.tap(one, `扣 ${u.nameZh} 血`))) return;
  } else {
    if (!(await p.page.getByLabel('關閉對手部隊活卡').isVisible().catch(() => false))) await p.tap(p.btn(/^對手\s*\d+\/\d+/), '開啟對手活卡');
    if (wounds(u) === 0) await p.tap(p.page.getByLabel(`標記 ${u.nameZh} 陣亡`, { exact: true }), `標記 ${u.nameZh} 陣亡`);
    else for (; n > 0; n--) if (!(await p.tap(p.page.getByLabel(`${u.nameZh} 扣 1 傷`, { exact: true }), `${u.nameZh} 扣傷`))) return;
  }
}
const closeDrawer = (p: Phone) => p.page.getByLabel('關閉對手部隊活卡').click({ timeout: 300 }).catch(() => {});

/** 第三支手機：老手趁空檔驗證幾個疑點 */
async function veteranProbes(browser: any) {
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }); const page = await ctx.newPage(); page.setDefaultTimeout(4000); page.setDefaultTimeout(4000);
    await page.goto(URL_, { timeout: 30000 }); await page.locator('[data-testid=onboarding-gate]').waitFor(); return { ctx, page, p: new Phone('A', page) };
  };
  const notes: Record<string, string> = {};
  await Promise.all([
    (async () => { // 練習局重新整理
      const { ctx, page, p } = await open();
      await p.tap(p.id('onboarding-newcomer'), '新手專區'); await p.tap(p.id('onboarding-preset-practice'), '練習'); await p.tap(p.id('onboarding-faction-tau'), '鈦帝國'); await p.tap(p.id('onboarding-start-practice'), '開始練習');
      for (let i = 0; i < 4; i++) await p.tap(p.id('guided-primary-next'), '下一步');
      const before = (await p.text()).match(/第 \d\/7 步/)?.[0]?.replace(/\s+/g, ' ');
      await page.reload(); await page.waitForTimeout(1200);
      const kept = await p.guided(); notes.practice = `重新整理前「${before}」，之後${kept ? '仍在對戰' : '對戰消失'}`;
      if (!kept) { log(VET, '現成軍表練習', 'bug', `用「先用現成軍表直接練習」開打，頁面一重新整理（手機清記憶體、不小心下拉都會），整場對戰就不見了。${notes.practice}`); await page.screenshot({ path: `${OUT}/probe-practice-reload.png` }); }
      await ctx.close();
    })(),
    (async () => { // 陣營小測驗：6 題答完，用推薦的陣營開打
      const { ctx, p, page } = await open();
      await p.tap(p.id('onboarding-newcomer'), '新手專區'); await p.tap(p.id('onboarding-quiz'), '陣營小測驗');
      for (let i = 0; i < 6; i++) { await p.tap(page.locator('[data-testid^=faction-quiz-option-]:visible').nth(i % 4), `第 ${i + 1} 題`); await page.waitForTimeout(DOUBLE_TAP_MS); }
      notes.quiz = `${await p.id('faction-quiz-style').innerText()}：${await p.id('faction-quiz-best').getAttribute('data-faction')}`;
      await p.tap(p.id('faction-quiz-try'), '用推薦的陣營試玩'); await p.tap(p.id('onboarding-start-practice'), '開始練習');
      if (!(await p.guided())) log(VET, '陣營小測驗', 'bug', '用推薦的陣營試玩，沒有進到對戰');
      await ctx.close();
    })(),
    (async () => { // 1 分鐘體驗：每一隊都打完一局，不留下任何存檔
      const { ctx, page, p } = await open(); const ends: string[] = [];
      const saved = () => page.evaluate(() => JSON.stringify(localStorage)); const before = await saved();
      await p.tap(p.id('onboarding-newcomer'), '新手專區'); await p.tap(p.id('onboarding-one-minute'), '1 分鐘體驗');
      for (const [side, spot] of [['space-marines', 'objective'], ['tyranids', 'ruins'], ['tau', 'objective']]) {
        await p.tap(p.id(`one-minute-side-${side}`), `當${side}`); await page.waitForTimeout(500); await p.tap(p.id(`one-minute-${spot}`), '選位置');
        for (let i = 0; i < 8 && (await p.id('one-minute-play').getAttribute('data-step')) !== 'result'; i++) {
          await page.waitForTimeout(500);
          await p.tap(p.id('one-minute-move-up').or(p.id('one-minute-next')), '擲骰');
        }
        await page.waitForTimeout(500); ends.push((await p.id('one-minute-text').innerText()).split('\n')[0]);
        if (side !== 'tau') { await p.tap(p.id('one-minute-switch'), '換一隊'); await page.waitForTimeout(500); }
      }
      notes.demo = ends.join('／');
      if ((await p.id('one-minute-play').getAttribute('data-step')) !== 'result') log(VET, '1 分鐘體驗', 'bug', '有一局打不完');
      if ((await saved()) !== before) log(VET, '1 分鐘體驗', 'bug', '體驗結束後改到了玩家的存檔');
      await ctx.close();
    })(),
    (async () => { // 新手常搞錯的規則：四組每題都答得完，不改存檔；詞典裡的看圖練習開得了也關得掉
      const { ctx, page, p } = await open(); let answered = 0;
      const saved = () => page.evaluate(() => JSON.stringify(localStorage)); const before = await saved();
      await p.tap(p.id('onboarding-newcomer'), '新手專區'); await p.tap(p.id('onboarding-lessons'), '新手常搞錯的規則');
      await p.tap(p.id('lesson-terrain-open'), '三種地形'); await p.tap(p.id('lesson-terrain-back'), '回題目清單');
      for (const group of ['sight', 'shoot', 'move', 'damage']) {
        await p.tap(p.id(`lesson-group-${group}`), `題目：${group}`);
        for (let i = 0; i < 12 && !(await p.id('lesson-summary').count()); i++) {
          await p.tap(page.locator('[data-testid^="lesson-choice-"]').first(), '答題'); answered++;
          await p.tap(p.id('lesson-next'), '下一題');
        }
        if (!(await p.id('lesson-summary').count())) log(VET, '新手常搞錯的規則', 'bug', `「${group}」這組走不到重點整理`);
        await p.tap(p.id('lesson-to-menu'), '回題目清單');
      }
      await p.tap(page.getByLabel('返回新手專區'), '返回新手專區'); await p.tap(page.getByLabel('返回首頁'), '返回首頁'); await p.tap(p.id('onboarding-rule-lookup'), '查規則');
      await p.tap(p.id('lesson-link').first(), '看圖練習');
      if (!(await p.id('lesson-play').or(p.id('lesson-terrain')).count())) log(VET, '看圖練習', 'bug', '詞典的看圖練習打不開');
      await p.tap(p.id('lesson-close'), '關掉練習');
      if (await p.id('lesson-overlay').count()) log(VET, '看圖練習', 'bug', '看圖練習關不掉');
      if ((await saved()) !== before) log(VET, '新手常搞錯的規則', 'bug', '練習改到了玩家的存檔');
      notes.lessons = `答了 ${answered} 題`;
      await ctx.close();
    })(),
    (async () => { // 不用範本，從零組軍；開打後要看得到自己選的強化
      const { ctx, page, p } = await open();
      await p.tap(p.id('onboarding-owned-models'), '組軍'); await p.tap(p.id('onboarding-faction-space-marines'), '星際戰士');
      const pts = async () => Number(await p.id('builder-total-points').innerText());
      await p.tap(p.id('pick-group-character'), '打開角色');
      for (const id of await page.locator('[data-testid^=pick-toggle-]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!))) {
        if ((await pts()) >= 850) break;
        const box = p.id(id); if (await box.isEnabled()) await p.tap(box, '勾單位');
      }
      await p.tap(p.id('checklist-primary-cta'), '下一步：配置部隊');
      let enh = '';
      for (const card of await page.locator('[data-testid^=unit-card-toggle-]').all()) {
        await p.tap(card, '打開部隊'); const picker = page.locator('[data-testid=enhancement-picker] summary'); if (!(await picker.count())) continue; await p.tap(picker, '打開強化'); const opt = page.locator('[data-testid^=enhancement-option-]:enabled').first();
        if (await opt.count()) { enh = (await opt.getAttribute('data-name')) ?? ''; await p.tap(opt, '選強化'); break; }
      }
      const legal = (await p.id('roster-legal').count()) > 0; const total = await pts();
      if (!enh || !legal) log('從零組軍的新手', '從零組軍', 'stuck', `自己勾單位組軍（${total} 分）：${enh ? `選了強化「${enh}」` : '找不到能選強化的角色'}，${legal ? '軍表合法' : `不能開打：${(await p.id('checklist-primary-cta').innerText()).trim()}`}`);
      else {
        await p.tap(p.id('checklist-primary-cta'), '下一步'); await p.id('quick-opponent-select').selectOption('orks');
        for (const t of ['quick-own-phone', 'quick-attacker-A', 'quick-first-A', 'quick-launch']) await p.tap(p.id(t), t);
        await p.tap(p.id('guided-lookup-mine'), '我的部隊'); const list = await p.id('lookup-mine').innerText();
        notes.ownArmy = `從零組出 ${total} 分軍表，選了強化「${enh}」，部隊卡${list.includes(`強化：${enh}`) ? '看得到' : '看不到'}`;
        if (!list.includes(`強化：${enh}`)) log('從零組軍的新手', '我的部隊', 'bug', `選了強化「${enh}」，開打後部隊卡上看不到`);
        // 不看畫面、同一個位置連按：按鈕不可以移位，否則扣血會變成補血
        const panel = p.id('lookup-my-wounds'); await p.tap(panel.locator('summary').first(), '打開扣血');
        const left = async () => { const { raw } = await p.state(); return raw.liveUnits.reduce((n: number, u: any) => n + (u.currentModels > 0 ? (u.currentModels - 1) * u.woundsPerModel + u.currentModelWounds : 0), 0); };
        const minus = panel.getByLabel(/ 扣 1 血$/).last(); await minus.scrollIntoViewIfNeeded(); const box = (await minus.boundingBox())!; const before = await left();
        for (let i = 0; i < 4; i++) { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(150); }
        const lost = before - (await left()); notes.repeatTap = `「−1」同一個位置連按 4 下，扣 ${lost} 血`;
        if (lost !== 4) log('連按的老手', '記錄扣血', 'bug', notes.repeatTap);
      }
      await page.screenshot({ path: `${OUT}/probe-own-army.png` }); await ctx.close();
    })(),
    (async () => { // 擲骰卡目標體質、交棒按鈕
      const { ctx, page, p } = await open();
      await p.tap(p.id('onboarding-owned-models'), '組軍'); await p.tap(p.id('onboarding-faction-tau'), '鈦帝國'); await p.tap(p.id('checklist-ready-1000'), '1000'); await p.tap(p.id('checklist-primary-cta'), '下一步'); await p.id('quick-opponent-select').selectOption('space-marines');
      for (const t of ['quick-own-phone', 'quick-attacker-A', 'quick-first-A', 'quick-launch']) await p.tap(p.id(t), t);
      await p.tap(p.id('guided-primary-next'), '下一步'); await p.tap(p.id('guided-draw-secondary'), '抽次要任務');
      for (let i = 0; i < 2; i++) await p.tap(p.id('guided-primary-next'), '下一步');
      await p.tap(p.id('open-ranged-dice-coach'), '擲骰卡'); const sheet = page.locator('[data-testid=dice-step-coach-sheet]');
      if (!(await p.id('dice-coach-next-btn').isDisabled())) log(VET, '擲骰卡', 'bug', '還沒選目標就能往下擲，新手會用錯的點數');
      const aim = async (t: string) => sheet.getByLabel('選取對手活卡套用傷害').selectOption({ label: await sheet.locator('option').filter({ hasText: t }).first().innerText() });
      await aim('突擊仲裁者');
      await p.tap(p.id('dice-cover-why').locator('summary'), '怎樣才算有掩體'); await p.tap(p.id('dice-cover-why').getByTestId('lesson-link'), '看圖練習');
      await page.screenshot({ path: `${OUT}/probe-dice-lesson.png` }); await page.keyboard.press('Escape');
      if ((await p.id('lesson-overlay').count()) || !(await sheet.count())) log(VET, '擲骰卡的看圖練習', 'bug', '關掉練習後沒有回到擲骰卡');
      await p.tap(p.id('dice-coach-next-btn'), '致傷'); const read = async () => (await p.id('dice-threshold-value').first().innerText()).replace(/\s+/g, '');
      const t0 = await read(); await aim('無畏機甲'); await p.tap(p.id('dice-step-tab-1'), '致傷'); await page.waitForTimeout(200);
      const t1 = await read(); notes.coachTarget = `突擊仲裁者（T5）致傷 ${t0}，改選投射無畏機甲（T10）後 ${t1}`;
      if (t0 === t1) { log(VET, '擲骰卡', 'bug', `選了對手的「投射無畏機甲」（T10），致傷門檻仍是上一個目標的 ${t1}，沒有跟著換；新手會用錯的點數擲骰`); await page.screenshot({ path: `${OUT}/probe-coach-target.png` }); }
      // 扣血計算：固定攻擊者、武器、目標與未擋下數
      const strike = async (att: string, wpn: string, def: string, fails: number, rolls: number[] = []) => {
        const val = async (label: string, t: string) => sheet.getByLabel(label).selectOption(await sheet.getByLabel(label).locator('option').filter({ hasText: t }).first().getAttribute('value'));
        await val('選擇攻擊單位', att); await val('選擇武器', wpn); await val('選取對手活卡套用傷害', def);
        await p.tap(p.id('dice-coach-next-btn'), '致傷'); await p.tap(p.id('dice-coach-next-btn'), '豁免');
        for (let i = 0; i < 12; i++) await sheet.getByLabel('減少未擋下數').click({ timeout: 300 }).catch(() => {});
        for (let i = 0; i < fails; i++) await p.tap(sheet.getByLabel('增加未擋下數'), '未擋下 +1');
        await p.tap(p.id('dice-coach-next-btn'), '傷害'); const u = async () => (await p.state()).units('B').find((l: any) => l.nameZh.includes(def));
        for (let i = 0; i < rolls.length; i++) await sheet.getByLabel(`第 ${i + 1} 顆傷害`, { exact: true }).selectOption(String(rolls[i]));
        const b = await u(); await p.tap(p.id('dice-coach-next-btn'), '扣血，完成'); await page.waitForTimeout(150); const a = await u();
        return { lostWounds: rem(b) - rem(a), lostModels: b.currentModels - a.currentModels };
      };
      const rip = await strike('激流戰鬥服', '離子加速器（標準）', '突擊仲裁者', 2, []);
      notes.coachOverflow = `2 發 3 傷打中每模型 2 血的突擊仲裁者：應死 2 模（4 血），App 扣 ${rip.lostWounds} 血、死 ${rip.lostModels} 模`;
      if (rip.lostWounds !== 4) log(VET, '擲骰卡扣血', 'bug', `${notes.coachOverflow}；一發的多餘傷害不會溢到下一個模型`);
      await p.tap(p.id('open-ranged-dice-coach'), '擲骰卡');
      const bro = await strike('舷砲戰鬥服', '重型磁軌步槍', '投射無畏機甲', 2, [3, 5]);
      notes.coachD6 = `重型磁軌步槍（傷害 D6+1）2 發未擋下、擲出 3 和 5 傷：應扣 8 血，App 扣 ${bro.lostWounds} 血`;
      if (bro.lostWounds !== 8) log(VET, '擲骰卡扣血', 'bug', notes.coachD6);
      await p.tap(p.id('switch-hud-classic'), '熟手清單');
      const s0 = await p.state(); await p.tap(p.id('dual-quick-handoff-btn'), '交棒'); await page.waitForTimeout(200); const s1 = await p.state();
      const toast = (await page.locator('body').innerText()).match(/第 \d 輪：輪到[^\n]*/)?.[0] ?? '';
      notes.handoff = `射擊階段按上方「結束回合」：提示「${toast}」，實際 ${s1.phase} 階段、輪到${FACTION[s1.turn]}`;
      if (s0.phase !== 'fight' && s1.turn === s0.turn) { log(VET, '單機雙人交棒', 'bug', `${notes.handoff}。回合沒有結束，只前進了一個階段並換了視角`); await page.screenshot({ path: `${OUT}/probe-handoff.png` }); }
      await ctx.close();
    })(),
    (async () => { // 首次造訪後離線
      const { ctx, page } = await open(); await page.waitForTimeout(3500);
      const cdp = await ctx.newCDPSession(page); await cdp.send('Network.clearBrowserCache'); await ctx.setOffline(true);
      await page.reload({ timeout: 15000 }).catch(() => {}); await page.waitForTimeout(1500);
      const len = await page.evaluate(() => document.getElementById('root')?.innerHTML.length ?? 0).catch(() => 0);
      notes.offline = `只開過一次、瀏覽器短期快取過期後離線：${len ? '可開啟' : '空白畫面'}`;
      if (!len) log(VET, '離線使用', 'bug', '只連網開過一次的手機，等瀏覽器短期快取過期後離線重開，是空白畫面'); await ctx.close();
    })(),
  ].map((x) => x.catch((e) => { notes[`error${Math.random()}`] = String(e.message).split('\n')[0]; })));
  return notes;
}

const engage = new Set<string>();
async function main() {
  const t0 = Date.now();
  const proxy = /localhost|127\.0\.0\.1/.test(URL_) ? undefined : process.env.HTTPS_PROXY;
  const browser = await chromium.launch(proxy ? { proxy: { server: proxy } } : {});
  const phones = {} as Record<Side, Phone>; const errors: string[] = [];
  await Promise.all((['A', 'B'] as const).map(async (s) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'], reducedMotion: 'reduce' });
    const page = await ctx.newPage(); page.setDefaultTimeout(4000);
    page.on('pageerror', (e: Error) => errors.push(`${NAME[s]}：${e.message}`));
    await page.goto(URL_, { timeout: 30000 }); await page.locator('[data-testid=onboarding-gate]').waitFor();
    phones[s] = new Phone(s, page);
  }));
  const { A, B } = phones;
  const firstIsA = await setup(A, B); // 交換代碼會用到共用剪貼簿，完成後才開其他手機
  const probesP = veteranProbes(browser);
  const table = new Tabletop('tau', 'space-marines', SEED);
  const truth = [1, 2, 3, 4, 5].map(() => ({ A: { p: 0, s: 0 }, B: { p: 0, s: 0 } }));
  const cp: Record<Side, number> = { A: 0, B: 0 };
  const total = (s: Side) => Math.min(45, truth.reduce((n, r) => n + r[s].p, 0)) + Math.min(45, truth.reduce((n, r) => n + r[s].s, 0));
  const table_: string[] = []; let bonusRound = 0;
  const bonusOf = (fid: string) => { const c = getFactionConfig(fid); const w = c.starter1000Roster!.units.find((u) => u.isWarlord); return !!getWarlordBonusCpAbility(c.baseline.units.find((u) => u.id === w?.unitId)); };
  const hasBonus: Record<Side, boolean> = { A: bonusOf('tau'), B: bonusOf('space-marines') }; const drift: Record<Side, number> = { A: 0, B: 0 };
  const next = async (p: Phone) => {
    const guided = await p.guided(); const before = (await p.state()).phase;
    await p.tap(p.id(guided ? 'guided-primary-next' : 'next-phase-cta'), '下一步');
    // 還有部隊沒射擊時 App 會先提醒一次，要再按一次才換階段
    if (guided && before === 'shooting' && (await p.state()).phase === 'shooting') await p.tap(p.id('guided-primary-next'), '剩下的不打，下一步');
    // 這回合 0 分，App 會先問一聲，要再按一次才換人（連點兩下不算）
    if (guided && (await p.id('guided-primary-next').innerText().catch(() => '')).includes('確定 0 分')) { await p.page.waitForTimeout(DOUBLE_TAP_MS); await p.tap(p.id('guided-primary-next'), '確定 0 分，下一步'); }
  };

  const veteran = async (when: string, round: number, turn: Side) => {
    const [a, b] = await Promise.all([A.state(), B.state()]);
    table_.push(`| ${when} | ${total('A')}:${total('B')} | ${a.vp.A}:${a.vp.B} | ${b.vp.A}:${b.vp.B} | ${cp.A}/${cp.B} | ${a.cp.A}/${a.cp.B} | ${b.cp.A}/${b.cp.B} |`);
    for (const [p, s] of [[A, a], [B, b]] as const) {
      for (const u of table.units) if (!s.units(u.side).some((l: any) => l.nameZh === u.nameZh)) throw new Error(`${p.who}手機找不到${FACTION[u.side]}「${u.nameZh}」；視角 ${s.view}，陣營 ${s.raw.factionId}，玩家欄 ${Object.entries(s.raw.players ?? {}).map(([k, v]: any) => k + ':' + v.factionNameZh)}，清單 ${s.units(u.side).map((l: any) => l.nameZh)}`);
      if (s.round !== round || s.turn !== turn) log(VET, when, 'mismatch', `${p.who}手機顯示 R${s.round} ${FACTION[s.turn]}回合，桌上是 R${round} ${FACTION[turn]}回合`);
      if (s.vp.A !== total('A') || s.vp.B !== total('B')) log(VET, when, 'mismatch', `從這時起，${p.who}手機的比分是 ${s.vp.A}:${s.vp.B}，桌上是 ${total('A')}:${total('B')}`, `vp-${p.side}`);
      if (s.cp.A !== cp.A || s.cp.B !== cp.B) log(VET, when, 'mismatch', `從這時起，${p.who}手機的 CP 是 ${s.cp.A}/${s.cp.B}，桌上是 ${cp.A}/${cp.B}`, `cp-${p.side}`);
      // 阿哲只記自己的血和對手的陣亡，所以對手還活著的單位不算對不上
      const recorded = table.units.filter((u) => p === A || u.side === p.side || !alive(u));
      drift[p.side] = recorded.filter((u) => phoneWounds(s.units(u.side).find((l: any) => l.nameZh === u.nameZh), u) !== wounds(u)).length;
    }
  };

  const order: Side[] = firstIsA ? ['A', 'B'] : ['B', 'A'];
  for (let round = 1; round <= 5; round++) for (const side of order) {
    const foe: Side = side === 'A' ? 'B' : 'A'; const act = phones[side], def = phones[foe]; const both = [A, B];
    const where = `R${round} ${FACTION[side]}回合`;
    const kills: Unit[] = []; const before = [...table.control];
    if (round === 1 && side === order[0]) { for (const p of both) { p.ask('部署', await p.text(), Q.deploy); } await A.snap('deploy'); await Promise.all(both.map(next)); }
    // 阿哲第 2 回合起改用熟手清單，讓兩種介面都被測到
    if (round === 2 && side === order[0]) {
      await B.tap(B.id('switch-hud-classic'), '切換熟手清單'); await B.page.waitForTimeout(200); await B.snap('classic');
      for (const u of table.units.filter((x) => x.side === 'B')) await syncClassic(B, u); await closeDrawer(B);
    }
    const st0 = await def.state();
    if (st0.view !== def.side) log(def.who, where, 'stuck', `輪到對手，我的手機卻變成${FACTION[side]}的畫面，「我方」變成對手的軍隊；開戰時明明選的是「各自手機對戰」`, `flip-${def.side}`);
    else def.ask('對手回合', await def.text(), Q.foeTurn);

    // ---- 指揮 ----
    act.ask('指揮階段', await act.text(), Q.command); if (round === 1) await act.snap('command');
    cp.A++; cp.B++; if (bonusRound !== round) { bonusRound = round; for (const s of ['A', 'B'] as const) if (hasBonus[s] && table.units.some((u) => u.side === s && u.warlord && alive(u))) cp[s]++; }
    await Promise.all(both.map(async (p) => { await p.tap(p.page.locator('[data-testid=guided-claim-cp-btn]:visible, [data-testid=claim-command-cp-btn]:visible, [data-testid=claim-command-cp-opp-btn]:visible'), '領 CP'); }));
    table.battleShock(side);
    if (await act.guided()) await act.tap(act.id('guided-draw-secondary'), '抽次要任務', true);
    else {
      const sb = act.id('toggle-scoreboard-btn'); await act.tap(sb, '展開計分板');
      await act.tap(act.btn('抽 2 張次要任務牌'), '抽牌', true);
      await act.tap(sb, '收合計分板');
    }
    const startNonHome = table.nonHome(side);
    await Promise.all(both.map(next));

    // ---- 移動 ----
    act.ask('移動階段', await act.text(), Q.movement); if (round === 1) await act.snap('movement');
    table.move(side);
    if (await act.guided()) { const rows = act.page.locator('button:visible').filter({ hasText: /M \d+"/ }); const n = await rows.count(); for (let i = 0; i < n; i++) await act.tap(rows.nth(i), '標記已移動', true); }
    await Promise.all(both.map(next));

    // ---- 射擊／近戰登錄 ----
    const record = async (res: any[], melee: boolean) => {
      res.filter((r) => r.killed && r.def.side === foe).forEach((r) => kills.push(r.def));
      const hit = res.filter((r) => r.lost > 0);
      await Promise.all(both.map(async (p) => {
        if (await p.guided()) {
          // 自己攻擊時用擲骰卡，其餘（對手打我、近戰反擊）用扣血面板
          if (p.side === side) for (const r of hit.filter((x) => x.att.side === side)) await coach(p, r, melee);
          for (const u of new Set<Unit>(hit.map((r) => r.def))) if (u.side === p.side || p.side === side || melee) await syncGuided(p, u);
        } else {
          for (const u of new Set<Unit>(hit.map((r) => r.def))) if (u.side === 'B' || !alive(u)) await syncClassic(p, u); // 阿哲只仔細記自己的血，對手只記陣亡
          await closeDrawer(p);
        }
      }));
    };
    act.ask('射擊階段', await act.text(), Q.shooting); if (round === 1) await act.snap('shooting');
    await record(table.shoot(side), false);
    await Promise.all(both.map(next));

    // ---- 衝鋒 ----
    const ct = await act.text(); act.ask('衝鋒階段', ct, Q.charge); if (round === 1) await act.snap('charge');
    const er = ct.match(/接戰範圍（(\d)["”] 內）/)?.[1] ?? ct.match(/(\d)["”] 接戰範圍/)?.[1]; if (er) engage.add(er);
    table.charge(side);
    // 衝到的那幾隊在自己手機上擲骰、記成功；用手機擲出的點數不影響桌上的結果
    for (const u of table.of(side).filter((x) => x.charged && alive(x)).slice(0, 2)) {
      const row = act.id('charge-unit').filter({ hasText: u.nameZh }).first();
      if (!(await row.count())) { log(act.who, where, 'stuck', `衝鋒頁找不到「${u.nameZh}」`, 'charge-row'); continue; }
      // 領袖和小隊合成一列，前一隊已經一起記過就不用再擲
      if ((await row.getAttribute('data-result')) === 'charged') continue;
      await act.tap(row.locator('button').first(), `衝鋒：選 ${u.nameZh}`);
      await act.tap(act.id('charge-roll'), '衝鋒擲 2D6');
      await act.tap(act.id('charge-success'), '記下衝到了');
      if (!(await act.state()).units(side).some((l: any) => l.nameZh === u.nameZh && l.hasCharged)) log(act.who, where, 'mismatch', `「${u.nameZh}」記了衝到，存檔裡卻沒有`, 'charge-mark');
    }
    await Promise.all(both.map(next));

    // ---- 近戰 ----
    await Promise.all(both.map(async (p) => { if (await p.guided()) await next(p); }));
    act.ask('近戰階段', await act.text(), Q.fight);
    await record(table.fight(side), true);
    for (const u of table.of(side)) u.charged = false; table.updateControl();
    await Promise.all(both.map(async (p) => { if (await p.guided()) { await next(p); await next(p); } }));

    // ---- 計分 ----
    const home = side === 'A' ? 0 : 4; const nh = round === 5 ? table.nonHome(side) : startNonHome;
    const captured = table.control.some((c, i) => c === side && before[i] !== side && i !== home);
    const took = table.control.some((c, i) => c === side && before[i] === foe);
    const tr = truth[round - 1][side];
    if (side === 'A') { const q = table.quadrants('A'); tr.p = (q >= 4 ? 6 : q === 3 ? 3 : 0) + kills.length + (round >= 2 && nh ? 3 : 0); }
    else tr.p = (kills.length ? 3 : 0) + (round >= 2 ? nh * 4 + (captured ? 3 : 0) : 0);
    tr.p = Math.min(15, tr.p);
    act.ask('計分', await act.text(), Q.scoring); if (round === 1 && side === 'A') await act.snap('scoring');
    if (await act.guided()) { // 引導模式：卡片上的「達成 +N 分」
      for (const card of ((await act.state()).raw.activeSecondaries as string[])) {
        const full = table.secondaryVp(card, side, kills, took); const v = Math.min(15 - tr.s, full); if (v <= 0) continue; // 快到 15 分上限時照樣按整張卡的分數，App 只會補到上限
        const b = act.id('guided-secondary-hand').locator('div').filter({ hasText: card }).getByRole('button', { name: `達成 +${full} 分`, exact: true });
        if (await act.tap(b, `計分 ${card} +${full}`)) tr.s += v;
      }
    } else { // 熟手清單：用卡片上的按鈕計次要分
      const sb = act.id('toggle-scoreboard-btn'); await act.tap(sb, '展開計分板');
      for (const card of ((await act.state()).raw.activeSecondaries as string[])) {
        const full = table.secondaryVp(card, side, kills, took); const v = Math.min(15 - tr.s, full); if (v <= 0) continue; // 快到 15 分上限時照樣按整張卡的分數，App 只會補到上限
        const b = act.page.locator('.tac-inset').filter({ hasText: card }).getByRole('button', { name: `計 +${full} VP`, exact: true });
        if (await act.tap(b, `計分 ${card} +${full}`)) tr.s += v;
      }
      await act.tap(sb, '收合計分板');
    }
    await Promise.all(both.map(async (p) => {
      const s = await p.state(); const mine = s.view === side;
      if (await p.guided()) {
        if (round === 1 && r1Scores && /尚不可計主要分/.test(await p.text())) {
          log(p.who, where, 'stuck', `任務說明寫 R1 回合結束就能得分，計分畫面卻說「第 1 回合尚不可計主要分」，按鈕是灰的`, `r1-${p.side}`);
          log(VET, where, 'bug', `主要任務寫明「R1–R5 回合結束」得分，但 App 在第 1 回合說「11 版規則：第 1 回合尚不可計主要分」並鎖住按鈕，自相矛盾`, 'r1');
        }
        const rows = mine ? [['guided-score-primary', tr.p]] : [['guided-score-opp-primary', tr.p], ['guided-score-opp-secondary', tr.s]];
        for (const [k, v] of rows as [string, number][]) for (let n = v; n > 0; ) { const d = n >= 5 ? 5 : 1; if (!(await p.tap(p.id(`${k}-plus${d}`), `計分 +${d}`))) break; n -= d; }
      } else {
        const who = mine ? '我方' : '對手'; let n = p === act ? tr.p : tr.p + tr.s;
        while (n > 0) { const k = n >= 5 ? 5 : 1; if (!(await p.tap(p.page.getByLabel(`${who} VP 加 ${k}`).locator('visible=true'), `${who} VP+${k}`))) break; n -= k; }
      }
    }));
    story.push(`${where}：主要 +${tr.p}、次要 +${tr.s}${kills.length ? `；擊毀 ${kills.map((k) => k.nameZh).join('、')}` : ''}。目前 ${total('A')}:${total('B')}`);
    await veteran(where, round, side);
    await Promise.all(both.map(next)); await act.page.waitForTimeout(120);
    if (round === 5 && side === order[1]) for (const p of both) {
      const s = await p.state(); p.ask('第 5 回合打完', await p.text(), Q.end); await p.snap('after-round5');
      if (s.round === 5 && s.phase === 'command') log(VET, '第 5 回合打完', 'bug', '最後一個回合按完「下一步」，App 又回到「第 5 回合・指揮階段」，沒有宣布結束或勝負，可以無限繼續', 'endless');
    }
  }
  if (engage.size > 1) log(VET, '規則文字', 'bug', `接戰範圍兩處寫法不同：引導模式與熟手清單分別寫 ${[...engage].join('" 和 ')}"`);

  // ---- 結算 ----
  const reports: Record<Side, string> = { A: '', B: '' };
  for (const p of [A, B]) {
    if (!(await p.tap(p.id('finish-save-report'), '存成戰報'))) log(p.who, '結算', 'stuck', '打完了，找不到存戰報的按鈕');
    await p.page.waitForTimeout(400); await p.snap('report');
    const rec = (await p.store()).matchHistory?.[0]; reports[p.side] = rec ? `${rec.factionName} ${rec.result}，${rec.myTotalVp}:${rec.oppTotalVp}` : '沒有產生戰報';
    if (rec && rec.factionId !== (p.side === 'A' ? 'tau' : 'space-marines')) log(VET, '戰報', 'bug', `${p.who}的戰報主角變成對手陣營（${rec.factionName}）`);
  }
  const probes = await probesP;
  await browser.close();
  const fa = total('A'), fb = total('B');

  const result = { url: URL_, seed: SEED, seconds: Math.round((Date.now() - t0) / 1000), final: { 鈦帝國: fa, 星際戰士: fb }, reports, taps: { A: A.taps, B: B.taps }, failedTaps: { A: A.fails, B: B.fails }, blockedTaps: { A: A.waits, B: B.waits }, pageErrors: errors, probes, unitsOutOfSync: drift, diceCoach: { uses: coachUses, mismatches: coachOff }, truth, journal, story };
  writeFileSync(`${OUT}/result.json`, JSON.stringify(result, null, 2));
  const later = new Set(journal.filter((e) => e.kind === 'deeper').map((e) => e.who + e.where + e.text));
  for (let i = journal.length - 1; i >= 0; i--) { const e = journal[i]; if (e.kind === 'stuck' && later.has(e.who + e.where + e.text)) journal.splice(i, 1); }
  const pick = (who: string, ks: Entry['kind'][]) => journal.filter((e) => e.who === who && ks.includes(e.kind)).map((e) => `- **${e.where}**：${e.text}`).join('\n') || '- 無';
  writeFileSync(`${OUT}/report.md`, `# 三人實測模擬報告\n\n${URL_}｜種子 ${SEED}｜最終 鈦帝國 ${fa}：${fb} 星際戰士\n\n> 模擬結果，不是真人意見。\n\n## 戰況\n${story.map((s) => `- ${s}`).join('\n')}\n\n## 老手核對表（鈦帝國:星際戰士）\n| 時點 | 實際比分 | 小安手機 | 阿哲手機 | 實際 CP | 小安 CP | 阿哲 CP |\n|---|---|---|---|---|---|---|\n${table_.join('\n')}\n\n戰報：小安 ${reports.A}｜阿哲 ${reports.B}\n\n最後一次核對時血量和桌上不符的單位：小安手機 ${drift.A} 隊、阿哲手機 ${drift.B} 隊（全場 ${table.units.length} 隊）\n\n擲骰卡登錄 ${coachUses} 次攻擊，扣血和桌上不同 ${coachOff.length} 次${coachOff.map((x) => `\n- ${x}`).join('')}\n\n${(['A', 'B'] as const).map((s) => `## ${NAME[s]}（點擊 ${phones[s].taps} 次）\n### 畫面沒回答的疑問\n${pick(NAME[s], ['stuck'])}\n### 要多點一層或換到熟手清單才找到\n${pick(NAME[s], ['deeper'])}\n### 畫面直接答得出來\n${pick(NAME[s], ['answered'])}\n### 其他\n${pick(NAME[s], ['note'])}`).join('\n\n')}\n\n## 觀賽老手\n### 錯誤\n${pick('觀賽老手', ['bug'])}\n### 容易出錯\n${pick('觀賽老手', ['mistake', 'note'])}\n### 兩支手機對不上\n${pick('觀賽老手', ['mismatch'])}\n`);
  console.log(`完成：${result.seconds} 秒，${fa}:${fb}，戰報 小安「${reports.A}」阿哲「${reports.B}」，失敗點擊 ${A.fails.length + B.fails.length}，頁面錯誤 ${errors.length}\n報告：${OUT}/report.md`);
}
main().catch((e) => { console.error(e); process.exit(1); });
