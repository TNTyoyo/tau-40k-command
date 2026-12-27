import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { describeStyle, isQuizDone, rankFactions, type QuizAnswers } from '../src/core/faction-quiz.ts';
import { FACTION_QUIZ_PROFILES, QUIZ_QUESTIONS } from '../src/data/faction-quiz.ts';

const everyAnswer = (): QuizAnswers[] =>
  QUIZ_QUESTIONS.reduce<QuizAnswers[]>((all, q) => all.flatMap((a) => q.options.map((o) => ({ ...a, [q.id]: o.id }))), [{}]);

test('陣營小測驗：題目不多，29 個陣營都有介紹，選項沒寫錯', () => {
  assert.ok(QUIZ_QUESTIONS.length <= 6);
  assert.deepEqual(Object.keys(FACTION_QUIZ_PROFILES).sort(), FACTION_CATALOG.map((f) => f.id).sort());
  for (const [id, p] of Object.entries(FACTION_QUIZ_PROFILES)) {
    assert.ok(p.introZh.length > 10, id);
    for (const q of QUIZ_QUESTIONS) {
      for (const [option, level] of Object.entries(p.fit[q.id])) {
        assert.ok(q.options.some((o) => o.id === option), `${id} ${q.id}/${option}`);
        assert.ok(level >= 1 && level <= 3, `${id} ${q.id}/${option}`);
      }
    }
  }
});

test('陣營小測驗：所有答案組合都有 3 個不重複的結果和理由，每個陣營都有機會是第一名', () => {
  const winners = new Set<string>();
  for (const answers of everyAnswer()) {
    assert.equal(isQuizDone(answers), true);
    const top = rankFactions(answers);
    assert.equal(new Set(top.map((m) => m.faction.id)).size, 3);
    assert.ok(top.filter((m) => m.faction.group === 'space-marines').length <= 1);
    assert.ok(top[0].reasonsZh.length >= 2, JSON.stringify(answers));
    assert.match(describeStyle(answers).titleZh, /的.+型$/);
    winners.add(top[0].faction.id);
  }
  assert.equal(winners.size, FACTION_CATALOG.length);
});

test('陣營小測驗：明顯的喜好會得到對的陣營', () => {
  const best = (side: string, fight: string, army: string, look: string, setback: string, color: string) =>
    rankFactions({ side, fight, army, look, setback, color })[0].faction.id;
  assert.equal(best('alien', 'shoot', 'giant', 'tech', 'plan', 'cool'), 'tau');
  assert.equal(best('alien', 'charge', 'horde', 'monster', 'laugh', 'green'), 'orks');
  assert.equal(best('villain', 'hold', 'mix', 'monster', 'stubborn', 'green'), 'death-guard');
  assert.equal(best('hero', 'charge', 'giant', 'knight', 'stubborn', 'cool'), 'imperial-knights');
});

test('陣營小測驗：沒答完不算完成', () => {
  assert.equal(isQuizDone({}), false);
  assert.equal(isQuizDone({ side: 'hero' }), false);
});
