import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { buildEdition } from '../../scripts/lib/build.ts';
import { loadEdition } from '../../scripts/lib/feed.ts';
import { buildIndex, REST, type Index } from './plan.ts';
import { matchTerms, parseKeywords, rankPapers, rankSessions, scoreSession } from './ranking.ts';
import { coveredBlocks, isFixed, suggestTalks, swapIn, offered, paperStart, toggleInPlan, togglePaper, toggleWhole, overlaps, planItems, planTitle, toPicks } from './discover.ts';
import { decodeFragment, encodePlan } from './link.ts';

let ix: Index | null = null;
if (existsSync('data/raw/chi2026')) {
  const r = buildEdition(loadEdition('data/raw', 'chi2026').feed, { edition: 'chi2026', feedRevision: 1 });
  ix = buildIndex(r.meta, Object.fromEntries(r.days.map((d) => [d.date, d])));
}
const skip = !ix && 'run npm run fetch first';
const empty = { themes: [], categories: [], keywords: [] };
const paperBlock = () => ix!.blocks.find((b) => offered(ix!, b.id).filter((s) => s.category === 'papers').length > 10)!;

test('parseKeywords: local, normalised, bounded', () => {
  assert.deepEqual(parseKeywords('  Bias, eye-tracking;  VR  x <script>'), ['bias', 'eye-tracking', 'vr', 'script']);
  assert.equal(parseKeywords('a '.repeat(50) + 'word '.repeat(5) + Array.from({ length: 20 }, (_, i) => `k${i}`).join(' ')).length, 12);
});

test('matchTerms finds the user\'s words at word starts, case-insensitively', () => {
  assert.deepEqual(matchTerms('Visualization of Bias in Charts', { themes: ['vis'], categories: [], keywords: ['bias', 'art'] }), ['bias']);
  assert.deepEqual(matchTerms('Anything', empty), []);
});

test('ranking: empty profile still gives a deterministic, name-sorted order with reasons', { skip }, () => {
  const b = paperBlock();
  const a = rankSessions(ix!, offered(ix!, b.id), empty), c = rankSessions(ix!, offered(ix!, b.id), empty);
  assert.deepEqual(a.map((x) => x.item.id), c.map((x) => x.item.id));
  assert.ok(a.every((x) => x.score === 0 && x.reason === 'Outside your interests'));
  const names = a.map((x) => x.item.name);
  assert.deepEqual(names, [...names].sort((p, q) => p.localeCompare(q)), 'ties broken by name');
});

test('ranking: theme share, terms and type each raise the score; reason names matches', { skip }, () => {
  const b = paperBlock();
  const prof = { themes: ['access'], categories: ['papers'], keywords: ['blind'] };
  const ranked = rankSessions(ix!, offered(ix!, b.id), prof);
  assert.ok(ranked[0].score > ranked.at(-1)!.score);
  const top = ranked[0];
  assert.match(top.reason, /^Mentions |^One of your topics/);
  assert.match(top.reason, /Papers you chose/);
  // A session with no papers falls back to its own theme.
  const noPapers = { ...top.item, paperIds: [], theme: 'access' };
  assert.equal(scoreSession(ix!, noPapers, { themes: ['access'], categories: [], keywords: [] }).score >= 3, true);
  const papers = rankPapers(ix!, top.item.paperIds.map((id) => ix!.papers.get(id)!), prof);
  assert.ok(papers[0].score >= papers.at(-1)!.score);
});

test('multi-block sessions are offered once', { skip }, () => {
  const ws = [...ix!.sessions.values()].find((s) => s.continues != null && s.block != null)!;
  const second = ix!.sessions.get(ws.continues!)!;
  assert.ok(offered(ix!, ws.block!).some((s) => s.id === ws.id));
  assert.ok(!offered(ix!, second.block!).some((s) => s.id === second.id));
  assert.deepEqual(coveredBlocks(ix!, ws.id), [ws.block, second.block]);
});

test('suggestTalks groups competing talks by time; swapIn replaces only the clash', { skip }, () => {
  const b = paperBlock(), prof = { themes: ['ai', 'vis', 'access'], categories: [], keywords: [] };
  const { groups } = suggestTalks(ix!, b.id, prof, 12);
  assert.equal(groups.flatMap((g) => g.talks).length, 12);
  const timed = groups.map((g) => g.start).filter((x): x is number => x != null);
  assert.deepEqual(timed, [...timed].sort((x, y) => x - y));
  assert.ok(groups.findIndex((g) => g.start == null) in { [-1]: 1, [groups.length - 1]: 1 }, 'untimed items last');
  const s = offered(ix!, b.id).filter((x) => x.category === 'papers' && x.paperIds.length > 2);
  assert.ok(suggestTalks(ix!, b.id, empty, 6, [s[0].paperIds[1]]).groups[0].talks[0].item.id === s[0].paperIds[1], 'kept without a match');
  let plans = togglePaper(ix!, {}, b.id, s[0].id, s[0].paperIds[0]);
  plans = togglePaper(ix!, plans, b.id, s[0].id, s[0].paperIds[1]);
  plans = swapIn(ix!, plans, s[1], s[1].paperIds[1]);
  assert.deepEqual(planItems(ix!, plans[b.id]).map((x) => x.paper?.id), [s[0].paperIds[0], s[1].paperIds[1]]);
});

test('paper times: unknown talk order gives no times; confirmed gives start + i × 12 min', { skip }, () => {
  const s = offered(ix!, paperBlock().id).find((x) => x.paperIds.length > 2)!;
  assert.equal(paperStart(s, s.paperIds[1]), null);
  assert.equal(paperStart(s, s.paperIds[2], true), s.start! + 24 * 60_000);
  assert.equal(paperStart({ ...s, parallel: true }, s.paperIds[2], true), null);
});

test('plan link v2 carries hop papers and rest; v1 links still decode; malformed v2 rejected', () => {
  const plan = { edition: 'chi2026', picks: { 10: 5, 11: REST }, liked: [5], saved: [7], hop: [9, 8] };
  assert.deepEqual(decodeFragment(encodePlan(plan)), { kind: 'plan', plan: { ...plan, hop: [8, 9] } });
  assert.deepEqual(decodeFragment('plan=1~chi2026~a:5~5~7'), { kind: 'plan', plan: { edition: 'chi2026', picks: { 10: 5 }, liked: [5], saved: [7], hop: [] } });
  for (const bad of ['plan=2~chi2026~a:5~5~7', 'plan=2~chi2026~~~~x,0', 'plan=3~chi2026~~~~', 'bump=2~chi2026~ai~~~x']) assert.throws(() => decodeFragment(bad), Error, bad);
});

test('toggleInPlan: add keeps a split block, remove clears, workshops carry continuations', { skip }, () => {
  const b = paperBlock();
  const [s1, s2] = offered(ix!, b.id);
  let p = toggleInPlan(ix!, {}, b.id, s1.id);
  assert.deepEqual(p[b.id].sessionIds, [s1.id]);
  p = toggleInPlan(ix!, p, b.id, s2.id);
  assert.deepEqual(p[b.id].sessionIds, [s1.id, s2.id]);
  p = toggleInPlan(ix!, { ...p, [b.id]: { ...p[b.id], paperIds: [s1.paperIds[0], s2.paperIds[0]] } }, b.id, s1.id);
  assert.deepEqual(p[b.id], { status: 'picked', sessionIds: [s2.id], paperIds: [s2.paperIds[0]] });
  p = toggleInPlan(ix!, p, b.id, s2.id);
  assert.equal(p[b.id], undefined);
  const rest = toggleInPlan(ix!, { [b.id]: { status: 'rest', sessionIds: [], paperIds: [] } }, b.id, s1.id);
  assert.deepEqual(rest[b.id].sessionIds, [s1.id], 'picking replaces a rest');
  const ws = [...ix!.sessions.values()].find((s) => s.continues != null && s.block != null)!;
  const second = ix!.sessions.get(ws.continues!)!;
  const w = toggleInPlan(ix!, {}, ws.block!, ws.id);
  assert.deepEqual(w[second.block!].sessionIds, [second.id]);
  assert.equal(toggleInPlan(ix!, w, ws.block!, ws.id)[second.block!], undefined);
});

test('togglePaper: adds the session with the talk, removes it with the last talk', { skip }, () => {
  const s = [...ix!.sessions.values()].find((x) => x.category === 'papers' && x.block != null && x.paperIds.length > 1)!;
  const b = s.block!, [p1, p2] = s.paperIds;
  let plans = togglePaper(ix!, { [b]: { status: 'rest', sessionIds: [], paperIds: [] } }, b, s.id, p1);
  assert.deepEqual(plans[b], { status: 'picked', sessionIds: [s.id], paperIds: [p1] });
  plans = togglePaper(ix!, plans, b, s.id, p2);
  assert.deepEqual(plans[b].paperIds, [p1, p2]);
  assert.equal(planTitle(ix!, plans[b], s), `${ix!.papers.get(p1)!.title} / ${ix!.papers.get(p2)!.title}`);
  plans = togglePaper(ix!, plans, b, s.id, p1);
  assert.deepEqual(plans[b], { status: 'picked', sessionIds: [s.id], paperIds: [p2] });
  assert.equal(planTitle(ix!, plans[b], s), ix!.papers.get(p2)!.title);
  assert.equal(togglePaper(ix!, plans, b, s.id, p2)[b], undefined);
});

test('overlaps: same talk slot in another session clashes, the next slot does not; a whole session clashes with all', { skip }, () => {
  const a = [...ix!.sessions.values()].find((x) => x.category === 'papers' && x.block != null && x.paperIds.length > 2)!;
  const c = ix!.byBlock.get(a.block!)!.find((x) => x.category === 'papers' && x.id !== a.id && x.paperIds.length > 2)!;
  let plans = togglePaper(ix!, {}, a.block!, a.id, a.paperIds[1]);
  assert.deepEqual(overlaps(ix!, plans[a.block!], c, c.paperIds[1]).map((x) => x.paper?.id), [a.paperIds[1]]);
  assert.deepEqual(overlaps(ix!, plans[a.block!], c, c.paperIds[0]), []);
  plans = togglePaper(ix!, plans, a.block!, c.id, c.paperIds[0]);
  assert.deepEqual(planItems(ix!, plans[a.block!]).map((x) => x.paper?.id), [c.paperIds[0], a.paperIds[1]]); // time order
  plans = toggleWhole(ix!, plans, a.block!, a.id);
  assert.deepEqual(plans[a.block!].paperIds, [c.paperIds[0]]);
  assert.deepEqual(overlaps(ix!, plans[a.block!], c, c.paperIds[0]).map((x) => x.title), [a.name]);
  assert.deepEqual(toggleWhole(ix!, plans, a.block!, a.id)[a.block!].sessionIds, [c.id]);
});

test('suggestTalks includes posters (no talk time) as one last group', { skip }, () => {
  const b = ix!.blocks.find((x) => offered(ix!, x.id).some((s) => s.category === 'demos' && s.paperIds.length > 20))!;
  const { groups } = suggestTalks(ix!, b.id, { themes: ['ai', 'vr', 'health'], categories: [], keywords: [] }, 40);
  const any = groups.at(-1)!;
  assert.equal(any.start, null);
  assert.ok(any.talks.every((t) => t.session.category !== 'papers' || t.start == null));
});
