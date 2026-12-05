# My CHI Week

A no-install web app that turns the CHI 2027 programme into a personal week calendar.
It is an entry to the CHI 2027 Digital Experience Competition. See `docs/PRD.md`.

- Live app: https://my-chi-week.my-chi-week.workers.dev
- Walkthrough video (3 min): https://youtu.be/gLaRKWkJUaA

Programme data © ACM CHI 2027, licensed under CC BY-NC-SA 4.0.

## What it does
Discover suggests talks for your research areas (tagged by a classifier trained on 30 years of CHI papers), day by day, with overlaps made clear. Your week shows what you added. After the conference, a recap card (plan or rewind of what you attended) is ready to share on LinkedIn with alt text. Compare plans face to face by QR. No install, no account.

## Data inventory

| Data | Where it lives | Leaves the device? |
| --- | --- | --- |
| Public programme (sessions, papers, rooms) | Our static host (`public/data/`), cached by the browser | Not applicable (public) |
| Picks, likes, skipped cards, saved papers, attended marks | Browser IndexedDB, on this device only | Only inside a plan link, QR code or file that you choose to share |
| Notes on papers | Browser IndexedDB, on this device only | Never |
| Interest chips, display name, recap line | Browser IndexedDB | The name goes into a bump code only if you type one |
| Contacts from bumps (their name, top topics, liked/picked session IDs) | Browser IndexedDB | Never |
| Anything about you on our server | Nothing | Not applicable |

"Delete everything" on the About page clears all of it. No cookies, no analytics, no third-party scripts.

## Status
- Step 1 (data audit) is done: see `docs/data-audit.md`.
- Step 2 (data job) runs locally: `npm run build:data` writes slim per-day JSON to `public/data/<edition>/`.
- Steps 3–9: app (Svelte 5 + Vite) with swipe deck, week calendar, bump/compare, recap card and about page. See `SECURITY.md` and `docs/submission.md`.

Testing options: `?edition=sandbox` (edge cases), `?edition=chi2026-demo&since=1` (change alerts), `?now=2026-04-14T11:30` (simulated Now mode).

```sh
npm install
npm run fetch   # one-shot download of version.json + revision files into data/raw/ (gitignored)
npm run audit   # writes docs/data-audit.md
npm run build:data      # slim data for chi2026 + sandbox -> public/data/
npm run demo:revision   # chi2026-demo edition with a hand-made revision and change list
npm run dev     # app at http://localhost:5173
npm run build   # production build in dist/ (deploy as static files)
npm test
```

App code is MIT (see `LICENSE`). Programme data and any data derived from it are CC BY-NC-SA 4.0.
