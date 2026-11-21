<script lang="ts">
  // One block in My week: only what I added, in time order. Adding more happens in Discover, at this time.
  import { Plus, X } from '@lucide/svelte';
  import type { Index } from '../lib/plan.ts';
  import { overlaps, planItems, toggleInPlan, togglePaper, type PlanItem } from '../lib/discover.ts';
  import { user } from '../lib/user.svelte.ts';
  import { time } from '../lib/time.ts';
  import Overlap from './Overlap.svelte';

  let { ix, blockId, onadd }: { ix: Index; blockId: number; onadd: (blockId: number) => void } = $props();
  const plan = $derived(user.plans[blockId]);
  const items = $derived(planItems(ix, plan));
  const remove = (x: PlanItem) => user.setPlans(x.paper ? togglePaper(ix, user.plans, blockId, x.session.id, x.paper.id) : toggleInPlan(ix, user.plans, blockId, x.session.id));
</script>

<div class="flex flex-col gap-4">
  {#if plan?.status === 'rest'}
    <p class="meta">Rest. A chosen break counts as a plan.</p>
    <div><button type="button" class="btn-secondary" onclick={() => user.clearPick(blockId)}>Undo rest</button></div>
  {:else if items.length}
    <ul class="flex flex-col divide-y divide-border">
      {#each items as x (`${x.session.id}-${x.paper?.id}`)}
        <li class="flex items-start justify-between gap-3 py-3">
          <div class="flex flex-col gap-1 min-w-0">
            <p class="meta tabular">{x.paper && (x.start !== x.session.start || x.end !== x.session.end) ? '~' : ''}{time(x.start)}{x.paper ? '' : ', whole session'}</p>
            <p class="font-medium" dir="auto">{x.title}</p>
            <p class="meta" dir="auto">{[x.paper ? x.session.name : null, x.session.room != null ? ix.meta.rooms[x.session.room]?.name : null].filter(Boolean).join(' · ')}</p>
            <Overlap items={overlaps(ix, plan, x.session, x.paper?.id ?? null)} />
          </div>
          <button type="button" class="btn-ghost px-0 flex-none" aria-label="Remove {x.title}" title="Remove" onclick={() => remove(x)}><X size={18} aria-hidden="true" /></button>
        </li>
      {/each}
    </ul>
    <label class="flex items-center gap-2 text-sm min-h-11"><input type="checkbox" class="size-5 accent-[var(--ink-1)]" checked={user.attendedSet.has(blockId)} onchange={() => user.toggle('attended', blockId)} /> I attended</label>
  {:else}
    <p class="meta">Nothing added at this time yet.</p>
  {/if}
  <div><button type="button" class="btn-primary" onclick={() => onadd(blockId)}><Plus size={16} aria-hidden="true" />Add more at this time</button></div>
</div>
