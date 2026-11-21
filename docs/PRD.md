# My CHI Week PRD

Nov 20, 2026 · @Sunggyeol Oh

## Overview

My CHI Week is a website that works as a web app in any phone or desktop browser, with nothing to install, and turns the CHI 2027 programme into a personal week calendar, built by swiping session cards, compared face to face with a QR bump, and shared afterwards as a 1:1 recap card. It is our entry to the [CHI 2027 Digital Experience Competition](https://chidigitalexperience.org/), with the prototype due December 4, 2026 at 23:59 UTC−12 (Anywhere on Earth).

**Problem.** CHI runs dozens of sessions in parallel in every 90-minute block. Attendees, first-timers above all, struggle to see what kinds of sessions they care about and when those sessions happen, and the official app is built for lookup, not for planning or meeting people.

**Pitch.** Swipe to tell us what you like, see your week as one picture, bump phones to find sessions to go to together, and leave with a card worth posting.

**Goals**

- Get a new attendee from zero to a planned week in under 5 minutes.
- Make parallel-session conflicts visible and easy to resolve, block by block.
- Help two people find shared interests and a session to attend together in under 30 seconds.
- Produce a shareable recap image that is accurate, accessible, and credits ACM CHI.

**Non-goals**

- Replacing the official programme app (full search, maps, paper PDFs).
- Accounts, or any attendee data on a server; our server side handles public programme data only.
- Recommending papers with a runtime LLM; topics are computed ahead of time.

## Users and use cases

The primary user is a first-time or early-career attendee; returning researchers are served by the same flows with fewer steps.

| User | Need | What they do in the app |
| --- | --- | --- |
| First-timer | Understand what CHI offers and not miss their community | Learns session types, swipes a short deck, gets a starter week |
| PhD student | Balance their subfield with exploring, meet peers | Resolves conflicts per block, bumps with people at posters and meet-ups |
| Returning researcher | Plan fast around talks they already know | Skips the deck, picks per block, exports to their calendar |
| Anyone after CHI | Share and remember the week | Exports the recap card and saved papers |

**Moments of use**

1. **Before CHI (weeks out):** swipe, build the week, share a "My CHI plan" card.
2. **During CHI:** a Now view of the current and next block, a bump with a new contact, quick replanning when a session moves.
3. **After CHI:** mark what was attended, share the "My CHI rewind" card, export saved papers.

## Features

Four features carry the product: swipe to discover, a week calendar to plan, a QR bump to connect, and a recap card to share, plus a handoff that moves a plan between desktop and phone without an account. Priorities: P0 must ship in the December 4 prototype, P1 by the March 26 final, P2 only if time allows.

### F1. Swipe discovery (P0)

The unit of choice is the session; the unit of saving is the paper.

- **Start:** the user picks 3 to 5 interest chips (topics and session types such as Papers, Workshops, Meet-Ups, Panels, Demos).
- **Card = one session:** name, type, day and block, room, topic tag, and 3 to 4 paper titles from the session.
- **Gestures:** swipe right = interested, left = skip, tap a paper title = save that paper. Every gesture has a visible button and a keyboard equivalent.
- **Deck order:** best topic match first, with about 1 in 5 cards from outside the chosen topics for serendipity. A round ends after about 30 cards; the user can continue.
- **Returning users** can skip the deck and go straight to the calendar; anyone who skips it gets a starter week built from their interest chips, so the first useful screen arrives within a minute.

### F2. Week calendar (P0)

The calendar answers two questions at a glance: what kind of sessions am I going to, and when.

- **Week overview:** days as columns (5) and 90-minute blocks as rows (4 to 5 a day), fitting one phone screen. Each cell shows the chosen session's topic colour, a "+N" badge when other liked sessions clash, or an empty outline when free.
- **Block sheet:** tapping a cell lists every session in that block, liked ones first, filterable by type chips, grouped by floor, with room capacity and Open Door or Invite Only badges for workshops. One tap picks the session for that block.
- **Day view:** a vertical timeline of one day with breaks and lunch, for use on site.
- **Now mode (P1):** during CHI the current and next block open by default.
- **Paper-level times (P1):** if the order of papers in a session matches the talk order, show an estimated time per paper so people can hop sessions.
- **Export (P1):** add picked sessions to the phone calendar as an .ics file.
- **Change alerts (P1):** when the live feed moves a saved session, flag it in the calendar.

### F3. Bump to compare (P0)

Two people at a poster or meet-up compare plans in seconds, with no server. People who cannot or prefer not to meet in person can compare by sharing the same profile as a link.

- **Show:** the app displays a QR code holding a compact profile: topic mix, liked session IDs, and an optional display name or handle.
- **Scan:** the other person scans it with their phone's camera app, which opens the comparison in the browser; a short typed code is the fallback.
- **Result:** shared top topics, sessions both people liked, and "go together" suggestions: blocks where both picked the same session or both are free and a shared-interest session is on.
- **Keep:** the contact is saved on the device only, and the count feeds the recap card's "people met".

### F4. Recap card (P0)

A 1080 x 1080 image ready for LinkedIn, in two versions.

- **My CHI plan** (before): planned blocks and topic mix.
- **My CHI rewind** (after): attended blocks, papers saved, people met, topics explored.
- **Hero visual:** a week ring with one segment per 90-minute block, coloured by the user's top 3 topics, other topics in grey, free blocks as outlines; the count of blocks in the centre.
- **Text:** the title (My CHI plan or My CHI rewind), a legend of the top topics, and four numbers.
- **Footer:** the required ACM CHI 2027 programme credit and the licence.
- **Alt text:** the app writes a description of the card that the user can paste into LinkedIn's alt text field.

### F5. First-timer guide (P1)

A short, skippable explainer of CHI session types (what a Meet-Up is, what Open Door means), shown before the deck.

### F6. Plan on desktop, carry on phone (P0)

People often plan on a laptop and use the phone on site. With no accounts, the desktop shows the plan as a QR code or link; scanning it opens the same plan on the phone. The same link doubles as a backup (see Technical approach).

### Prototype scope for December 4

The form asks which parts are functional and which are mocked, so we decide that now and say it plainly.

| Part | Prototype state |
| --- | --- |
| Data job on CHI 2026 and sandbox data | Functional |
| Swipe deck with interest chips and starter week | Functional |
| Week calendar, block sheet, day view, phone and desktop layouts | Functional |
| Plan link and QR handoff between devices | Functional (shares its encoder with the bump) |
| QR bump and compare, plus compare by link | Functional |
| Recap card PNG with generated alt text | Functional |
| Text twins, keyboard and screen reader support, privacy note | Functional |
| Now mode | Functional on a simulated clock, since no conference is running |
| Change alerts | Demonstrated with a hand-made revision of the 2026 data |
| Topic themes | First pass, hand-checked labels |
| Calendar export (.ics), in-app scanner, first-timer guide | Planned for the accepted stage |

## Technical approach

Our server side handles only public programme data; every piece of personal data stays in the browser that created it. The feed gives programme data only and [suggests](https://chidigitalexperience.org/programme-data/) keeping personalisation in memory or on the device, and the [judging page](https://chidigitalexperience.org/judging/) names collecting no personal data, or only on the user's device, as the simplest way through the data protection hurdle. The submission form will ask what personal data the app collects; our answer is none on our side.

### Platform: one responsive web app for phone and desktop

- **No install required.** The site opens from a link or QR code and is fully usable in the browser. "Add to Home Screen" is offered as an option, never required.
- **Two layouts, one codebase.** Under about 768 px wide: one day at a time with the week grid as a compact overview, bottom sheets for block details, swipe deck full screen. On desktop: the full 5-day grid with a side panel for the selected block, the deck as a centred card with arrow-key controls.
- **Every gesture has a non-gesture twin:** swipe = buttons and Left/Right keys; long press = a menu button; scan = a typed code.
- **Browsers to support:** iOS Safari, Android Chrome, desktop Chrome, Safari, Firefox and Edge, latest two versions.
- **Performance target:** usable in under 3 seconds on a mid-range phone on conference Wi-Fi, then fully offline from cache.

### Data pipeline

1. **Data job on our side.** A scheduled serverless job (for example a Cloudflare Worker cron) checks the feed's `version.json` once a minute with a unique `?t=` query and `cache: 'no-store'`, as the feed asks. When the revision number changes, it fetches the immutable revision file named there, never `latest.json` in a loop.
2. **Process once, for everyone.** The job keeps only the fields the app uses, attaches the topic themes, splits the data by day, computes a change list (moved rooms and times, new or removed sessions), and publishes it all as static files with its own small version file.
3. **Serve from a CDN.** Browsers load the processed files from our static host, never the raw feed. This removes the CORS question, keeps phones from parsing a multi-megabyte file, and replaces thousands of clients polling the feed with one job.
4. **Browser updates.** While open, the app checks our version file once a minute and fetches only the files that changed; parsing runs in a Web Worker.
5. **Diff and alert.** Session IDs are stable within an edition, so a changed room or time for a saved session is flagged in the calendar from the change list.
6. **Themes for new content.** Papers added mid-conference get a theme in the job by keyword match, or fall back to their session's theme.
7. **Fallback.** If our job or host fails, the app keeps the last cached data and can read the official feed directly if browser requests to it are allowed.

The app needs these joins from the feed ([schema](https://chidigitalexperience.org/data/schema/v1.json)):

| Need | Join |
| --- | --- |
| When a session runs | session.timeSlotId to timeSlots (start and end, epoch ms) |
| Standalone events (keynotes, receptions) | events carry their own start and end |
| Where | session.roomId to rooms (name, capacity), rooms to floors |
| What kind | session.typeId to contentTypes (Paper, Workshop, Meet-Up, and so on) |
| Papers in a session | session.contentIds to contents (title, abstract, keywords, authors, DOI link) |
| Authors | contents.authors to people (name, affiliations) |
| Awards | contents.recognitionIds to recognitions |

### Storage without data collection

- **Where:** IndexedDB in the user's browser holds picks, liked sessions, saved papers, contacts from bumps, and the recap text. Nothing is sent anywhere.
- **Ask to keep it:** the app calls `navigator.storage.persist()` so the browser is less likely to clear it.
- **iOS Safari risk:** Safari may delete a site's stored data after 7 days without a visit, and attendees often plan weeks ahead. Mitigation: the backup link below, shown after planning, plus a reminder on each visit.
- **Delete everything:** one button clears all stored data.

### Cross-device handoff without accounts

Phone and desktop are different browsers with separate storage, so the plan has to travel by hand.

- **Plan link:** the app encodes the plan (picked session IDs, liked IDs, saved paper IDs) into the part of the URL after `#`. Browsers never send that part to the server, so the host never sees it.
- **Desktop to phone:** the desktop shows the plan link as a QR code; the phone camera scans it and the phone opens the app with the plan loaded.
- **Backup:** the same link can be copied, emailed to oneself, or saved; opening it restores the plan. A JSON export and import covers very large plans.
- **Merge rule:** when a link arrives and a plan already exists, the app asks: replace, or merge.

### QR bump

- **Payload:** a short URL whose `#` part holds a compact profile: edition, topic mix, liked session IDs (sorted and delta-encoded), and an optional display name. Target: under about 500 characters so the QR stays easy to scan.
- **Scanning:** the default is the phone's own camera app, which opens the link in the browser, so no in-app scanner is needed. An in-app scanner is a P1 extra for people using the home-screen version.
- **iOS caveat:** a home-screen web app on iOS keeps its storage apart from Safari, so a link opened by the camera lands in Safari without the plan. We will either keep the main flow in the browser, or add the in-app scanner for home-screen users. Test early.
- **Compare:** done entirely on the receiving phone against its own stored profile. The contact is saved only if the user taps Save.
- **Untrusted input:** every incoming payload is validated against a strict format and size limit before use.

### Recap card export

- The card is drawn as SVG, rendered to a 1080 x 1080 canvas after fonts load, and saved as PNG on the device.
- On phones, the Web Share API opens the share sheet with the image attached; on desktop, the image downloads. The user then posts it to LinkedIn and pastes the generated alt text.

### Hosting, privacy and security

- **Host:** a static host and CDN on HTTPS (for example Cloudflare Pages with a Worker cron, or GitHub Pages with a separate job). The host's default access logs (IP addresses) are the only user-related data that reaches a server; we keep no logs of our own.
- **Read-only server side:** the data job takes no user input, sets no cookies, and has no endpoint that accepts data from the app. Plans, likes and contacts never leave the device except through a QR code or link the user chooses to show.
- **No third parties at runtime:** no analytics, no ad or social scripts, fonts self-hosted rather than loaded from Google Fonts.
- **Content Security Policy:** scripts only from our own origin; connections only to our origin and, for the fallback, `chidigitalexperience.org`.
- **Feed text is untrusted:** always rendered as text, never as HTML.
- **Dependencies:** few, pinned, and audited in CI. AI-assisted code is allowed by the [FAQ](https://chidigitalexperience.org/faq/); we review everything we ship.
- **Licence and code:** the app's code is open source (MIT or similar). The processed data and theme table are published under CC BY-NC-SA 4.0, as ShareAlike requires.

### Testing

- **Data:** run against the [sandbox feed](https://chidigitalexperience.org/programme-data/), which is seeded with long author lists, non-Latin scripts, nulls, and overlapping sessions.
- **Updates:** fetch the sandbox, note the revision, wait for a new one, and confirm the app picks it up.
- **Devices:** real iOS and Android phones plus desktop browsers, with automated end-to-end tests in a headless browser.
- **Accessibility:** automated audits plus manual screen reader passes (VoiceOver, TalkBack, NVDA).
- **Early checks:** run the data job against the sandbox and CHI 2026 feeds, and check whether the official feed allows browser requests from another site (CORS) for the fallback path.

### Architecture

[embedded content: architecture · programme data on our side, personal data on device]

Our data job and host handle only public programme data and app files; the browser never calls the raw feed in normal use; picks, saves and contacts live in the browser and move between devices only through a QR code or link the user chooses to show.

## Accessibility, privacy and licence

Accessibility is a quarter of the score and privacy and open source are pass/fail, so all three are built in from the first prototype, not added at the end.

**Accessibility (target: WCAG 2.2 AA)**

- Every visual has a text equivalent: the week grid has a list view, the ring has a one-sentence summary, the recap card has generated alt text.
- Swipe is never the only input: buttons, keyboard, and screen reader actions do the same thing.
- Colour is never the only cue: at most 3 topic colours plus grey, checked for colour-vision deficiency, always paired with a text label.
- Touch targets of at least 44 x 44 px, support for larger system text, and reduced motion when the phone asks for it.
- The QR bump has a typed-code fallback for people who cannot use the camera.

**Inclusion beyond compliance** (aimed at the inclusion and accessibility award)

- **Rest counts as a plan.** Free blocks are marked as chosen rest, not gaps; a plan with breaks shows as complete. This lowers pressure for people who tire easily or find conferences overwhelming.
- **One block at a time.** A focused view shows only the current decision, for people who find a full week grid too much at once.
- **Compare without meeting.** The bump also works as a shareable link, so people who cannot or prefer not to meet in person can still compare plans.
- **Plain language.** Session types and badges (Open Door, Invite Only, Meet-Up) are explained in one sentence each.
- **Low bandwidth, older phones.** Data is split by day and cached, so the app loads small and works offline.
- **Names as written.** Non-Latin scripts and very long author lists render correctly; tested on the sandbox feed.
- **Venue information.** Room capacity on every session, and a link to CHI's own accessibility information where the feed provides one.
- **Accessibility statement.** A page listing the conformance target, the assistive technologies tested, known issues, and a contact.
- **Captioned video with transcript** for the submission.
- **Pilot with assistive technology users:** we will try to include at least two participants who use a screen reader or other assistive technology.

**Privacy (pass/fail hurdle)**

- No accounts and no analytics; all user data stays on the device, and our server side processes public programme data only.
- A QR profile is shared only when the user chooses to show it, and holds no more than topic mix, liked session IDs, and an optional name.
- One button deletes everything stored by the app.
- Any user study or usage logging needs separate opt-in consent and IRB approval.

**Licence and attribution**

- The programme data is [CC BY-NC-SA 4.0](https://chidigitalexperience.org/programme-data/): credit ACM CHI 2027 visibly in the app and on every recap card, no commercial use of the data, and share derived data (processed files, theme table) under the same licence. The [FAQ](https://chidigitalexperience.org/faq/) confirms NonCommercial restricts reuse of the data, not our code or app.
- The app's code is public under an open source licence, as the [judging rules](https://chidigitalexperience.org/judging/) require.

## Judging and scoring strategy

Three quarters of the score sits in three equal criteria (user experience, novelty, inclusion and accessibility), so every feature must earn points in at least one of them and show it within the 5-minute video. Criteria and weights are from the [judging page](https://chidigitalexperience.org/judging/), checked November 20, 2026.

**Pass/fail hurdles: clear them visibly, not just technically**

| Hurdle | What the page says | How we make it obvious to the jury |
| --- | --- | --- |
| Open source | Codebase public under an open source licence | Public repository from the first commit, MIT licence, a readme that builds in one command |
| Security | No obvious vulnerabilities; jury may exclude unacceptable risk | Read-only server side, strict Content Security Policy, no user input to any server, dependency audit in CI, a short threat model and SECURITY.md in the repository |
| Data protection | Accepted teams confirm compliance; initial submissions show intent | No personal data collected or processed on our side; a one-screen privacy note in the app and a data inventory table in the readme |

**Scored criteria: what we build and what we show**

| Criterion | Weight | Where we earn it | Evidence in the submission |
| --- | --- | --- | --- |
| User experience | 25% | A planned week in under 5 minutes; a useful screen within 60 seconds of first open (skip the deck, get a starter week from interest chips); one-screen week view; works offline; same flows on phone and desktop | Pilot task times and SUS; video shows the full loop on a real phone |
| Novelty and creativity | 25% | The week ring as a personal glyph that is both a schedule and an identity; the QR bump with "go together" suggestions; the plan and rewind cards | First 30 seconds of the video lead with the ring and a two-phone bump |
| Inclusion and accessibility | 25% | Every visual has a text twin, every gesture a non-gesture twin, colour never alone; inclusion features beyond compliance (see the accessibility section) | Accessibility statement, automated audit, screen reader clip in the video, captioned video |
| Relevance to CHI use cases | 15% | Maps to the brief's own examples: onboarding first-timers, finding niche communities, serendipity, support before and after the conference | A table in the full description mapping each feature to a brief example |
| Technical execution | 10% | Follows the feed's polling guidance exactly, one data job instead of thousands of polling clients, robust to the sandbox's edge cases, offline-first | Repository readme, sandbox test results, Lighthouse scores |

**Award targets**

The jury gives category awards (examples on the page: best user experience, most innovative, best for inclusion and accessibility). We aim first at best for inclusion and accessibility, where a visualization-heavy app that is fully usable without sight or touch would stand out, and second at most innovative.

**Product targets for the pilot**

- First useful screen within 60 seconds of opening; median time to a planned week under 5 minutes.
- At least 80% of blocks either picked or deliberately left free.
- Two people complete a bump and see a shared session in under 30 seconds.
- SUS of 75 or higher; zero critical issues in automated accessibility audits; every core task done with a screen reader alone.

## Submission requirements

The prototype is submitted through one Microsoft Forms form on the [Enter page](https://chidigitalexperience.org/enter/) that cannot be saved partway, so we draft every answer before opening it. The site asks for a prototype or proof of concept, not a finished app.

**Prototype submission (due December 4, 2026, 23:59 UTC−12)**

| Item | Requirement | Our plan |
| --- | --- | --- |
| Live demo | Public URL, no login or invitation | Static host running on CHI 2026 data |
| Code | Public git repository and an open source licence | GitHub repository, MIT licence |
| Walkthrough video | Link, 5 minutes max | Swipe, calendar, bump, recap card, plus a short screen reader pass |
| App icon | Square, at least 512 x 512 px, committed to the repository | Week ring glyph |
| Tagline | 80 characters max | Draft before the form |
| One-line description | 150 characters max | Draft before the form |
| Full description | 500 words max | Condensed from Overview and Features |
| Audience | Which attendees the app is for | First-timers, students, returning researchers |
| Team | Members with affiliation, country or region, conflict-of-interest declaration if anyone is a CHI 2027 author, committee member or organiser | Confirm and declare (see open questions) |
| Technical and legal | Third-party libraries, APIs, models and AI tools; personal data collected or processed; IP confirmation; data protection commitment | List dependencies; state that no personal data is collected on our side |
| Optional | Accessibility features, AI components, which parts are functional versus mocked | Fill all three; be explicit about anything mocked |
| Availability | App and repository reachable until at least end of January 2027 | Keep host and repository live |

**Submission copy (drafts)**

- **Tagline (54 of 80 characters):** Swipe, plan, bump, share: your CHI week in one picture
- **One-line description (142 of 150 characters):** A no-install web app that turns the CHI programme into a personal week, finds sessions to attend with new people, and makes a shareable recap.
- **Full description (500 words max), in this order:** the problem of parallel sessions (about 60 words); what the app does (150); a feature-to-brief mapping (100); accessibility and inclusion (100); privacy and how it is built (90).

**Walkthrough video (5 minutes max, captioned)**

| Time | Scene | Criterion it serves |
| --- | --- | --- |
| 0:00 to 0:30 | The week ring, then two phones bump and show a shared session | Novelty |
| 0:30 to 1:30 | First open on a phone: interest chips, a few swipes, starter week | User experience |
| 1:30 to 2:30 | Week calendar: a clash, the block sheet, day view; the same plan on desktop, handed to the phone by QR | User experience, relevance |
| 2:30 to 3:15 | Bump in full: shared topics and "go together" suggestions; compare by link | Novelty, relevance |
| 3:15 to 4:00 | Screen reader through the calendar and the card's alt text; keyboard swiping; large text | Inclusion and accessibility |
| 4:00 to 4:40 | Recap card made and shared; note that nothing left the device | Novelty, data protection |
| 4:40 to 5:00 | How it is built: data job, offline, open source repository | Technical execution |

**Accepted stage (only if selected)**

The [accepted teams page](https://chidigitalexperience.org/accepted-teams/) opens its form after notification at the end of January 2027; the competition site lists March 26, 2027 as the due date.

- **Technical:** production URL on the live CHI 2027 feed, update handling, a scaling plan, security confirmation, incident and backup contacts.
- **Package:** updated walkthrough video, one-page summary, signed consent form, showcase acknowledgement.
- **Data and privacy:** privacy checklist, consent flow confirmation, data retention confirmation.
- **Ongoing:** a jury walkthrough, the post-event retrospective, and disclosure of significant changes.

## Risks and open questions

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Keywords and abstracts are sparse in the feed | Topic themes are weak, so the swipe deck and ring lose meaning | Audit the 2026 file first; fall back to session names for topics |
| CHI 2027 block structure differs from 2026 | Calendar layout breaks | Build the grid from timeSlots, never hard-code 5 x 4 |
| Camera scanning is unreliable in mobile browsers | Bump fails on site | Typed short-code fallback; test on iOS Safari and Android Chrome |
| Overlap with the official app | Lower novelty score | Stay focused on planning, bump, and recap; leave search and maps to the official app |
| Attendance is self-reported | Rewind numbers are rough | Label them as "marked attended" and keep them editable |
| iOS Safari clears site data after 7 days without a visit | Plans made weeks ahead disappear | Request persistent storage; prompt users to save the plan link; restore from it |
| iOS home-screen apps keep storage apart from Safari | A scanned bump or plan link opens without the user's plan | Keep the main flow in the browser; add an in-app scanner for home-screen users; test in November |
| Feed may not allow requests from other sites (CORS) | No live updates in the browser | Check in week 1; fall back to scheduled rebuilds of the slim JSON; ask the organisers |

**Open questions**

- [ ] Team size and eligibility: still not stated; the form only asks for members, affiliations, and country. Ask app@chi2027.acm.org if needed.
- [ ] Conflict of interest: confirm whether a team member counts as a CHI 2027 author and declare it on the form.
- [ ] Deadline wording: the CHI site and the Enter page give December 4 but also say the deadline "has passed"; confirm with the organisers.
- [ ] Data protection requirements are still being finalised; recheck before the accepted stage.
- [ ] Does the order of contentIds in a session match the talk order?
- [x] Product name: My CHI Week, shown with the CHI 2027 logo (credited on the About page).
- [ ] LLM credits are still pending sponsorship and aimed at shortlisted teams; do we want them at all?

## Links

Official pages and data feeds for the competition, in one place.

**Competition**

| Page | What it covers |
| --- | --- |
| [CHI 2027 competition page](https://chi2027.acm.org/digital-experience-competition/) | Brief, theme, dates on the main CHI site |
| [Competition site](https://chidigitalexperience.org/) | Overview, key dates, resources |
| [Judging](https://chidigitalexperience.org/judging/) | Pass/fail hurdles, scored criteria and weights, awards |
| [Accepted teams](https://chidigitalexperience.org/accepted-teams/) | Teams listed after selection |
| [FAQ](https://chidigitalexperience.org/faq/) | Common questions |
| Contact | app@chi2027.acm.org |
| [Enter page](https://chidigitalexperience.org/enter/) | What the prototype submission needs; hosts the form |
| [Submission form](https://forms.cloud.microsoft/e/8SBbmYZuRa) | Microsoft Forms; cannot be saved partway |

**Data**

| Resource | What it is |
| --- | --- |
| [Programme data guide](https://chidigitalexperience.org/programme-data/) | Feeds, update pattern, what is not provided, licence |
| [Schema reference](https://chidigitalexperience.org/programme-data/schema/) | Field-by-field description of each collection |
| [Schema JSON](https://chidigitalexperience.org/data/schema/v1.json) | Machine-readable schema (draft) |
| [Licence](https://chidigitalexperience.org/data/LICENCE) | CC BY-NC-SA 4.0 text and attribution line |
| [CHI 2027 feed](https://chidigitalexperience.org/data/chi2027/latest.json) | Live programme, available from April 2027 |
| [CHI 2027 version file](https://chidigitalexperience.org/data/chi2027/version.json) | Poll this for revision changes |
| [CHI 2026 feed](https://chidigitalexperience.org/data/chi2026/latest.json) | Real data, frozen; our development base |
| [CHI 2025 feed](https://chidigitalexperience.org/data/chi2025/latest.json) | Real data, frozen |
| [CHI 2024 feed](https://chidigitalexperience.org/data/chi2024/latest.json) | Real data, frozen |
| [CHI 2023 feed](https://chidigitalexperience.org/data/chi2023/latest.json) | Real data, frozen |
| [Sandbox feed](https://chidigitalexperience.org/data/sandbox/latest.json) | Synthetic, CHI 2027 scale, seeded with edge cases |
