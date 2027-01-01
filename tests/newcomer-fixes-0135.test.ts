import type { LiveUnitState } from '../src/types/schema.ts';
import { getActingGroups } from '../src/core/unit-groups.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createBackStack } from '../src/core/use-back-step.ts';
import { createDefaultRosterUnit, evaluateRoster, findWarlordCandidate, pickWarlordAfterAdding } from '../src/core/builder-engine.ts';
import { buildDiceCoachPlan, TARGET_PRESETS } from '../src/core/dice-coach.ts';
import { countCrits, countPasses, isTrayPass, rerollableFails, rerollDice, rollDice, rollExpression, rollIgnoredWounds, splitDiceToRoll } from '../src/core/dice-tray.ts';
import { FACTION_CATALOG, getFactionConfig } from '../src/core/faction-registry.ts';
import { calculateQuickAttack11e } from '../src/core/math-engine.ts';
import { getPlainScoring } from '../src/core/mission-plain.ts';
import { buildPlainValidationFixes, getDetachmentFocusZh } from '../src/core/plain-fix-helper.ts';
import { getQuickTargetKeywords, QUICK_TARGET_TEMPLATES } from '../src/core/quick-targets.ts';
import { applyTargetKeywords, getAntiKeywords, getCritWoundNeeded, matchesTarget } from '../src/core/weapon-keywords.ts';
import { PRIMARY_MISSIONS_11E } from '../src/data/mission-deck-11e.ts';
import type { ArmyRoster, UnitDatasheet, WeaponProfile } from '../src/types/schema.ts';

const read = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

const weapon = (keywords: string[], extra: Partial<WeaponProfile> = {}): WeaponProfile =>
  ({ id: 'w', nameEn: 'W', type: 'ranged', range: '24"', attacks: '2', skill: '3+', strength: 4, ap: 0, damage: '1', keywords, ...extra }) as WeaponProfile;
const plan = (keywords: string[], targetKeywords: string[] | undefined, extra: Partial<WeaponProfile> = {}, models = 5, toughness = 8) =>
  buildDiceCoachPlan({
    weapon: weapon(keywords, extra), weaponCount: 1, targetToughness: toughness, targetSave: 3, targetWounds: 2,
    targetModels: models, hasCover: false, targetKeywords,
  });

// ---- 1. [ANTI]（核心規則 24.03）----

test('反步兵 4+ 打步兵：致傷門檻是 4+，不是照韌性的 6+；打載具就照韌性', () => {
  const vs = plan(['ANTI-INFANTRY 4+'], ['INFANTRY']);
  assert.equal(vs.woundNeeded, 4);
  assert.equal(vs.steps[1].thresholdLabel, '4+');
  assert.match(vs.steps[1].plainExplainZh, /剋步兵，改成 4\+/);
  assert.equal(plan(['ANTI-INFANTRY 4+'], ['VEHICLE']).steps[1].thresholdLabel, '6+');
  assert.equal(plan(['ANTI-INFANTRY 4+'], undefined).woundNeeded, 6, '不知道目標是什麼就不亂改');
});

test('本來就比較好致傷時，反步兵不會把門檻變難', () => {
  assert.equal(plan(['ANTI-INFANTRY 4+'], ['INFANTRY'], { strength: 8 }, 5, 4).woundNeeded, 2);
});

test('毀滅創傷配反步兵 2+：擲出 2 以上都不能擋，兩步的說明一致', () => {
  const p = plan(['ANTI-INFANTRY 2+', 'DEVASTATING WOUNDS'], ['INFANTRY']);
  assert.equal(p.effects.critWoundNeeded, 2);
  assert.ok(p.steps[1].remindersZh.some((r) => r.includes('擲出 2 以上直接變致命傷')));
  assert.ok(p.steps[2].remindersZh.some((r) => r.includes('剛才致傷擲出 2 以上的不能擋')));
  const normal = plan(['ANTI-INFANTRY 2+', 'DEVASTATING WOUNDS'], ['VEHICLE']);
  assert.ok(normal.steps[1].remindersZh.some((r) => r.includes('擲出 6 直接變致命傷')));
});

test('平均傷害也照反步兵算', () => {
  const base = { weapon: weapon(['ANTI-INFANTRY 4+']), weaponCount: 6, targetToughness: 8, targetSave: 7, targetWounds: 1, targetModels: 20, hasCover: false, isGuided: false, observerHasMarkerlight: false, withinHalfRange: false, moved3OrLess: false, rerollHits: 'none', rerollWounds: 'none' } as const;
  // 12 次攻擊、3+ 命中 8 顆，4+ 致傷 4 顆；沒有反步兵是 6+，只有 1.33 顆
  assert.equal(calculateQuickAttack11e({ ...base, targetKeywords: ['INFANTRY'] }).expectedWounds, 4);
  assert.equal(calculateQuickAttack11e({ ...base, targetKeywords: ['VEHICLE'] }).expectedWounds, 1.33);
});

test('怪獸或載具、「不是怪獸或載具」都判斷得對，好幾個時選最好的', () => {
  assert.equal(matchesTarget('MONSTER/VEHICLE', ['Vehicle']), true);
  assert.equal(matchesTarget('NON-MONSTER/VEHICLE', ['INFANTRY']), true);
  assert.equal(matchesTarget('NON-MONSTER/VEHICLE', ['MONSTER']), false);
  assert.equal(getCritWoundNeeded(['ANTI-VEHICLE 4+', 'ANTI-INFANTRY 2+'], ['INFANTRY', 'VEHICLE']), 2);
  assert.equal(getCritWoundNeeded(['Anti‑Infantry 3+'], ['INFANTRY']), 3, '規則書用的連字號也要認得');
  assert.deepEqual(applyTargetKeywords(['LETHAL HITS: NON-MONSTER/VEHICLE', 'BLAST'], ['INFANTRY']), ['LETHAL HITS', 'BLAST']);
  assert.deepEqual(applyTargetKeywords(['SUSTAINED HITS 2: INFANTRY'], ['VEHICLE']), []);
});

test('全部陣營的 ANTI 都讀得懂，而且那個關鍵字真的有單位在用', () => {
  const known = new Set<string>();
  const targets = new Set<string>();
  for (const { id } of FACTION_CATALOG) {
    for (const u of getFactionConfig(id).baseline.units) {
      [...u.keywords, ...u.factionKeywords].forEach((k) => known.add(k.toUpperCase()));
      for (const w of [...u.rangedWeapons, ...u.meleeWeapons]) {
        const anti = w.keywords.filter((k) => /^anti/i.test(k));
        assert.equal(getAntiKeywords(w.keywords).length, anti.length, `${u.id} ${anti.join()}`);
        getAntiKeywords(w.keywords).forEach((a) => a.target.replace(/^NON-/, '').split('/').forEach((k) => targets.add(k)));
      }
    }
  }
  for (const t of targets) assert.ok(known.has(t), t);
});

test('擲骰卡把整支部隊的關鍵字交給計算；不是正式兵牌時讓玩家自己選', () => {
  const sheet = read('components/BattleHUD/DiceStepCoachSheet.tsx');
  assert.match(sheet, /targetKeywords: targetKeywordKey\.split/);
  assert.match(sheet, /sheet\.factionKeywords/);
  assert.match(sheet, /dice-toggle-anti-/);
  assert.ok(TARGET_PRESETS.every((p) => p.keywords.length > 0));
  for (const t of QUICK_TARGET_TEMPLATES) assert.deepEqual(getQuickTargetKeywords(`quick-target-${t.id}`), t.keywords);
});

test('劈斬和骰子型的連擊、速射都算進去（24.06、24.36、24.30）', () => {
  assert.equal(plan(['CLEAVE 1'], ['INFANTRY'], { type: 'melee', range: 'Melee', attacks: '3' }, 16).suggestedAttackCount, 6);
  assert.equal(plan(['SUSTAINED HITS D3'], ['INFANTRY']).effects.sustained, 'D3');
  const rapid = buildDiceCoachPlan({
    weapon: weapon(['RAPID FIRE D6+3']), weaponCount: 2, targetToughness: 4, targetSave: 3, targetWounds: 1,
    targetModels: 1, hasCover: false, withinHalfRange: true,
  });
  assert.deepEqual(rapid.attackRoll, { dice: ['D6+3', 'D6+3'], plus: 4 });
  assert.equal(rapid.suggestedAttackCount, 17);
});

// ---- 2. 返回鍵 ----

function fakeHistory() {
  const entries: unknown[] = [null];
  const queue: (() => void)[] = [];
  const stack = createBackStack(
    {
      get state() { return entries.at(-1); },
      pushState: (s) => void entries.push(s),
      back: () => queue.push(() => { entries.pop(); stack.onPop(); }),
    },
    (fn) => queue.push(fn)
  );
  const settle = () => { while (queue.length) queue.shift()!(); };
  return { stack, entries, settle, back: () => { entries.pop(); if (entries.length) stack.onPop(); settle(); } };
}

test('開著視窗按返回只關視窗，關完才離開網站', () => {
  const h = fakeHistory();
  const open: string[] = [];
  const show = (name: string) => {
    open.push(name);
    const off = h.stack.add(() => { open.splice(open.indexOf(name), 1); off(); });
  };
  show('對手');
  show('查規則');
  assert.equal(h.entries.length, 2, '開幾個視窗都只多一筆紀錄');
  h.back();
  assert.deepEqual(open, ['對手'], '先關最上面那一個');
  h.back();
  assert.deepEqual(open, []);
  assert.equal(h.entries.length, 1);
  h.back();
  assert.equal(h.entries.length, 0, '沒有視窗了，返回鍵照常離開');
});

test('用 ✕ 關掉不會留下多的紀錄；關一個馬上開下一個，新的不會被一起關掉', () => {
  const h = fakeHistory();
  h.stack.add(() => assert.fail('不是按返回'))();
  h.settle();
  assert.equal(h.entries.length, 1);

  const closeA = h.stack.add(() => assert.fail('A 已經關了'));
  closeA();
  h.stack.add(() => assert.fail('B 不該被關掉'));
  h.settle();
  assert.equal(h.entries.length, 2);
});

test('收走紀錄的途中又開新視窗，新視窗還是接得到返回鍵', () => {
  const entries: unknown[] = [null];
  let pending: (() => void) | undefined;
  const stack = createBackStack(
    { get state() { return entries.at(-1); }, pushState: (s) => void entries.push(s), back: () => { pending = () => { entries.pop(); stack.onPop(); }; } },
    (fn) => fn()
  );
  stack.add(() => undefined)();
  let closed = 0;
  stack.add(() => { closed++; });
  pending!();
  assert.equal(closed, 0);
  assert.equal(entries.length, 2);
  entries.pop();
  stack.onPop();
  assert.equal(closed, 1);
});

test('每一個蓋住整頁的視窗都接了返回鍵', () => {
  for (const f of [
    'App.tsx', 'core/glossary-parser.tsx', 'components/Learn/LessonLink.tsx', 'components/Onboarding/OnboardingGate.tsx',
    'components/common/FactionPickerModal.tsx', 'components/common/UnitInfoSheet.tsx', 'components/Scoreboard/ScoreboardPage.tsx',
    'components/BattleHUD/MissionMapModal.tsx', 'components/BattleHUD/DiceStepCoachSheet.tsx', 'components/BattleHUD/OpponentUnitsDrawer.tsx',
    'components/BattleHUD/BattleHudPage.tsx', 'components/BattleHUD/RematchDialog.tsx', 'components/Builder/RosterCompareModal.tsx',
  ]) assert.match(read(f), /useBackStep\(/, f);
});

// ---- 3. 先簡化 ----

test('簡化模式的任務只列這回合拿得到的分，每一條都寫幾分，沒有英文縮寫', () => {
  for (const m of PRIMARY_MISSIONS_11E) {
    for (const round of [1, 2, 3, 4, 5]) {
      const { nowZh, setupZh } = getPlainScoring(m, round);
      const text = [...setupZh, ...nowZh.flatMap((n) => n.itemsZh)];
      for (const line of nowZh.flatMap((n) => n.itemsZh)) assert.match(line, /\d+ 分/, `${m.id} R${round} ${line}`);
      assert.doesNotMatch(text.join('\n'), /VP|R\d|\d\+|本陣|FAQ|Condemned/, `${m.id} R${round}`);
      if (round >= 2) assert.ok(nowZh.length > 0, `${m.id} R${round}`);
    }
  }
});

test('換成白話後，每個任務每回合的分數和原文一樣多', () => {
  for (const m of PRIMARY_MISSIONS_11E) {
    const original = m.scoringBulletsZh.join('；').match(/\d+(?= VP)/g)!.filter((n) => n !== '15').sort();
    const shown = new Set([1, 2, 3, 4, 5].flatMap((r) => getPlainScoring(m, r).nowZh.flatMap((n) => n.itemsZh)).join('；').match(/\d+(?= 分)/g));
    for (const n of original) assert.ok(shown.has(n), `${m.id} 少了 ${n} 分`);
  }
  const immovable = PRIMARY_MISSIONS_11E.find((m) => m.id === 'immovable-object')!;
  assert.ok(getPlainScoring(immovable, 5).nowZh[0].itemsZh.some((i) => i.includes('5 分')), 'R2–R4／R5 的寫法第 5 回合也要有');
});

test('反應清單的能力名稱不帶括號速記', () => {
  assert.match(read('core/available-reactions.ts'), /replace\(\/（\[\^）\]\*）\$\//);
  assert.match(read('components/BattleHUD/ReactionLine.tsx'), /第一次玩可以先跳過/);
});

// ---- 4. 自動挑的戰帥 ----

const isLeader = (u: UnitDatasheet) => u.role === 'Character' || u.role === 'Epic Hero';
const rosterOf = (factionId: string, units: UnitDatasheet[]): ArmyRoster => ({
  id: 'r', name: 'r', factionId, battleSize: 'strike-force-2000',
  selectedDetachmentIds: [getFactionConfig(factionId).baseline.detachments[0].id],
  units: units.map((u) => createDefaultRosterUnit(u)), updatedAt: '',
}) as ArmyRoster;
const withWarlord = (r: ArmyRoster, id?: string): ArmyRoster => ({ ...r, units: r.units.map((u) => ({ ...u, isWarlord: u.instanceId === id })) });

test('先勾刺客：不會被自動設成戰帥，也不會跳違規；再加審判官就由審判官當', () => {
  const { baseline } = getFactionConfig('imperial-agents');
  const assassin = baseline.units.find((u) => u.id === 'ia-callidus-assassin')!;
  const inquisitor = baseline.units.find((u) => isLeader(u) && !/assassin/.test(u.id))!;
  const alone = rosterOf('imperial-agents', [assassin]);
  assert.equal(pickWarlordAfterAdding(alone, baseline), undefined);
  assert.ok(!evaluateRoster(withWarlord(alone), baseline).issues.some((i) => i.code === 'IA_ASSASSIN_CANNOT_BE_WARLORD'));
  const fix = buildPlainValidationFixes(withWarlord(alone), baseline, evaluateRoster(withWarlord(alone), baseline));
  assert.ok(!fix.some((f) => f.actionType === 'SET_WARLORD'), '不建議一個不能當的人');

  const both = rosterOf('imperial-agents', [assassin, inquisitor]);
  assert.equal(pickWarlordAfterAdding(both, baseline), both.units[1].instanceId);
  // 舊存檔裡刺客已經是戰帥：加人時換掉，也給一顆按鈕
  const old = withWarlord(both, both.units[0].instanceId);
  assert.equal(pickWarlordAfterAdding(old, baseline), both.units[1].instanceId);
  assert.ok(buildPlainValidationFixes(old, baseline, evaluateRoster(old, baseline)).some((f) => f.actionType === 'SET_WARLORD' && f.targetInstanceId === both.units[1].instanceId));
});

test('玩家自己選的戰帥沒有違規，就不會被新加的角色換掉', () => {
  const { baseline } = getFactionConfig('space-marines');
  const [a, b] = baseline.units.filter((u) => u.role === 'Character');
  const r = rosterOf('space-marines', [a, b]);
  assert.equal(pickWarlordAfterAdding(withWarlord(r, r.units[1].instanceId), baseline), r.units[1].instanceId);
});

test('全部陣營：任兩個角色依序加入，自動挑的戰帥都不會自己造成違規', () => {
  for (const { id } of FACTION_CATALOG) {
    const { baseline } = getFactionConfig(id);
    const leaders = baseline.units.filter(isLeader);
    // 每個角色都和前一個配一次，走過「先後」兩種順序
    for (const [i, u] of leaders.entries()) {
      for (const pair of [[u, leaders[(i + 1) % leaders.length]], [leaders[(i + 1) % leaders.length], u]]) {
        let r = rosterOf(id, [pair[0]]);
        r = withWarlord(r, pickWarlordAfterAdding(r, baseline));
        r = { ...r, units: [...r.units, createDefaultRosterUnit(pair[1])] };
        r = withWarlord(r, pickWarlordAfterAdding(r, baseline));
        const bad = evaluateRoster(r, baseline).issues.filter((x) => x.severity === 'error' && x.code.includes('WARLORD') && x.code !== 'NO_WARLORD');
        if (bad.length > 0) {
          // 換誰都一樣違規（例如兩位都「必須當戰帥」）才可以留著
          const best = findWarlordCandidate(r, baseline);
          assert.equal(r.units.find((x) => x.isWarlord)?.instanceId, best ?? undefined, `${id} ${pair.map((p) => p.id)}`);
        }
      }
    }
  }
});

// ---- 5. 分遣隊 ----

test('每個分遣隊都有「幫助」那一行，而且畫面說清楚是加上去還是換掉', () => {
  for (const { id } of FACTION_CATALOG) {
    for (const d of getFactionConfig(id).baseline.detachments) assert.ok(getDetachmentFocusZh(d), `${id} ${d.id}`);
  }
  const src = read('components/Builder/DetachmentSection.tsx');
  assert.ok(!src.includes('點別的就會換過去'));
  assert.match(src, /選了會換掉「/);
  assert.match(src, /可以和現在選的一起用/);
});

test('讓對手命中 -1 的分遣隊說的是「撐久一點」，不是打得更準', () => {
  assert.equal(getDetachmentFocusZh({ ruleText: '', ruleTextZh: '敵人打我時致傷 -1。' }), '撐久一點');
});

// ---- 擲骰器 ----

const seq = (...values: number[]) => { let i = 0; return () => (values[i++ % values.length] - 0.5) / 6; };

test('擲骰器：1 一定失敗、暴擊一定成功，±1 只影響其他點數', () => {
  assert.equal(isTrayPass(1, { need: 2, modifier: 1 }), false);
  assert.equal(isTrayPass(6, { need: 6, modifier: -1, critNeeded: 6 }), true);
  assert.equal(isTrayPass(4, { need: 6, critNeeded: 4 }), true);
  assert.equal(isTrayPass(3, { need: 4, modifier: 1 }), true);
  assert.equal(isTrayPass(6, { need: 7 }), false, '豁免沒有暴擊，擋不了就是擋不了');
});

test('擲骰器：重擲只動選到的，而且每顆只能重擲一次', () => {
  const dice = rollDice(5, seq(1, 6, 3, 2, 5));
  assert.deepEqual(dice.map((d) => d.value), [6, 5, 3, 2, 1]);
  const check = { need: 4, critNeeded: 6 };
  const fails = rerollableFails(dice, check);
  assert.deepEqual([...fails], [2, 3, 4]);
  const again = rerollDice(dice, fails, seq(4, 1, 6));
  assert.deepEqual(again.map((d) => d.value), [6, 5, 4, 1, 6]);
  assert.equal(countPasses(again, check), 4);
  assert.equal(countCrits(again, 6), 2);
  assert.equal(rerollableFails(again, check).size, 0, '重擲過的不能再重擲');
  assert.equal(rerollDice(again, new Set([3]), seq(6))[3].value, 1);
});

test('擲骰器：攻擊數、傷害和不知痛', () => {
  assert.equal(rollExpression('2D6+3', seq(4, 5)), 12);
  assert.equal(rollExpression('D3', seq(6)), 3);
  assert.equal(rollExpression('4'), 4);
  assert.equal(rollIgnoredWounds(4, 5, seq(5, 6, 4, 1)), 2);
  assert.ok(Array.from({ length: 300 }, () => rollExpression('D6')).every((n) => n >= 1 && n <= 6));
});

test('擲骰卡：命中、致傷、豁免和傷害都能用手機擲，手動改數字就收起擲骰結果', () => {
  const sheet = read('components/BattleHUD/DiceStepCoachSheet.tsx');
  assert.equal((sheet.match(/<DiceTray$/gm) ?? []).length, 4);
  for (const s of ['clearTraysFrom(0);\n        setActualHits(v)', 'clearTraysFrom(1);\n        setActualWounds(v)', 'clearTraysFrom(2);\n        setActualFailedSaves(v)', 'dice-tray-damage']) {
    assert.ok(sheet.includes(s), s);
  }
});

test('擲骰卡：直接致傷或不能擋的骰子不算進「要擲」的大字', () => {
  assert.deepEqual(splitDiceToRoll(3, 2), { toRoll: 1, skipped: 2 });
  assert.deepEqual(splitDiceToRoll(3, 5), { toRoll: 0, skipped: 3 });
  assert.deepEqual(splitDiceToRoll(4, 0), { toRoll: 4, skipped: 0 });
  const sheet = read('components/BattleHUD/DiceStepCoachSheet.tsx');
  assert.ok(sheet.includes('skippedDice.skipped > 0 ? `${skippedDice.toRoll} 顆` : currentStep.diceCountLabel'));
});

test('只打了一把武器的隊伍也算「還沒打完」，和清單的「已射擊」隊數一致', () => {
  const view = read('components/BattleHUD/GuidedBattleView.tsx');
  assert.ok(view.includes("shooters.filter((g) => g.status !== 'done').length"));
  const gun = { instanceId: 'a', nameZh: 'a', deploymentStatus: 'board', currentModels: 1, hasShot: true } as LiveUnitState;
  assert.equal(getActingGroups([gun], [gun], 'hasShot', () => 1)[0].status, 'partial');
  assert.equal(getActingGroups([gun], [gun], 'hasShot', () => 0)[0].status, 'done');
  assert.ok(!view.includes('隊沒射擊\n'));
});

test('命中數不能比骰子多：21 顆骰最多 21 顆命中，連擊才會更多', () => {
  const at = (attacks: string, keywords: string[], hitDice?: number) =>
    buildDiceCoachPlan({
      weapon: weapon(keywords, { attacks }), weaponCount: 7, targetToughness: 4, targetSave: 4, targetWounds: 1,
      targetModels: 1, hasCover: false, hitDice,
    });
  assert.equal(at('3', ['ANTI-INFANTRY 4+']).maxHits, 21);
  assert.equal(at('3', ['SUSTAINED HITS 1']).maxHits, 42);
  assert.equal(at('3', ['SUSTAINED HITS D3']).maxHits, 84);
  assert.equal(at('D6', []).maxHits, 42);
  const sheet = read('components/BattleHUD/DiceStepCoachSheet.tsx');
  assert.ok(sheet.includes('max: hitsCapped ? plan!.maxHits : Infinity'));
});

test('改了要擲的顆數，上面的大字和平均值跟著改', () => {
  const at = (hitDice?: number) =>
    buildDiceCoachPlan({
      weapon: weapon([], { attacks: '2' }), weaponCount: 10, targetToughness: 4, targetSave: 4, targetWounds: 1,
      targetModels: 1, hasCover: false, hitDice,
    });
  assert.equal(at().steps[0].diceCountLabel, '20 顆');
  assert.equal(at(6).steps[0].diceCountLabel, '6 顆');
  assert.equal(at(6).maxHits, 6);
  assert.equal(at(6).carried.hits, Math.round((6 * at().carried.hits) / 20));
});
