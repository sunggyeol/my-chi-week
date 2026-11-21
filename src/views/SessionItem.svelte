<script lang="ts">
  // One session in a list: add it whole, or open its talks and add them one by one. Used in Discover.
  // Outline button = can be added. Solid ink = mine.
  import { Check, ChevronDown, Heart, Plus } from '@lucide/svelte';
  import type { SlimSession } from '../../scripts/lib/build.ts';
  import type { Index } from '../lib/plan.ts';
  import { overlaps, talkSpan, toggleWhole } from '../lib/discover.ts';
  import { user } from '../lib/user.svelte.ts';
  import { areaFit } from '../lib/ranking.ts';
  import AreaTags from './AreaTags.svelte';
  import { ACCESS_TEXT, categoryLabel, themeLabel, topicClass } from '../lib/ui.ts';
  import { time } from '../lib/time.ts';
  import Overlap from './Overlap.svelte';
  import TalkAdd from './TalkAdd.svelte';

  let { ix, top, session: s, headingLevel = 4, narrow = false, startOpen = false, onopentalk }:
    { ix: Index; top: string[]; session: SlimSession; headingLevel?: 3 | 4; narrow?: boolean; startOpen?: boolean; onopentalk: (s: SlimSession, paperId: number, e: MouseEvent) => void } = $props();

  // svelte-ignore state_referenced_locally (only the initial state)
  let open = $state(startOpen);
  const canAdd = $derived(s.block != null && s.category !== 'other');
  const plan = $derived(s.block != null ? user.plans[s.block] : undefined);
  const picked = $derived(plan?.status === 'picked' && plan.sessionIds.includes(s.id));
  const mine = $derived(picked ? s.paperIds.filter((p) => plan!.paperIds.includes(p)) : []);
  const whole = $derived(picked && !mine.length);
  const n = $derived(s.paperIds.length);
  // Timed talks keep programme order. Untimed items (posters, demos) put the user's areas first; the order is fixed when opened.
  const timed = $derived(s.paperIds.some((p) => talkSpan(s, p)));
  const order = $derived.by(() => {
    if (timed || !open) return s.paperIds;
    const prof = { themes: user.interests.themes, categories: [], keywords: [] };
    const fit = (id: number) => { const p = ix.papers.get(id); return p ? areaFit(p, prof) : 0; };
    return [...s.paperIds].sort((a, b) => fit(b) - fit(a));
  });
  const matching = $derived(timed ? 0 : s.paperIds.filter((id) => { const p = ix.papers.get(id); return p && areaFit(p, { themes: user.interests.themes, categories: [], keywords: [] }) > 0; }).length);
  const room = $derived(s.room != null ? ix.meta.rooms[s.room] : null);
  const liked = $derived(user.likedSet.has(s.id));
</script>

<li class="py-4 flex flex-col gap-2">
  <div class="flex items-start justify-between gap-3">
    <div class="flex flex-col gap-1 min-w-0 flex-1">
      <svelte:element this={`h${headingLevel}`} class="font-semibold" dir="auto">{s.name}</svelte:element>
      <p class="meta flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>{s.type ?? categoryLabel(ix.meta, s.category)}</span>
        {#if room}<span>{room.name}{room.capacity ? `, ${room.capacity} seats` : ''}</span>{/if}
        {#if s.theme}<span class="inline-flex items-center gap-2"><span class="dot dot-{topicClass(s.theme, top)}" aria-hidden="true"></span>{themeLabel(ix.meta, s.theme)}</span>{/if}
      </p>
      {#if s.access}<p class="meta">{ACCESS_TEXT[s.access]}</p>{/if}
      {#if s.continues && canAdd}<p class="meta">Runs into the next block too. Adding it fills both.</p>{/if}
    </div>
    {#if canAdd}
      <div class="flex-none flex items-center gap-1">
        <button type="button" class="btn-ghost px-0" aria-pressed={liked} aria-label="Like {s.name}" title="Like" onclick={() => user.toggle('liked', s.id)}><Heart size={18} aria-hidden="true" fill={liked ? 'currentColor' : 'none'} /></button>
        <button type="button" class={whole ? 'btn-primary' : 'btn-secondary'} aria-pressed={whole} onclick={() => user.setPlans(toggleWhole(ix, user.plans, s.block!, s.id))}>
          {#if whole}<Check size={16} aria-hidden="true" />Added{:else}<Plus size={16} aria-hidden="true" />{mine.length ? 'Add all' : 'Add'}{/if}<span class="sr"> session: {s.name}</span>
        </button>
      </div>
    {/if}
  </div>
  {#if whole}<Overlap items={overlaps(ix, plan, s, null)} />{/if}
  {#if n}
    <button type="button" class="self-start min-h-11 inline-flex items-center gap-1 text-sm font-medium hover:underline underline-offset-4" aria-expanded={open} onclick={() => (open = !open)}>
      {n} {s.category === 'papers' ? 'talk' : 'item'}{n === 1 ? '' : 's'}{matching ? `, ${matching} in your areas` : ''}{mine.length ? `, ${mine.length} added` : ''}<span class="sr"> in {s.name}</span>
      <ChevronDown size={16} aria-hidden="true" class={open ? 'rotate-180' : ''} />
    </button>
    {#if open}
      <ul class="flex flex-col">
        {#each order as pid (pid)}
          {@const p = ix.papers.get(pid)}
          {@const t = talkSpan(s, pid)}
          {#if p}
            <li class="grid grid-cols-[1fr_auto] gap-x-4 py-3 border-t border-border {t && !narrow ? 'md:grid-cols-[88px_1fr_auto]' : ''}">
              {#if t}<p class="meta tabular col-span-2 {narrow ? '' : 'md:col-span-1 md:pt-0.5'}"><span class="sr">Estimated start </span><span aria-hidden="true">~</span>{time(t.start)}</p>{/if}
              <div class="flex flex-col gap-1 min-w-0">
                <button type="button" class="text-left font-medium min-h-6 hover:underline underline-offset-4" dir="auto" onclick={(e) => onopentalk(s, pid, e)}>{p.title}</button>
                <p class="meta" dir="auto">{p.authors.slice(0, 3).join(', ')}{p.authors.length > 3 ? ` +${p.authors.length - 3}` : ''}{p.award ? ` · ${p.award === 'BEST_PAPER' ? 'Best Paper' : 'Honourable Mention'}` : ''}</p>
                {#if p.areas}<AreaTags {ix} {top} areas={p.areas} />{/if}
                {#if canAdd}<Overlap items={overlaps(ix, plan, s, pid)} />{/if}
              </div>
              {#if canAdd}<TalkAdd {ix} session={s} paperId={pid} />{/if}
            </li>
          {/if}
        {/each}
      </ul>
      {#if s.paperIds.some((p) => talkSpan(s, p))}<p class="meta">~ Estimated from the programme order.</p>{/if}
    {/if}
  {/if}
</li>
