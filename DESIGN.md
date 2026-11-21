# My CHI Week design system

**Quiet interface, loud data.** The interface stays neutral (ink, greys, white space). Colour is reserved for topics, so the week grid and the ring are the most colourful things on screen. Calm and editorial, like a well-set conference programme, not a dashboard.

- Flat surfaces, no gradients. Soft shadows only on floating layers (sheets).
- One typeface: Inter (self-hosted via `@fontsource-variable/inter`).
- Primary actions are ink-filled. Colour is never used for buttons.
- Separate things with space first, and with lines only when needed.
- Label things directly. Colour is never the only cue.
- Light mode only, whatever the system setting. The recap card is light too.

Review page: open the app with `?view=design`. It shows every token and component.

## Tokens

`src/lib/styles/tokens.css` is the single source of truth. `src/app.css` maps it into Tailwind v4 (`@theme inline`), so utilities like `bg-surface-1` and `text-ink-2` read the variables. Tailwind's default palette is switched off (`--color-*: initial`), so a stray `bg-blue-500` won't build.

### Colour

| Token | Value | Use |
| --- | --- | --- |
| `--surface-0` | `#f8f5ee` | App background |
| `--surface-1` | `#fffdf8` | Cards, sheets, grid |
| `--surface-2` | `#f0ebdf` | Hover, pressed, subtle fills, break bands |
| `--border` | `#e3dccb` | Dividers, outlines |
| `--ink-1` | `#1d2b4f` | Primary text, primary buttons |
| `--ink-2` | `#4a5473` | Secondary text, **the attribution line** |
| `--ink-3` | `#737b93` | Placeholders, rest-cell dashes. Never essential text (fails 4.5:1 in light) |
| `--topic-1` | `#2067a4` (CHI 2027 blue) | User's top topic |
| `--topic-2` | `#ef7424` (swoop orange) | Second topic |
| `--topic-3` | `#e17cab` (swoop pink) | Third topic |
| `--topic-other` | `#b3ac9c` | All other topics |
| `--focus` | `#1d2b4f` | Focus ring |
| `--danger` | `#b3261e` | "Delete everything" only, always with a text label |

Topic rules:
- Only three topic colours, in this order, plus `--topic-other`. Never add a fourth.
- Text never takes a topic colour, and text never sits directly on a topic fill. Light `--topic-1` fails 4.5:1 with both white and ink, so a picked grid cell puts its label on a `--surface-1` plate (`.cell-label`).
- `--topic-3` (light) is under 3:1 on white, so every topic mark carries a visible text label.
- `src/lib/styles/tokens.test.ts` checks contrast for every text/surface pair.

### Type (Inter; `tabular-nums` for times and counts via `.tabular`)

| Token | Size / line | Weight | Use |
| --- | --- | --- | --- |
| `--text-xs` | 12 / 16 | 500 | Badges, captions, eyebrows |
| `--text-sm` | 14 / 20 | 400 | Secondary text, metadata |
| `--text-md` | 16 / 24 | 400 | Body |
| `--text-lg` | 20 / 28 | 600 | Card titles, sheet titles |
| `--text-xl` | 24 / 32 | 700 | Screen titles |
| `--text-2xl` | 32 / 40 | 700 | Hero numbers |

### Space, shape, motion
- Spacing scale (4px base): 4, 8, 12, 16, 24, 32, 48 (`--space-1` … `--space-12`; Tailwind steps 1, 2, 3, 4, 6, 8, 12). Fixed max-widths for layout (e.g. 540 px card) are not spacing.
- Radius: 6px (`rounded-sm`: chips, cells, buttons), 12px (`rounded-md`: cards, sheets), 999px (`rounded-full`: pills).
- Touch target ≥ 44 × 44 px (`--target`).
- Motion: 180 ms ease-out. Under `prefers-reduced-motion`, only opacity transitions.
- Focus: 2px solid `--focus`, offset 2px, on every interactive element (global `:focus-visible`).

## Brand accent: CHI 2027 bridge gold

Extracted from CHI 2027's own files (`docs/design/chi2027-brand.md`): gold `#f4b32b` (logo and swoop) and navy `#294270` (logo and site navigation). The rail shows the CHI 2027 logo (`public/brand/chi2027-logo.svg`) at the top and the cityscape (`public/brand/chi2027-cityscape.svg`) at the bottom, self-hosted and credited on the About page. The rail is a light surface; the current page is a navy row with white text. No coloured side bars or stripes.

| Token | Value | Use |
| --- | --- | --- |
| `--brand-gold` | `#f4b32b` | Brand accent fill |
| `--brand-gold-strong` | `#e0a01e` | Hover and pressed states of gold fills |
| `--on-gold` | `#0b0b0b` | Text and icons on gold |
| `--brand-ink` | `#294270` | CHI 2027 navy: the current page in the rail, and added plenaries and keynotes in the calendar (no topic), always with white text |

| Pair | Ratio | Rule |
| --- | --- | --- |
| Black on gold | 10.62:1 | Passes AA text |
| Black on gold-strong | 8.64:1 | Passes AA text |
| Gold on light surface-1 | 1.81:1 | **Fails.** On light backgrounds gold is a fill with black text, never a text colour |
| White on navy | 9.71:1 | Passes |
| Gold vs `--topic-2` (light) | 1.73:1 | Too close: never show gold in a topic visual |

**Allowed:** at most one `.btn-gold` call to action per screen; a thin gold band on the recap card, away from the ring; onboarding and empty-state headers.
**Not allowed:** coloured side bars or stripes as markers (name, active tab, cards): the active tab is a filled row plus `aria-current`; grid cells, ring segments, legends, topic tags, compare bars, charts, calendar events, focus rings (they stay ink), and large gold backgrounds behind long text.
**Orange check:** on any screen where gold and topic colours both appear, check a simulated deuteranopia and protanopia view. If gold could read as a topic, remove the gold from that screen.

## Components (`src/app.css` → `@layer components`, plus `src/lib/components/ui/sheet`)

| Component | Spec |
| --- | --- |
| App shell | Phone: top bar (name + "Unofficial" badge + settings button) and a bottom tab bar (Week, Discover, Compare, Recap). Desktop ≥ 768 px: left rail with the same items plus About. Attribution in `--ink-2`. |
| Buttons | `.btn-primary` (ink fill), `.btn-secondary` (outline), `.btn-ghost` (text), `.btn-danger`. Icon-only buttons need `aria-label`. States: hover, pressed (`aria-pressed`), focus, disabled. |
| Interest chip | `.chip`. Off = outline; on = ink fill + check icon. |
| Segmented control | `.seg` for view switches (Calendar/List, Plan/Rewind): the same content shown differently. Never a task or an action. Buttons with `aria-pressed`. |
| One block at a time | A task entered from a `.btn-secondary` above the week, labelled with what it does now: "Fill 4 open blocks", "Review one by one", or "See what's on now" during the conference. It replaces the view switch with "Back to calendar/list". Picking never moves the page; "Next open block" does. |
| Discover day | Interests, then one day at a time. Per time slot: matching talks grouped by estimated start, so competing talks sit together, then whole sessions. Nothing is added until the user adds it. A talk that clashes with the plan offers "Swap" or "Keep both" (`TalkAdd.svelte`, used everywhere). Filling open times works on one day only and can be undone. |
| Session card | `.panel`: eyebrow type, name `--text-lg`, time (tabular), room, topic badge (dot + name), up to 4 paper rows with a bookmark icon. Skip / Interested always visible below. |
| Grid cell | `.cell` + `cell-picked fill-N` (topic fill, label on a surface plate), `cell-rest` (dashed, "Rest"), `cell-empty` (plain outline, "Open"), `cell-selected` (focus ring), `.clash-pill` (ink "+N"). Every cell has a full `aria-label`. |
| Block sheet | shadcn-svelte Sheet (Bits UI dialog): bottom on phone, 480 px right panel on desktop. My plan first, in time order, with remove buttons; then every session at this time (`SessionItem.svelte`, shared with Browse), addable whole or talk by talk. A talk that clashes with the plan says "Same time as …" before and after adding; adding is never blocked. |
| Schedule | EventCalendar v5 (`src/views/Schedule.svelte`), fully re-skinned via `--ec-*` variables in `src/app.css`. Phone: "Whole week" (all days fit 390 px: 28 px time axis, label plate fills the block, room hidden, "+N" pinned bottom-right) or "One day, full names" (day strip with status squares, untruncated names and rooms, axis for that day only). Desktop: N-day week time-grid, names up to 4 lines plus room; details open in the side sheet. Time axis from `timeSlots`; breaks and lunch are labelled `--surface-2` background bands. No symbol legend: everything in the grid names itself. Events: picked = topic fill with label plate; split = topic fill, talk titles in time order; fixed (keynote) = `--surface-2` with an icon; rest = dashed; empty = outline with "Add". "+N liked" clash pill. Each event is focusable with a full spoken label (day, time, title, room, status). No gold. The List view is the screen reader's primary path. |
| Browse | `src/views/Browse.svelte`, opened by "Add" on an empty block: day switch, type chips, time slots, one plain list per slot (no boxes or badges), talks on demand, Add on every session and every talk, then one talk's page (abstract, authors, note, session). Outline button = can be added, solid ink = mine. Talk times are always labelled as estimates. |
| Badge | `.badge` pill, `--text-xs`, `--surface-2`. Topic badges add `.dot dot-N`. |
| Compare result | Shared topics as a short labelled bar, shared sessions as a list, "go together" as cards. |
| Ring and recap card | One dial: an inner ring with one segment per block, grouped by day, and outside it one thin line per session on offer in that block. The user's session is the thick topic-coloured line, joined to its block by a spoke. Text sits in the corners the circle leaves free; numbers are small annotations, not the hero. "Other topics" is `ink-3` here so it stands out from the thin lines. Exported PNGs embed Inter. The card is a standalone 1080 × 1080 image, so its colours are literal values, mirrored in `src/lib/recap.ts` (`CARD`, `TOP_COLOURS`; a test checks they match the tokens). |
| Empty and loading | One sentence plus one action. No illustrations. |

## Checklist (every screen)
- [ ] Only token values: no stray hex codes, font sizes or spacing.
- [ ] Colour appears only for topics; everything else is ink and greys.
- [ ] One clear primary action per screen.
- [ ] Text contrast passes WCAG AA (axe, plus `tokens.test.ts`).
- [ ] Every interactive element has a visible focus ring and is at least 44 px.
- [ ] Nothing depends on hover. Every gesture has a button.
- [ ] No gradients, no heavy shadows, no emoji as icons.
- [ ] Stays light when the system is in dark mode.
- [ ] No horizontal page scroll at 390 px wide, including the week calendar.
- [ ] Spoken labels start with the visible text (WCAG 2.5.3 Label in Name).
