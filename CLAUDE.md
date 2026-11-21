# My CHI Week: project rules

Unofficial, no-install web app for the CHI 2027 Digital Experience Competition.
`docs/PRD.md` is the source of truth. If an instruction conflicts with it, stop and ask.
Prototype due 2026-12-04 23:59 UTC−12, so working code comes before polish.

## Privacy (pass/fail)
- No personal data on any server. The server side only processes public programme data.
- User data (picks, likes, saved papers, contacts) lives only in the browser (IndexedDB).
- User data moves between devices only in the URL fragment (`#…`), inside a link or QR code the user chooses to show.
- No accounts, cookies, analytics or third-party scripts at runtime. Self-host fonts.

## Feed etiquette (https://chidigitalexperience.org/programme-data/)
- Poll `version.json` with a unique `?t=` query and `cache: 'no-store'`.
- Never poll more than once every 30 s. Target once a minute.
- Fetch the immutable revision files. Never fetch `latest.json` in a loop.

## Security
- Treat all feed text and all incoming link or QR payloads as untrusted.
- Render feed text as text, never as HTML. The feed DOES contain HTML (sponsor descriptions, entities).
- Validate payloads against a strict format and a size limit before using them.
- Ship a strict Content Security Policy.

## Licence
- App code: MIT. Programme data: CC BY-NC-SA 4.0. Derived data we publish: same licence.
- Show this line visibly in the app and on every recap card:
  `Programme data © ACM CHI 2027, licensed under CC BY-NC-SA 4.0.`

## Accessibility
- WCAG 2.2 AA. Every visual has a text equivalent. Every gesture has a button and keyboard equivalent. Colour is never the only cue.

## Robustness
- Build the calendar grid from `timeSlots`. Never hard-code days or blocks.
- Expect nulls in every optional field (see `docs/data-audit.md`).

## Working style
- Small commits with clear messages.
- Ask before adding a dependency that isn't obviously needed, or before making an architecture decision the PRD leaves open.
- Write tests for data parsing (`npm test`, node:test via tsx).

## Layout
- `scripts/lib/feed.ts`: feed types and parsing helpers, reused by the audit and the data job.
- `scripts/fetch.ts`: polite one-shot download into `data/raw/` (gitignored).
- `scripts/audit.ts`: writes `docs/data-audit.md` (appends `scripts/audit-recommendations.md`).
- `scripts/lib/build.ts`: pure transform, raw feed to slim files (schema in audit §11.3). `scripts/build.ts`: CLI, writes `public/data/<edition>/` (gitignored, regenerate).
- `scripts/train-areas.py`: trains the 26 research-area classifier from the CHI-30 database (logistic regression), writes `scripts/lib/areas-model.json`. `scripts/lib/areas.ts` applies it per paper in the data job. Hand corrections (per session) go in `data/themes/overrides.json`. Review CSVs are in `data/themes/`.
- `scripts/make-demo-revision.ts`: `chi2026-demo` edition with a hand-made rev 2, for the change-alert demo.

## Data facts that bite (see docs/data-audit.md)
- Feed times are floating wall clock encoded as UTC: format with `timeZone: 'UTC'`. Real instant = epoch − timeZoneOffset·60000.
- No keywords or tags in the feed. Research areas come from titles and abstracts, via the classifier.
- Content type names and IDs change every year. Map them through `categoryOf()`.

## Design
- Follow `DESIGN.md` for all UI work: tokens only (`src/lib/styles/tokens.css`), colour reserved for topics, and the per-screen checklist.
