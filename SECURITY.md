# Security

## Reporting
Please open a private security advisory on the repository, or email the maintainer listed there. Do not file public issues for vulnerabilities.

## Threat model (short)

**What we hold:** nothing personal on any server. The server side is a static host serving public programme data (CC BY-NC-SA 4.0) plus the app files. Personal data (picks, likes, saved papers, contacts, notes, recap text) lives only in the user's browser (IndexedDB).

| Asset / entry point | Threat | Mitigation |
| --- | --- | --- |
| Programme feed text (titles, abstracts, names) | Injected HTML or script, bidi or zero-width tricks | The data job decodes entities and strips control, bidi-override and zero-width characters (`cleanText`). The app renders feed text only as text: no `{@html}`, no `innerHTML`. Links are limited to https (`safeUrl`, `doiUrl`). |
| Incoming plan and bump links (`#plan=`, `#bump=`), pasted codes, JSON files | Malformed or oversized payloads, crafted IDs, name spoofing | Strict grammar with size and count limits, and ID bounds (`src/lib/link.ts`, tested with hostile inputs). A second pass drops IDs that are not in the programme. Names are stripped of control characters, capped at 40 chars and shown as text. JSON imports are capped at 200 KB and checked field by field. |
| URL fragment in the address bar | Plan data visible in history or shoulder-surfing | The app reads the fragment once and removes it with `history.replaceState`. Fragments are never sent to the server. |
| Third-party code at runtime | Supply chain, tracking | None at runtime. There are 2 runtime dependencies (`idb-keyval`, `qrcode-generator`), pinned exactly. Fonts are system fonts. No analytics, cookies or external requests except the optional official-feed fallback. |
| Page itself | XSS, clickjacking, data exfiltration | A strict CSP is injected at build time (`vite.config.ts`): `script-src 'self'`, `style-src 'self'`, `connect-src 'self' https://chidigitalexperience.org`, `object-src 'none'`, `form-action 'none'`, `base-uri 'self'`. The host must also send `frame-ancestors 'none'` as a header. `referrer` is `no-referrer`. |
| Service worker | Serving stale or poisoned content | Same-origin GET only. Immutable files are keyed by content hash, and `version.json` is never cached. |
| Data job | Feed abuse, broken feed | It reads only `version.json` (≥ 30 s apart, `?t=` + `no-store`) and immutable revision files, and validates shape before building. It takes no user input and exposes no endpoints. |

**Out of scope:** the static host's own access logs (IP addresses), which we do not control or read.

**Dependency audit:** run `npm audit --omit=dev` in CI before each deploy.
