<script lang="ts">
  // "Same time as …": shown before and after adding, so a clash is never a surprise. Adding is still allowed.
  import { TriangleAlert } from '@lucide/svelte';
  import type { PlanItem } from '../lib/discover.ts';
  let { items }: { items: PlanItem[] } = $props();
</script>

{#if items.length}
  <p class="text-sm flex items-start gap-2"><TriangleAlert size={16} class="flex-none mt-0.5" aria-hidden="true" /><span dir="auto">Same time in your plan: {items.map((x) => x.title).join(' · ')}</span></p>
{/if}
