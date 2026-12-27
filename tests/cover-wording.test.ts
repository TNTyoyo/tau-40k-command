import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p: string) => fs.readFileSync(p, 'utf8');

test('掩體詞條第一句用擲骰數字講，不對新手提舊版規則', () => {
  const cover = (JSON.parse(read('src/data/glossary.json')) as { id: string; plainZh: string; tableExampleZh: string }[]).find((e) => e.id === 'cover')!;
  assert.match(cover.plainZh, /敵人本來擲 4 以上就打中你，現在要 5 以上/);
  assert.doesNotMatch(cover.plainZh, /不是加護甲了/);
  // 例子和白話句要用同一個視角：躲的是自己，擲骰的是敵人
  assert.match(cover.tableExampleZh, /打這隊的敵人/);
  assert.doesNotMatch(cover.tableExampleZh, /你的 BS/);
});

test('擲骰卡預先勾掩體時，不用展開就看得到提示和取消條件', () => {
  const src = read('src/components/BattleHUD/DiceStepCoachSheet.tsx');
  const hint = src.indexOf('data-testid="dice-cover-preset"');
  assert.ok(hint > 0 && hint < src.indexOf('data-testid="dice-cover-why"'), '提示要放在收合區外面');
  assert.match(src, /hasCover && .*!coverByTarget\.current\.has/);
});

test('無視掩體時不顯示預先勾選的提示', () => {
  const src = read('src/components/BattleHUD/DiceStepCoachSheet.tsx');
  // 無視掩體的武器或標記光之下，不再提示「已先幫你勾」
  assert.match(src, /!hasWeaponKeyword\('IGNORES COVER'\) && !observerHasMarkerlight/);
});
