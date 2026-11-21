// Pure planning logic: index, deck order, starter week, clashes, topic mix, compare. No DOM, no storage.
import type { Block, DayFile, Meta, SlimPaper, SlimSession } from '../../scripts/lib/build.ts';

export type Picks = Record<number, number>; // blockId -> sessionId, or REST
export const REST = 0;

export interface Index {
  meta: Meta;
  blocks: Block[];
  sessions: Map<number, SlimSession>;
  papers: Map<number, SlimPaper>;
  byBlock: Map<number, SlimSession[]>;
  dates: string[];
}

export function buildIndex(meta: Meta, days: Record<string, DayFile>): Index {
  const sessions = new Map<number, SlimSession>(), papers = new Map<number, SlimPaper>(), byBlock = new Map<number, SlimSession[]>();
  for (const d of Object.values(days)) {
    for (const s of d.sessions) {
      sessions.set(s.id, s);
      if (s.block != null) byBlock.set(s.block, [...(byBlock.get(s.block) ?? []), s]);
    }
    for (const [id, p] of Object.entries(d.papers)) papers.set(+id, p);
  }
  const dates = [...new Set(meta.blocks.map((b) => b.date))].sort();
  return { meta, blocks: meta.blocks, sessions, papers, byBlock, dates };
}

/** Interest chips: themes plus the main session categories. */
export const CATEGORY_CHIPS = ['papers', 'workshops', 'meetups', 'panels', 'demos'] as const;
export interface Interests { themes: string[]; categories: string[] }

export function interestScore(s: SlimSession, i: Interests) {
  return (s.theme && i.themes.includes(s.theme) ? 2 : 0) + (i.categories.includes(s.category) ? 1 : 0);
}

/** Pickable in the calendar/deck: has a grid block, not a pure marker. */
const pickable = (s: SlimSession) => s.block != null && s.category !== 'other';

/**
 * Deck order: best match first, with every 5th card from outside the chosen interests (serendipity).
 * Continuation halves of multi-block workshops are skipped (the first half stands for both).
 * `seen` sessions are left out. Deterministic for a given input (ties broken by id).
 */
export function deckOrder(ix: Index, i: Interests, seen: Set<number>): SlimSession[] {
  const continuations = new Set([...ix.sessions.values()].map((s) => s.continues).filter((x): x is number => x != null));
  const pool = [...ix.sessions.values()].filter((s) => pickable(s) && !seen.has(s.id) && !continuations.has(s.id));
  const scored = pool.map((s) => ({ s, k: interestScore(s, i) })).sort((a, b) => b.k - a.k || (a.s.start ?? 0) - (b.s.start ?? 0) || a.s.id - b.s.id);
  const match = scored.filter((x) => x.k > 0).map((x) => x.s), other = scored.filter((x) => x.k === 0).map((x) => x.s);
  // Spread serendipity cards over the day instead of all from the first morning.
  const spread = other.filter((_, n) => n % Math.max(1, Math.floor(other.length / 40)) === 0);
  const out: SlimSession[] = [];
  while (match.length || spread.length) {
    for (let n = 0; n < 4 && match.length; n++) out.push(match.shift()!);
    if (spread.length) out.push(spread.shift()!);
    if (!match.length) out.push(...spread.splice(0));
  }
  return out;
}

/** Pick a session and, for multi-block workshops, its continuation blocks too. */
export function pickSession(ix: Index, picks: Picks, sessionId: number): Picks {
  const next = { ...picks };
  let s = ix.sessions.get(sessionId);
  while (s && s.block != null) {
    next[s.block] = s.id;
    s = s.continues != null ? ix.sessions.get(s.continues) : undefined;
  }
  return next;
}

/**
 * Starter week: for each block not already decided, the best-scoring session (liked ones win),
 * only when something actually matches. Unmatched blocks stay open, never auto-filled with noise.
 */
export function starterWeek(ix: Index, i: Interests, liked: Set<number>, picks: Picks = {}): Picks {
  let out = { ...picks };
  for (const b of ix.blocks) {
    if (out[b.id] !== undefined) continue;
    const best = (ix.byBlock.get(b.id) ?? []).filter(pickable)
      .map((s) => ({ s, k: (liked.has(s.id) ? 10 : 0) + interestScore(s, i) }))
      .sort((a, c) => c.k - a.k || a.s.id - c.s.id)[0];
    if (best && best.k > 0) out = pickSession(ix, out, best.s.id);
  }
  return out;
}

/** Other liked sessions in a block, besides the pick. Drives the "+N" badge. */
export function clashes(ix: Index, blockId: number, picks: Picks, liked: Set<number>) {
  return (ix.byBlock.get(blockId) ?? []).filter((s) => liked.has(s.id) && picks[blockId] !== s.id);
}

/** Topic mix of a set of sessions: theme -> count, sorted by count. */
export function topicMix(ix: Index, ids: Iterable<number>): [string, number][] {
  const m = new Map<string, number>();
  for (const id of ids) { const t = ix.sessions.get(id)?.theme; if (t) m.set(t, (m.get(t) ?? 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** Sessions that define "me": picks plus likes. */
export function mySessions(picks: Picks, liked: Set<number>) {
  return new Set([...Object.values(picks).filter((x) => x !== REST), ...liked]);
}

export interface Profile { edition: string; themes: string[]; liked: number[]; picks: Picks; name: string }
export interface Comparison { sharedThemes: string[]; bothLiked: number[]; together: { block: number; session: number; reason: 'same-pick' | 'both-free' }[] }

/** Compare my profile with someone else's, entirely on this device. */
export function compare(ix: Index, me: Profile, them: Profile): Comparison {
  const sharedThemes = me.themes.filter((t) => them.themes.includes(t));
  const theirLiked = new Set([...them.liked, ...Object.values(them.picks)]);
  const bothLiked = [...mySessions(me.picks, new Set(me.liked))].filter((id) => theirLiked.has(id) && id !== REST).sort((a, b) => a - b);
  const together: Comparison['together'] = [];
  const isFree = (p: Picks, b: number) => p[b] === undefined || p[b] === REST;
  for (const b of ix.blocks) {
    const a = me.picks[b.id], c = them.picks[b.id];
    if (a !== undefined && a !== REST && a === c) { together.push({ block: b.id, session: a, reason: 'same-pick' }); continue; }
    if (isFree(me.picks, b.id) && isFree(them.picks, b.id)) {
      const cands = (ix.byBlock.get(b.id) ?? []).filter(pickable);
      const best = cands.find((s) => bothLiked.includes(s.id)) ?? cands.find((s) => s.theme && sharedThemes.includes(s.theme));
      if (best) together.push({ block: b.id, session: best.id, reason: 'both-free' });
    }
  }
  return { sharedThemes, bothLiked, together };
}

/** Block containing a wall-clock instant, else the next one; null after the conference. */
export function blockAt(blocks: Block[], wallMs: number): { current: Block | null; next: Block | null } {
  const current = blocks.find((b) => b.start <= wallMs && wallMs < b.end) ?? null;
  const next = blocks.find((b) => b.start > wallMs) ?? null;
  return { current, next };
}
