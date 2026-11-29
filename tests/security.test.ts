import assert from 'node:assert/strict';
import test from 'node:test';
import { zipSync, strToU8 } from 'fflate';
import { getFactionById } from '../src/core/faction-registry.ts';
import {
  buildPrintableUnitCardsHtml,
  decodeRosterShareCode,
  importRoszRoster,
} from '../src/core/rosz-parser.ts';
import {
  escapeHtml,
  MAX_ROSZ_FILE_BYTES,
  MAX_SHARE_CODE_CHARS,
  sanitizeExternalUrl,
} from '../src/core/security.ts';
import referenceSourcesRaw from '../src/data/reference-sources.json' with { type: 'json' };
import type { ArmyRoster } from '../src/types/schema.ts';

const tau = getFactionById('tau');

test('Security #1: buildPrintableUnitCardsHtml neutralizes DOM XSS payloads and enforces script-src none CSP', () => {
  const maliciousRoster: ArmyRoster = {
    id: 'xss-test',
    name: '</title><script>alert("xss")</script><img src=x onerror=alert(1)>',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-montka'],
    units: [
      {
        instanceId: 'u1',
        unitId: 'tau-coldstar',
        modelCount: 1,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: ['shield'],
      },
    ],
    updatedAt: '',
  };

  const html = buildPrintableUnitCardsHtml(maliciousRoster, tau, 'a4');
  // Must include strict script-blocking CSP and no-referrer
  assert.equal(html.includes("script-src 'none'"), true);
  assert.equal(html.includes('name="referrer" content="no-referrer"'), true);
  // Must NOT contain raw injected script tag or inline onclick handler
  assert.equal(html.includes('<script>alert'), false);
  assert.equal(html.includes('<img src=x'), false);
  assert.equal(html.includes('onclick='), false);
  // Escaped title must be present
  assert.equal(html.includes(escapeHtml(maliciousRoster.name)), true);
});

test('Security #2: decodeRosterShareCode blocks prototype pollution, oversized payloads, and invalid unit fields', () => {
  // 1. Prototype pollution attempt
  const pollutedJson =
    '{"name":"Polluted","battleSize":"hacked","__proto__":{"polluted":true},"constructor":{"prototype":{"pwned":1}},"units":[{"unitId":"tau-coldstar","modelCount":999999,"selectedDrones":["shield","evil_drone"],"unitWideChoices":{"__proto__":"bad","opt":"val"}}]}';
  const b64 = Buffer.from(pollutedJson, 'utf8').toString('base64');
  const roster = decodeRosterShareCode(`TAU11E:${b64}`);

  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(({} as Record<string, unknown>).pwned, undefined);
  assert.equal(roster.battleSize, 'strike-force'); // normalized to safe enum
  assert.equal(roster.units[0].modelCount, 50); // clamped to MAX_MODEL_COUNT
  assert.deepEqual(roster.units[0].selectedDrones, ['shield']); // evil_drone stripped
  assert.equal(Object.prototype.hasOwnProperty.call(roster.units[0].unitWideChoices, '__proto__'), false);

  // 2. Oversized share code rejected
  const huge = 'TAU11E:' + 'A'.repeat(MAX_SHARE_CODE_CHARS + 10);
  assert.throws(() => decodeRosterShareCode(huge), /安全長度上限/);
});

test('Security #3: importRoszRoster blocks oversized uploads and ZIP bombs before decompression', () => {
  // 1. Compressed file > 5 MB rejected immediately
  const bigBuf = new ArrayBuffer(MAX_ROSZ_FILE_BYTES + 1024);
  assert.throws(() => importRoszRoster('huge.rosz', bigBuf, tau), /檔案過大/);

  // 2. ZIP bomb: tiny compressed payload (~12 KB) that expands to 12 MB of zeros/spaces
  const bombXml = '<roster name="Bomb">' + ' '.repeat(12 * 1024 * 1024) + '</roster>';
  const zipped = zipSync({ 'bomb.ros': strToU8(bombXml) }, { level: 9 });
  assert.equal(zipped.byteLength < MAX_ROSZ_FILE_BYTES, true); // tiny compressed size!
  const ab = zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength);
  assert.throws(() => importRoszRoster('bomb.rosz', ab, tau), /ZIP 炸彈|10 MB/);
});

test('Security #4: sanitizeExternalUrl allows strictly HTTPS and validates all 7 user-approved reference websites', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeExternalUrl('http://example.com/insecure'), null);
  assert.equal(sanitizeExternalUrl('vbscript:msgbox(1)'), null);
  assert.equal(sanitizeExternalUrl(''), null);

  assert.equal(referenceSourcesRaw.length, 7);
  const expectedDomains = [
    'minicompare.info',
    'wahapedia.ru',
    '40k.aiinpocket.com',
    '40kstats.tabletopbattles.com',
    'www.tabletopbattles.com',
    'www.warhammer-community.com',
    'buildinstructions.com',
  ];
  const actualHosts = referenceSourcesRaw.map((s) => {
    const safe = sanitizeExternalUrl(s.url);
    assert.ok(safe, `Invalid reference URL: ${s.url}`);
    return new URL(safe).host;
  });
  for (const host of expectedDomains) {
    assert.equal(actualHosts.includes(host), true, `Missing reference domain: ${host}`);
  }
});
