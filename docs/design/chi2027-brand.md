# CHI 2027 brand colours (extracted)

Source files were downloaded once on 2026-11-21 into `docs/design/brand-src/` and read as text only. They are third-party files and are not used by the app. Colours only: we use none of the marks, artwork or layout.

## SVG artwork

| File | Values (count) | Notes |
| --- | --- | --- |
| `big-banner-logo2.svg` (chi2027.acm.org theme images) | `#f4b32b` ×2 (one as `stop-color`), `#294270` ×2 (one as `stop-color`), `#f16667` ×2 | Logo: gold, navy, coral |
| `chi2027-contoured-swoop4.svg` | `#f4b32b` (`stop-color`), `#fff` (`stop-color`), `#f16667`, `#ef7424`, `#e9a130`, `#e98b28`, `#e17cab`, `#d85274`, `#f5d5e4` | Gold-to-pink swoop |
| `chi2027-cityscape.svg` (chidigitalexperience.org) | `#eaa12f` ×2, `#e9a02e` ×2, `#e9a130`, `#ef7424`, `#e17cab`, `#d85274`, `#f5d5e4`, `#eadaac` | Bridge golds plus pinks |

## Site CSS (`wp-content/themes/chi2027-custom/style.css`)

| Value | Where |
| --- | --- |
| `#294270` | `#main-nav { background-color }`, `.main-navbar #navbar-main ul.sf-menu ul { background-color }`, home nav links `color` |
| `#0a5794` (×11), `#2067a4` (×7) | Link and accent colours (generic theme blues) |
| `#333`, `#eee`, `#fff` | Body text and backgrounds |
| `#fcb900` | Only in `home.html` as WordPress's default preset `luminous-vivid-amber`. This is not a brand value. |

No CSS custom properties define brand colours; the only theme variable is a spacing preset.

## Fonts
Body: system stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif`). No web font for headings was found. Our app keeps Inter (DESIGN.md).

## Verdict
- **Gold:** `#f4b32b`, the logo's and swoop's gold and the "bridge gold". The cityscape's `#eaa12f` is a slightly deeper shade of the same gold.
- **Dark:** `#294270`, a navy used in the logo and as the site's navigation background. It differs from our ink, so `--brand-ink: #294270`.
- The fallback `#F2B705` was **not** needed.
