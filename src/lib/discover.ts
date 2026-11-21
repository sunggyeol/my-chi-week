// Planning logic: a block holds whole sessions, single talks, or rest. Discover suggests by day. Pure state logic, tested in discover.test.ts.
import type { SlimPaper, SlimSession } from '../../scripts/lib/build.ts';
import { REST, type Index, type Picks } from './plan.ts';
import { rankPapers, rankSessions, type Profile, type Ranked } from './ranking.ts';

export type BlockStatus = 'picked' | 'rest' | 'skipped';
export interface BlockPlan { status: BlockStatus; sessionIds: number[]; paperIds: number[] }
export type Plans = Record<number, BlockPlan>;

/** Sessions offered in a block: real choices only, and multi-block sessions only in their FIRST block. */
export function offered(ix: Index, blockId: number): SlimSession[] {
  const continuation = new Set([...ix.sessions.values()].map((s) => s.continues).filter((x): x is number => x != null));
  return (ix.byBlock.get(blockId) ?? []).filter((s) => s.category !== 'other' && !continuation.has(s.id));
}
/** A block with a single plenary/keynote-type item is a "fixed" step: Add or Skip. */
export const isFixed = (list: SlimSession[]) => list.length === 1 && list[0].category === 'plenary';

/** All blocks a session covers (itself plus its continuations). */
export function coveredBlocks(ix: Index, sessionId: number): number[] {
  const out: number[] = []; let s = ix.sessions.get(sessionId);
  while (s && s.block != null) { out.push(s.block); s = s.continues != null ? ix.sessions.get(s.continues) : undefined; }
  return out;
}

export function setPapers(plans: Plans, blockId: number, paperIds: number[]): Plans {
  const p = plans[blockId];
  return p ? { ...plans, [blockId]: { ...p, paperIds: [...new Set(paperIds)] } } : plans;
}

/** Bridge to the existing single-pick model (grid, recap, compare, bump): first session is the pick, the rest show as +N via likes. */
export function toPicks(plans: Plans): { picks: Picks; extraLiked: number[] } {
  const picks: Picks = {}, extraLiked: number[] = [];
  for (const [b, p] of Object.entries(plans)) {
    if (p.status === 'rest') picks[+b] = REST;
    else if (p.status === 'picked' && p.sessionIds.length) { picks[+b] = p.sessionIds[0]; extraLiked.push(...p.sessionIds.slice(1)); }
  }
  return { picks, extraLiked };
}

// ---------- paper times ----------
/**
 * The ONE switch for per-paper times. docs/data-audit.md §7: talk order is UNKNOWN
 * (no per-paper times; 13.8% of chi2026 sessions are in submission-ID order). So this returns null,
 * and the UI groups papers under their session ("Split between …"). Flip TALK_ORDER_CONFIRMED when we learn more.
 */
export const TALK_ORDER_CONFIRMED = false;
export const PAPER_MINUTES = 12; // chi2026 contentType "Paper" duration
export function paperStart(session: SlimSession, paperId: number, confirmed = TALK_ORDER_CONFIRMED): number | null {
  if (!confirmed || session.parallel || session.start == null) return null;
  const i = session.paperIds.indexOf(paperId);
  return i < 0 ? null : session.start + i * PAPER_MINUTES * 60_000;
}

/**
 * One picking model everywhere (sheet and Discover): toggle a session in a block's plan.
 * Adding keeps other picked sessions (a split block); removing the last one clears the block.
 * Multi-block sessions add or remove their continuation blocks too.
 */
export function toggleInPlan(ix: Index, plans: Plans, blockId: number, sessionId: number): Plans {
  const out = { ...plans };
  const cur = out[blockId]?.status === 'picked' ? out[blockId] : { status: 'picked' as const, sessionIds: [], paperIds: [] };
  const has = cur.sessionIds.includes(sessionId);
  const ids = has ? cur.sessionIds.filter((x) => x !== sessionId) : [...cur.sessionIds, sessionId];
  const s = ix.sessions.get(sessionId);
  const papers = has && s ? cur.paperIds.filter((p) => !s.paperIds.includes(p)) : cur.paperIds;
  if (ids.length) out[blockId] = { status: 'picked', sessionIds: ids, paperIds: papers }; else delete out[blockId];
  // continuation blocks follow the first block
  let c = s?.continues != null ? ix.sessions.get(s.continues) : undefined;
  while (c && c.block != null) {
    if (has) { if (out[c.block]?.sessionIds.length === 1 && out[c.block].sessionIds[0] === c.id) delete out[c.block]; }
    else out[c.block] = { status: 'picked', sessionIds: [c.id], paperIds: [] };
    c = c.continues != null ? ix.sessions.get(c.continues) : undefined;
  }
  return out;
}

/** Toggle one talk in a block's plan. Adding a talk also adds its session; removing the session's last picked talk removes the session too. */
export function togglePaper(ix: Index, plans: Plans, blockId: number, sessionId: number, paperId: number): Plans {
  const cur = plans[blockId]?.paperIds ?? [];
  const inPlan = plans[blockId]?.status === 'picked' && plans[blockId].sessionIds.includes(sessionId);
  if (!cur.includes(paperId)) {
    const out = inPlan ? plans : toggleInPlan(ix, plans, blockId, sessionId);
    return setPapers(out, blockId, [...out[blockId].paperIds, paperId]);
  }
  const left = cur.filter((p) => p !== paperId);
  const others = ix.sessions.get(sessionId)?.paperIds.some((p) => left.includes(p));
  return inPlan && !others ? toggleInPlan(ix, plans, blockId, sessionId) : setPapers(plans, blockId, left);
}

/** Session button: none → whole session; some talks → whole session; whole → removed. */
export function toggleWhole(ix: Index, plans: Plans, blockId: number, sessionId: number): Plans {
  const p = plans[blockId], own = ix.sessions.get(sessionId)?.paperIds ?? [];
  const partial = p?.status === 'picked' && p.sessionIds.includes(sessionId) && p.paperIds.some((x) => own.includes(x));
  return partial ? setPapers(plans, blockId, p.paperIds.filter((x) => !own.includes(x))) : toggleInPlan(ix, plans, blockId, sessionId);
}

/**
 * Estimated talk time: feed order × 12 min, paper sessions only. It matches the official programme where checked, but the
 * feed does not promise it (audit §7), so the UI always marks it with "~" and says it is an estimate.
 */
export function talkSpan(s: SlimSession, paperId: number): { start: number; end: number } | null {
  const t = s.category === 'papers' ? paperStart(s, paperId, true) : null;
  const end = t == null ? 0 : t + PAPER_MINUTES * 60_000;
  return t != null && s.end != null && end <= s.end ? { start: t, end } : null;
}

export interface PlanItem { session: SlimSession; paper: SlimPaper | null; title: string; start: number; end: number }
function item(session: SlimSession, paper: SlimPaper | null): PlanItem {
  const t = paper && talkSpan(session, paper.id);
  return { session, paper, title: paper?.title ?? session.name, start: t?.start ?? session.start ?? 0, end: t?.end ?? session.end ?? 0 };
}
/** A block's plan in time order: each picked talk, or the whole session when none of its talks is picked. */
export function planItems(ix: Index, plan: BlockPlan | undefined): PlanItem[] {
  if (plan?.status !== 'picked') return [];
  return plan.sessionIds.flatMap((id) => {
    const s = ix.sessions.get(id);
    if (!s) return [];
    const talks = s.paperIds.filter((p) => plan.paperIds.includes(p)).map((p) => ix.papers.get(p)).filter((p): p is SlimPaper => !!p);
    return talks.length ? talks.map((p) => item(s, p)) : [item(s, null)];
  }).sort((a, b) => a.start - b.start);
}
/** What in the plan happens at the same time as this talk (or whole session, paperId null) in another session. */
export function overlaps(ix: Index, plan: BlockPlan | undefined, session: SlimSession, paperId: number | null): PlanItem[] {
  const me = item(session, paperId == null ? null : ix.papers.get(paperId) ?? null);
  return planItems(ix, plan).filter((x) => x.session.id !== session.id && x.start < me.end && me.start < x.end);
}

/** What a block is called in the calendar and list: its talks when talks are picked, else the session. */
export function planTitle(ix: Index, plan: BlockPlan | undefined, session: SlimSession | undefined): string {
  return plan?.paperIds.length ? planItems(ix, plan).map((x) => x.title).join(' / ') : session?.name ?? 'Picked session';
}

/** Put this talk in and take out whatever it clashes with. */
export function swapIn(ix: Index, plans: Plans, session: SlimSession, paperId: number): Plans {
  const b = session.block!;
  let out = plans;
  for (const x of overlaps(ix, plans[b], session, paperId)) out = x.paper ? togglePaper(ix, out, b, x.session.id, x.paper.id) : toggleInPlan(ix, out, b, x.session.id);
  return togglePaper(ix, out, b, session.id, paperId);
}

export interface TalkTip extends Ranked<SlimPaper> { session: SlimSession; start: number | null }
/**
 * A block's best-matching items, grouped by estimated start, so talks that compete for the same minutes sit together.
 * Items with no talk time (posters, demos: on show the whole session) come last, as one group with start null. `keep` items are always in.
 */
export function suggestTalks(ix: Index, blockId: number, profile: Profile, limit: number, keep: number[] = []): { groups: { start: number | null; talks: TalkTip[] }[]; more: boolean } {
  const where = new Map(offered(ix, blockId).flatMap((s) => s.paperIds.map((id) => [id, s] as const)));
  const tips = rankPapers(ix, [...where.keys()].map((id) => ix.papers.get(id)).filter((p): p is SlimPaper => !!p), profile)
    .flatMap((r) => { const session = where.get(r.item.id)!, t = talkSpan(session, r.item.id); return [{ ...r, session, start: t?.start ?? null }]; });
  const hits = tips.filter((t) => t.score > 0);
  const best = new Set(hits.slice(0, limit));
  const m = new Map<number | null, TalkTip[]>();
  for (const t of tips) if (best.has(t) || keep.includes(t.item.id)) m.set(t.start, [...(m.get(t.start) ?? []), t]);
  return { groups: [...m].sort((a, b) => (a[0] ?? Infinity) - (b[0] ?? Infinity)).map(([start, talks]) => ({ start, talks })), more: hits.length > limit };
}

