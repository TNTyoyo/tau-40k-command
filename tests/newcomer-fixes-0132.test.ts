import assert from 'node:assert/strict';
import test from 'node:test';
import { createBattleFromRoster } from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit } from '../src/core/builder-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { evaluateDeepStrikeEligibility } from '../src/core/formation-engine.ts';
import { planGuidedUndo, type ViewSpot, type ViewStep } from '../src/core/guided-spot.ts';
import { answerLesson, decodeLessonProgress } from '../src/core/lesson-progress.ts';
import { createEmptyRoster, getReadyRoster } from '../src/core/ready-rosters.ts';
import { getLeadOptions } from '../src/core/roster-attachments.ts';
import { LESSONS } from '../src/data/newcomer-lessons.ts';
import { judgeSight } from '../src/core/tabletop.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import type { ActiveBattleState } from '../src/types/schema.ts';

const store = useAppStore.getState;
const at = (deploy: boolean, scoring: boolean, fight: 0 | 1 | 2): ViewSpot => ({ deploy, scoring, fight });

test('復原：從計分頁一次只退一小步，不會直接跳回衝鋒', () => {
  const cfg = getFactionConfig('tau');
  store().setRoster(getReadyRoster(cfg, '1000'));
  store().launchCoachMatch();
  const steps: ViewStep[] = [];
  const move = (from: ViewSpot) => steps.push({ battleId: store().battle!.id, top: store().battleUndoStack[0], from });
  const plan = (s: ViewStep[], now: ViewSpot) => planGuidedUndo(store().battle!, store().battleUndoStack, s, now);

  // 部署 → 指揮：對戰沒有改動，也退得回部署
  move(at(true, false, 0));
  assert.deepEqual(plan(steps, at(false, false, 0)).to, at(true, false, 0));

  while (store().battle!.phase !== 'fight') store().advancePhase();
  // 剛進近戰：這時按復原是退回衝鋒，不是退回部署
  assert.equal(plan(steps, at(false, false, 0)).to, null);
  move(at(false, false, 0));
  move(at(false, false, 1));
  move(at(false, false, 2));
  let p = plan(steps, at(false, true, 0));
  assert.deepEqual(p.to, at(false, false, 2));
  p = plan(p.steps, p.to!);
  assert.deepEqual(p.to, at(false, false, 1));
  p = plan(p.steps, p.to!);
  assert.deepEqual(p.to, at(false, false, 0));
  assert.equal(plan(p.steps, p.to!).to, null);
});

test('復原：在小步驟之間改過血量，要照做的順序退回來', () => {
  while (store().battle!.phase !== 'fight') store().advancePhase();
  const id = store().battle!.id;
  const top = () => store().battleUndoStack[0];
  const steps: ViewStep[] = [{ battleId: id, top: top(), from: at(false, false, 0) }];
  store().updateBattleWithUndo((b) => ({ ...b, cp: b.cp + 1 }));
  steps.push({ battleId: id, top: top(), from: at(false, false, 1) });
  const now = () => [store().battle!, store().battleUndoStack] as const;
  let p = planGuidedUndo(...now(), steps, at(false, false, 2));
  assert.deepEqual(p.to, at(false, false, 1));
  p = planGuidedUndo(...now(), p.steps, p.to!);
  assert.equal(p.to, null, '接著該退的是那次加分');
  store().undoBattleStep();
  p = planGuidedUndo(...now(), p.steps, at(false, false, 1));
  assert.deepEqual(p.to, at(false, false, 0));

  // 重新整理後沒有畫面紀錄，也不會從計分頁跳回衝鋒
  assert.deepEqual(planGuidedUndo(...now(), [], at(false, true, 0)).to, at(false, false, 2));
  assert.equal(planGuidedUndo(...now(), [], at(false, false, 0)).to, null);
  // 別場對戰留下的紀錄不算
  const other: ActiveBattleState = { ...store().battle!, id: 'other', phase: 'command' };
  assert.equal(planGuidedUndo(other, [], [{ battleId: id, top: undefined, from: at(true, false, 0) }], at(false, false, 0)).to, null);
});

test('深打：分遣隊規則給的也算，沒選那個分遣隊就沒有', () => {
  const cases: [string, string, string[], string][] = [
    ['tyranids', 'tyr-ambush-predators', ['tyr-lictor', 'tyr-neurolictor', 'tyr-deathleaper'], 'tyr-termagants'],
    ['leagues-of-votann', 'lov-delve-assault-shift', ['lov-cthonian-beserks'], 'lov-hearthkyn-warriors'],
    ['necrons', 'nec-skyshroud-spearhead', ['nec-tomb-blades'], 'nec-necron-warriors'],
  ];
  for (const [factionId, detId, granted, plain] of cases) {
    const cfg = getFactionConfig(factionId);
    const sheets = new Map(cfg.baseline.units.map((u) => [u.id, u]));
    const units = [...granted, plain].map((id) => {
      assert.ok(sheets.has(id), id);
      return { ...createDefaultRosterUnit(sheets.get(id)!), instanceId: id };
    });
    const check = (detIds: string[], id: string) => {
      const roster = { ...createEmptyRoster(cfg), units, selectedDetachmentIds: detIds };
      const live = createBattleFromRoster(roster, cfg.baseline).liveUnits;
      return evaluateDeepStrikeEligibility(live.find((u) => u.unitId === id)!, live, sheets, cfg.baseline, roster).eligible;
    };
    for (const id of granted) {
      assert.equal(check([detId], id), true, `${id} 選了 ${detId}`);
      assert.equal(check([], id), false, `${id} 沒選`);
    }
    assert.equal(check([detId], plain), false, plain);
  }
});

test('深打：規則寫著「單位獲得深打」的分遣隊都有登記', async () => {
  const { FACTION_CATALOG } = await import('../src/core/faction-catalog.ts');
  for (const f of FACTION_CATALOG) {
    for (const d of getFactionConfig(f.id).baseline.detachments) {
      if (/\bgain\b[^.;]*deep strike/i.test(d.ruleText)) assert.ok(d.grantsDeepStrikeToUnitIds?.length, `${f.id} ${d.id}`);
    }
  }
});

test('移除一隊後救得回來：位置、設定、戰帥和帶隊都還原', () => {
  const cfg = getFactionConfig('tau');
  store().setActiveFactionId('tau');
  store().setRoster(getReadyRoster(cfg, '1000'));
  const linkable = store().roster.units.find((u) => getLeadOptions(store().roster, cfg.baseline, u.instanceId).some((o) => o.canAttach))!;
  const led = getLeadOptions(store().roster, cfg.baseline, linkable.instanceId).find((o) => o.canAttach)!.instanceId;
  store().setUnitAttachment(linkable.instanceId, led);
  store().setWarlord(linkable.instanceId);
  const before = structuredClone(store().roster);

  // 連續移除角色和他帶的那一隊，再依序救回
  store().removeUnitFromRoster(linkable.instanceId, true);
  assert.equal(store().toast?.action, 'restore-unit');
  store().removeUnitFromRoster(led, true);
  assert.equal(store().roster.units.length, before.units.length - 2);
  store().restoreRemovedUnit();
  assert.equal(store().toast, null);
  store().restoreRemovedUnit();
  assert.deepEqual(store().roster.units, before.units);
  assert.deepEqual(store().roster.leaderAttachments, before.leaderAttachments);

  // 移除被帶的那一隊，帶隊的角色也接得回去
  store().removeUnitFromRoster(led, true);
  store().restoreRemovedUnit();
  assert.deepEqual(store().roster.leaderAttachments, before.leaderAttachments);

  // 移除後指定了別的戰帥，救回來不會變成兩個
  store().removeUnitFromRoster(linkable.instanceId, true);
  store().setWarlord(store().roster.units[0].instanceId);
  store().restoreRemovedUnit();
  assert.equal(store().roster.units.filter((u) => u.isWarlord).length, 1);
});

test('移除：沒改過的單位取消勾選不跳提示；換掉整份軍表後不會救錯', () => {
  const cfg = getFactionConfig('tau');
  store().clearRoster();
  store().dismissToast();
  const plain = cfg.baseline.units.find((u) => u.id === 'tau-kroot-carnivores')!;
  store().addUnitToRoster(plain);
  store().removeUnitFromRoster(store().roster.units[0].instanceId);
  assert.equal(store().toast, null);
  assert.equal(store().removedUnits.length, 1);
  store().setRoster(getReadyRoster(cfg, '1000'));
  assert.equal(store().removedUnits.length, 0);
});

test('廢墟那題：不靠「開過槍」也成立，題目和答案都不提它', () => {
  for (const id of ['inside', 'one-out']) {
    const l = LESSONS.find((x) => x.id === id)!;
    assert.equal(judgeSight(l.scene!, l.shooter!, l.target!, {}), l.answer);
    assert.equal(l.sight, undefined);
    assert.doesNotMatch([...(l.factsZh ?? []), l.whyZh].join(), /開過槍|開槍/);
  }
});

test('規則練習的進度：照順序往前，跳著做不會略過；壞掉的存檔當作沒做過', () => {
  let p = answerLesson({}, 'sight', 0, 'open', true);
  p = answerLesson(p, 'sight', 3, 'inside', false);
  assert.deepEqual(p.sight, { at: 1, right: ['open'] });
  p = answerLesson(p, 'sight', 1, 'blocked', true);
  p = answerLesson(p, 'sight', 0, 'open', false);
  assert.deepEqual(p.sight, { at: 2, right: ['blocked'] });
  assert.deepEqual(decodeLessonProgress(JSON.stringify(p)), p);
  for (const bad of [null, '', '{', '[]', '{"sight":{"at":-1}}', '{"sight":null}', '"x"']) assert.deepEqual(decodeLessonProgress(bad), {});
});
