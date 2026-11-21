import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conferenceZone, doiUrl, isBlank, normKeyword, plausibleShare, quantiles, toInstant, wallClock, type Content } from './feed.ts';

const c = (addons: unknown) => ({ id: 1, typeId: 1, title: 't', addons } as Content);

test('doiUrl reads addons.doi.url and rejects non-DOI or hostile URLs', () => {
  assert.equal(doiUrl(c({ doi: { url: 'https://doi.org/10.1145/3772363.3778795' } })), 'https://doi.org/10.1145/3772363.3778795');
  assert.equal(doiUrl(c({ doi: { url: 'javascript:alert(1)' } })), null);
  assert.equal(doiUrl(c({ doi: { url: 'https://evil.example/10.1145/x' } })), null);
  assert.equal(doiUrl(c(null)), null);
  assert.equal(doiUrl(c({ doi: { url: null } })), null);
});

test('normKeyword trims, lower-cases, collapses whitespace, NFC-normalises; null for junk', () => {
  assert.equal(normKeyword('  Accessibility\n Research '), 'accessibility research');
  assert.equal(normKeyword('Café'), normKeyword('Café'));
  assert.equal(normKeyword('   '), null);
  assert.equal(normKeyword(null), null);
  assert.equal(normKeyword(42), null);
});

test('wallClock reads floating epoch as UTC; toInstant subtracts the offset', () => {
  const ms = Date.UTC(2025, 3, 28, 8, 45); // chi2025 opening plenary as stored in the feed
  assert.deepEqual(wallClock(ms), { date: '2025-04-28', time: '08:45' });
  assert.equal(new Date(toInstant(ms, { timeZoneOffset: 540 })).toISOString(), '2025-04-27T23:45:00.000Z');
  assert.equal(toInstant(ms, { timeZoneOffset: null }), ms);
  assert.equal(wallClock(Date.UTC(2025, 3, 29, 23, 30)).date, '2025-04-29'); // late slot stays on its own day
});

test('plausibleShare separates the floating reading from the IANA reading (chi2025 shape)', () => {
  const slots = [9, 11, 14, 16].map((h) => ({ type: 'SESSION', startDate: Date.UTC(2025, 3, 28, h) }));
  slots.push({ type: 'BREAK', startDate: Date.UTC(2025, 3, 28, 3) });
  assert.equal(plausibleShare(slots, 'UTC'), 1);
  assert.equal(plausibleShare(slots, 'Asia/Tokyo'), 0.5);
  assert.ok(Number.isNaN(plausibleShare([], 'UTC')));
});

test('conferenceZone falls back to a fixed offset when the IANA name is missing or invalid', () => {
  const base = { id: 1, name: 'x', year: 2027, startDate: 0, endDate: 0 };
  assert.equal(conferenceZone({ ...base, timeZoneName: 'Europe/Brussels' }), 'Europe/Brussels');
  assert.equal(conferenceZone({ ...base, timeZoneName: 'Not/AZone', timeZoneOffset: -240 }), 'Etc/GMT+4');
  assert.equal(conferenceZone({ ...base, timeZoneName: null, timeZoneOffset: null }), 'UTC');
});

test('isBlank and quantiles handle empties', () => {
  for (const v of [null, undefined, '', '  ', []]) assert.ok(isBlank(v));
  for (const v of [0, false, 'x', [1]]) assert.ok(!isBlank(v));
  assert.deepEqual({ ...quantiles([5, 1, 3]) }, { n: 3, min: 1, p25: 3, median: 3, p75: 5, max: 5, mean: 3 });
  assert.ok(Number.isNaN(quantiles([]).median));
});
