// Shared link encoder for the plan handoff, the QR bump and compare-by-link.
// Everything travels in the URL fragment (#...), which browsers never send to a server.
// Incoming payloads are UNTRUSTED: strict grammar, size limits, ID bounds, then semantic checks by the caller.
//
// Grammar (all ID lists sorted, delta-encoded, base36, comma-separated):
//   plan:  #plan=2~<edition>~<picks>~<liked>~<saved>~<hop>   (v1 = same without <hop>; still decodes)
//          picks use session 0 for a chosen rest block; hop = paper IDs picked inside multi-session blocks
//   bump:  #bump=1~<edition>~<themes>~<picks>~<liked>~<name>
// picks = "<blockDelta>:<sessionId|0>" pairs joined by ","; themes = theme ids joined by "."; name = encodeURIComponent.
import type { Picks, Profile } from './plan.ts';

export const LIMITS = { plan: 6000, bump: 700, name: 40, ids: 400 } as const;
const EDITION = /^[a-z0-9-]{1,24}$/;
const LIST = /^[0-9a-z]{1,9}(,[0-9a-z]{1,9})*$|^$/;
const PICKS = /^[0-9a-z]{1,9}:[0-9a-z]{1,9}(,[0-9a-z]{1,9}:[0-9a-z]{1,9})*$|^$/;
const THEMES = /^[a-z]{1,12}(\.[a-z]{1,12}){0,11}$|^$/;
const MAX_ID = 2 ** 31 - 1;

export function encodeIds(ids: Iterable<number>): string {
  const s = [...new Set(ids)].filter((x) => Number.isSafeInteger(x) && x > 0).sort((a, b) => a - b);
  return s.map((x, i) => (i ? x - s[i - 1] : x).toString(36)).join(',');
}
export function decodeIds(s: string): number[] {
  if (!LIST.test(s)) throw new Error('bad id list');
  if (!s) return [];
  const parts = s.split(',');
  if (parts.length > LIMITS.ids) throw new Error('too many ids');
  let acc = 0;
  return parts.map((p, i) => {
    const d = parseInt(p, 36);
    if (i > 0 && d === 0) throw new Error('ids not strictly increasing');
    acc += d;
    if (acc > MAX_ID) throw new Error('id out of range');
    return acc;
  });
}

function encodePicks(p: Picks): string {
  const blocks = Object.keys(p).map(Number).filter((b) => Number.isSafeInteger(b) && b > 0).sort((a, b) => a - b);
  return blocks.map((b, i) => `${(i ? b - blocks[i - 1] : b).toString(36)}:${p[b].toString(36)}`).join(',');
}
function decodePicks(s: string): Picks {
  if (!PICKS.test(s)) throw new Error('bad picks');
  const out: Picks = {};
  if (!s) return out;
  const parts = s.split(',');
  if (parts.length > LIMITS.ids) throw new Error('too many picks');
  let acc = 0;
  parts.forEach((p, i) => {
    const [b, v] = p.split(':').map((x) => parseInt(x, 36));
    if (i > 0 && b === 0) throw new Error('blocks not strictly increasing');
    acc += b;
    if (acc > MAX_ID || v > MAX_ID) throw new Error('id out of range');
    out[acc] = v;
  });
  return out;
}

export interface PlanPayload { edition: string; picks: Picks; liked: number[]; saved: number[]; hop?: number[] }

export function encodePlan(p: PlanPayload): string {
  return `plan=2~${p.edition}~${encodePicks(p.picks)}~${encodeIds(p.liked)}~${encodeIds(p.saved)}~${encodeIds(p.hop ?? [])}`;
}
export function encodeBump(p: Profile): string {
  const name = encodeURIComponent(p.name.normalize('NFC').slice(0, LIMITS.name));
  return `bump=1~${p.edition}~${p.themes.slice(0, 3).join('.')}~${encodePicks(p.picks)}~${encodeIds(p.liked)}~${name}`;
}

export type Decoded = { kind: 'plan'; plan: PlanPayload } | { kind: 'bump'; profile: Profile };

/** Parse a fragment (with or without "#"). Throws a short, user-safe message on anything unexpected. */
export function decodeFragment(hash: string): Decoded {
  const h = hash.replace(/^#/, '');
  const kind = h.startsWith('plan=') ? 'plan' : h.startsWith('bump=') ? 'bump' : null;
  if (!kind) throw new Error('not a My CHI Week link');
  if (h.length > LIMITS[kind]) throw new Error('link is too long');
  const parts = h.slice(5).split('~');
  if (!(parts[0] === '1' || (kind === 'plan' && parts[0] === '2'))) throw new Error('unsupported link version');
  if (!EDITION.test(parts[1] ?? '')) throw new Error('bad edition');
  if (kind === 'plan') {
    if (parts.length !== (parts[0] === '2' ? 6 : 5)) throw new Error('malformed plan link');
    return { kind, plan: { edition: parts[1], picks: decodePicks(parts[2]), liked: decodeIds(parts[3]), saved: decodeIds(parts[4]), hop: parts[0] === '2' ? decodeIds(parts[5]) : [] } };
  }
  if (parts.length !== 6) throw new Error('malformed bump link');
  if (!THEMES.test(parts[2])) throw new Error('bad topics');
  let name: string;
  try { name = decodeURIComponent(parts[5]); } catch { throw new Error('bad name'); }
  // Names are shown as text only; still strip controls and cap length.
  name = name.replace(/[\u0000-\u001f\u007f-\u009f‪-‮⁦-⁩]/g, '').trim().slice(0, LIMITS.name);
  return { kind, profile: { edition: parts[1], themes: parts[2] ? parts[2].split('.') : [], picks: decodePicks(parts[3]), liked: decodeIds(parts[4]), name } };
}

/** Accepts a full URL, a bare fragment, or a pasted code. */
export function decodeAny(text: string): Decoded {
  const t = text.trim();
  const i = t.indexOf('#');
  return decodeFragment(i >= 0 ? t.slice(i + 1) : t);
}
