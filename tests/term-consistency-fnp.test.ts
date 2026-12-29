import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]
  );

/** 中文字串裡同一個規則只叫「不知痛」；詞典的搜尋別名和英文欄位不算。 */
test('中文說明一律寫「不知痛」，不混用「無懼傷痛」或 FNP', () => {
  const bad: string[] = [];
  const walk = (value: unknown, key: string, file: string) => {
    if (typeof value === 'string') {
      if (!key.endsWith('En') && key !== 'terms' && /[\u4e00-\u9fff]/.test(value) && /無懼傷痛|FNP/.test(value)) {
        bad.push(`${file} ${key}: ${value.slice(0, 40)}`);
      }
      return;
    }
    if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) walk(v, Array.isArray(value) ? key : k, file);
    }
  };
  for (const f of files('src').filter((f) => f.endsWith('.json'))) walk(JSON.parse(fs.readFileSync(f, 'utf8')), '', f);
  assert.deepEqual(bad, []);
});

test('詞典用「不知痛」和舊寫法都查得到', () => {
  const glossary = JSON.parse(fs.readFileSync('src/data/glossary.json', 'utf8'));
  const list = Array.isArray(glossary) ? glossary : (glossary.terms ?? Object.values(glossary));
  const entry = (list as { id?: string; terms?: string[] }[]).find((e) => e.id === 'feel-no-pain');
  assert.deepEqual(entry?.terms?.slice(0, 2), ['不知痛', 'Feel No Pain']);
  assert.ok(entry?.terms?.includes('無懼傷痛') && entry.terms.includes('FNP'));
});

test('開戰前按「幫我們擲骰」後會捲到結果', () => {
  const src = fs.readFileSync('src/components/SetupWizard/SetupWizardPage.tsx', 'utf8');
  assert.match(src, /quick-roll-result"\]'\)\]\s*\.pop\(\)\s*\?\.scrollIntoView/);
  assert.match(src, /scroll-mb-40/);
});
