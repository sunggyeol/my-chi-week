// Relevance ranking for Discover: local, deterministic, explainable. No network, no LLM.
// Research areas come with the data (scripts/lib/areas.ts). The user's own words are matched here, against names and titles.
import type { SlimPaper, SlimSession } from '../../scripts/lib/build.ts';
import type { Index } from './plan.ts';

export interface Profile { themes: string[]; categories: string[]; keywords: string[] }
export interface Ranked<T> { item: T; score: number; reason: string; matched: string[] }

/** Free-text keywords: lower-cased, NFC, 2–40 chars, letters/digits/hyphen only, max 12. Never leaves the device. */
export function parseKeywords(text: string): string[] {
  return [...new Set(text.normalize('NFC').toLowerCase().split(/[\s,;]+/)
    .map((w) => w.trim().replace(/[^\p{L}\p{N}-]/gu, ''))
    .filter((w) => w.length >= 2 && w.length <= 40))].slice(0, 12);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Which of the user's keywords occur in the text (at a word start). */
export function matchTerms(text: string, p: Profile): string[] {
  return p.keywords.filter((k) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(k)}`, 'iu').test(text));
}

function reasonOf(areaHit: boolean, terms: string[], typeHit: boolean, typeLabel: string) {
  const parts: string[] = [];
  if (terms.length) parts.push(`Mentions ${terms.slice(0, 3).join(', ')}`);
  else if (areaHit) parts.push('One of your topics');
  if (typeHit) parts.push(`${typeLabel} you chose`);
  return parts.join(' · ') || 'Outside your interests';
}
/** How well an item fits the chosen areas: 1, 0.5 or 0.25 when the best chosen one is its 1st, 2nd or 3rd area. Hand-set areas count as 1st. */
const FIT = [1, 0.5, 0.25];
export const areaFit = (x: { theme: string | null; areas?: string[] }, p: Profile) => Math.max(0, ...(x.areas ?? (x.theme ? [x.theme] : [])).map((a, i) => (p.themes.includes(a) ? FIT[i] : 0)));

/** Session score = 3 × mean area fit of its papers (its own area if it has none) + 1 per keyword (max 3) + 0.5 if its type was chosen. */
export function scoreSession(ix: Index, s: SlimSession, p: Profile): Ranked<SlimSession> {
  const papers = s.paperIds.map((id) => ix.papers.get(id)).filter((x): x is SlimPaper => !!x);
  const fit = papers.length ? papers.reduce((n, x) => n + areaFit(x, p), 0) / papers.length : areaFit(s, p);
  const terms = matchTerms([s.name, ...papers.map((x) => x.title)].join(' \n '), p);
  const typeHit = p.categories.includes(s.category);
  return { item: s, score: +(3 * fit + Math.min(3, terms.length) + (typeHit ? 0.5 : 0)).toFixed(3), matched: terms, reason: reasonOf(fit > 0, terms, typeHit, ix.meta.categories.find((c) => c.id === s.category)?.label ?? s.category) };
}

/** Paper score = 3 × area fit + 1 per keyword in its title (max 3). */
export function scorePaper(_ix: Index, paper: SlimPaper, p: Profile): Ranked<SlimPaper> {
  const fit = areaFit(paper, p), terms = matchTerms(paper.title, p);
  return { item: paper, score: 3 * fit + Math.min(3, terms.length), matched: terms, reason: reasonOf(fit > 0, terms, false, '') };
}

/** Highest score first; ties broken by name/title, then id, so the same input always gives the same order. */
export function rankSessions(ix: Index, sessions: SlimSession[], p: Profile) {
  return sessions.map((s) => scoreSession(ix, s, p)).sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name) || a.item.id - b.item.id);
}
export function rankPapers(ix: Index, papers: SlimPaper[], p: Profile) {
  return papers.map((x) => scorePaper(ix, x, p)).sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title) || a.item.id - b.item.id);
}
