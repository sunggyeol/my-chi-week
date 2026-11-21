// Personal data, on this device only (IndexedDB). Nothing here is ever sent anywhere.
import { clear, get, set } from 'idb-keyval';
import { REST, type Interests, type Picks, type Profile } from './plan.ts';
import { toPicks, type Plans } from './discover.ts';

export interface Contact { name: string; themes: string[]; liked: number[]; picks: Picks; savedAt: string }
interface Saved {
  v: 1; picks: Picks; liked: number[]; skipped: number[]; saved: number[]; attended: number[];
  interests: Interests; contacts: Contact[]; name: string; line: string; build: number; onboarded: boolean;
  plans?: Plans; keywords?: string[]; notes?: Record<number, string>;
}
const empty = (): Saved => ({ v: 1, picks: {}, liked: [], skipped: [], saved: [], attended: [], interests: { themes: [], categories: [] }, contacts: [], name: '', line: '', build: 0, onboarded: false });

class User {
  edition = '';
  picks = $state<Picks>({});
  liked = $state<number[]>([]);
  skipped = $state<number[]>([]);
  saved = $state<number[]>([]);
  attended = $state<number[]>([]);
  interests = $state<Interests>({ themes: [], categories: [] });
  contacts = $state<Contact[]>([]);
  name = $state('');
  line = $state('');
  build = $state(0);
  onboarded = $state(false);
  plans = $state<Plans>({});
  keywords = $state<string[]>([]);
  notes = $state<Record<number, string>>({}); // paperId -> my note; never part of a link or code
  ready = $state(false);
  storageOk = $state(true);

  likedSet = $derived(new Set(this.liked));
  savedSet = $derived(new Set(this.saved));
  attendedSet = $derived(new Set(this.attended));

  async load(edition: string) {
    this.edition = edition;
    let s = empty();
    try {
      const raw = await get(`state:${edition}`);
      if (raw && typeof raw === 'object' && (raw as Saved).v === 1) s = { ...s, ...(raw as Saved) };
      navigator.storage?.persist?.().catch(() => {});
    } catch { this.storageOk = false; } // private mode etc.: app still works for this visit
    Object.assign(this, { notes: s.notes ?? {}, plans: s.plans ?? {}, keywords: s.keywords ?? [], picks: s.picks, liked: s.liked, skipped: s.skipped, saved: s.saved, attended: s.attended, interests: s.interests, contacts: s.contacts, name: s.name, line: s.line, build: s.build, onboarded: s.onboarded });
    this.ready = true;
  }

  save() {
    if (!this.ready) return;
    const s: Saved = $state.snapshot({ v: 1, notes: this.notes, plans: this.plans, keywords: this.keywords, picks: this.picks, liked: this.liked, skipped: this.skipped, saved: this.saved, attended: this.attended, interests: this.interests, contacts: this.contacts, name: this.name, line: this.line, build: this.build, onboarded: this.onboarded }) as Saved;
    set(`state:${this.edition}`, s).catch(() => (this.storageOk = false));
  }

  toggle(list: 'liked' | 'saved' | 'attended', id: number) {
    this[list] = this[list].includes(id) ? this[list].filter((x) => x !== id) : [...this[list], id];
    this.save();
  }
  /** Calendar edits (single pick per block) keep the Discover plans in step. */
  setPicks(p: Picks) {
    const plans = { ...this.plans };
    for (const [b, id] of Object.entries(p)) {
      const cur = plans[+b];
      if (id === REST) plans[+b] = { status: 'rest', sessionIds: [], paperIds: [] };
      else if (!cur || cur.sessionIds[0] !== id) plans[+b] = { status: 'picked', sessionIds: [id], paperIds: [] };
    }
    for (const b of Object.keys(plans)) if (p[+b] === undefined && plans[+b].status !== 'skipped') delete plans[+b];
    this.plans = plans; this.picks = p; this.save();
  }
  rest(blockId: number) { this.setPicks({ ...this.picks, [blockId]: REST }); }
  clearPick(blockId: number) { const p = { ...this.picks }; delete p[blockId]; this.setPicks(p); }
  /** Discover edits (multi-select per block): derive the single-pick model; extra sessions become likes (+N clash). */
  setPlans(plans: Plans) {
    const { picks, extraLiked } = toPicks(plans);
    this.plans = plans; this.picks = picks;
    this.liked = [...new Set([...this.liked, ...extraLiked])];
    this.save();
  }
  setNote(paperId: number, text: string) {
    const n = { ...this.notes };
    if (text.trim()) n[paperId] = text; else delete n[paperId];
    this.notes = n; this.save();
  }
  hopPapers() { return Object.values(this.plans).flatMap((p) => p.paperIds); }

  profile(themes: string[]): Profile {
    return { edition: this.edition, themes, liked: [...this.liked], picks: { ...this.picks }, name: this.name };
  }

  /** Replace or merge an incoming plan (PRD merge rule: the user chooses). */
  applyPlan(p: { picks: Picks; liked: number[]; saved: number[]; hopByBlock?: Record<number, number[]> }, mode: 'replace' | 'merge') {
    const picks = mode === 'replace' ? p.picks : { ...p.picks, ...this.picks };
    this.liked = mode === 'replace' ? p.liked : [...new Set([...this.liked, ...p.liked])];
    this.saved = mode === 'replace' ? p.saved : [...new Set([...this.saved, ...p.saved])];
    if (mode === 'replace') this.plans = {};
    this.setPicks(picks);
    const plans = { ...this.plans };
    for (const [b, ids] of Object.entries(p.hopByBlock ?? {})) if (plans[+b] && (mode === 'replace' || !plans[+b].paperIds.length)) plans[+b] = { ...plans[+b], paperIds: ids };
    this.plans = plans;
    this.onboarded = true;
    this.save();
  }

  addContact(c: Contact) { this.contacts = [...this.contacts, c]; this.save(); }
  removeContact(i: number) { this.contacts = this.contacts.filter((_, n) => n !== i); this.save(); }

  isEmpty() { return !Object.keys(this.picks).length && !this.liked.length && !this.saved.length; }

  /** Reset the plan for this programme: picks, likes, saved papers, interests. Keeps contacts, notes and display name. */
  resetPlan() {
    Object.assign(this, { picks: {}, plans: {}, liked: [], skipped: [], saved: [], attended: [], interests: { themes: [], categories: [] }, keywords: [], line: '', onboarded: false });
    this.save();
  }

  /** One button deletes everything stored by the app, all editions. */
  async deleteAll() {
    try { await clear(); } catch { /* nothing stored */ }
    Object.assign(this, empty(), { notes: {}, plans: {}, keywords: [], ready: true });
  }
}

export const user = new User();
