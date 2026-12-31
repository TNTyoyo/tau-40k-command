import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sheet = readFileSync(new URL('../src/components/BattleHUD/DiceStepCoachSheet.tsx', import.meta.url), 'utf8');

test('按「不用擲了，標記這隊」會收掉擲骰卡（新人按了以為卡住）', () => {
  const at = sheet.indexOf('data-testid="dice-mark-acted"');
  assert.ok(at > 0);
  const button = sheet.slice(at, sheet.indexOf('</button>', at));
  assert.match(button, /onMarkActed\(selectedLiveUnit\.instanceId, acted\);/);
  assert.match(button, /if \(acted\) onClose\(\);/);
});
