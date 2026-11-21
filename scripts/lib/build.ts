// Pure transform: raw feed -> slim files (docs/data-audit.md §11.3). No I/O here, so it is testable.

import { ATTRIBUTION, byId, doiUrl, wallClock, type Content, type Feed, type Id } from './feed.ts';
import { MODEL, areaScores, areasFromScores, pickArea, type Areas, type ThemeResult } from './areas.ts';

export const SLIM_SCHEMA = 1;
export type WallClock = number;

// ---------- text ----------
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
/**
 * Feed text is untrusted. We still render it as text in the app; this only makes it readable and inert:
 * decode common entities, drop control/invisible/bidi-override chars (keep \n, ZWJ/ZWNJ for emoji and scripts,
 * LRM/RLM marks), collapse runs of spaces, trim.
 */
export function cleanText(s: unknown): string | null {
  if (typeof s !== 'string') return null;
  const out = s
    .replace(/&(#\d{1,7}|#x[0-9a-f]{1,6}|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : ''; }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u2028\u2029\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, '')
    .replace(/[ \t\u00a0]+/g, ' ')
    .trim();
  return out || null;
}

// ---------- categories ----------
export const CATEGORIES = [
  { id: 'papers', label: 'Papers' },
  { id: 'workshops', label: 'Workshops & Courses' },
  { id: 'meetups', label: 'Meet-Ups & Community' },
  { id: 'panels', label: 'Panels' },
  { id: 'demos', label: 'Demos & Posters' },
  { id: 'plenary', label: 'Keynotes & Awards' },
  { id: 'other', label: 'Other' },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]['id'] | 'break';

/** contentType name -> app category. Names change every year (audit §1), so match loosely and default to 'other'. */
export function categoryOf(typeName: string | null | undefined): CategoryId {
  const n = (typeName ?? '').toLowerCase();
  if (/^break$|coffee/.test(n)) return 'break';
  if (/keynote|plenary|award|invited talk/.test(n)) return 'plenary';
  if (/workshop|course|doctoral|consortium/.test(n)) return 'workshops';
  if (/panel/.test(n)) return 'panels';
  if (/demo|interactiv|poster|late-breaking|video showcase|competition/.test(n)) return 'demos';
  if (/meet-?up|\bsig\b|plaza|mentoring|global science/.test(n)) return 'meetups';
  if (/paper|journal|alt ?chi|case stud/.test(n)) return 'papers';
  return 'other';
}

// ---------- output types ----------
export interface Block { id: Id; date: string; start: WallClock; end: WallClock; minutes: number }
export interface Meta {
  schema: number; edition: string; feedRevision: number; licence: string;
  conference: { name: string; timeZoneName: string | null; timeZoneOffset: number; url: string | null; accessibilityUrl: string | null };
  days: { date: string; file: string; abstracts: string }[];
  blocks: Block[];
  breaks: { date: string; start: WallClock; end: WallClock; kind: string }[];
  rooms: Record<Id, { name: string; capacity: number | null; floor: string | null }>;
  categories: { id: string; label: string }[];
  themes: { id: string; label: string }[];
}
export interface SlimSession {
  id: Id; name: string; category: CategoryId; type: string | null;
  block: Id | null; date: string | null; start: WallClock | null; end: WallClock | null;
  room: Id | null; theme: string | null; areas?: string[]; paperIds: Id[]; parallel: boolean;
  access: 'open' | 'invite' | null; continues?: Id; event?: true;
}
export interface SlimPaper { id: Id; title: string; authors: string[]; doi: string | null; award: string | null; theme: string | null; areas?: string[] } // areas: one to three research areas, best first (papers with an abstract only)
export interface DayFile { schema: number; edition: string; date: string; licence: string; sessions: SlimSession[]; papers: Record<Id, SlimPaper> }
export interface AbstractsFile { schema: number; edition: string; date: string; licence: string; abstracts: Record<Id, string>; affiliations: Record<Id, string[]> } // affiliations: same order as SlimPaper.authors, '' when unknown
export interface ThemeRow extends ThemeResult { sessionId: Id; name: string; category: CategoryId; overridden: boolean }
export interface BuildResult { meta: Meta; days: DayFile[]; abstracts: AbstractsFile[]; themeRows: ThemeRow[]; warnings: string[] }

const MIN_BLOCK_MINUTES = 45; // shorter SESSION slots (award slots nested in breaks) are not grid rows
const int = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function buildEdition(feed: Feed, opts: { edition: string; feedRevision: number; overrides?: Record<string, string>; areas?: Record<string, Areas> }): BuildResult {
  const warnings: string[] = [];
  const { edition, feedRevision, overrides = {} } = opts;
  const types = byId(feed.contentTypes);
  const contents = byId(feed.contents);
  const people = byId(feed.people);
  const slots = byId(feed.timeSlots);
  const typeName = (id: Id | null | undefined) => (id == null ? null : cleanText(types.get(id)?.name));

  // Grid rows come from timeSlots, never hard-coded (CLAUDE.md).
  const blocks: Block[] = [];
  const breaks: Meta['breaks'] = [];
  for (const t of feed.timeSlots ?? []) {
    const start = int(t.startDate), end = int(t.endDate);
    if (start == null || end == null || end <= start) { warnings.push(`timeSlot ${t.id}: bad times, skipped`); continue; }
    const minutes = Math.round((end - start) / 60_000);
    if (t.type === 'SESSION' && minutes >= MIN_BLOCK_MINUTES) blocks.push({ id: t.id, date: wallClock(start).date, start, end, minutes });
    else if (t.type === 'BREAK' || t.type === 'LUNCH') breaks.push({ date: wallClock(start).date, start, end, kind: t.type });
  }
  blocks.sort((a, b) => a.start - b.start || a.end - b.end);
  breaks.sort((a, b) => a.start - b.start);
  const blockIds = new Set(blocks.map((b) => b.id));

  const floorOf = new Map<Id, string>();
  for (const f of feed.floors ?? []) for (const r of f.roomIds ?? []) floorOf.set(r, cleanText(f.name) ?? '');
  const rooms: Meta['rooms'] = {};
  for (const r of feed.rooms ?? []) {
    const cap = int(r.capacity);
    rooms[r.id] = { name: cleanText(r.name) ?? `Room ${r.id}`, capacity: cap != null && cap > 0 && cap < 20_000 ? cap : null, floor: floorOf.get(r.id) ?? null };
  }

  const personName = (id: Id) => {
    const p = people.get(id);
    return p ? [p.firstName, p.middleInitial, p.lastName].map(cleanText).filter(Boolean).join(' ') || null : null;
  };
  const affiliationsOf = (c: Content) => (c.authors ?? []).filter((a) => personName(a.personId)).map((a) =>
    [...new Set((a.affiliations ?? []).map((x) => [x.institution, x.country].map(cleanText).filter(Boolean).join(', ')).filter(Boolean))].join('; '));
  const slimPaper = (c: Content): SlimPaper => ({
    id: c.id, title: cleanText(c.title) ?? '(untitled)',
    authors: (c.authors ?? []).map((a) => personName(a.personId)).filter((x): x is string => !!x),
    doi: doiUrl(c)?.replace(/^https:\/\/(dx\.)?doi\.org\//, '') ?? null,
    award: c.award === 'BEST_PAPER' || c.award === 'HONORABLE_MENTION' ? c.award : null,
    theme: null,
  });

  // Sessions + timed events, as one list.
  const raw = [
    ...feed.sessions.map((s) => ({ s, event: false as const })),
    ...(feed.events ?? []).map((s) => ({ s, event: true as const })),
  ];
  const sessions: SlimSession[] = [];
  for (const { s, event } of raw) {
    const type = typeName(s.typeId);
    const category = categoryOf(type);
    if (category === 'break') continue; // breaks live in meta.breaks
    let start: number | null = null, end: number | null = null, block: Id | null = null;
    if (event) { start = int((s as { startDate?: unknown }).startDate); end = int((s as { endDate?: unknown }).endDate); }
    else if (s.timeSlotId != null) {
      const t = slots.get(s.timeSlotId);
      if (!t) warnings.push(`session ${s.id}: unknown timeSlotId ${s.timeSlotId}`);
      else { start = int(t.startDate); end = int(t.endDate); if (blockIds.has(t.id)) block = t.id; }
    }
    if (event && start != null && end != null && end <= start) continue; // zero-length marker events (audit §5)
    const desc = s.description ?? '';
    const paperIds = (s.contentIds ?? []).filter((id) => { const ok = contents.has(id); if (!ok) warnings.push(`session ${s.id}: missing content ${id}`); return ok; });
    sessions.push({
      id: s.id, name: cleanText(s.name) ?? '(untitled session)', category, type,
      block, date: start != null ? wallClock(start).date : null, start, end,
      room: s.roomId != null && rooms[s.roomId] ? s.roomId : null,
      theme: null, paperIds, parallel: !!s.isParallelPresentation,
      access: /open door/i.test(desc) ? 'open' : /invite only|invitation only/i.test(desc) ? 'invite' : null,
      ...(event ? { event: true as const } : {}),
    });
  }

  // Multi-block workshops: same name + category + date, consecutive -> link forward.
  const groups = new Map<string, SlimSession[]>();
  for (const s of sessions) if (s.category === 'workshops' && s.date) {
    const k = `${s.date}\u0000${s.name}`;
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  for (const g of groups.values()) {
    g.sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
    for (let i = 0; i + 1 < g.length; i++) g[i].continues = g[i + 1].id;
  }

  // Research areas are classified only from abstracts (papers, posters, …). A session takes the mean of its items;
  // a session without any abstract gets its area by hand (data/themes/overrides.json) or none.
  const themeIds = new Set(MODEL.areas.map((a) => a.id));
  const probs = new Map([...contents.values()].map((c) => {
    const a = cleanText(c.abstract), sc = a && !opts.areas?.[c.id] ? areaScores(cleanText(c.title), a) : null;
    return [c.id, !a ? null : opts.areas?.[c.id] ?? (sc ? areasFromScores(sc) : null)];
  }));
  const themeRows: ThemeRow[] = [];
  for (const s of sessions) {
    const own = s.paperIds.map((id) => probs.get(id) ?? null);
    const r = pickArea(own);
    const o = overrides[String(s.id)];
    const overridden = o !== undefined && (o === '' || themeIds.has(o));
    if (o !== undefined && !overridden) warnings.push(`override for session ${s.id}: unknown theme "${o}"`);
    s.theme = overridden ? o || null : r.theme;
    if (!overridden && r.areas.length) s.areas = r.areas;
    themeRows.push({ sessionId: s.id, name: s.name, category: s.category, overridden, ...r, theme: s.theme });
  }

  // Split by day.
  const dates = [...new Set([...blocks.map((b) => b.date), ...sessions.map((s) => s.date).filter((d): d is string => !!d)])].sort(); // grid days come from timeSlots too
  const base = { schema: SLIM_SCHEMA, edition, licence: ATTRIBUTION };
  const days: DayFile[] = [], abstracts: AbstractsFile[] = [];
  const byDate = (d: string | null) => sessions.filter((s) => s.date === d).sort((a, b) => (a.start ?? 0) - (b.start ?? 0) || a.name.localeCompare(b.name));
  const unscheduled = byDate(null);
  if (unscheduled.length) warnings.push(`${unscheduled.length} unscheduled session(s): ${unscheduled.map((s) => s.id).join(', ')} (kept in meta-less day "unscheduled")`);
  for (const date of [...dates, ...(unscheduled.length ? ['unscheduled'] : [])]) {
    const ss = date === 'unscheduled' ? unscheduled : byDate(date);
    const papers: Record<Id, SlimPaper> = {}, abs: Record<Id, string> = {}, aff: Record<Id, string[]> = {};
    for (const s of ss) for (const id of s.paperIds) {
      if (papers[id]) continue;
      const c = contents.get(id)!;
      const area = pickArea([probs.get(id) ?? null]);
      papers[id] = area.theme ? { ...slimPaper(c), theme: area.theme, areas: area.areas } : { ...slimPaper(c), theme: s.theme };
      const a = cleanText(c.abstract);
      if (a) abs[id] = a;
      const f = affiliationsOf(c);
      if (f.some(Boolean)) aff[id] = f;
    }
    days.push({ ...base, date, sessions: ss, papers });
    abstracts.push({ ...base, date, abstracts: abs, affiliations: aff });
  }

  const c = feed.conference;
  const meta: Meta = {
    schema: SLIM_SCHEMA, edition, feedRevision, licence: ATTRIBUTION,
    conference: { name: cleanText(c.name) ?? edition, timeZoneName: cleanText(c.timeZoneName), timeZoneOffset: int(c.timeZoneOffset) ?? 0, url: safeUrl(c.url), accessibilityUrl: safeUrl(c.accessibilityFaqUrl) },
    days: days.map((d) => ({ date: d.date, file: `day-${d.date}.json`, abstracts: `abstracts-${d.date}.json` })),
    blocks, breaks, rooms,
    categories: CATEGORIES.map(({ id, label }) => ({ id, label })),
    themes: MODEL.areas,
  };
  return { meta, days, abstracts, themeRows, warnings };
}

export function safeUrl(u: unknown): string | null {
  if (typeof u !== 'string') return null;
  try { const x = new URL(u); return x.protocol === 'https:' ? x.href : null; } catch { return null; }
}

// ---------- change list ----------
export interface Change { id: Id; kind: 'added' | 'removed' | 'moved' | 'renamed'; fields?: string[]; name: string }
/** Diff two builds by session id. 'moved' = time, block or room changed (PRD pipeline step 5). */
export function diffSessions(prev: SlimSession[], next: SlimSession[]): Change[] {
  const p = new Map(prev.map((s) => [s.id, s])), n = new Map(next.map((s) => [s.id, s]));
  const out: Change[] = [];
  for (const [id, s] of n) {
    const o = p.get(id);
    if (!o) { out.push({ id, kind: 'added', name: s.name }); continue; }
    const moved = (['start', 'end', 'block', 'room'] as const).filter((k) => o[k] !== s[k]);
    if (moved.length) out.push({ id, kind: 'moved', fields: moved, name: s.name });
    else if (o.name !== s.name) out.push({ id, kind: 'renamed', name: s.name });
  }
  for (const [id, s] of p) if (!n.has(id)) out.push({ id, kind: 'removed', name: s.name });
  return out.sort((a, b) => a.id - b.id);
}
