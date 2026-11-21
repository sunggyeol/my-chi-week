<script lang="ts">
  import type { Index } from '../lib/plan.ts';
  import { REST, blockAt, clashes } from '../lib/plan.ts';
  import { planTitle } from '../lib/discover.ts';
  import * as Sheet from '$lib/components/ui/sheet/index.ts';
  import PlanSheet from './PlanSheet.svelte';
  import { user } from '../lib/user.svelte.ts';
  import { programme } from '../lib/data.svelte.ts';
  import { topicClass, themeLabel, wallNow } from '../lib/ui.ts';
  import { dayLabel, range, time } from '../lib/time.ts';
  import Schedule from './Schedule.svelte';

  let { ix, top, onplan }: { ix: Index; top: string[]; onplan?: (blockId: number) => void } = $props();

  let mode = $state<'calendar' | 'list'>('calendar');
  let day = $state<string | null>(null);
  let wide = $state(typeof matchMedia !== 'undefined' && matchMedia('(min-width: 768px)').matches);
  $effect(() => { const m = matchMedia('(min-width: 768px)'); const f = () => (wide = m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); });

  const curDay = $derived(day ?? ix.dates[0]);
  const blocksOn = (d: string) => ix.blocks.filter((b) => b.date === d);
  const rows = $derived(Math.max(0, ...ix.dates.map((d) => blocksOn(d).length)));
  const decided = $derived(ix.blocks.filter((b) => user.picks[b.id] !== undefined).length);

  const wall = $derived(wallNow(ix.meta.conference.timeZoneOffset));
  const now = $derived(blockAt(ix.blocks, wall));
  const inConference = $derived(!!now.current || (!!now.next && now.next.start - wall < 12 * 3_600_000));
  const openCount = $derived(ix.blocks.length - decided);
  const focusLabel = $derived(now.current ? "See what's on now" : "See what's next");
  // The position is fixed on entry, so picking a session never moves the page by itself.
  const enterFocus = () => open(ix.blocks[Math.max(0, ix.blocks.findIndex((b) => b.id === (now.current ?? now.next)?.id))].id);

  const mine = $derived(new Set([...Object.values(user.picks), ...user.liked]));
  const myChanges = $derived(programme.changes.filter((c) => mine.has(c.id)));

  // A decided block shows only what I added; an open block goes straight to Discover. Adding always happens in Discover.
  let sheet = $state<number | null>(null);
  let sheetOpen = $state(false);
  const sheetBlock = $derived(sheet != null ? ix.blocks.find((b) => b.id === sheet) : null);
  function open(blockId: number) { if (user.picks[blockId] === undefined) onplan?.(blockId); else { sheet = blockId; sheetOpen = true; } }
  function addMore(blockId: number) { sheetOpen = false; onplan?.(blockId); }
  function cell(blockId: number) {
    const p = user.picks[blockId];
    if (p === undefined) return { kind: 'empty' as const, label: 'Nothing planned', theme: null as string | null };
    if (p === REST) return { kind: 'rest' as const, label: 'Rest', theme: null };
    const s = ix.sessions.get(p);
    return { kind: 'picked' as const, label: planTitle(ix, user.plans[blockId], s), theme: s?.theme ?? null };
  }
</script>

{#if myChanges.length}
  <section role="alert" class="panel flex flex-col gap-3">
    <h2 class="text-lg">The programme changed for {myChanges.length} of your sessions</h2>
    <ul class="flex flex-col gap-2">
      {#each myChanges as c (c.id + c.kind)}
        <li class="text-sm"><span dir="auto" class="font-semibold">{c.name}</span> <span class="badge">{c.kind === 'moved' ? `Moved: ${c.fields?.join(', ')}` : c.kind === 'removed' ? 'Removed' : c.kind === 'renamed' ? 'Renamed, check for cancellation' : 'Added'}</span></li>
      {/each}
    </ul>
    <div><button type="button" class="btn-primary" onclick={() => { programme.changes = []; user.build = programme.build; user.save(); }}>Got it</button></div>
  </section>
{/if}

<div class="flex flex-wrap items-center justify-between gap-3">
  <div class="seg" role="group" aria-label="View">
    <button type="button" aria-pressed={mode === 'calendar'} onclick={() => (mode = 'calendar')}>Calendar</button>
    <button type="button" aria-pressed={mode === 'list'} onclick={() => (mode = 'list')}>List</button>
  </div>
  <div class="flex flex-wrap items-center gap-3">
    <p class="badge tabular">{decided} of {ix.blocks.length} decided{openCount ? '' : ', complete'}</p>
    {#if inConference}<button type="button" class="btn-secondary" onclick={enterFocus}>{focusLabel}</button>{/if}
  </div>
</div>

{#if mode === 'calendar'}
  <Schedule {ix} {top} {wide} onopen={open} />
  <ul class="flex flex-wrap gap-x-4 gap-y-2 text-sm text-ink-2" aria-label="My topics">
    {#each top as t (t)}<li class="flex items-center gap-2"><span class="dot dot-{topicClass(t, top)}" aria-hidden="true"></span>{themeLabel(ix.meta, t)}</li>{/each}
  </ul>
{:else if mode === 'list'}
  <div class="flex flex-col gap-6">
    {#each ix.dates as d (d)}
      <section class="flex flex-col gap-2" aria-labelledby="list-{d}">
        <h2 id="list-{d}" class="text-lg">{dayLabel(d, true)}</h2>
        <ul class="flex flex-col">
          {#each blocksOn(d) as b (b.id)}
            {@const c = cell(b.id)}
            {@const n = clashes(ix, b.id, user.picks, user.likedSet).length}
            <li class="flex items-center gap-3 py-2 border-b border-border last:border-0">
              <span class="tabular text-sm text-ink-2 w-28 flex-none">{range(b.start, b.end)}</span>
              {#if c.theme}<span class="dot dot-{topicClass(c.theme, top)}" aria-hidden="true"></span>{/if}
              <span class="flex-1 min-w-0 text-sm" dir="auto">{c.label}{c.theme ? ` · ${themeLabel(ix.meta, c.theme)}` : ''}{n ? ` · ${n} liked sessions clash` : ''}</span>
              <button type="button" class="btn-ghost" onclick={() => open(b.id)}>{c.kind === 'empty' ? 'Add' : 'Change'}<span class="sr"> {range(b.start, b.end)}</span></button>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>
{/if}

<Sheet.Root bind:open={sheetOpen} onOpenChange={(o) => { if (!o) sheet = null; }}>
  <Sheet.Content side={wide ? 'right' : 'bottom'}>
    {#if sheetBlock}
      <Sheet.Header class="p-0 pr-12">
        <Sheet.Title class="text-lg">{dayLabel(sheetBlock.date, true)}</Sheet.Title>
        <Sheet.Description class="meta tabular">{range(sheetBlock.start, sheetBlock.end)}</Sheet.Description>
      </Sheet.Header>
      {#key sheetBlock.id}<PlanSheet {ix} blockId={sheetBlock.id} onadd={addMore} />{/key}
    {/if}
  </Sheet.Content>
</Sheet.Root>
