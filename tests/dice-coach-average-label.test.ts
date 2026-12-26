import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const src = fs.readFileSync(path.resolve('src/components/BattleHUD/DiceStepCoachSheet.tsx'), 'utf8');

test('擲骰卡：沒改預填顆數時，大按鈕講明是照平均算', () => {
  assert.match(src, /isEstimate \? `照平均 \$\{c\.value\} 顆算，下一步`/);
  assert.match(src, /`\$\{verb\} \$\{c\?\.value\} 顆，下一步`/);
  for (const verb of ['命中', '致傷', '沒擋下']) assert.ok(src.includes(`stepLabel('${verb}')`), verb);
  // 平均四捨五入成 0 顆時不能一按就結束：要先填，或按「一顆都沒命中」
  assert.match(src, /zeroGuess = nothingLeft && isEstimate/);
  assert.match(src, /disabled=\{!unitDone && \(mustEnterDamage \|\| needsTarget \|\| zeroGuess\)\}/);
  assert.match(src, /data-testid="dice-confirm-zero"\s*onClick=\{\(\) => c\.set\(0\)\}/);
  assert.doesNotMatch(src, /照平均 0 顆算/);
  assert.match(src, /\$\{actualFailedSaves === null \? '照平均' : ''\}扣 \$\{damagePreview\.woundsLost\} 血，完成/);
  // 洪流 + 固定攻擊數：全部命中，不是平均值
  assert.match(src, /isEstimate = rollCounters\[stepIdx\]\?\.actual === null && !exactHits/);
  assert.match(src, /暫定平均值，和你擲的不同就按 −＋/);
});
