# Submission prep (prototype, due 2026-12-04 23:59 UTC−12)

The form cannot be saved partway, so draft every answer here first.

## Copy
- **Tagline (54/80):** Swipe, plan, bump, share: your CHI week in one picture
- **One-liner (142/150):** A no-install web app that turns the CHI programme into a personal week, finds sessions to attend with new people, and makes a shareable recap.
- **App icon:** `public/icon-512.png` (week ring glyph; regenerate with `npx tsx scripts/make-icon.ts`).

## Functional vs mocked
| Part | State |
| --- | --- |
| Data job (chi2026, sandbox), themes, change list | Functional, run locally. Scheduled job: not deployed yet |
| Swipe deck, interest chips, starter week | Functional |
| Week grid, list view, block sheet, day view, one-block view | Functional |
| Plan link, QR handoff, JSON backup | Functional |
| QR bump, compare by link or pasted code | Functional (camera app scans; no in-app scanner) |
| Recap card PNG, Web Share, alt text | Functional |
| Now mode | Functional on a simulated clock (`?now=`) |
| Change alerts | Demonstrated with `?edition=chi2026-demo&since=1` |
| Topic themes | First pass, 23 paper sessions hand-checked |
| .ics export, in-app scanner, first-timer guide as onboarding | Not built (the About page explains session types) |

## Third-party code
Runtime: `idb-keyval`, `qrcode-generator`. Build/dev: Vite, Svelte 5, svelte-check, TypeScript, tsx, Ajv. No APIs, no models at runtime. AI-assisted coding (Claude Code), reviewed by the team.

## Personal data
None collected or processed on our side. All user data stays in the browser. See the README data inventory.

## Walkthrough video shot list (5:00 max, captioned)
| Time | Shot | Setup |
| --- | --- | --- |
| 0:00–0:30 | Recap ring, then two phones: A shows bump QR, B scans, comparison appears | Two phones with different likes; B's camera app |
| 0:30–1:30 | First open: chips, 5 swipes (one by keyboard), starter week | Fresh browser profile |
| 1:30–2:30 | Week grid with a "+N" clash, block sheet, day view; desktop plan → phone via plan QR | Desktop at 1440 px + phone |
| 2:30–3:15 | Compare result in full, then compare by pasted link | Contact's link ready |
| 3:15–4:00 | VoiceOver through week List view and recap alt text; arrow-key swiping; 200% text | iPhone VoiceOver on |
| 4:00–4:40 | Save/share recap PNG, paste alt text; "nothing left the device" | LinkedIn draft (do not post) |
| 4:40–5:00 | Data job + repo + `?edition=sandbox` edge cases | Terminal + GitHub |

## Before submitting
- [ ] Deploy `dist/` to a static host on HTTPS. Send the CSP as a header plus `frame-ancestors 'none'`.
- [ ] Public repository, MIT licence visible.
- [ ] Automated accessibility audit (axe) at phone and desktop widths. Fix criticals.
- [ ] Screen reader passes: VoiceOver (iOS), TalkBack, NVDA.
- [ ] Real-device test of camera scan → bump on iOS Safari and Android Chrome.
- [ ] Team, affiliation, conflict-of-interest declaration.
