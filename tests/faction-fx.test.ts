import assert from 'node:assert/strict';
import test from 'node:test';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import {
  clampFxDuration,
  FX_DEFAULT_DURATION_MS,
  FX_MAX_DURATION_MS,
  FX_MIN_DURATION_MS,
  getFactionFxPalette,
  type FxPrimitive,
} from '../src/core/faction-fx.ts';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

const ALL_PRIMITIVES: FxPrimitive[] = [
  'impact-shake',
  'warp-ripple',
  'target-lock',
  'gauss-scan',
  'tactical-sweep',
  'gold-flare',
  'plague-aura',
  'electric-surge',
];

test('Faction Ritual FX: all 29 catalog factions have valid hex primary & secondary palettes', () => {
  assert.equal(FACTION_CATALOG.length, 29);
  for (const entry of FACTION_CATALOG) {
    const pal = getFactionFxPalette(entry.id);
    assert.match(pal.primary, HEX_COLOR_RE, `${entry.id} primary hex invalid: ${pal.primary}`);
    assert.match(pal.secondary, HEX_COLOR_RE, `${entry.id} secondary hex invalid: ${pal.secondary}`);
  }
});

test('Faction Ritual FX: all 8 primitives have default durations within [700, 1400] ms', () => {
  for (const prim of ALL_PRIMITIVES) {
    const d = FX_DEFAULT_DURATION_MS[prim];
    assert.ok(
      d >= FX_MIN_DURATION_MS && d <= FX_MAX_DURATION_MS,
      `${prim} duration ${d}ms out of [${FX_MIN_DURATION_MS}, ${FX_MAX_DURATION_MS}]`
    );
  }
  assert.equal(clampFxDuration(200), FX_MIN_DURATION_MS);
  assert.equal(clampFxDuration(2500), FX_MAX_DURATION_MS);
  assert.equal(clampFxDuration(950), 950);
});
