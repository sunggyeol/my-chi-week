import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { buildEdition, categoryOf, cleanText, diffSessions, safeUrl, type SlimSession } from './build.ts';
import { loadEdition, type Feed } from './feed.ts';
import { MODEL, areaScores, areasFromScores, pickArea } from './areas.ts';

const H = (h: number, m = 0, day = 13) => Date.UTC(2026, 3, day, h, m); // floating wall clock

function tinyFeed(): Feed {
  return {
    schemeVersion: 7,
    conference: { id: 1, name: 'CHI Test', year: 2026, startDate: 0, endDate: 0, timeZoneName: 'Europe/Brussels', timeZoneOffset: 120, accessibilityFaqUrl: 'javascript:alert(1)', url: 'https://chi.example/' },
    contentTypes: [{ id: 1, name: 'Paper' }, { id: 2, name: 'Workshop' }, { id: 3, name: 'Event' }, { id: 4, name: 'Break' }],
    timeSlots: [
      { id: 10, type: 'SESSION', startDate: H(9), endDate: H(10, 30) },
      { id: 11, type: 'SESSION', startDate: H(11), endDate: H(12, 30) },
      { id: 12, type: 'SESSION', startDate: H(10, 35), endDate: H(10, 50) },   // 15 min, nested in break: not a block
      { id: 13, type: 'BREAK', startDate: H(10, 30), endDate: H(11) },
      { id: 14, type: 'SESSION', startDate: H(9, 0, 14), endDate: H(10, 30, 14) },
      { id: 15, type: 'SESSION', startDate: null, endDate: null },
    ],
    rooms: [{ id: 100, name: 'Room A', capacity: 120 }, { id: 101, name: 'Closet', capacity: 0 }, { id: 102, name: 'Stadium', capacity: 100000 }],
    floors: [{ id: 1, name: 'P1', roomIds: [100, 101] }],
    sessions: [
      { id: 1, name: 'Blind and Low-Vision Interaction', typeId: 1, timeSlotId: 10, roomId: 100, contentIds: [500, 501, 999] },
      { id: 2, name: 'Craft Futures', typeId: 2, timeSlotId: 10, roomId: 101, contentIds: [], description: 'This workshop is "Open Door"' },
      { id: 3, name: 'Craft Futures', typeId: 2, timeSlotId: 11, roomId: 101, contentIds: [], description: 'This workshop is "Open Door"' },
      { id: 4, name: 'Secret WS', typeId: 2, timeSlotId: 11, roomId: null, contentIds: [], description: 'This workshop is "Invite Only"' },
      { id: 5, name: 'Awards', typeId: 1, timeSlotId: 12, roomId: 102, contentIds: [] },
      { id: 6, name: 'Coffee', typeId: 4, timeSlotId: 13, contentIds: [] },
      { id: 7, name: 'Floating', typeId: 1, timeSlotId: null, roomId: null, contentIds: [] },
    ],
    events: [
      { id: 50, name: 'Job Fair', typeId: 3, roomId: 100, startDate: H(15), endDate: H(17) },
      { id: 51, name: 'Video Presentations', typeId: 3, roomId: 100, startDate: H(11), endDate: H(11), contentIds: [500] },
    ],
    contents: [
      { id: 500, typeId: 1, title: 'Screen reader &amp; tactile maps', abstract: 'Blind users‮ evil', authors: [{ personId: 900 }, { personId: 404 }], addons: { doi: { url: 'https://doi.org/10.1145/1' } }, award: 'BEST_PAPER' },
      { id: 501, typeId: 1, title: null, abstract: null, authors: null, award: 'SOMETHING_ELSE' },
    ],
    people: [{ id: 900, firstName: '山田', middleInitial: '', lastName: 'Ana' }],
  };
}

test('cleanText decodes entities, strips controls/bidi overrides/zero-width, keeps ZWJ emoji and CJK', () => {
  assert.equal(cleanText('A &amp; B &lt;i&gt; &#233; &#x1F600;'), 'A & B <i> é 😀');
  assert.equal(cleanText('x‮y​z﻿\u0007'), 'xyz');
  assert.equal(cleanText('👩‍💻 東京  \t مرحبا'), '👩‍💻 東京 مرحبا');
  assert.equal(cleanText('&#0; &#xD800; &bogus;'), '&bogus;');
  assert.equal(cleanText('   '), null);
  assert.equal(cleanText(42), null);
});

test('categoryOf maps both years\' type names and defaults to other', () => {
  const cases: [string, string][] = [
    ['Paper', 'papers'], ['Remote Paper', 'papers'], ['Journals', 'papers'], ['Alt CHI', 'papers'], ['Case Studies', 'papers'],
    ['Workshop', 'workshops'], ['Course', 'workshops'], ['In Person Doctoral Consortium', 'workshops'],
    ['Meet-Ups', 'meetups'], ['SIG', 'meetups'], ['Global Plaza', 'meetups'], ['Student Mentoring Program', 'meetups'],
    ['Panels', 'panels'], ['Posters', 'demos'], ['Interactive Demos', 'demos'], ['Late-Breaking Work', 'demos'], ['Student Research Competition', 'demos'],
    ['Plenary and Keynote', 'plenary'], ['Keynotes', 'plenary'], ['SIGCHI Awards', 'plenary'], ['Invited Talks', 'plenary'],
    ['Break', 'break'], ['Event', 'other'], ['Something New 2027', 'other'],
  ];
  for (const [name, cat] of cases) assert.equal(categoryOf(name), cat, name);
  assert.equal(categoryOf(null), 'other');
});

test('buildEdition: grid from timeSlots, events, workshops, access, rooms, papers', () => {
  const r = buildEdition(tinyFeed(), { edition: 't', feedRevision: 3, overrides: { 2: 'creative', 3: 'nope' } });
  assert.deepEqual(r.meta.blocks.map((b) => b.id), [10, 11, 14]);          // 15-min and null slots excluded
  assert.deepEqual(r.meta.days.map((d) => d.date), ['2026-04-13', '2026-04-14', 'unscheduled']);
  assert.equal(r.meta.breaks.length, 1);
  assert.equal(r.meta.conference.accessibilityUrl, null);                   // javascript: rejected
  assert.equal(r.meta.rooms[101].capacity, null);                           // 0 -> unknown
  assert.equal(r.meta.rooms[102].capacity, null);                           // 100k -> unknown
  assert.equal(r.meta.rooms[102].floor, null);
  const all = r.days.flatMap((d) => d.sessions);
  const s = (id: number) => all.find((x) => x.id === id)!;
  assert.ok(!all.some((x) => x.id === 6), 'breaks are not sessions');
  assert.ok(!all.some((x) => x.id === 51), 'zero-length marker events dropped');
  assert.equal(s(50).event, true); assert.equal(s(50).block, null); assert.equal(s(50).start, H(15));
  assert.equal(s(5).block, null); assert.equal(s(5).start, H(10, 35));     // short slot: timed, but no grid row
  assert.equal(s(7).date, null);
  assert.equal(s(2).continues, 3); assert.equal(s(3).continues, undefined);
  assert.equal(s(2).access, 'open'); assert.equal(s(4).access, 'invite'); assert.equal(s(1).access, null);
  assert.equal(s(4).room, null);
  assert.deepEqual(s(1).paperIds, [500, 501]);                             // dangling 999 dropped, with warning
  assert.ok(r.warnings.some((w) => w.includes('999')));
  assert.equal(s(1).theme, 'access');                                         // from paper 500's abstract only
  assert.equal(s(2).theme, 'creative');                                      // no abstract: set by hand
  assert.equal(s(4).theme, null);                                           // no abstract, no override: none
  assert.ok(r.warnings.some((w) => w.includes('"nope"')));                  // bad override ignored
  const p = r.days[0].papers;
  assert.deepEqual({ ...p[500], areas: undefined }, { id: 500, title: 'Screen reader & tactile maps', authors: ['山田 Ana'], doi: '10.1145/1', award: 'BEST_PAPER', theme: 'access', areas: undefined });
  assert.ok(p[500].areas!.length >= 1 && p[500].areas!.length <= 3, 'one to three areas');
  assert.deepEqual(p[501], { id: 501, title: '(untitled)', authors: [], doi: null, award: null, theme: 'access' });
  assert.equal(r.abstracts[0].abstracts[500], 'Blind users evil');
  assert.ok(r.days.every((d) => d.licence.includes('CC BY-NC-SA 4.0')));
});

test('diffSessions reports added, removed, moved and renamed', () => {
  const base = { category: 'papers' as const, type: 'Paper', date: 'd', end: 2, theme: null, paperIds: [] as number[], parallel: false, access: null };
  const a: SlimSession[] = [
    { ...base, id: 1, name: 'A', block: 10, start: 1, room: 100 },
    { ...base, id: 2, name: 'B', block: 10, start: 1, room: 100 },
    { ...base, id: 3, name: 'C', block: 10, start: 1, room: 100 },
  ];
  const b: SlimSession[] = [
    { ...a[0], room: 101 },
    { ...a[1], name: '[CANCELLED] B' },
    { ...base, id: 4, name: 'D', block: 11, start: 5, room: null },
  ];
  assert.deepEqual(diffSessions(a, b), [
    { id: 1, kind: 'moved', fields: ['room'], name: 'A' },
    { id: 2, kind: 'renamed', name: '[CANCELLED] B' },
    { id: 3, kind: 'removed', name: 'C' },
    { id: 4, kind: 'added', name: 'D' },
  ]);
  assert.deepEqual(diffSessions(a, a), []);
});

test('fallback area classifier gives the same scores as the Python that trained it', () => {
  assert.equal(MODEL.areas.length, 26);
  for (const e of MODEL.examples) areaScores(e.title, e.abstract)!.forEach((v, k) => assert.ok(Math.abs(v - e.s[k]) < 0.01, `${e.title}: ${MODEL.areas[k].id}`));
  const area = (t: string, a: string) => pickArea([areasFromScores(areaScores(t, a)!)]);
  assert.equal(area('Passwords and phishing', 'A field study of security warnings.').theme, 'privacy');
  assert.equal(area('Redirected walking in virtual reality', 'Users walk in VR.').theme, 'vr');
  assert.equal(areaScores('東京', null), null);
  assert.deepEqual(pickArea([[['vr', 0.6], ['ar', 0.4]], [['ar', 1]], null]).areas, ['ar', 'vr']);
});

test('area file wins over the fallback', () => {
  const r = buildEdition(tinyFeed(), { edition: 't', feedRevision: 1, areas: { 500: [['equity', 1]] } });
  assert.equal(r.days[0].papers[500].theme, 'equity');
});

test('safeUrl allows https only', () => {
  assert.equal(safeUrl('https://chi2026.acm.org'), 'https://chi2026.acm.org/');
  for (const u of ['http://x.org', 'javascript:alert(1)', 'data:text/html,x', 'not a url', null]) assert.equal(safeUrl(u), null);
});

test('sandbox smoke test: real edge cases build cleanly', { skip: !existsSync('data/raw/sandbox') && 'run npm run fetch first' }, () => {
  const { feed } = loadEdition('data/raw', 'sandbox');
  const r = buildEdition(feed, { edition: 'sandbox', feedRevision: 0 });
  const json = JSON.stringify(r);
  assert.ok(!/[\u0000-\u0008\u000b-\u001f‪-‮⁦-⁩​﻿]/.test(json.replace(/\\[nrt"\\/]|\\u[0-9a-f]{4}/g, '')), 'no control or bidi-override chars');
  const papers = r.days.flatMap((d) => Object.values(d.papers));
  assert.ok(papers.some((p) => p.authors.length >= 45), '45-author paper kept whole');
  assert.ok(Object.values(r.meta.rooms).every((x) => x.capacity === null || (x.capacity > 0 && x.capacity < 20000)));
  for (const b of r.meta.blocks) assert.ok(b.end > b.start && b.minutes >= 45);
  const sessions = r.days.flatMap((d) => d.sessions);
  assert.equal(new Set(sessions.map((s) => s.id)).size, sessions.length, 'no session in two day files');
  assert.ok(sessions.some((s) => s.name.includes('CANCELLED')));
});
