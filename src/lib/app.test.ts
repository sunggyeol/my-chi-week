import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEdition } from '../../scripts/lib/build.ts';
import { loadEdition } from '../../scripts/lib/feed.ts';
import { existsSync } from 'node:fs';
import { decodeAny, decodeFragment, decodeIds, encodeBump, encodeIds, encodePlan, LIMITS } from './link.ts';
import { blockAt, buildIndex, clashes, compare, deckOrder, pickSession, REST, starterWeek, topicMix, type Index } from './plan.ts';
import { altText, arcPath, field, ringSegments, shownPicks } from './recap.ts';

let ix: Index | null = null;
if (existsSync('data/raw/chi2026')) {
  const r = buildEdition(loadEdition('data/raw', 'chi2026').feed, { edition: 'chi2026', feedRevision: 1 });
  ix = buildIndex(r.meta, Object.fromEntries(r.days.map((d) => [d.date, d])));
}
const skip = !ix && 'run npm run fetch first';

test('ids: delta/base36 round trip, dedupe, sorted', () => {
  assert.equal(encodeIds([224960, 224925, 224925, 225047]), `${(224925).toString(36)},${(35).toString(36)},${(87).toString(36)}`);
  assert.deepEqual(decodeIds(encodeIds([5, 3, 900000])), [3, 5, 900000]);
  assert.deepEqual(decodeIds(''), []);
});

test('plan and bump links round trip', () => {
  const plan = { edition: 'chi2026', picks: { 15388: 224925, 15390: REST }, liked: [3, 1, 2], saved: [99] };
  assert.deepEqual(decodeFragment(encodePlan(plan)), { kind: 'plan', plan: { ...plan, liked: [1, 2, 3], hop: [] } });
  const prof = { edition: 'sandbox', themes: ['ai', 'vis', 'xr'], liked: [10, 20], picks: { 7: 10 }, name: 'Ana 山田 🎉' };
  const d = decodeAny(`https://x.example/#${encodeBump(prof)}`);
  assert.deepEqual(d, { kind: 'bump', profile: prof });
});

test('decoder rejects hostile or malformed input', () => {
  const bad = [
    '', '#nope=1', 'plan=2~chi2026~~~', 'plan=1~CHI 2026~~~', 'plan=1~chi2026~~~~', 'plan=1~chi2026~x-y~~', 'plan=1~chi2026~1:~~',
    'plan=1~chi2026~~a,0~', // not strictly increasing
    'plan=1~chi2026~~zzzzzzzzz,zzzzzzzzz~', // overflow
    'bump=1~chi2026~<script>~~~x', 'bump=1~chi2026~ai~~~%E0%A4%A', `plan=1~chi2026~~${'1,'.repeat(3000)}1~`,
    `bump=1~chi2026~ai~~~${'a'.repeat(LIMITS.bump)}`, 'plan=1~chi2026~~1,'.padEnd(20, '1'),
  ];
  for (const b of bad) assert.throws(() => decodeFragment(b), Error, b);
  const name = (decodeFragment('bump=1~chi2026~ai~~~%E2%80%AEevil%07') as { profile: { name: string } }).profile.name;
  assert.equal(name, 'evil');
});

test('bump payload for a full week stays QR-friendly', { skip }, () => {
  const liked = [...ix!.sessions.values()].filter((s) => s.block != null).slice(0, 40).map((s) => s.id);
  const picks = starterWeek(ix!, { themes: ['ai', 'access', 'vis'], categories: ['papers', 'workshops'] }, new Set(liked));
  const code = encodeBump({ edition: 'chi2026', themes: ['ai', 'access', 'vis'], liked, picks, name: 'Someone' });
  assert.ok(code.length < 500, `bump payload ${code.length} chars`);
});

test('deck: matches first, ~1 in 5 serendipity, no continuation halves, skips seen', { skip }, () => {
  const i = { themes: ['access', 'vis'], categories: ['meetups'] };
  const deck = deckOrder(ix!, i, new Set());
  const first30 = deck.slice(0, 30);
  const outside = first30.filter((s) => !(s.theme && i.themes.includes(s.theme)) && !i.categories.includes(s.category)).length;
  assert.ok(outside >= 4 && outside <= 8, `outside ${outside}`);
  const conts = new Set([...ix!.sessions.values()].map((s) => s.continues));
  assert.ok(deck.every((s) => !conts.has(s.id) && s.block != null));
  assert.ok(!deckOrder(ix!, i, new Set([deck[0].id])).some((s) => s.id === deck[0].id));
});

test('starter week fills matching blocks, links workshop halves, keeps decided blocks', { skip }, () => {
  const ws = [...ix!.sessions.values()].find((s) => s.continues != null)!;
  const p = pickSession(ix!, {}, ws.id);
  assert.equal(p[ix!.sessions.get(ws.continues!)!.block!], ws.continues);
  const firstBlock = ix!.blocks[0].id;
  const week = starterWeek(ix!, { themes: ['ai'], categories: ['papers', 'workshops', 'meetups'] }, new Set(), { [firstBlock]: REST });
  assert.equal(week[firstBlock], REST);
  assert.ok(Object.keys(week).length >= ix!.blocks.length * 0.7, 'most blocks get a suggestion');
  const empty = starterWeek(ix!, { themes: [], categories: [] }, new Set());
  assert.deepEqual(empty, {});
});

test('clashes, topic mix, compare and Now', { skip }, () => {
  const b = ix!.blocks.find((x) => (ix!.byBlock.get(x.id)?.length ?? 0) > 3)!;
  const [s1, s2, s3] = ix!.byBlock.get(b.id)!;
  const picks = { [b.id]: s1.id };
  assert.deepEqual(clashes(ix!, b.id, picks, new Set([s1.id, s2.id, s3.id])).map((s) => s.id), [s2.id, s3.id]);
  assert.ok(topicMix(ix!, [s1.id, s2.id]).reduce((a, [, n]) => a + n, 0) <= 2);
  const me = { edition: 'chi2026', themes: ['ai', 'vis'], liked: [s2.id], picks, name: '' };
  const them = { edition: 'chi2026', themes: ['vis', 'xr'], liked: [s2.id], picks: { [b.id]: s1.id }, name: 'X' };
  const c = compare(ix!, me, them);
  assert.deepEqual(c.sharedThemes, ['vis']);
  assert.ok(c.bothLiked.includes(s1.id) && c.bothLiked.includes(s2.id));
  assert.deepEqual(c.together.find((t) => t.block === b.id), { block: b.id, session: s1.id, reason: 'same-pick' });
  assert.ok(c.together.some((t) => t.reason === 'both-free'));
  const now = blockAt(ix!.blocks, b.start + 60_000);
  assert.equal(now.current?.id, b.id);
  assert.equal(blockAt(ix!.blocks, ix!.blocks.at(-1)!.end + 1).next, null);
});

test('recap: ring has one segment per block; alt text', { skip }, () => {
  const picks = { [ix!.blocks[0].id]: REST, [ix!.blocks[1].id]: ix!.byBlock.get(ix!.blocks[1].id)![0].id };
  const segs = ringSegments(ix!, picks, ['ai']);
  assert.equal(segs.length, ix!.blocks.length);
  assert.equal(segs[0].kind, 'rest'); assert.equal(segs[2].kind, 'open');
  assert.ok(segs.every((s, i) => s.a1 > s.a0 && (i === 0 || s.a0 > segs[i - 1].a1)) && segs.at(-1)!.a1 < Math.PI * 2);
  const f = field(ix!, picks);
  assert.equal(f[0].mine, -1); assert.ok(f[1].mine >= 0 && f[1].mine < f[1].count);
  assert.deepEqual(shownPicks('rewind', picks, new Set()), { [ix!.blocks[0].id]: REST });
  assert.deepEqual(shownPicks('rewind', picks, new Set([ix!.blocks[1].id])), picks);
  assert.match(arcPath(100, 100, 50, 80, 0, Math.PI / 2), /^M100\.00 20\.00A80 80 0 0 1 180\.00 100\.00L/);
  const alt = altText(ix!, { mode: 'plan', conference: 'CHI 2026', picks, attended: new Set(), liked: 3, saved: 2, people: 0, top: [{ id: 'ai', label: 'Human–AI & Agents' }] });
  assert.match(alt, /ring of 22 session blocks grouped by day, 2 of them decided/);
  assert.match(alt, /1 session planned, 1 break chosen/);
  assert.match(alt, /CC BY-NC-SA 4\.0/);
  const rewind = altText(ix!, { mode: 'rewind', conference: 'CHI 2026', picks, attended: new Set(ix!.blocks.slice(0, 3).map((b) => b.id)), liked: 0, saved: 0, people: 1, top: [] });
  assert.match(rewind, /1 session attended, 0 papers saved, 1 person met/); // rest and open blocks don't count
});
