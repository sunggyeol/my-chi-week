// Loads OUR slim files (public/data/<edition>/), never the raw feed. Polls our version.json once a minute
// while the tab is visible, and refetches only files whose hash changed.
import type { DayFile, Meta, Change } from '../../scripts/lib/build.ts';

export const EDITIONS = ['chi2026', 'sandbox', 'chi2026-demo'] as const;
export type Edition = (typeof EDITIONS)[number];
const POLL_MS = 60_000; // never below 30 s (CLAUDE.md)

interface Version { schema: 1; edition: string; build: number; feedRevision: number; files: Record<string, string>; changes: string[] }

/** ?edition= is user input: allowlist only. */
export function editionFromUrl(search = location.search): Edition {
  const e = new URLSearchParams(search).get('edition');
  return (EDITIONS as readonly string[]).includes(e ?? '') ? (e as Edition) : 'chi2026';
}

const base = (ed: Edition) => `${import.meta.env.BASE_URL}data/${ed}/`;

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json() as Promise<T>;
}

function isVersion(v: unknown): v is Version {
  const x = v as Version;
  return !!x && x.schema === 1 && typeof x.build === 'number' && typeof x.files === 'object' && x.files !== null && Array.isArray(x.changes);
}
function isMeta(v: unknown): v is Meta {
  const x = v as Meta;
  return !!x && x.schema === 1 && Array.isArray(x.blocks) && Array.isArray(x.days) && Array.isArray(x.themes);
}
function isDay(v: unknown): v is DayFile {
  const x = v as DayFile;
  return !!x && x.schema === 1 && typeof x.date === 'string' && Array.isArray(x.sessions) && typeof x.papers === 'object';
}

export interface PaperDetails { abstracts: Record<number, string>; affiliations: Record<number, string[]> }

class Programme {
  edition = $state<Edition>('chi2026');
  meta = $state<Meta | null>(null);
  days = $state<Record<string, DayFile>>({});
  changes = $state<Change[]>([]);
  build = $state(0);
  status = $state<'loading' | 'ready' | 'offline' | 'error'>('loading');
  error = $state<string | null>(null);
  #details = new Map<string, PaperDetails>();
  #hashes: Record<string, string> = {};
  #timer: ReturnType<typeof setInterval> | undefined;

  async load(edition: Edition) {
    this.edition = edition;
    try {
      await this.#sync();
      this.status = 'ready';
    } catch (e) {
      // The service worker may still serve cached files; if even that fails, say so plainly.
      this.status = this.meta ? 'offline' : 'error';
      this.error = e instanceof Error ? e.message : String(e);
    }
    this.#startPolling();
  }

  async #sync() {
    const b = base(this.edition);
    const v = await getJson<unknown>(`${b}version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!isVersion(v)) throw new Error('version.json has an unexpected shape');
    if (v.build === this.build) return;
    const changed = Object.keys(v.files).filter((f) => v.files[f] !== this.#hashes[f] && !f.startsWith('abstracts-'));
    // Hash in the query: immutable per content, so HTTP and service-worker caches are safe.
    const fetchFile = (f: string) => getJson<unknown>(`${b}${f}?h=${v.files[f]}`);
    if (changed.includes('meta.json') || !this.meta) {
      const m = await fetchFile('meta.json');
      if (!isMeta(m)) throw new Error('meta.json has an unexpected shape');
      this.meta = m;
    }
    const dayFiles = changed.filter((f) => f.startsWith('day-'));
    const loaded = await Promise.all(dayFiles.map(fetchFile));
    const days = { ...this.days };
    for (const d of loaded) if (isDay(d)) days[d.date] = d;
    for (const date of Object.keys(days)) if (!(`day-${date}.json` in v.files)) delete days[date];
    this.days = days;
    // Only show change lists newer than what we had (first load: none, since nothing was saved against older data).
    if (this.build && v.changes.length) {
      const fresh = v.changes.filter((f) => parseInt(f.slice(8)) > this.build);
      const lists = await Promise.all(fresh.map((f) => getJson<{ changes: Change[] }>(`${b}${f}`).catch(() => ({ changes: [] }))));
      this.changes = [...this.changes, ...lists.flatMap((l) => (Array.isArray(l.changes) ? l.changes : []))];
    }
    this.#hashes = v.files;
    this.build = v.build;
  }

  #startPolling() {
    clearInterval(this.#timer);
    this.#timer = setInterval(() => {
      if (document.visibilityState === 'visible') this.#sync().then(() => (this.status = 'ready'), () => (this.status = this.meta ? 'offline' : 'error'));
    }, POLL_MS);
  }

  /** Change lists published after `build` (the build the user's plan was last seen against). */
  async changesSince(build: number) {
    const v = await getJson<unknown>(`${base(this.edition)}version.json?t=${Date.now()}`, { cache: 'no-store' }).catch(() => null);
    if (!isVersion(v)) return;
    const files = v.changes.filter((f) => /^changes-\d+\.json$/.test(f) && parseInt(f.slice(8)) > build);
    const lists = await Promise.all(files.map((f) => getJson<{ changes?: Change[] }>(`${base(this.edition)}${f}`).catch(() => ({ changes: [] }))));
    const seen = new Set(this.changes.map((c) => `${c.id}:${c.kind}`));
    this.changes = [...this.changes, ...lists.flatMap((l) => (Array.isArray(l.changes) ? l.changes : [])).filter((c) => typeof c?.id === 'number' && !seen.has(`${c.id}:${c.kind}`))];
  }

  /** Abstracts and affiliations are large: fetched per day, on demand, once per published version. */
  async details(date: string): Promise<PaperDetails> {
    const f = `abstracts-${date}.json`;
    const h = this.#hashes[f];
    if (!h) return { abstracts: {}, affiliations: {} };
    const hit = this.#details.get(f + h);
    if (hit) return hit;
    const a = await getJson<Partial<PaperDetails>>(`${base(this.edition)}${f}?h=${h}`);
    const obj = <T,>(v: T | undefined) => (v && typeof v === 'object' ? v : ({} as T));
    const d = { abstracts: obj(a.abstracts), affiliations: obj(a.affiliations) };
    this.#details.set(f + h, d);
    return d;
  }
}

export const programme = new Programme();
