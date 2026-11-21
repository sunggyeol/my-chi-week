// One-shot, polite download: version.json first, then the immutable revision it names.
// No loops. Falls back to latest.json ONCE only if version.json is missing or has no revision_url.
// Usage: tsx scripts/fetch.ts [edition ...]   (default: chi2026 chi2025 sandbox)

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FEED_BASE } from './lib/feed.ts';

const RAW = 'data/raw';
const editions = process.argv.slice(2).length ? process.argv.slice(2) : ['chi2026', 'chi2025', 'sandbox'];
const HEADERS = ['access-control-allow-origin', 'cache-control', 'content-encoding', 'etag', 'last-modified', 'content-type', 'server'];
const pick = (r: Response) => Object.fromEntries(HEADERS.map((h) => [h, r.headers.get(h)]));
const bust = (u: string) => `${u}${u.includes('?') ? '&' : '?'}t=${Date.now()}-${Math.random().toString(36).slice(2)}`;

async function get(url: string, init: RequestInit = {}) {
  const r = await fetch(url, { cache: 'no-store', ...init, headers: { 'Accept-Encoding': 'gzip', ...init.headers } });
  return r;
}

const report: Record<string, unknown> = {};
for (const ed of editions) {
  const dir = join(RAW, ed);
  mkdirSync(dir, { recursive: true });
  const entry: Record<string, unknown> = {};
  const vr = await get(bust(`${FEED_BASE}/${ed}/version.json`), { headers: { Origin: 'https://example.com' } });
  entry.versionHeaders = { status: vr.status, ...pick(vr) };
  let version: { revision?: number; revision_url?: string } | null = null;
  if (vr.ok) {
    const text = await vr.text();
    writeFileSync(join(dir, 'version.json'), text);
    try { version = JSON.parse(text); } catch { version = null; }
  }
  // latest.json headers only: HEAD, so we never download it in a loop.
  const lh = await get(bust(`${FEED_BASE}/${ed}/latest.json`), { method: 'HEAD', headers: { Origin: 'https://example.com' } });
  entry.latestHeaders = { status: lh.status, ...pick(lh) };

  const usable = version?.revision_url && /^https:\/\/chidigitalexperience\.org\/data\//.test(version.revision_url);
  const url = usable ? version!.revision_url! : `${FEED_BASE}/${ed}/latest.json`;
  const out = usable ? `rev-${version!.revision}.json` : 'latest.json';
  entry.fallback = !usable;
  const r = await get(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const body = Buffer.from(await r.arrayBuffer());
  writeFileSync(join(dir, out), body);
  entry.file = join(dir, out);
  entry.url = url;
  report[ed] = entry;
  console.log(`${ed}: ${url} -> ${out} (${body.length} bytes)${usable ? '' : ' [FALLBACK latest.json]'}`);
}
for (const [name, path] of [['schema-v1.json', 'schema/v1.json'], ['LICENCE', 'LICENCE']]) {
  const r = await get(`${FEED_BASE}/${path}`);
  writeFileSync(join(RAW, name), Buffer.from(await r.arrayBuffer()));
}
writeFileSync(join(RAW, 'fetch-report.json'), JSON.stringify({ fetchedAt: new Date().toISOString(), editions: report }, null, 2));
