<script lang="ts">
  import type { Index, Picks, Profile } from '../lib/plan.ts';
  import { REST, compare, pickSession } from '../lib/plan.ts';
  import { decodeAny, encodeBump, encodePlan, type Decoded } from '../lib/link.ts';
  import { user } from '../lib/user.svelte.ts';
  import { themeLabel, when } from '../lib/ui.ts';
  import { dayLabel, range } from '../lib/time.ts';
  import Qr from './Qr.svelte';
  import Scanner from './Scanner.svelte';
  import { topicClass } from '../lib/ui.ts';
  import { Copy, Share2, Download, Upload } from '@lucide/svelte';

  let { ix, top, incoming = $bindable() }: { ix: Index; top: string[]; incoming: Decoded | null } = $props();

  const origin = `${location.origin}${location.pathname}`;
  const planLink = $derived(`${origin}#${encodePlan({ edition: user.edition, picks: user.picks, liked: user.liked, saved: user.saved, hop: user.hopPapers() })}`);
  const bumpLink = $derived(`${origin}#${encodeBump(user.profile(top))}`);

  let pasted = $state('');
  let error = $state('');
  let copied = $state('');
  let them = $state<Profile | null>(null);
  let pendingPlan = $state<{ picks: Picks; liked: number[]; saved: number[]; hopByBlock: Record<number, number[]> } | null>(null);

  /** Second, semantic validation: drop IDs that don't exist in this edition's programme. */
  function sanitizePicks(p: Picks): Picks {
    const out: Picks = {};
    for (const [b, s] of Object.entries(p)) {
      const blk = ix.blocks.find((x) => x.id === +b);
      if (blk && (s === REST || ix.sessions.get(s)?.block === blk.id)) out[+b] = s;
    }
    return out;
  }
  const knownSessions = (ids: number[]) => ids.filter((id) => ix.sessions.has(id));

  function receive(d: Decoded) {
    error = '';
    const ed = d.kind === 'plan' ? d.plan.edition : d.profile.edition;
    if (ed !== user.edition) { error = `This code is for a different programme (${ed}). Open it with ?edition=${ed}, or ask for a code from this one.`; return; }
    if (d.kind === 'plan') {
      const hopByBlock: Record<number, number[]> = {};
      for (const pid of d.plan.hop ?? []) {
        const s = [...ix.sessions.values()].find((x) => x.paperIds.includes(pid) && x.block != null);
        if (s) (hopByBlock[s.block!] ??= []).push(pid);
      }
      const p = { picks: sanitizePicks(d.plan.picks), liked: knownSessions(d.plan.liked), saved: d.plan.saved.filter((id) => ix.papers.has(id)), hopByBlock };
      if (user.isEmpty()) { user.applyPlan(p, 'replace'); copied = 'Plan loaded on this device.'; }
      else pendingPlan = p;
    } else {
      them = { ...d.profile, liked: knownSessions(d.profile.liked), picks: sanitizePicks(d.profile.picks), themes: d.profile.themes.filter((t) => ix.meta.themes.some((x) => x.id === t)) };
    }
  }
  $effect(() => { if (incoming) { receive(incoming); incoming = null; } });

  /** Plain-language errors with a next step; internal reasons stay internal. */
  function friendly(err: unknown): string {
    const m = (err as Error)?.message ?? '';
    if (/too long/.test(m)) return 'That code is too long to be a My CHI Week code. Ask them to share it again, or use their link.';
    if (/version/.test(m)) return 'That code comes from a newer version of the app. Ask them to send their link instead.';
    if (/not a My CHI Week/.test(m)) return "That isn't a My CHI Week code. Check you copied the whole link or code.";
    return 'That code looks incomplete or damaged. Ask them to show it again, or paste the full link.';
  }

  function submitPaste(e: SubmitEvent) {
    e.preventDefault();
    try { receive(decodeAny(pasted)); pasted = ''; } catch (err) { error = friendly(err); }
  }
  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); copied = `${what} copied.`; } catch { copied = 'Copy failed: select the text and copy it by hand.'; }
  }
  async function shareLink(text: string, title: string) {
    if (navigator.share) { try { await navigator.share({ title, url: text }); return; } catch { /* cancelled */ } }
    copy(text, title);
  }

  // JSON export/import for very large plans (PRD backup).
  function exportJson() {
    const blob = new Blob([JSON.stringify({ app: 'my-chi-week', v: 1, edition: user.edition, picks: user.picks, liked: user.liked, saved: user.saved })], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `my-chi-week-${user.edition}.json`; a.click(); URL.revokeObjectURL(a.href);
  }
  async function importJson(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    if (f.size > 200_000) { error = "That file is too large to be a My CHI Week plan. Choose the file you downloaded from 'Download file'."; return; }
    try {
      const j = JSON.parse(await f.text());
      const ids = (x: unknown) => (Array.isArray(x) ? x.filter((n): n is number => Number.isSafeInteger(n) && n > 0).slice(0, 2000) : []);
      if (j?.app !== 'my-chi-week' || j.v !== 1 || j.edition !== user.edition || typeof j.picks !== 'object' || !j.picks) throw new Error('not a plan file for this edition');
      const picks: Picks = {};
      for (const [k, v] of Object.entries(j.picks)) if (Number.isSafeInteger(+k) && Number.isSafeInteger(v)) picks[+k] = v as number;
      receive({ kind: 'plan', plan: { edition: j.edition, picks, liked: ids(j.liked), saved: ids(j.saved) } });
    } catch { error = "That file isn't a plan for this programme. Choose the file you downloaded from 'Download file'."; }
  }

  const result = $derived(them ? compare(ix, user.profile(top), them) : null);
  const blockOf = (id: number) => ix.blocks.find((b) => b.id === id)!;
</script>

{#if error}<p role="alert" class="panel text-sm">{error}</p>{/if}
<p class="sr" aria-live="polite">{copied}</p>
{#if copied}<p class="badge self-start">{copied}</p>{/if}

{#if pendingPlan}
  <section class="panel flex flex-col gap-3" aria-labelledby="merge-h">
    <h2 id="merge-h" class="text-lg">A plan arrived</h2>
    <p class="meta">You already have a plan on this device. Replace it, or merge? When merging, your existing picks win where both chose.</p>
    <div class="flex flex-wrap gap-2">
      <button type="button" class="btn-primary" onclick={() => { user.applyPlan(pendingPlan!, 'merge'); pendingPlan = null; copied = 'Plans merged.'; }}>Merge</button>
      <button type="button" class="btn-secondary" onclick={() => { user.applyPlan(pendingPlan!, 'replace'); pendingPlan = null; copied = 'Plan replaced.'; }}>Replace</button>
      <button type="button" class="btn-ghost" onclick={() => (pendingPlan = null)}>Cancel</button>
    </div>
  </section>
{/if}

{#if them && result}
  <section aria-labelledby="cmp-h" class="flex flex-col gap-6">
    <div class="flex flex-col gap-1">
      <p class="eyebrow">Comparison</p>
      <h2 id="cmp-h" class="text-xl">You and {them.name || 'your new contact'}</h2>
    </div>

    <div class="panel flex flex-col gap-3">
      <h3 class="text-md font-semibold">Shared top topics</h3>
      {#if result.sharedThemes.length}
        <div class="flex h-3 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
          {#each result.sharedThemes as t (t)}<span class="h-full fill-{topicClass(t, top)}" style:width="{100 / 3}%"></span>{/each}
        </div>
        <ul class="flex flex-wrap gap-2">{#each result.sharedThemes as t (t)}<li class="badge"><span class="dot dot-{topicClass(t, top)}" aria-hidden="true"></span>{themeLabel(ix.meta, t)}</li>{/each}</ul>
        <p class="meta tabular">{result.sharedThemes.length} of your top 3 topics match.</p>
      {:else}<p class="meta">No top topics in common yet.</p>{/if}
    </div>

    <div class="flex flex-col gap-2">
      <h3 class="text-md font-semibold">Sessions you both like <span class="badge tabular">{result.bothLiked.length}</span></h3>
      <ul class="flex flex-col">
        {#each result.bothLiked.slice(0, 8) as id (id)}{@const s = ix.sessions.get(id)}{#if s}
          <li class="flex items-center gap-3 py-2 border-b border-border last:border-0"><span class="dot dot-{topicClass(s.theme, top)}" aria-hidden="true"></span><span class="flex-1 text-sm" dir="auto">{s.name}</span><span class="meta tabular">{when(ix, s)}</span></li>
        {/if}{:else}<li class="meta">None yet.</li>{/each}
      </ul>
    </div>

    <div class="flex flex-col gap-3">
      <h3 class="text-md font-semibold">Go together</h3>
      {#if result.together.length}
        <ul class="grid gap-3 md:grid-cols-2">
          {#each result.together.slice(0, 10) as g (g.block)}
            {@const s = ix.sessions.get(g.session)!}
            {@const b = blockOf(g.block)}
            <li class="panel flex flex-col gap-2 p-4">
              <p class="eyebrow tabular">{dayLabel(b.date)} · {range(b.start, b.end)}</p>
              <p class="font-semibold" dir="auto">{s.name}</p>
              <p class="meta">{g.reason === 'same-pick' ? 'You both picked this.' : 'You are both free, and it fits you both.'}</p>
              {#if user.picks[g.block] !== g.session}<div><button type="button" class="btn-secondary" onclick={() => user.setPicks(pickSession(ix, user.picks, g.session))}>Pick it<span class="sr"> {s.name}</span></button></div>{/if}
            </li>
          {/each}
        </ul>
      {:else}<p class="meta">No shared free blocks with a session that fits you both.</p>{/if}
    </div>

    <div class="flex flex-wrap gap-2">
      <button type="button" class="btn-primary" onclick={() => { user.addContact({ name: them!.name, themes: them!.themes, liked: them!.liked, picks: them!.picks, savedAt: new Date().toISOString() }); copied = 'Contact saved on this device.'; them = null; }}>Save contact on this device</button>
      <button type="button" class="btn-ghost" onclick={() => (them = null)}>Dismiss</button>
    </div>
  </section>
{/if}

<section aria-labelledby="bump-h" class="flex flex-col gap-4">
  <div class="flex flex-col gap-1">
    <h2 id="bump-h" class="text-lg">Bump with someone</h2>
    <p class="meta">Show your code, or scan theirs. The comparison opens on each person's own phone.</p>
  </div>
  <div class="grid gap-4 md:grid-cols-2">
    <div class="panel flex flex-col gap-3">
      <h3 class="eyebrow">Your code</h3>
      <Qr text={bumpLink} label="QR code with your comparison profile" />
      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn-secondary" onclick={() => shareLink(bumpLink, 'My CHI Week profile')}><Share2 size={16} aria-hidden="true" />Share as link</button>
        <button type="button" class="btn-ghost" onclick={() => copy(bumpLink.split('#')[1], 'Code')}><Copy size={16} aria-hidden="true" />Copy code</button>
      </div>
      <label class="field">Name shown to them (optional)<input class="input" type="text" maxlength="40" bind:value={user.name} onchange={() => user.save()} autocomplete="nickname" /></label>
      <details class="group">
        <summary class="meta min-h-11 flex items-center list-none cursor-pointer">What's in my code? <span class="ml-1 group-open:hidden">Show</span><span class="ml-1 hidden group-open:inline">Hide</span></summary>
        <p class="meta">Only your top topics, the sessions you like and pick, and the name above if you add one. It goes straight to their phone; it never passes through a server.</p>
      </details>
    </div>
    <div class="panel flex flex-col gap-3">
      <h3 class="eyebrow">Scan theirs</h3>
      <Scanner onresult={(t) => { try { receive(decodeAny(t)); } catch (err) { error = friendly(err); } }} />
      <form onsubmit={submitPaste} class="flex flex-col gap-2">
        <label class="field">Or paste their link or code<textarea class="input" rows="2" bind:value={pasted} maxlength="7000" spellcheck="false"></textarea></label>
        <div><button type="submit" class="btn-secondary" disabled={!pasted.trim()}>Compare</button></div>
      </form>
    </div>
  </div>
</section>

<details class="panel group" aria-labelledby="plan-h">
  <summary id="plan-h" class="flex items-center justify-between gap-2 min-h-11 list-none cursor-pointer">
    <span class="flex flex-col"><span class="font-semibold">Move your plan to another device</span><span class="meta">A QR code and backup link. Opening it restores your plan.</span></span>
    <span class="meta group-open:hidden">Show</span><span class="meta hidden group-open:inline">Hide</span>
  </summary>
  <div class="flex flex-col gap-4 pt-4">
    <Qr text={planLink} label="QR code that opens your plan on another device" />
    <div class="flex flex-wrap gap-2">
      <button type="button" class="btn-secondary" onclick={() => copy(planLink, 'Plan link')}><Copy size={16} aria-hidden="true" />Copy plan link</button>
      <button type="button" class="btn-ghost" onclick={exportJson}><Download size={16} aria-hidden="true" />Download file</button>
      <label class="btn-ghost"><Upload size={16} aria-hidden="true" />Load file<input class="sr" type="file" accept="application/json,.json" onchange={importJson} /></label>
    </div>
  </div>
</details>

{#if user.contacts.length}
  <section aria-labelledby="contacts-h" class="flex flex-col gap-2">
    <h2 id="contacts-h" class="text-lg">People you met <span class="badge tabular">{user.contacts.length}</span></h2>
    <ul class="flex flex-col">
      {#each user.contacts as c, i (c.savedAt)}
        <li class="flex flex-wrap items-center gap-2 py-2 border-b border-border last:border-0">
          <span class="flex-1 font-semibold text-sm" dir="auto">{c.name || 'Unnamed contact'}</span>
          {#each c.themes as t (t)}<span class="badge">{themeLabel(ix.meta, t)}</span>{/each}
          <button type="button" class="btn-ghost" onclick={() => (them = { edition: user.edition, ...c })}>Compare again</button>
          <button type="button" class="btn-ghost" onclick={() => user.removeContact(i)}>Remove<span class="sr"> {c.name}</span></button>
        </li>
      {/each}
    </ul>
  </section>
{/if}
