# Calendar component choice

Checked 2026-11-21 against our stack: Svelte 5.59, Vite 8, Tailwind v4, strict CSP.

| Criterion | EventCalendar (`@event-calendar/core`) | Schedule-X (`@schedule-x/svelte`) |
| --- | --- | --- |
| Version | 5.21.1 | adapter 3.0.0, calendar 4.9.1 |
| Svelte compatibility | **Written in Svelte 5**, depends on `svelte ^5.57.3` (we have 5.59). Exports Svelte source (`svelte` condition). | Adapter peers `@schedule-x/calendar ^3`, but the calendar is 4.9: **version mismatch**. The calendar itself runs on **Preact + @preact/signals + temporal-polyfill**, a second UI runtime inside our Svelte app. |
| Licence | MIT, all views free | MIT core; resource/scheduler views and several plugins are **premium (paid)** |
| Views | Day/week time grid, day grid, list, **resource time grid** (rooms as columns), all in core since v5 | Day/week/month, list. Resource view is premium |
| Theming | CSS variables (`--ec-*`) and class hooks; one stylesheet we can override or replace | Theme CSS variables; default theme package |
| Size (unpacked npm) | 0.59 MB, one package | 1.07 MB calendar + 0.62 MB Preact + signals + polyfill |
| Keyboard / screen reader | **Not tested yet**: the headless browser on this machine is broken (see report). Events render as focusable elements; it needs a hands-on pass. | Not tested, for the same reason |
| CSP | Inline `style` attributes set via the DOM (allowed by our CSP); no `eval` | Same, via Preact |

**Pick: EventCalendar v5.** It is native Svelte 5, MIT with every view we need free (including a rooms view), it themes through CSS variables, and it adds one dependency rather than a second framework.

**Plan once approved:** install `@event-calendar/core@5.21.1` (exact pin). Map `--ec-*` variables to our tokens and drop its default look. Use `slotMinTime`/`slotMaxTime` derived from `timeSlots` and breaks as background events. Keep our own accessible List view as the screen reader's primary path. Test keyboard and VoiceOver before we rely on its grid. If it falls short there, the fallback is our current hand-built grid restyled (no dependency).

**Installed 2026-11-21:** `@event-calendar/core@5.21.1` (exact pin), TimeGrid plugin only. Keyboard and screen reader behaviour is still untested in a real browser.
