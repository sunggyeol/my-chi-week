// Research areas for the data job. Main source: data/themes/areas-<edition>.json, written by scripts/train-areas.py
// (kNN + linear SVM blend over CHI-30). Fallback for items missing there: the SVM alone, applied here. Never shipped to the browser.
import { readFileSync } from 'node:fs';

interface Model { report: { tags: { tau: number } }; areas: { id: string; label: string }[]; stop: string[]; vocab: string[]; idf: number[]; bias: number[]; scale: number; weights: string; examples: { title: string; abstract: string; s: number[] }[] }
export const MODEL: Model = JSON.parse(readFileSync(new URL('./areas-model.json', import.meta.url), 'utf8'));
const W = new Int8Array(Buffer.from(MODEL.weights, 'base64')); // vocab × areas, row-major
const K = MODEL.areas.length;
const index = new Map(MODEL.vocab.map((w, i) => [w, i]));
const stop = new Set(MODEL.stop);

/** Words and neighbouring word pairs. Keep in step with tokens() in train-areas.py. */
function tokens(s: string) {
  const w = (s.toLowerCase().match(/[a-z][a-z0-9]+/g) ?? []).filter((x) => !stop.has(x));
  return [...w, ...w.slice(1).map((b, i) => `${w[i]} ${b}`)];
}

/** Raw SVM score per area (scikit-learn TF-IDF: sublinear tf × idf, L2-normalised), or null with fewer than two known terms. */
export function areaScores(title: string | null, abstract: string | null): number[] | null {
  const t = tokens(title ?? ''), n = new Map<number, number>();
  for (const w of [...t, ...t, ...tokens(abstract ?? '')]) { const i = index.get(w); if (i !== undefined) n.set(i, (n.get(i) ?? 0) + 1); }
  if (n.size < 2) return null;
  const x = [...n].map(([i, c]) => [i, (1 + Math.log(c)) * MODEL.idf[i]] as const);
  const norm = Math.hypot(...x.map(([, v]) => v));
  return MODEL.bias.map((b, k) => b + x.reduce((s, [i, v]) => s + (v / norm) * W[i * K + k] * MODEL.scale, 0));
}

export type Areas = [string, number][]; // one to three areas, best first (weights from a soft-max over the top three)
/** Same shape as the area files: standardise the scores, soft-max over the top three, keep the 2nd and 3rd only if their weight is at least tau × the top one. */
export function areasFromScores(s: number[]): Areas {
  const mean = s.reduce((a, b) => a + b, 0) / s.length, sd = Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / s.length) + 1e-9;
  const top = s.map((v, k) => [MODEL.areas[k].id, (v - mean) / sd] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const e = top.map(([, v]) => Math.exp(v - top[0][1])), sum = e.reduce((a, b) => a + b, 0);
  return top.map(([id], i) => [id, +(e[i] / sum).toFixed(3)] as [string, number]).filter(([, w], i, a) => i === 0 || w >= MODEL.report.tags.tau * a[0][1]);
}

export interface ThemeResult { theme: string | null; areas: string[]; score: number; runnerUp: string | null; runnerUpScore: number; margin: number }
/** Best area and the top three for one item, or for a session: the items' weights added up. */
export function pickArea(rows: (Areas | null)[]): ThemeResult {
  const sum = new Map<string, number>();
  for (const r of rows) for (const [id, w] of r ?? []) sum.set(id, (sum.get(id) ?? 0) + w);
  const n = rows.filter(Boolean).length;
  const ranked = [...sum].map(([id, w]) => ({ id, p: w / Math.max(1, n) })).sort((x, y) => y.p - x.p || x.id.localeCompare(y.id));
  if (!ranked.length) return { theme: null, areas: [], score: 0, runnerUp: null, runnerUpScore: 0, margin: 0 };
  const [a, b = { id: null, p: 0 }] = ranked;
  return { theme: a.id, areas: ranked.slice(0, 3).map((x) => x.id), score: +a.p.toFixed(3), runnerUp: b.id, runnerUpScore: +b.p.toFixed(3), margin: +(a.p - b.p).toFixed(3) };
}
