import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

import { applyAttackDamage } from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import { describeEstimateZh, estimateLosses, getDamageDistribution } from '../src/core/damage-estimate.ts';
import { buildDiceCoachPlan } from '../src/core/dice-coach.ts';
import { FACTION_CATALOG, getFactionConfig } from '../src/core/faction-registry.ts';
import { buildQuizShareText, rankFactions } from '../src/core/faction-quiz.ts';
import { buildPlainValidationFixes } from '../src/core/plain-fix-helper.ts';
import { getRollReminders } from '../src/core/roll-reminders.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import { countUnresolvedWeapons, getFightableWeapons, mustPickOneMelee } from '../src/core/weapon-marks.ts';
import type { ArmyRoster, LiveUnitState, WeaponProfile } from '../src/types/schema.ts';

const read = (p: string) => fs.readFileSync(p, 'utf8');

test('強化寫出整把武器的數值時，資料裡就要有這把武器，而且數字相同', () => {
  const seen = new Set<string>();
  for (const f of FACTION_CATALOG) {
    for (const enh of getFactionConfig(f.id).baseline.detachments.flatMap((d) => d.enhancements)) {
      const m = enh.textEn.match(/A ?(\d+).*?(?:WS|BS) ?(\d\+).*?S ?(\d+).*?AP ?(-?\d+).*?D ?(D?\d+(?:\+\d+)?)/);
      if (!m) {
        assert.equal(enh.grantsWeapon, undefined, `${f.id} ${enh.id}`);
        continue;
      }
      const w = enh.grantsWeapon;
      assert.ok(w, `${f.id}「${enh.nameZh}」是武器，擲骰卡卻選不到`);
      // 官方表格把傷害寫成「D3+2」，前面的 D 會被當成欄位名稱
      const noD = (x: string) => x.replace(/^D/, '');
      assert.deepEqual([w.attacks, w.skill, String(w.strength), String(w.ap), noD(w.damage)], [...m.slice(1, 5), noD(m[5])], enh.id);
      const range = enh.textEn.match(/(\d+)"/);
      assert.equal(w.range, range ? `${range[1]}"` : 'Melee', enh.id);
      assert.equal(w.type, range ? 'ranged' : 'melee', enh.id);
      seen.add(enh.id);
    }
  }
  assert.equal(seen.size, 8);
});

test('帶「帝國之劍」的連長：近戰多一把劍，原本的武器還在；沒帶的人沒有', () => {
  for (const factionId of ['space-marines', 'ultramarines', 'deathwatch']) {
    const { baseline } = getFactionConfig(factionId);
    const ds = baseline.units.find((u) => u.id === 'sm-captain')!;
    const plain = createDefaultRosterUnit(ds);
    const before = resolveUnitLoadout(ds, plain, factionId).meleeWeapons.map((w) => w.weapon.nameZh);
    const after = resolveUnitLoadout(ds, { ...plain, enhancementId: 'enh-sm-imperiums-sword' }, factionId).meleeWeapons;
    assert.ok(!before.includes('帝國之劍'));
    assert.deepEqual(after.map((w) => w.weapon.nameZh), [...before, '帝國之劍']);
    assert.equal(after.at(-1)!.equippedCount, 1);
  }
});

test('擲骰卡不再叫玩家自己把這把武器加上去', () => {
  const { baseline } = getFactionConfig('space-marines');
  const unit = { instanceId: 'a', unitId: 'sm-captain', nameZh: '連長', enhancementId: 'enh-sm-imperiums-sword', deploymentStatus: 'board' } as LiveUnitState;
  const list = getRollReminders({ role: 'attack', mode: 'melee', baseline, unit, units: [unit], detachmentIds: [] });
  assert.deepEqual(list, []);
});

test('一個模型有兩把近戰武器：打完一把就算打完，「額外攻擊」還能加打', () => {
  const hammer = { id: 'h', nameEn: 'Hammer', keywords: [] };
  const sword = { id: 's', nameEn: 'Sword', keywords: [] };
  const extra = { id: 'x', nameEn: 'Light', keywords: ['EXTRA ATTACKS'] };
  const left = (list: typeof sword[], done: string[], models: number) => countUnresolvedWeapons(getFightableWeapons(list, done, models), done);
  assert.equal(left([hammer, sword], ['s'], 1), 0);
  assert.equal(left([hammer, sword, extra], ['s'], 1), 1);
  assert.equal(left([hammer, sword, extra], ['x'], 1), 2);
  assert.equal(left([hammer, sword], ['s'], 5), 1, '整隊的武器在不同模型手上，照舊');
  assert.equal(mustPickOneMelee([hammer, sword], 1), true);
  assert.equal(mustPickOneMelee([sword, extra], 1), false);
  assert.equal(mustPickOneMelee([hammer, sword], 5), false);
});

test('換分遣隊後強化失效：說清楚是誰的哪個強化，可以拿掉，也可以換回去', () => {
  const { baseline, validators } = getFactionConfig('adepta-sororitas');
  const home = baseline.detachments.find((d) => d.id === 'as-army-of-faith')!;
  const other = baseline.detachments.find((d) => d.id !== home.id && d.dpCost <= 2)!;
  const ds = baseline.units.find((u) => u.role === 'Character' && /Canoness/.test(u.nameEn))!;
  const canoness = { ...createDefaultRosterUnit(ds), isWarlord: true, enhancementId: home.enhancements[0].id };
  const roster = { id: 'r', name: 'r', factionId: 'adepta-sororitas', battleSize: 'incursion', selectedDetachmentIds: [other.id], units: [canoness] } as unknown as ArmyRoster;
  const fixesOf = (r: ArmyRoster) =>
    buildPlainValidationFixes(r, baseline, evaluateRoster(r, baseline, validators)).filter((f) => f.code === 'ENHANCEMENT_INACTIVE_DETACHMENT');
  const [fix, ...rest] = fixesOf(roster);
  assert.equal(rest.length, 0);
  assert.match(fix.titleZh, /強化「.+」現在不能用/);
  assert.ok(!fix.titleZh.includes('不能帶這個單位'));
  assert.equal(fix.actionType, 'REMOVE_ENHANCEMENT');
  assert.equal(fix.targetInstanceId, canoness.instanceId);
  assert.equal(fix.altDetachment?.id, home.id);
  // 兩種解法都真的解決問題
  assert.deepEqual(fixesOf({ ...roster, units: [{ ...canoness, enhancementId: undefined }] }), []);
  assert.deepEqual(fixesOf({ ...roster, selectedDetachmentIds: [home.id] }), []);
});

const gun = { id: 'g', nameEn: 'Gun', type: 'ranged', range: '24"', attacks: '6', skill: '3+', strength: 5, ap: -1, damage: '2', keywords: [] } as WeaponProfile;
const stepFour = (targetFeelNoPain?: number) =>
  buildDiceCoachPlan({ weapon: gun, weaponCount: 1, targetToughness: 5, targetSave: 4, targetWounds: 3, targetModels: 5, hasCover: false, actualFailedSaves: 5, targetFeelNoPain }).steps[3];

test('對手有不知痛時，第 4 步不說「不用擲，直接扣」；沒有時維持原樣', () => {
  assert.equal(stepFour(5).thresholdCaptionZh, '對手先擲不知痛');
  assert.equal(stepFour(5).thresholdLabel, '5+');
  assert.ok(!stepFour(5).plainExplainZh.includes('合計扣減'));
  assert.equal(stepFour().thresholdCaptionZh, '不用擲，直接扣');
  assert.equal(stepFour().thresholdLabel, '共 10 傷');
});

test('傷害骰的機率：固定、D3+2、2D6、看不懂的寫法', () => {
  assert.deepEqual([...getDamageDistribution('3')!], [[3, 1]]);
  assert.deepEqual([...getDamageDistribution('D3+2')!.keys()], [3, 4, 5]);
  assert.deepEqual([...getDamageDistribution('D6', 2)!.keys()], [3, 4, 5, 6, 7, 8]);
  assert.ok(Math.abs(getDamageDistribution('2D6')!.get(7)! - 6 / 36) < 1e-9);
  assert.equal(getDamageDistribution('X'), null);
});

test('平均損失：多的傷害不會轉給下一隻，已受傷的先算，跟實際扣血的模擬一致', () => {
  const squad = (models: number, w: number, currentWounds = w) => ({ models, woundsPerModel: w, currentWounds });
  // 5 顆 2 傷打 3 血：兩顆死一隻，死 2 隻、第三隻剩 1 血
  const plain = estimateLosses({ attacks: 5, damage: new Map([[2, 1]]), feelNoPain: null, squads: [squad(5, 3)] });
  assert.deepEqual([plain.modelsLost, plain.woundsLost], [2, 8]);
  assert.equal(describeEstimateZh(plain), '照平均，大約死 2 隻，剩 3 隻');

  let seed = 7;
  const die = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed % 6) + 1;
  };
  const start = { instanceId: 't', currentModels: 5, currentModelWounds: 1, woundsPerModel: 3, totalMaxWounds: 15, deploymentStatus: 'board' } as LiveUnitState;
  const runs = 20000;
  let dead = 0;
  let lost = 0;
  for (let i = 0; i < runs; i += 1) {
    const hits = Array.from({ length: 5 }, () => {
      const damage = Math.ceil(die() / 2) + 1; // D3+1
      return Array.from({ length: damage }, die).filter((d) => d < 5).length;
    });
    const r = applyAttackDamage(start, hits);
    dead += r.modelsLost / runs;
    lost += r.woundsLost / runs;
  }
  const e = estimateLosses({ attacks: 5, damage: getDamageDistribution('D3+1')!, feelNoPain: 5, squads: [squad(5, 3, 1)] });
  assert.ok(Math.abs(e.modelsLost - dead) < 0.04, `${e.modelsLost} ${dead}`);
  assert.ok(Math.abs(e.woundsLost - lost) < 0.08, `${e.woundsLost} ${lost}`);
});

test('平均損失的說法：單一模型講血量，打不死不亂說', () => {
  const say = (modelsLost: number, modelsLeft: number, woundsLost: number, woundsLeft: number) => describeEstimateZh({ modelsLost, modelsLeft, woundsLost, woundsLeft });
  assert.equal(say(0.1, 0.9, 4.2, 7.8), '照平均，大約扣 4 血，剩 8 血');
  assert.equal(say(0.2, 4.8, 1.1, 13.9), '照平均，死不到 1 隻，大約扣 1 血');
  assert.equal(say(4.9, 0.1, 9.8, 0.2), '照平均，大約整隊打光');
});

test('小測驗分享文字：有稱號、三個陣營，三個陣營也都有理由', () => {
  const answers = { side: 'hero', fight: 'charge', army: 'mix', look: 'knight', setback: 'laugh', color: 'red' };
  const text = buildQuizShareText(answers);
  assert.match(text, /樂天的衝鋒型/);
  for (const m of rankFactions(answers)) {
    assert.ok(text.includes(m.faction.nameZh));
    assert.ok(m.reasonsZh.length > 0);
  }
  assert.ok(read('src/components/Onboarding/FactionQuiz.tsx').includes('faction-quiz-share'));
});

test('首頁分流的返回鍵和畫面上的「←」走同一條路', () => {
  const gate = read('src/components/Onboarding/OnboardingGate.tsx');
  assert.match(gate, /useBackStep\(isGateOpen && intent !== 'menu'/);
  assert.match(gate, /onClick=\{goBack\}/);
});

test('組軍頁往下捲只留一條：總分和步驟在裡面，選規模的不在', () => {
  const page = read('src/components/Builder/BuilderPage.tsx');
  const bar = page.slice(page.indexOf('data-testid="builder-sticky"'), page.indexOf('{fixes.length > 0 && ('));
  assert.ok(bar.includes('builder-total-points') && bar.includes('builder-step-'));
  assert.ok(!bar.includes('roster-size-select'));
});
