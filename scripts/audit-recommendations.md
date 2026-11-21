## 11. Recommendations

*Hand-written. `scripts/audit.ts` appends this file to the generated report. The numbers above are regenerated; this section is not.*

### 11.1 PRD assumptions

| Assumption | Verdict | Evidence |
| --- | --- | --- |
| Keywords are usable for topics | **Broken** | 0 of 1,702 chi2026 papers (and 0 in chi2025 or sandbox) have keywords. Tags are empty too (§3, §4). |
| Abstracts are available | **Confirmed** | 100% of papers in every edition. Placeholders exist ("TBD", "Venue not yet confirmed."). |
| Blocks are 90 minutes | **Confirmed, with exceptions** | 21 of 24 chi2026 SESSION slots are 90 min. There is one 120-min opening plenary and two 15-min award slots nested in breaks. The sandbox adds 20/30/45/60/80-min slots (§5). |
| 4 to 5 blocks a day | **Confirmed for 2026, not guaranteed** | chi2026: 4 to 5 real blocks a day over 5 days (plus 15-min award slots). chi2025: 4 a day over 6 days (Sat–Thu). The sandbox has up to 11 SESSION slots on one day. |
| 5 days | **Broken as a constant** | 2026 has 5 days; 2025 and the sandbox have 6. The grid must come from `timeSlots`. |
| Dozens of sessions in parallel | **Confirmed** | chi2026: 26 parallel paper sessions in every morning block, and about 25 mixed sessions in every afternoon block (§6). |
| Papers listed in talk order | **Unknown** | There are no per-paper times or order field. In chi2026, 13.8% of paper sessions are in exact submission-ID order, which suggests default order for some sessions (§7). Needs a manual check against one recorded session. |
| DOI links exist | **Confirmed for 2026, broken for 2025** | `contents[].addons.doi.url`: 100% of chi2026 papers, 0% in chi2025 and sandbox. Treat as optional. |
| CORS allows a browser fallback | **Confirmed** | `Access-Control-Allow-Origin: *` on `version.json` and `latest.json`, served by GitHub Pages with `max-age=600` (§0). |
| Session IDs are stable within an edition | **Unknown** | Only one revision exists per real edition. The sandbox rev 2 rebuilt the data. Check when the sandbox publishes rev 3. |
| Rooms map to floors | **Confirmed** | Every chi2026 room is on exactly one floor. chi2025 has 1 room on no floor (§8). |
| Room capacity on every session | **Mostly** | 11 of 43 chi2026 rooms have null capacity. The sandbox has 0 and 100,000. |
| Open Door / Invite Only for workshops | **Confirmed for 2026** | Exact strings in `session.description`: 62 Open Door, 71 Invite Only. None in 2025. |
| Awards via `recognitionIds` | **Broken** | `recognitions` is empty in 2026. Awards are in `contents[].award` (`BEST_PAPER`, `HONORABLE_MENTION`, 275 items). |
| Accessibility link in the feed | **Confirmed for 2026 only** | `conference.accessibilityFaqUrl`. It is missing in 2025 and sandbox. |
| Times are epoch instants | **Broken** | The epochs are floating local wall-clock time encoded as UTC (§5). Display them in `UTC`; real instant = `epoch − timeZoneOffset·60000`. |

### 11.2 Other findings that change the design

- **Workshops span two blocks.** 69 workshops appear as 133 sessions with the same name in consecutive afternoon blocks. Picking one should offer to pick both. The data job should link them by name, type and day.
- **The 2026 day has a fixed shape.** Mornings are all papers; afternoons are workshops, meet-ups, panels and posters. A paper-only interest profile leaves afternoons empty, so the starter week must fill them from other types or as rest.
- **Content types change every year.** There are 26 in 2025 and 16 in 2026, with different names and IDs. Keep a small mapping table from type name to app category (Papers, Workshops, Meet-Ups, Panels, Demos and Posters, Plenary, Other), with a safe default for unknown names.
- **Zero-length events are markers.** "Video Presentations" has 100+ remote contents and start = end. Do not show them as calendar blocks.
- **No status field.** Cancelled or moved sessions show up only through name text plus changed IDs. The change list must diff revisions.
- **Feed text contains HTML, entities, LaTeX, bidi control and zero-width characters.** Render as text. Strip control characters (except ZWJ inside emoji) in the data job, and use `dir="auto"` on titles and names.

### 11.3 Proposed slim data schema

One small `meta.json`, one `day-<date>.json` per day for the calendar and deck, and one lazily loaded `abstracts-<date>.json` per day. The sizes are measured in §10: about 60 KB gzipped per day without abstracts.

```ts
// Published under CC BY-NC-SA 4.0. Every file carries `licence`.
type Id = number;            // feed IDs, stable within an edition (verify, see 11.1)
type WallClock = number;     // feed epoch as-is: local wall time encoded as UTC. Format with timeZone 'UTC'.

interface Meta {
  schema: 1;
  edition: string;           // "chi2026"
  feedRevision: number;      // version.json revision this build came from
  builtAt: string;           // ISO
  licence: string;           // ATTRIBUTION line
  conference: { name: string; timeZoneName: string | null; timeZoneOffset: number; url: string | null; accessibilityUrl: string | null };
  days: { date: string; file: string; abstracts: string }[];   // "2026-04-13"
  blocks: Block[];            // grid rows, derived from timeSlots (SESSION only), sorted
  breaks: { start: WallClock; end: WallClock; kind: 'BREAK' | 'LUNCH' }[];
  rooms: Record<Id, { name: string; capacity: number | null; floor: string | null }>;
  categories: { id: string; label: string }[];              // app categories (Papers, Workshops, …)
  themes: { id: string; label: string; colour?: string }[];  // 10–12 topic themes
}

interface Block {
  id: Id;                    // = timeSlot id
  date: string;              // local date
  start: WallClock; end: WallClock;
  minutes: number;
  short: boolean;            // < 45 min (award slots, nested): not a grid row; shown inline
}

interface DayFile {
  schema: 1; edition: string; date: string; licence: string;
  sessions: SlimSession[];
  papers: Record<Id, SlimPaper>;
}

interface SlimSession {
  id: Id;
  name: string;
  category: string;          // app category id, from the type mapping
  type: string;              // raw contentType name, for display
  block: Id | null;          // null = unscheduled (e.g. Global Plaza)
  start: WallClock | null; end: WallClock | null;           // events carry their own times
  room: Id | null;
  theme: string | null;
  themeScore?: number;       // confidence, for hand-checking
  paperIds: Id[];            // feed order; NOT guaranteed talk order
  parallel: boolean;         // isParallelPresentation: no per-item times
  access: 'open' | 'invite' | null;   // workshop Open Door / Invite Only
  continues?: Id;            // next session of the same multi-block workshop
}

interface SlimPaper {
  id: Id;
  title: string;
  authors: string[];         // display names, as written
  doi: string | null;        // "10.1145/…", validated
  award: 'BEST_PAPER' | 'HONORABLE_MENTION' | null;
  theme: string | null;
}

type AbstractsFile = { schema: 1; date: string; licence: string; abstracts: Record<Id, string> };

interface OurVersion {       // our own version.json, polled by the app once a minute
  edition: string; build: number; feedRevision: number; builtAt: string;
  files: Record<string, string>;   // path -> content hash, so the app fetches only changed files
  changes?: string;          // changes-<build>.json: moved, added and removed session IDs
}
```

### 11.4 Topic themes: recommended approach

Keywords are empty, so the PRD's fallback (session names) becomes the main path, backed by titles and abstracts.

1. **Unit = session.** Themes attach to sessions (the swipe card). Papers inherit their session's theme. A new mid-conference paper inherits its session's theme (PRD pipeline step 6 still holds).
2. **Seed list of 10 to 12 themes with lexicons**, written by hand from the 231 chi2026 paper-session names, e.g. Accessibility, AI & Agents, Health & Wellbeing, VR/AR & Haptics, Visualization & Data, Learning & Education, Social & Online Communities, Privacy, Security & Ethics, Design Methods & Creativity, Fabrication & Tangibles, Games & Play, Work & Collaboration.
3. **Score offline in the data job:** lexicon matches on the session name (weight 3), paper titles (2) and abstracts (1). Highest score wins; a session with no clear winner goes to a review list. TF-IDF cosine against each theme's lexicon breaks ties. Zero dependencies: plain TypeScript.
4. **Hand-check** with a generated CSV (session, theme, score, runner-up). The PRD already plans "first pass, hand-checked labels". With 448 sessions this takes about an hour.
5. **Embeddings only if needed:** if lexicon coverage stays under about 85% of paper sessions after one tuning pass, add offline sentence embeddings in the job. That needs a new dependency or a model call, so it needs your approval. Nothing runs at runtime, per the non-goals.

Why: session names are curated topical labels written by the organisers, and every paper has a title and abstract. A lexicon is cheap and explainable, and the same lexicon themes papers added later. Clustering into 10 to 12 groups would produce clusters we would have to relabel by hand anyway.
