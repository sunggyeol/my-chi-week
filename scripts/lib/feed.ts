// Feed types and parsing helpers. Shared by the audit and (later) the data job.
// Types describe what we OBSERVED in chi2025/chi2026/sandbox; every optional field may be null.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const FEED_BASE = 'https://chidigitalexperience.org/data';
export { ATTRIBUTION } from './attribution.ts';

export type Id = number;
export interface Affiliation { institution?: string | null; dsl?: string | null; city?: string | null; state?: string | null; country?: string | null }
export interface Author { personId: Id; affiliations?: Affiliation[] | null }
export interface Addon { name?: string; title?: string; type?: string; url?: string | null }
export interface Content {
  id: Id; typeId: Id | null; title: string | null; abstract?: string | null;
  keywords?: string[] | null; tags?: string[] | null; authors?: Author[] | null;
  sessionIds?: Id[] | null; eventIds?: Id[] | null; recognitionIds?: Id[] | null;
  addons?: Record<string, Addon> | null; award?: string | null; durationOverride?: number | null;
  importedId?: string | null; trackId?: Id | null; isBreak?: boolean | null;
}
export interface Session {
  id: Id; name: string | null; typeId: Id | null; roomId?: Id | null; timeSlotId?: Id | null;
  contentIds?: Id[] | null; chairIds?: Id[] | null; description?: string | null;
  isParallelPresentation?: boolean | null; importedId?: string | null; addons?: Record<string, Addon> | null;
}
export interface FeedEvent extends Omit<Session, 'timeSlotId'> { startDate: number | null; endDate: number | null; presenterIds?: Id[] | null; link?: unknown }
export interface TimeSlot { id: Id; type: string | null; startDate: number | null; endDate: number | null }
export interface Room { id: Id; name: string | null; capacity?: number | null; setup?: string | null; note?: string | null; typeId?: Id | null }
export interface Floor { id: Id; name: string | null; roomIds?: Id[] | null; mapImageUrl?: string | null }
export interface ContentType { id: Id; name: string | null; displayName?: string | null; color?: string | null; duration?: number | null }
export interface Person { id: Id; firstName: string | null; lastName: string | null; middleInitial?: string | null; affiliations?: Affiliation[] | null }
export interface Conference { id: Id; name: string; year: number; startDate: number; endDate: number; timeZoneName?: string | null; timeZoneOffset?: number | null; accessibilityFaqUrl?: string | null; url?: string | null }
export interface Feed {
  schemeVersion: number; conference: Conference;
  sessions: Session[]; events?: FeedEvent[] | null; contents: Content[]; people: Person[];
  timeSlots?: TimeSlot[] | null; rooms?: Room[] | null; floors?: Floor[] | null;
  contentTypes?: ContentType[] | null; recognitions?: { id: Id; name: string | null }[] | null;
  [k: string]: unknown;
}

/** Load the newest rev-<n>.json saved for an edition, plus its version.json. */
export function loadEdition(rawDir: string, edition: string) {
  const dir = join(rawDir, edition);
  const revs = readdirSync(dir).filter((f) => /^rev-\d+\.json$/.test(f) || f === 'latest.json');
  revs.sort((a, b) => (parseInt(b.slice(4)) || -1) - (parseInt(a.slice(4)) || -1));
  if (!revs.length) throw new Error(`no revision file in ${dir}; run npm run fetch`);
  const feed = JSON.parse(readFileSync(join(dir, revs[0]), 'utf8')) as Feed;
  return { feed, file: join(dir, revs[0]) };
}

export const byId = <T extends { id: Id }>(xs: T[] | null | undefined) => new Map((xs ?? []).map((x) => [x.id, x]));

/** DOI / ACM DL link lives in contents.addons.doi.url. */
export function doiUrl(c: Content): string | null {
  const u = c.addons?.doi?.url;
  return typeof u === 'string' && /^https:\/\/(dx\.)?doi\.org\/10\./.test(u) ? u : null;
}

/** Normalise a keyword for counting: trim, lower-case, collapse whitespace, NFC. */
export const normKeyword = (k: unknown): string | null => {
  if (typeof k !== 'string') return null;
  const s = k.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  return s || null;
};

/** Local calendar date (YYYY-MM-DD) and HH:MM for an epoch-ms instant in an IANA zone. */
export function localParts(ms: number, timeZone: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(ms)).map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/**
 * TIME MODEL (verified in docs/data-audit.md §5): feed epoch-ms values are FLOATING local wall-clock time
 * encoded as if UTC. So 08:30 local is stored as 08:30Z. Read them with timeZone 'UTC' to get the wall clock.
 * The real instant (for "Now" mode and .ics) is ms - timeZoneOffset*60000.
 */
export const wallClock = (ms: number) => localParts(ms, 'UTC');
export const toInstant = (ms: number, c: Pick<Conference, 'timeZoneOffset'>) => ms - (c.timeZoneOffset ?? 0) * 60_000;

/** Share of SESSION slot starts between 07:00 and 21:00 when epoch values are read in `timeZone`. */
export function plausibleShare(slots: { type: string | null; startDate: number | null }[], timeZone: string) {
  const s = slots.filter((t) => t.type === 'SESSION' && t.startDate != null);
  return s.length ? s.filter((t) => { const h = +localParts(t.startDate!, timeZone).time.slice(0, 2); return h >= 7 && h < 21; }).length / s.length : NaN;
}

/** Prefer the IANA zone name; fall back to a fixed offset (minutes east of UTC) as Etc/GMT∓h. */
export function conferenceZone(c: Conference): string {
  if (c.timeZoneName) try { new Intl.DateTimeFormat('en', { timeZone: c.timeZoneName }); return c.timeZoneName; } catch { /* invalid zone */ }
  const h = Math.round((c.timeZoneOffset ?? 0) / 60);
  return h === 0 ? 'UTC' : `Etc/GMT${h > 0 ? '-' : '+'}${Math.abs(h)}`; // Etc/ signs are inverted
}

export const isBlank = (v: unknown) => v == null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);

export function quantiles(nums: number[]) {
  const s = [...nums].sort((a, b) => a - b);
  const q = (p: number) => (s.length ? s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))] : NaN);
  return { n: s.length, min: s[0] ?? NaN, p25: q(0.25), median: q(0.5), p75: q(0.75), max: s[s.length - 1] ?? NaN, mean: s.length ? s.reduce((a, b) => a + b, 0) / s.length : NaN };
}
