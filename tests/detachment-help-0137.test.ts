import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { GLOSSARY_ENTRIES } from '../src/core/glossary-dict.ts';
import { getDetachmentFocusZh, getDetachmentPlainImpact } from '../src/core/plain-fix-helper.ts';

const detachmentsOf = (id: string) => getFactionConfig(id).baseline.detachments;

test('同一個陣營裡，沒有兩個分遣隊寫一樣的幫助', () => {
  for (const { id } of FACTION_CATALOG) {
    const seen = new Map<string, string>();
    for (const det of detachmentsOf(id)) {
      const help = getDetachmentFocusZh(det);
      assert.ok(det.helpZh, `${id} ${det.id} 沒有白話說明`);
      assert.ok(!seen.has(help), `${id}：${det.id} 和 ${seen.get(help)} 都寫「${help}」`);
      seen.set(help, det.id);
    }
  }
});

test('分遣隊的幫助是短句，不夾內行話', () => {
  const jargon = /DP|UNIQUE|互斥|[+＋-]\s?\d|\b(AP|OC|BS|WS|CP|BTP|YP|FNP|S|T|A)\b|[[\]]|\d\+|致命命中|連擊|致傷|黏點|TODO/;
  for (const { id } of FACTION_CATALOG) {
    for (const det of detachmentsOf(id)) {
      const help = det.helpZh ?? '';
      assert.doesNotMatch(help, jargon, `${id} ${det.id}：${help}`);
      assert.ok([...help].length <= 36, `${id} ${det.id} 太長：${help}`);
    }
  }
});

test('規則還沒查到官方原文的分遣隊，白話說明也寫明待官方確認', () => {
  for (const { id } of FACTION_CATALOG) {
    for (const det of detachmentsOf(id)) {
      if (/TODO|待官方確認/.test(det.ruleTextZh ?? '')) assert.match(getDetachmentFocusZh(det), /（待官方確認）$/, det.id);
    }
  }
});

test('選好的分遣隊只多說兵力態勢，不再把規則原文塞進卡片', () => {
  const det = detachmentsOf('ultramarines').find((d) => d.id === 'sm-terminator-storm-force')!;
  assert.match(getDetachmentPlainImpact(det), /^選了它，兵力態勢可以選「.+」/);
  assert.doesNotMatch(getDetachmentPlainImpact(det), /TERMINATOR|\+1/);
});

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : /\.(tsx?|json)$/.test(name) ? [path] : [];
  });

test('近戰三步驟全站同一套用詞：集結 → 交替作戰 → 重整', () => {
  const guided = readFileSync('src/components/BattleHUD/GuidedBattleView.tsx', 'utf8');
  for (const word of ['全體集結 (Pile In)', '交替作戰 (Fight)', '全體重整 (Consolidate)']) assert.ok(guided.includes(word), word);
  for (const path of sources('src')) {
    // 更新紀錄是當時寫的；詞典留著舊詞，讓人搜得到
    if (/changelog\.ts|glossary\.json/.test(path)) continue;
    const text = readFileSync(path, 'utf8');
    assert.doesNotMatch(text, /聚攏|交替搏鬥|搏鬥完成|搏鬥步驟|(擁擠|貼近|跟進)[^，。]{0,12}(鞏固|重整)|鞏固移動|近戰鞏固/, path);
  }
});

test('新舊用詞都查得到同一個詞條', () => {
  for (const [id, words] of [
    ['basic-pile-in', ['集結', '全體集結', '聚攏', 'Pile In']],
    ['basic-fight', ['交替作戰', '搏鬥']],
    ['basic-consolidate', ['重整', '全體重整', '鞏固']],
  ] as const) {
    for (const word of words) assert.ok(GLOSSARY_ENTRIES.find((e) => e.id === id)?.terms.includes(word), word);
  }
});
