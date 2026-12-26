import test from 'node:test';
import assert from 'node:assert/strict';
import pkg from '../package.json' with { type: 'json' };
import { CHANGELOG, getReleasedChangelog } from '../src/data/changelog.ts';

test('更新紀錄：最新的已上線版本就是網站版本，還沒上線的不顯示', () => {
  const released = getReleasedChangelog();
  assert.equal(released[0].version, pkg.version, '發布時要同時改 package.json 和 src/data/changelog.ts 的日期');
  assert.ok(released.every((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date ?? '') && e.highlights.length > 0));
});

test('更新紀錄：版本由新到舊，最多一個待上線的版本放在最上面', () => {
  const num = (v: string) => v.split('.').map(Number).reduce((n, x) => n * 1000 + x, 0);
  CHANGELOG.slice(1).forEach((e, i) => assert.ok(num(CHANGELOG[i].version) > num(e.version)));
  assert.ok(CHANGELOG.slice(1).every((e) => e.date !== null));
});
