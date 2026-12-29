import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { chargeInches, chargeSentences, getChargeReminders, getChargeUnits, markCharge, mentionsChargeReroll, rollCharge } from '../src/core/charge-roll.ts';
import { detachmentAppliesTo, getDetachmentUnits } from '../src/core/detachment-units.ts';
import { switchToMyTurn, switchToOpponentTurn } from '../src/core/battle-engine.ts';
import type { ActiveBattleState, LiveUnitState } from '../src/types/schema.ts';

const unit = (id: string, extra: Partial<LiveUnitState> = {}): LiveUnitState =>
  ({
    instanceId: id, unitId: id, nameZh: id, nameEn: id, role: 'Other', maxModels: 1, currentModels: 1, woundsPerModel: 1,
    currentModelWounds: 1, totalMaxWounds: 1, isWarlord: false, deploymentStatus: 'board', isBattleShocked: false, hasMoved: false,
    hasShot: false, hasPerformedAction: false, stratagemLockedThisPhase: false, usedOncePerBattle: [], points: 0, ...extra,
  }) as LiveUnitState;

describe('衝鋒擲骰', () => {
  it('兩顆六面骰，距離加上加成但不會是負的', () => {
    const seq = [0, 0.999];
    assert.deepEqual(rollCharge(() => seq.shift()!), [1, 6]);
    assert.equal(chargeInches(8, 1), 9);
    assert.equal(chargeInches(2, -3), 0);
  });

  it('領袖和小隊算一組、一起記；車裡、預備隊、陣亡的不列', () => {
    const units = [
      unit('boyz'), unit('boss', { attachedToInstanceId: 'boyz' }), unit('car'), unit('rider', { embarkedInInstanceId: 'car' }),
      unit('later', { deploymentStatus: 'strategic-reserves' }), unit('dead', { deploymentStatus: 'destroyed', currentModels: 0 }),
      unit('widow', { attachedToInstanceId: 'dead' }),
    ];
    const groups = getChargeUnits(units);
    assert.deepEqual(groups.map((g) => g.nameZh), ['boyz＋boss', 'car', 'widow']);
    const done = markCharge(units, groups[0], 'charged');
    assert.deepEqual(done.filter((u) => u.hasCharged).map((u) => u.instanceId), ['boyz', 'boss']);
    assert.equal(getChargeUnits(done)[0].result, 'charged');
    const failed = markCharge(done, groups[0], 'failed');
    assert.equal(getChargeUnits(failed)[0].result, 'failed');
    assert.equal(failed.some((u) => u.hasCharged), false);
    assert.equal(getChargeUnits(markCharge(failed, groups[0], undefined))[0].result, undefined);
  });

  it('換回合時，衝到和沒衝到的記錄都清掉', () => {
    const base = {
      round: 2, goingFirst: true, phase: 'fight', logs: [], ftggSpots: [], myCp: 0, oppCp: 0, factionId: 'orks', usedStratagems: [],
      liveUnits: [unit('a', { hasCharged: true }), unit('b', { chargeFailed: true })],
    };
    for (const next of [
      switchToOpponentTurn({ ...base, activeTurn: 'mine' } as unknown as ActiveBattleState),
      switchToMyTurn({ ...base, activeTurn: 'opponent' } as unknown as ActiveBattleState),
    ]) assert.equal(next.liveUnits.some((u) => u.hasCharged || u.chargeFailed), false);
  });

  it('只挑和衝鋒擲骰、能不能衝鋒有關的句子', () => {
    assert.deepEqual(chargeSentences('本單位移動 +2"。本單位衝鋒擲骰 +1。'), ['本單位衝鋒擲骰 +1。']);
    assert.equal(chargeSentences('突進或撤退後仍可宣告衝鋒。').length, 1);
    assert.equal(chargeSentences('可重擲突進與衝鋒擲骰。').length, 1);
    for (const no of [
      '本回合衝鋒過的這類單位近戰攻擊 +1S。', '近戰獲得 [長矛]（衝鋒 +1 致傷）！', '本回合完成衝鋒，近戰攻擊可重擲命中 1。',
      '該單位移動 -2"、衝鋒擲骰 -2。', '衝鋒後近戰攻擊 +1A、+1S。',
    ]) assert.deepEqual(chargeSentences(no), [], no);
  });

  it('終結者的分遣隊加成只在有算分遣隊時提醒，重擲能力認得出來', () => {
    const { baseline } = getFactionConfig('space-marines');
    const boyz = unit('x', { unitId: 'sm-terminator-squad' });
    const battle = { liveUnits: [boyz], factionId: 'space-marines', phase: 'charge', activeTurn: 'mine', selectedDetachmentIds: [], usedStratagems: [], logs: [] } as unknown as ActiveBattleState;
    const [group] = getChargeUnits([boyz]);
    const on = getChargeReminders({ battle, baseline, group, detachmentIds: ['sm-terminator-storm-force'] });
    assert.ok(on.some((r) => r.id === 'sm-terminator-storm-force'), JSON.stringify(on));
    assert.equal(getChargeReminders({ battle, baseline, group, detachmentIds: [] }).some((r) => r.id.startsWith('sm-terminator-storm')), false);
    assert.equal(mentionsChargeReroll([{ id: 'a', labelZh: '', textZh: '可重擲衝鋒擲骰。' }]), true);
  });

  it('兩種畫面都有衝鋒擲骰', () => {
    for (const f of ['GuidedBattleView', 'BattleHudPage']) {
      assert.match(readFileSync(new URL(`../src/components/BattleHUD/${f}.tsx`, import.meta.url), 'utf8'), /<ChargeRollList/);
    }
  });
});

describe('分遣隊列出你的軍隊裡有關的隊伍', () => {
  it('關鍵字、排除、名字三種寫法', () => {
    const u = { nameEn: 'Beast Snagga Boyz', keywords: ['INFANTRY', 'BEAST SNAGGA'], factionKeywords: ['ORKS'] };
    const hit = (...appliesTo: string[]) => detachmentAppliesTo({ appliesTo }, u);
    assert.equal(hit('INFANTRY & BEAST SNAGGA'), true);
    assert.equal(hit('INFANTRY & !BEAST SNAGGA'), false);
    assert.equal(hit('n:Boyz'), true);
    assert.equal(hit('=Boyz'), false);
    assert.equal(hit('VEHICLE', 'INFANTRY'), true);
  });

  it('有幾隊、全部、一隊都沒有，說法不同；沒加部隊或規則說不準就不寫', () => {
    const tac = (nameZh: string) => ({ nameEn: nameZh, nameZh, keywords: ['TACTICUS'] });
    const det = { appliesTo: ['TACTICUS'] };
    assert.equal(getDetachmentUnits(det, [tac('甲'), tac('甲'), { nameEn: 'X', keywords: [] }])?.textZh, '你的軍隊裡和它有關的：甲×2');
    assert.equal(getDetachmentUnits(det, [tac('甲')])?.kind, 'all');
    assert.equal(getDetachmentUnits(det, [{ nameEn: 'X', keywords: [] }])?.kind, 'none');
    assert.match(getDetachmentUnits(det, [...'甲乙丙丁戊'].map(tac).concat({ nameEn: 'X', nameZh: 'X', keywords: [] }))!.textZh, /等 5 隊$/);
    assert.equal(getDetachmentUnits(det, []), undefined);
    assert.equal(getDetachmentUnits({}, [tac('甲')]), undefined);
  });

  it('每個陣營：寫了對象的分遣隊，每一項都對得到部隊', () => {
    // 死亡守望沒有偵察兵小隊，星際戰士共用的這一項在它身上對不到
    const known = new Set(['deathwatch|sm-phobos-shadow-force|n:Scout Squad']);
    const missing: string[] = [];
    let count = 0;
    for (const f of FACTION_CATALOG) {
      const { baseline } = getFactionConfig(f.id);
      for (const d of baseline.detachments) {
        for (const entry of d.appliesTo ?? []) {
          count++;
          if (!baseline.units.some((u) => detachmentAppliesTo({ appliesTo: [entry] }, u))) missing.push(`${f.id}|${d.id}|${entry}`);
        }
      }
    }
    assert.ok(count > 200);
    assert.deepEqual(missing.filter((m) => !known.has(m)), []);
  });

  it('規則原文點名的關鍵字都有寫進對象', () => {
    const wrong: string[] = [];
    for (const f of FACTION_CATALOG) {
      const { baseline } = getFactionConfig(f.id);
      for (const d of baseline.detachments) {
        const m = d.ruleText.match(/friendly ([A-Z][A-Z' -]+[A-Z]) units?\b/);
        const tags = new Set(baseline.units.flatMap((u) => u.keywords.map((k) => k.toUpperCase())));
        if (!d.appliesTo || !m || !tags.has(m[1])) continue;
        const named = baseline.units.filter((u) => u.keywords.some((k) => k.toUpperCase() === m[1]));
        if (!named.some((u) => detachmentAppliesTo(d, u))) wrong.push(`${d.id}: ${m[1]}`);
      }
    }
    assert.deepEqual(wrong, []);
  });
});
