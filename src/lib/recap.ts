// Recap card content: ring segments, numbers and alt text. Rendering lives in Recap.svelte.
import type { Index, Picks } from './plan.ts';
import { REST } from './plan.ts';

/**
 * The recap card is a standalone 1080×1080 image (CSS variables don't reach an SVG loaded as <img>), so its
 * colours are literal values. They mirror tokens.css; tokens.test.ts fails if they drift.
 */
export const CARD = { bg: '#fffdf8', fill: '#f0ebdf', border: '#e3dccb', ink1: '#1d2b4f', ink2: '#4a5473', ink3: '#737b93' } as const;
export const GOLD = '#f4b32b'; // mirrors --brand-gold
export const TOP_COLOURS = ['#2067a4', '#ef7424', '#e17cab'] as const;
export const OTHER = '#b3ac9c';

export interface Segment { block: number; kind: 'top' | 'other' | 'rest' | 'open'; colour: string | null; theme: string | null; a0: number; a1: number }

/** One segment per grid block, clockwise from 12 o'clock. Small gaps between blocks, wider gaps between days. */
export function ringSegments(ix: Index, picks: Picks, top: string[]): Segment[] {
  const n = ix.blocks.length || 1, days = ix.dates.length || 1;
  const dayGap = Math.min(0.14, (Math.PI * 2) / days / 5), unit = (Math.PI * 2 - dayGap * days) / n, gap = Math.min(0.03, unit / 6);
  return ix.blocks.map((b, i) => {
    const from = i * unit + (ix.dates.indexOf(b.date) + 0.5) * dayGap;
    const a0 = from + gap / 2, a1 = from + unit - gap / 2;
    const p = picks[b.id];
    if (p === undefined) return { block: b.id, kind: 'open', colour: null, theme: null, a0, a1 };
    if (p === REST) return { block: b.id, kind: 'rest', colour: null, theme: null, a0, a1 };
    const theme = ix.sessions.get(p)?.theme ?? null;
    const k = theme ? top.indexOf(theme) : -1;
    return { block: b.id, kind: k >= 0 ? 'top' : 'other', colour: k >= 0 ? TOP_COLOURS[k] : OTHER, theme, a0, a1 };
  });
}

/** Every session on offer in each block (one line each on the card), in programme order. `mine` is the pick's index, or -1. */
export function field(ix: Index, picks: Picks): { block: number; count: number; mine: number }[] {
  return ix.blocks.map((b) => {
    const on = (ix.byBlock.get(b.id) ?? []).filter((s) => s.category !== 'other' || s.id === picks[b.id]).sort((x, y) => x.id - y.id);
    return { block: b.id, count: on.length, mine: on.findIndex((s) => s.id === picks[b.id]) };
  });
}

/** What the card draws: the whole plan, or for the rewind only the blocks marked attended (rest stays rest). */
export const shownPicks = (mode: 'plan' | 'rewind', picks: Picks, attended: Set<number>): Picks =>
  mode === 'plan' ? picks : Object.fromEntries(Object.entries(picks).filter(([b, id]) => id === REST || attended.has(+b)));

/** Open arc for strokes and curved labels. `flip` draws it anticlockwise so text in the lower half reads upright. */
export function arcLine(cx: number, cy: number, r: number, a0: number, a1: number, flip = false) {
  const pt = (a: number) => `${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return flip ? `M${pt(a1)}A${r} ${r} 0 ${large} 0 ${pt(a0)}` : `M${pt(a0)}A${r} ${r} 0 ${large} 1 ${pt(a1)}`;
}

/** SVG path for an annular sector. Angles in radians, 0 = 12 o'clock, clockwise. */
export function arcPath(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const pt = (r: number, a: number) => `${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${pt(r1, a0)}A${r1} ${r1} 0 ${large} 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 ${large} 0 ${pt(r0, a0)}Z`;
}


export interface RecapNumbers { label: string; value: number }
export interface RecapInput {
  mode: 'plan' | 'rewind'; conference: string; picks: Picks; attended: Set<number>; liked: number; saved: number;
  people: number; top: { id: string; label: string }[];
}

const count = (value: number, one: string, many: string): RecapNumbers => ({ value, label: value === 1 ? one : many });

export function numbers(ix: Index, r: RecapInput): RecapNumbers[] {
  const picked = ix.blocks.filter((b) => r.picks[b.id] !== undefined && r.picks[b.id] !== REST).length;
  const rest = ix.blocks.filter((b) => r.picks[b.id] === REST).length;
  const saved = count(r.saved, 'paper saved', 'papers saved');
  if (r.mode === 'plan') return [count(picked, 'session planned', 'sessions planned'), count(rest, 'break chosen', 'breaks chosen'), count(r.liked, 'session liked', 'sessions liked'), saved];
  const attended = ix.blocks.filter((b) => r.attended.has(b.id) && r.picks[b.id]).length; // a cleared or rest block is not a session
  const topics = new Set(ix.blocks.map((b) => r.attended.has(b.id) ? ix.sessions.get(r.picks[b.id])?.theme : null).filter(Boolean)).size;
  return [count(attended, 'session attended', 'sessions attended'), saved, count(r.people, 'person met', 'people met'), count(topics, 'topic explored', 'topics explored')];
}

/** Paste-ready alt text describing the card. */
export function altText(ix: Index, r: RecapInput): string {
  const nums = numbers(ix, r).map((n) => `${n.value} ${n.label}`).join(', ');
  const shown = shownPicks(r.mode, r.picks, r.attended);
  const decided = ix.blocks.filter((b) => shown[b.id] !== undefined).length;
  const offered = field(ix, shown).reduce((n, f) => n + f.count, 0);
  const tops = r.top.length ? `Top topics: ${r.top.map((t) => t.label).join(', ')}.` : 'No topics chosen yet.';
  const title = r.mode === 'plan' ? 'My CHI plan' : 'My CHI rewind';
  return `${title} for ${r.conference}. A ring of ${ix.blocks.length} session blocks grouped by day, ${decided} of them ${r.mode === 'plan' ? 'decided' : 'attended or kept for rest'}, coloured by topic. Around it, one thin line for each of the ${offered} sessions on offer, with mine highlighted. ${tops} ${nums}. Programme data © ACM CHI 2027, CC BY-NC-SA 4.0.`;
}
