// Small UI helpers shared by views.
import type { Meta, SlimSession } from '../../scripts/lib/build.ts';
import { mySessions, topicMix, type Index, type Picks } from './plan.ts';
import { OTHER, TOP_COLOURS } from './recap.ts';
import { dayLabel, range } from './time.ts';

export const themeLabel = (meta: Meta | null, id: string | null) => (id ? meta?.themes.find((t) => t.id === id)?.label ?? id : 'No topic');
export const categoryLabel = (meta: Meta | null, id: string) => meta?.categories.find((c) => c.id === id)?.label ?? id;

/** The user's top 3 themes, from picks and likes; falls back to chosen interests. */
export function topThemes(ix: Index, picks: Picks, liked: Set<number>, interests: string[]): string[] {
  const mix = topicMix(ix, mySessions(picks, liked)).map(([t]) => t);
  return [...new Set([...mix, ...interests])].slice(0, 3);
}
export const colourOf = (theme: string | null, top: string[]) => (theme && top.includes(theme) ? TOP_COLOURS[top.indexOf(theme)] : OTHER);
/** Token class suffix for a theme: '1' | '2' | '3' (user's top three) or 'other'. Pairs with .dot-* and .fill-*. */
export const topicClass = (theme: string | null, top: string[]) => { const i = theme ? top.indexOf(theme) : -1; return i >= 0 ? String(i + 1) : 'other'; };

export function when(ix: Index, s: SlimSession) {
  if (s.start == null || s.end == null || !s.date) return 'Time not announced';
  return `${dayLabel(s.date)}, ${range(s.start, s.end)}`;
}
export function where(meta: Meta | null, s: SlimSession) {
  const r = s.room != null ? meta?.rooms[s.room] : null;
  if (!r) return 'Room not announced';
  return [r.name, r.capacity ? `${r.capacity} seats` : null, r.floor].filter(Boolean).join(' · ');
}

/** "Now" as conference wall-clock ms. ?now=2026-04-14T09:30 simulates a time (prototype: no conference running). */
export function wallNow(offsetMin: number, search = location.search): number {
  const sim = new URLSearchParams(search).get('now');
  if (sim && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(sim)) { const t = Date.parse(`${sim}:00Z`); if (Number.isFinite(t)) return t; }
  return Date.now() + offsetMin * 60_000;
}

export const ACCESS_TEXT = {
  open: 'Open Door: anyone registered can drop in.',
  invite: 'Invite Only: for accepted workshop participants.',
} as const;

/** One plain sentence per session type, shown with sessions of that type. */
export const TYPE_TEXT: Record<string, string> = {
  papers: 'Short talks, about 12 minutes each, grouped into a session on one topic.',
  workshops: 'Small hands-on groups, often over two blocks in a row.',
  meetups: 'Informal gatherings for a community or interest. Come and talk.',
  panels: 'A moderated discussion between invited people, with audience questions.',
  demos: 'Walk around, see prototypes and posters, and talk to the authors.',
  plenary: 'Whole-conference sessions in the largest room.',
};
