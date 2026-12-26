import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p: string) => fs.readFileSync(p, 'utf8');

test('掩體詞條第一句用擲骰數字講，不對新手提舊版規則', () => {
  const cover = (JSON.parse(read('src/data/glossary.json')) as { id: string; plainZh: string }[]).find((e) => e.id === 'cover')!;
  assert.match(cover.plainZh, /原本擲 4 以上打中，現在要 5 以上/);
  assert.doesNotMatch(cover.plainZh, /不是加護甲了/);
});

test('擲骰卡預先勾掩體時，不用展開就看得到提示和取消條件', () => {
  const src = read('src/components/BattleHUD/DiceStepCoachSheet.tsx');
  const hint = src.indexOf('data-testid="dice-cover-preset"');
  assert.ok(hint > 0 && hint < src.indexOf('data-testid="dice-cover-why"'), '提示要放在收合區外面');
  assert.match(src, /hasCover && !coverByTarget\.current\.has/);
});
