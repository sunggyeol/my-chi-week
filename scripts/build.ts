// Data job (local run). raw revision in data/raw/<edition>/ -> slim files in public/data/<edition>/.
// Usage: tsx scripts/build.ts [edition ...]   (default: chi2026 sandbox)
// Writes: meta.json, day-*.json, abstracts-*.json, version.json, changes-<build>.json (when something changed),
// and data/themes/<edition>-review.csv for hand-checking themes.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { ATTRIBUTION, loadEdition } from './lib/feed.ts';
import { buildEdition, diffSessions, type DayFile, type SlimSession } from './lib/build.ts';

const RAW = 'data/raw', OUT = 'public/data', THEMES_DIR = 'data/themes';
const editions = process.argv.slice(2).length ? process.argv.slice(2) : ['chi2026', 'sandbox'];
const readJson = <T,>(p: string, fallback: T): T => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : fallback);
const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const csvCell = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

const allOverrides = readJson<Record<string, Record<string, string>>>(join(THEMES_DIR, 'overrides.json'), {});

for (const edition of editions) {
  const { feed } = loadEdition(RAW, edition);
  const feedRevision = readJson<{ revision?: number }>(join(RAW, edition, 'version.json'), {}).revision ?? 0;
  // Areas from scripts/train-areas.py; items missing there (e.g. added later) are classified in the build.
  const areas = readJson<{ areas?: Record<string, [string, number][]> }>(join(THEMES_DIR, `areas-${edition}.json`), {}).areas ?? {};
  const res = buildEdition(feed, { edition, feedRevision, overrides: allOverrides[edition] ?? {}, areas });
  const dir = join(OUT, edition);

  // Previous build, for the change list and build number.
  const prevVersion = readJson<{ build?: number; files?: Record<string, string> } | null>(join(dir, 'version.json'), null);
  const prevSessions: SlimSession[] = prevVersion
    ? readdirSync(dir).filter((f) => /^day-.*\.json$/.test(f)).flatMap((f) => readJson<DayFile>(join(dir, f), { sessions: [] } as unknown as DayFile).sessions)
    : [];

  const files: Record<string, string> = {
    'meta.json': JSON.stringify(res.meta),
    ...Object.fromEntries(res.days.map((d) => [`day-${d.date}.json`, JSON.stringify(d)])),
    ...Object.fromEntries(res.abstracts.map((a) => [`abstracts-${a.date}.json`, JSON.stringify(a)])),
  };
  const hashes = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, hash(v)]));
  const unchanged = prevVersion?.files && JSON.stringify(prevVersion.files) === JSON.stringify(hashes);
  const build = unchanged ? prevVersion!.build! : (prevVersion?.build ?? 0) + 1;

  let changesFile: string | undefined;
  if (prevVersion && !unchanged) {
    const changes = diffSessions(prevSessions, res.days.flatMap((d) => d.sessions));
    if (changes.length) {
      changesFile = `changes-${build}.json`;
      files[changesFile] = JSON.stringify({ schema: 1, edition, licence: ATTRIBUTION, fromBuild: prevVersion.build, build, changes });
    }
  }

  // Replace day/abstract files wholesale (a removed day must disappear); keep older change lists.
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir)) if (/^(day|abstracts)-.*\.json$/.test(f) && !(f in files)) rmSync(join(dir, f));
  for (const [f, body] of Object.entries(files)) writeFileSync(join(dir, f), body);
  const changeLists = readdirSync(dir).filter((f) => /^changes-\d+\.json$/.test(f)).sort((a, b) => parseInt(a.slice(8)) - parseInt(b.slice(8)));
  writeFileSync(join(dir, 'version.json'), JSON.stringify({
    schema: 1, edition, build, feedRevision, licence: ATTRIBUTION,
    files: hashes, changes: changeLists,
  }, null, 1));

  // Theme review CSV (derived data: CC BY-NC-SA 4.0).
  mkdirSync(THEMES_DIR, { recursive: true });
  const rows = [...res.themeRows].sort((a, b) => a.category.localeCompare(b.category) || a.margin - b.margin);
  writeFileSync(join(THEMES_DIR, `${edition}-review.csv`), [
    `# ${ATTRIBUTION} Review: set a theme id per session in data/themes/overrides.json under "${edition}".`,
    'sessionId,category,theme,score,runnerUp,runnerUpScore,margin,overridden,name',
    ...rows.map((r) => [r.sessionId, r.category, r.theme ?? '', r.score, r.runnerUp ?? '', r.runnerUpScore, r.margin, r.overridden ? 1 : '', r.name].map(csvCell).join(',')),
  ].join('\n') + '\n');

  // Summary.
  const gz = (s: string) => gzipSync(s).length;
  const kb = (n: number) => `${(n / 1024).toFixed(0)}KB`;
  const papersRows = res.themeRows.filter((r) => r.category === 'papers');
  const weak = papersRows.filter((r) => !r.theme || r.margin < 0.02).length;
  const counts = new Map<string, number>();
  for (const r of papersRows) counts.set(r.theme ?? '(none)', (counts.get(r.theme ?? '(none)') ?? 0) + 1);
  console.log(`\n${edition}: build ${build}${unchanged ? ' (unchanged)' : ''}, feed rev ${feedRevision}, ${res.meta.blocks.length} blocks, ${res.days.length} day files${changesFile ? `, ${changesFile}` : ''}`);
  for (const d of res.days) console.log(`  day-${d.date}: ${d.sessions.length} sessions, ${Object.keys(d.papers).length} papers, ${kb(files[`day-${d.date}.json`].length)} / ${kb(gz(files[`day-${d.date}.json`]))} gz; abstracts ${kb(gz(files[`abstracts-${d.date}.json`]))} gz`);
  console.log(`  paper-session themes: ${[...counts].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ')}`);
  console.log(`  weak or no theme (margin < 0.02): ${weak}/${papersRows.length} paper sessions; overall themed ${res.themeRows.filter((r) => r.theme).length}/${res.themeRows.length}`);
  if (res.warnings.length) console.log(`  warnings (${res.warnings.length}): ${res.warnings.slice(0, 6).join(' | ')}${res.warnings.length > 6 ? ' | …' : ''}`);
}
