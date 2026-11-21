<script lang="ts">
  // One to three research areas for a talk, best first. Each has a dot and its name, so colour is never the only cue.
  import type { Index } from '../lib/plan.ts';
  import { themeLabel, topicClass } from '../lib/ui.ts';
  let { ix, top, areas, extra = '' }: { ix: Index; top: string[]; areas: string[]; extra?: string } = $props();
</script>

<p class="meta flex flex-wrap items-center gap-x-3 gap-y-1">
  <span class="sr">Research areas: </span>
  {#each areas as a (a)}<span class="flex items-center gap-1.5"><span class="dot dot-{topicClass(a, top)}" aria-hidden="true"></span>{themeLabel(ix.meta, a)}</span>{/each}
  {#if extra}<span>· {extra}</span>{/if}
</p>
