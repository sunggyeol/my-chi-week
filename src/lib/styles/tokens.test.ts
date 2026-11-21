// Contrast check for token pairs (stands in for axe's colour rule until the browser audit runs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARD, GOLD, OTHER, TOP_COLOURS } from '../recap.ts';

const css = readFileSync('src/lib/styles/tokens.css', 'utf8');
function palette(block: string) {
  return Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}
const light = palette(css);

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('text tokens pass AA on every surface', () => {
  for (const s of ['surface-0', 'surface-1', 'surface-2']) {
    for (const [ink, min] of [['ink-1', 4.5], ['ink-2', 4.5], ['ink-3', 3]] as const) {
      // ink-3 is captions/placeholders: large-or-incidental text; held to 3:1 and never used for essential body text.
      const c = contrast(light[ink], light[s]);
      assert.ok(c >= min, `${ink} on ${s}: ${c.toFixed(2)} < ${min}`);
    }
  }
});
test('focus ring and primary button pass', () => {
  // No text sits directly on a topic fill: light topic-1 fails 4.5:1 with both white and ink,
  // so cell labels sit on a surface-1 plate (ink-1 on surface-1, checked above). See DESIGN.md.
  for (const s of ['surface-0', 'surface-1']) assert.ok(contrast(light.focus, light[s]) >= 3, `focus on ${s}`);
  assert.ok(contrast(light['surface-1'], light['ink-1']) >= 4.5, 'primary button label');
});

test('navy shell: white and secondary text, gold focus ring', () => {
  assert.ok(contrast(light['on-brand'], light['brand-ink']) >= 4.5);
  assert.ok(contrast(light['on-brand-2'], light['brand-ink']) >= 4.5);
  assert.ok(contrast(light['brand-gold'], light['brand-ink']) >= 3);
});

test('light only: no dark palette', () => assert.doesNotMatch(css, /prefers-color-scheme|color-scheme:\s*dark/));

test('recap card palette mirrors the tokens', () => {
  assert.deepEqual([...TOP_COLOURS, OTHER], [light['topic-1'], light['topic-2'], light['topic-3'], light['topic-other']]);
  assert.deepEqual(CARD, { bg: light['surface-1'], fill: light['surface-2'], border: light['border'], ink1: light['ink-1'], ink2: light['ink-2'], ink3: light['ink-3'] });
});

test('brand gold: black text on gold, never gold text', () => {
  assert.equal(GOLD, light['brand-gold']);
  assert.ok(contrast(light['on-gold'], light['brand-gold']) >= 4.5);
  assert.ok(contrast(light['on-gold'], light['brand-gold-strong']) >= 4.5);
  assert.ok(contrast(light['brand-gold'], light['surface-1']) < 3, 'gold must never be text on light surfaces');
});
