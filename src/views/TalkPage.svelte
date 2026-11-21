<script lang="ts">
  // One talk: abstract, authors, my note, add and save. Feed text is rendered as text only.
  import { onMount } from 'svelte';
  import { ArrowLeft, Bookmark, BookmarkCheck, Check, ExternalLink, Plus } from '@lucide/svelte';
  import type { SlimSession } from '../../scripts/lib/build.ts';
  import type { Index } from '../lib/plan.ts';
  import { overlaps, talkSpan, togglePaper } from '../lib/discover.ts';
  import { programme, type PaperDetails } from '../lib/data.svelte.ts';
  import { user } from '../lib/user.svelte.ts';
  import { dayLabel, range } from '../lib/time.ts';
  import Overlap from './Overlap.svelte';

  let { ix, session: s, paperId: pid, flat = false, onback }: { ix: Index; session: SlimSession; paperId: number; flat?: boolean; onback: () => void } = $props();

  let heading: HTMLElement | undefined = $state();
  let details = $state<PaperDetails | null>(null);
  let failed = $state(false);
  const p = $derived(ix.papers.get(pid));
  const t = $derived(talkSpan(s, pid));
  const room = $derived(s.room != null ? ix.meta.rooms[s.room]?.name : null);
  const plan = $derived(s.block != null ? user.plans[s.block] : undefined);
  const canAdd = $derived(s.block != null && s.category !== 'other');
  const on = $derived(!!plan?.paperIds.includes(pid));

  async function load() {
    failed = false;
    try { details = await programme.details(s.date!); } catch { failed = true; }
  }
  onMount(() => { void load(); heading?.focus({ preventScroll: true }); });
</script>

{#if p}
  <article class="flex flex-col gap-4" aria-labelledby="talk-h">
    <div><button type="button" class="btn-ghost" onclick={onback}><ArrowLeft size={20} aria-hidden="true" /> Back to sessions</button></div>
    <div class="{flat ? '' : 'panel'} flex flex-col gap-6">
      <div class="flex flex-col gap-3">
        <p class="meta tabular">{dayLabel(s.date!)}, {t ? `~${range(t.start, t.end)} (estimated)` : range(s.start!, s.end!)}{room ? ` · ${room}` : ''}</p>
        <h2 id="talk-h" class="text-xl" dir="auto" tabindex="-1" bind:this={heading}>{p.title}</h2>
        {#if p.award}<p><span class="badge">{p.award === 'BEST_PAPER' ? 'Best Paper' : 'Honourable Mention'}</span></p>{/if}
        {#if canAdd}<Overlap items={overlaps(ix, plan, s, pid)} />{/if}
        <div class="flex flex-wrap gap-2">
          {#if canAdd}
            <button type="button" class={on ? 'btn-primary' : 'btn-secondary'} aria-pressed={on} onclick={() => user.setPlans(togglePaper(ix, user.plans, s.block!, s.id, pid))}>
              {#if on}<Check size={16} aria-hidden="true" />Added to my week{:else}<Plus size={16} aria-hidden="true" />Add to my week{/if}
            </button>
          {/if}
          <button type="button" class="btn-secondary" aria-pressed={user.savedSet.has(pid)} onclick={() => user.toggle('saved', pid)}>
            {#if user.savedSet.has(pid)}<BookmarkCheck size={16} aria-hidden="true" />Saved{:else}<Bookmark size={16} aria-hidden="true" />Save paper{/if}
          </button>
          {#if p.doi}<a class="btn-ghost" href="https://doi.org/{p.doi}" target="_blank" rel="noopener noreferrer">Read in ACM Digital Library <ExternalLink size={16} aria-hidden="true" /></a>{/if}
        </div>
      </div>

      <section class="flex flex-col gap-2" aria-labelledby="abs-h">
        <h3 id="abs-h" class="font-semibold">Abstract</h3>
        {#if failed}<p class="meta" role="alert">We couldn't load the abstract.</p><div><button type="button" class="btn-secondary" onclick={() => load()}>Try again</button></div>
        {:else if !details}<p class="meta" role="status">Loading…</p>
        {:else}<p class="max-w-[70ch] whitespace-pre-line" dir="auto">{details.abstracts[pid] ?? 'No abstract published.'}</p>{/if}
      </section>

      {#if p.authors.length}
        <section class="flex flex-col gap-2" aria-labelledby="auth-h">
          <h3 id="auth-h" class="font-semibold">Authors</h3>
          <ul class="grid gap-3 {flat ? '' : 'md:grid-cols-2'}">
            {#each p.authors as a, i (i)}<li class="flex flex-col text-sm" dir="auto"><span class="font-medium">{a}</span>{#if details?.affiliations[pid]?.[i]}<span class="text-ink-2">{details.affiliations[pid][i]}</span>{/if}</li>{/each}
          </ul>
        </section>
      {/if}

      <label class="field">My note<textarea class="input" rows="3" maxlength="4000" value={user.notes[pid] ?? ''} oninput={(e) => user.setNote(pid, e.currentTarget.value)}></textarea><span class="meta">Saved automatically, on this device only.</span></label>

<p class="meta border-t border-border pt-4" dir="auto">Part of “{s.name}”, {range(s.start!, s.end!)}</p>
    </div>
  </article>
{/if}
