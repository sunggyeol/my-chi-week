<script lang="ts">
  // Discover: interests → one day at a time. Suggestions only; the user decides what goes into the week.
  import { onMount, tick } from 'svelte';
  import type { SlimSession } from '../../scripts/lib/build.ts';
  import { CATEGORY_CHIPS, type Index } from '../lib/plan.ts';
  import { user } from '../lib/user.svelte.ts';
  import { parseKeywords, type Profile } from '../lib/ranking.ts';
  import { categoryLabel } from '../lib/ui.ts';
  import { dayLabel, dayShort } from '../lib/time.ts';
  import { Check } from '@lucide/svelte';
  import DayBlock from './DayBlock.svelte';
  import TalkPage from './TalkPage.svelte';

  let { ix, top, ongoto, startBlock = null }: { ix: Index; top: string[]; ongoto: (view: 'week' | 'share') => void; startBlock?: number | null } = $props();

  // Areas saved under an older topic list no longer exist: ask again.
  // svelte-ignore state_referenced_locally
  const known = user.interests.themes.filter((t) => ix.meta.themes.some((x) => x.id === t));
  // svelte-ignore state_referenced_locally
  const hasTopics = $derived(user.interests.themes.filter((t) => ix.meta.themes.some((x) => x.id === t)).length >= 3);
  let editing = $state(known.length < 3); // no topics yet: ask first, even when coming from a Week slot
  let chosen = $state<string[]>([...known, ...user.interests.categories]);
  let keywordText = $state(user.keywords.join(', '));
  // Read once on purpose: App remounts Discover ({#key}) whenever startBlock changes.
  // svelte-ignore state_referenced_locally
  const first = ix.blocks.find((b) => b.id === startBlock) ?? ix.blocks.find((b) => !user.plans[b.id]) ?? ix.blocks[0];
  // svelte-ignore state_referenced_locally
  let day = $state(first?.date ?? ix.dates[0]);
  let talk = $state<{ session: SlimSession; paperId: number } | null>(null);
  let back: { y: number; el: HTMLElement | null } = { y: 0, el: null };
  let heading: HTMLElement | undefined = $state();

  const themeIds = $derived(ix.meta.themes.map((t) => t.id));
  const chosenThemes = $derived(chosen.filter((c) => themeIds.includes(c)));
  const profile = $derived<Profile>({ themes: user.interests.themes, categories: user.interests.categories, keywords: user.keywords });
  const blocks = $derived(ix.blocks.filter((b) => b.date === day));
  const isOpen = (id: number) => !user.plans[id] || user.plans[id].status === 'skipped';
  const open = $derived(blocks.filter((b) => isOpen(b.id)).length);
  const nextDay = $derived(ix.dates[ix.dates.indexOf(day) + 1] ?? null);

  function toggleChip(id: string) { chosen = chosen.includes(id) ? chosen.filter((c) => c !== id) : chosen.length < 5 ? [...chosen, id] : chosen; }
  async function start() {
    user.interests = { themes: chosenThemes, categories: chosen.filter((c) => !themeIds.includes(c)) };
    user.keywords = parseKeywords(keywordText);
    user.onboarded = true; user.save();
    editing = false; await tick();
    const slot = startBlock != null ? document.getElementById(`day-b${startBlock}`) : null; // came from a Week slot: land on it
    if (slot) slot.scrollIntoView({ block: 'start' }); else scrollTo(0, 0);
    heading?.focus({ preventScroll: true });
  }
  async function goDay(d: string) { day = d; await tick(); scrollTo(0, 0); heading?.focus({ preventScroll: true }); }
  async function openTalk(session: SlimSession, paperId: number, e: MouseEvent) {
    back = { y: scrollY, el: e.currentTarget as HTMLElement };
    talk = { session, paperId };
    await tick(); scrollTo(0, 0);
  }
  async function closeTalk() { talk = null; await tick(); scrollTo(0, back.y); back.el?.focus({ preventScroll: true }); }
  onMount(() => { if (startBlock != null) document.getElementById(`day-b${startBlock}`)?.scrollIntoView({ block: 'start' }); });
</script>

{#snippet areasNote()}
  <p class="meta">The 26 areas come from <a class="link" href="https://doi.org/10.1145/3772363.3798338" target="_blank" rel="noopener noreferrer">Visualizing 30 Years of CHI Research with Generative AI</a> (Oh, Katz and McCrickard, CHI EA ’26). Each talk with an abstract is tagged with one to three areas by a classifier trained on that work: its first area is right for 81% of held-out papers. <a class="link" href="/areas-report.pdf" target="_blank" rel="noopener">How it works (technical report, PDF)</a></p>
{/snippet}

{#if editing}
  <section aria-labelledby="int-h" class="flex flex-col gap-6 max-w-[720px]">
    <div class="flex flex-col gap-1">
      <h2 id="int-h" class="text-lg">What are you into?</h2>
      <p class="meta">Pick 3 to 5 research areas. Session types are optional. <span class="tabular">{chosenThemes.length}</span> chosen.</p>
    </div>
    <div class="flex flex-col gap-3">
      <h3 class="eyebrow">Research areas</h3>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Research areas">
        {#each ix.meta.themes as t (t.id)}
          <button type="button" class="chip" aria-pressed={chosen.includes(t.id)} disabled={!chosen.includes(t.id) && chosen.length >= 5} onclick={() => toggleChip(t.id)}>{#if chosen.includes(t.id)}<Check size={16} aria-hidden="true" />{/if}{t.label}</button>
        {/each}
      </div>
    </div>
    {@render areasNote()}
    <div class="flex flex-col gap-3">
      <h3 class="eyebrow">Session types (optional)</h3>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Session types">
        {#each CATEGORY_CHIPS as c (c)}
          <button type="button" class="chip" aria-pressed={chosen.includes(c)} disabled={!chosen.includes(c) && chosen.length >= 5} onclick={() => toggleChip(c)}>{#if chosen.includes(c)}<Check size={16} aria-hidden="true" />{/if}{categoryLabel(ix.meta, c)}</button>
        {/each}
      </div>
    </div>
    <label class="field">A few extra keywords (optional)
      <input class="input" type="text" maxlength="200" bind:value={keywordText} placeholder="e.g. bias, eye tracking, older adults" autocomplete="off" spellcheck="false" />
      <span class="meta font-normal">Matched on this device only. Never sent anywhere.</span>
    </label>
    <div class="flex flex-wrap gap-3">
      <button type="button" class="btn-gold" disabled={chosenThemes.length < 3} onclick={start}>See suggestions by day</button>
    </div>
  </section>

{:else}
  <div class="flex flex-col gap-4" style:display={talk ? 'none' : undefined}>
    <div class="sticky top-14 md:top-0 z-10 bg-surface-0 py-2">
      <div class="seg seg-fill" role="group" aria-label="Day">
        {#each ix.dates as d (d)}<button type="button" aria-pressed={day === d} onclick={() => goDay(d)}>{dayShort(d)}</button>{/each}
      </div>
    </div>
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="flex flex-col gap-1">
        <h2 class="text-lg" tabindex="-1" bind:this={heading}>{dayLabel(day, true)}</h2>
        <p class="meta">Suggestions for your topics. Only what you add goes into your week. Talk times are estimates.</p>
        <p class="meta tabular" aria-live="polite">{blocks.length - open} of {blocks.length} times planned</p>
      </div>
      <button type="button" class={hasTopics ? 'btn-ghost' : 'btn-primary'} onclick={() => (editing = true)}>{hasTopics ? 'Change topic preferences' : 'Pick topics for suggestions'}</button>
    </div>
    {#key day}{#each blocks as b (b.id)}<DayBlock {ix} {top} block={b} {profile} onopentalk={openTalk} />{/each}{/key}
    <div class="flex flex-wrap items-center gap-2">
      {#if nextDay}<button type="button" class="btn-primary" onclick={() => goDay(nextDay)}>Next: {dayLabel(nextDay, true)}</button>{/if}
      <button type="button" class={nextDay ? 'btn-secondary' : 'btn-primary'} onclick={() => ongoto('week')}>See my week</button>
    </div>
    <footer class="border-t border-border pt-4 mt-4 max-w-[720px]">{@render areasNote()}</footer>
  </div>
  {#if talk}<TalkPage {ix} session={talk.session} paperId={talk.paperId} onback={closeTalk} />{/if}
{/if}
