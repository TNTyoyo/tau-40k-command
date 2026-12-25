import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';

const base = fs.readFileSync('src/index.css', 'utf8');
const themes = fs.readFileSync('src/styles/faction-themes.css', 'utf8');
const grim = fs.readFileSync('src/styles/grimdark.css', 'utf8');

type Rgb = [number, number, number];
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const mix = (top: Rgb, under: Rgb, a: number): Rgb => top.map((v, i) => v * a + under[i] * (1 - a)) as Rgb;
const lum = (c: Rgb) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const block = (css: string, selector: string) => {
  const start = css.indexOf(selector);
  assert.ok(start >= 0, `找不到 ${selector}`);
  return css.slice(start, css.indexOf('}', start));
};
const read = (body: string, name: string) => {
  const m = body.match(new RegExp(`--${name}: ([^;]+);`));
  assert.ok(m, `缺少 --${name}`);
  return m[1];
};

test('美術：29 個陣營在亮暗兩種主題下，文字和主按鈕都看得清楚（對比至少 4.5）', () => {
  assert.equal(FACTION_CATALOG.length, 29);
  const failures: string[] = [];
  for (const theme of ['dark', 'parchment']) {
    const root = block(base, `html[data-theme="${theme}"] {`);
    const surfaces = ['bg-page', 'bg-surface', 'bg-surface-2', 'bg-inset'].map((n) => [n, hex(read(root, n))] as const);
    const check = (label: string, fg: Rgb, bg: Rgb) => {
      const ratio = contrast(fg, bg);
      if (ratio < 4.5) failures.push(`${theme} ${label} ${ratio.toFixed(2)}`);
    };
    for (const [n, bg] of surfaces) {
      for (const text of ['text-main', 'text-muted']) check(`${text}／${n}`, hex(read(root, text)), bg);
    }
    // 狀態標籤（例如組軍頁的「剩 N 分」）：同色淡底上的字
    for (const kind of ['ok', 'warn', 'info']) {
      const tint = read(root, `status-${kind}-bg`).match(/[\d.]+/g)!.map(Number);
      const surface = hex(read(root, 'bg-surface'));
      check(`status-${kind}`, hex(read(root, `status-${kind}-text`)), mix(tint.slice(0, 3) as Rgb, surface, tint[3]));
    }
    for (const { id } of FACTION_CATALOG) {
      const body = block(themes, `html[data-theme="${theme}"][data-faction="${id}"] {`);
      const text = hex(read(body, 'faction-text'));
      const soft = read(body, 'faction-soft').match(/[\d.]+/g)!.map(Number);
      for (const [n, bg] of surfaces) {
        check(`${id} 陣營字／${n}`, text, bg);
        if (n !== 'bg-surface-2') check(`${id} 陣營字／淡底＋${n}`, text, mix(soft.slice(0, 3) as Rgb, bg, soft[3]));
      }
      const primary = hex(read(body, 'faction-primary'));
      const lit = read(body, 'faction-lit').startsWith('color-mix') ? mix(primary, [0, 0, 0], 0.84) : primary;
      check(`${id} 主按鈕`, hex(read(body, 'faction-on-primary')), lit);
    }
  }
  assert.deepEqual(failures, []);
});

test('美術：特效不擋點擊，也能用特效開關和系統的減少動態效果關掉', () => {
  for (const cls of ['.gd-turn-flare {', '.gd-hit {', '.gd-embers {', '.gd-rays {', '.gd-vista {']) {
    assert.match(block(grim, `\n${cls}`), /pointer-events: none/, cls);
  }
  assert.match(grim, /html\[data-fx="off"\] \.gd-fx \{ display: none; \}/);
  assert.match(grim.slice(grim.indexOf('prefers-reduced-motion')), /\.gd-fx,[\s\S]*display: none/);
});

test('美術：不向外部網站載入字型', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  assert.doesNotMatch(html + base, /fonts\.(googleapis|gstatic)\.com|@import url/);
});
