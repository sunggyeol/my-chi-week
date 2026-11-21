<script lang="ts">
  // Add button for one talk. When it clashes with the plan, the choice is explicit: swap, or keep both.
  import { ArrowLeftRight, Check, Plus } from '@lucide/svelte';
  import type { SlimSession } from '../../scripts/lib/build.ts';
  import type { Index } from '../lib/plan.ts';
  import { overlaps, swapIn, togglePaper } from '../lib/discover.ts';
  import { user } from '../lib/user.svelte.ts';
  let { ix, session: s, paperId }: { ix: Index; session: SlimSession; paperId: number } = $props();
  const plan = $derived(user.plans[s.block!]);
  const on = $derived(!!plan?.paperIds.includes(paperId));
  const clash = $derived(!on && overlaps(ix, plan, s, paperId).length > 0);
  const title = $derived(ix.papers.get(paperId)?.title);
  const toggle = () => user.setPlans(togglePaper(ix, user.plans, s.block!, s.id, paperId));
</script>

<div class="flex flex-col gap-2 self-start flex-none">
  <button type="button" class={on ? 'btn-primary' : 'btn-secondary'} aria-pressed={on} onclick={toggle}>
    {#if on}<Check size={16} aria-hidden="true" />Added{:else}<Plus size={16} aria-hidden="true" />{clash ? 'Keep both' : 'Add'}{/if}<span class="sr"> talk: {title}</span>
  </button>
  {#if clash}<button type="button" class="btn-secondary" onclick={() => user.setPlans(swapIn(ix, user.plans, s, paperId))}><ArrowLeftRight size={16} aria-hidden="true" />Swap<span class="sr"> in talk: {title}</span></button>{/if}
</div>
