import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/core/faction-registry.ts';
import {
  getGlossaryEntriesForFaction,
  getGlossaryTipForFaction,
} from '../src/core/glossary-dict.ts';

const CHAPTERS = [
  'black-templars',
  'blood-angels',
  'dark-angels',
  'deathwatch',
  'space-wolves',
  'ultramarines',
];

const tips = (factionId: string) =>
  getGlossaryEntriesForFaction(factionId)
    .map((entry) => getGlossaryTipForFaction(entry, factionId) ?? '')
    .join('\n');

test('子戰團的詞典不顯示暗鴉守衛專屬分遣隊的提示', () => {
  for (const chapter of CHAPTERS) assert.doesNotMatch(tips(chapter), /暗鴉守衛|影標之爪/, chapter);
});

test('子戰團的詞典不推薦自己不能編入的單位', () => {
  assert.doesNotMatch(tips('black-templars'), /智庫館長/);
  assert.doesNotMatch(tips('deathwatch'), /偵察兵/);
  assert.doesNotMatch(tips('space-wolves'), /藥劑師/);
});

test('母陣營星際戰士保留原本的提示', () => {
  const parent = tips('space-marines');
  for (const word of ['影標之爪', '智庫館長', '偵察兵', '藥劑師']) assert.match(parent, new RegExp(word));
});

test('可以編入智庫的子戰團仍看得到智庫提示', () => {
  assert.match(tips('blood-angels'), /智庫館長/);
});

test('黑色聖殿的詞典不列智庫靈能詞條，其他星際戰士照舊', () => {
  const ids = (factionId: string) => getGlossaryEntriesForFaction(factionId).map((e) => e.id);
  assert.ok(!ids('black-templars').includes('sm-librarius'));
  for (const factionId of ['space-marines', 'blood-angels'])
    assert.ok(ids(factionId).includes('sm-librarius'), factionId);
});
