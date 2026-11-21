<script lang="ts">
  import AreaTags from './AreaTags.svelte';
  // Discover, one time slot: matching talks by start time, then other matching sessions. Nothing is added until the user does.
  import { Check } from '@lucide/svelte';
  import type { SlimSession } from '../../scripts/lib/build.ts';
  import type { Block } from '../../scripts/lib/build.ts';
  import type { Index } from '../lib/plan.ts';
  import { rankSessions, type Profile } from '../lib/ranking.ts';
  import { isFixed, offered, overlaps, suggestTalks } from '../lib/discover.ts';
  import { user } from '../lib/user.svelte.ts';
  import { range, time } from '../lib/time.ts';
  import { themeLabel, topicClass } from '../lib/ui.ts';
  import Overlap from './Overlap.svelte';
  import SessionItem from './SessionItem.svelte';
  import TalkAdd from './TalkAdd.svelte';

  let { ix, top, block, profile, onopentalk }: { ix: Index; top: string[]; block: Block; profile: Profile; onopentalk: (s: SlimSession, paperId: number, e: MouseEvent) => void } = $props();

  let limit = $state(6);
  let all = $state(false);
  // What was planned on arrival stays listed, so removing it does not make the row jump away.
  // svelte-ignore state_referenced_locally
  const before = user.plans[block.id];
  const plan = $derived(user.plans[block.id]);
  const list = $derived(offered(ix, block.id));
  const tips = $derived(suggestTalks(ix, block.id, profile, limit, [...(before?.paperIds ?? []), ...(plan?.paperIds ?? [])]));
  const wholes = $derived([...(before?.sessionIds ?? []), ...(plan?.sessionIds ?? [])].filter((id) => {
    const s = ix.sessions.get(id);
    return s && !s.paperIds.some((p) => before?.paperIds.includes(p) || plan?.paperIds.includes(p));
  }));
  const sessions = $derived.by(() => {
    if (isFixed(list)) return list;
    const best = rankSessions(ix, list.filter((s) => s.category !== 'papers'), profile).filter((r) => r.score > 0).slice(0, 2).map((r) => r.item);
    return [...new Set([...wholes.map((id) => ix.sessions.get(id)!), ...best])];
  });
</script>

<section class="grid gap-3 md:grid-cols-[168px_1fr] md:gap-6 pb-6" aria-labelledby="day-b{block.id}">
  <div class="flex flex-row flex-wrap items-center justify-between gap-x-3 md:flex-col md:items-start md:justify-start md:sticky md:top-20 md:self-start">
    <h3 id="day-b{block.id}" tabindex="-1" class="font-semibold tabular scroll-mt-32 md:scroll-mt-20">{range(block.start, block.end)}</h3>
    {#if plan?.status === 'rest'}<button type="button" class="btn-primary" aria-pressed="true" onclick={() => user.clearPick(block.id)}><Check size={16} aria-hidden="true" />Resting<span class="sr">, {range(block.start, block.end)}</span></button>
    {:else if plan?.status !== 'picked'}<button type="button" class="btn-ghost text-ink-2 md:-ml-3" aria-pressed="false" onclick={() => user.rest(block.id)}>Rest instead<span class="sr">, {range(block.start, block.end)}</span></button>{/if}
  </div>
  <div class="min-w-0 bg-surface-1 rounded-md px-4 md:px-6 py-2">
    {#if tips.groups.length}<p class="eyebrow pt-2">Suggested for you</p>{/if}

      {#each tips.groups as g (g.start ?? 'any')}
        <div class="py-3 border-b border-border last:border-0" role="group" aria-label={g.start == null ? 'On show the whole time' : `Talks at about ${time(g.start)}`}>
          {#if g.start == null}<p class="meta">Posters and demos, on show the whole time</p>
          {:else}<p class="meta tabular"><span aria-hidden="true">~</span>{time(g.start)}{g.talks.length > 1 ? `, ${g.talks.length} talks at the same time` : ''}</p>{/if}
          <ul class="flex flex-col">
            {#each g.talks as t (t.item.id)}
              <li class="flex items-start justify-between gap-4 py-2">
                <div class="flex flex-col gap-1 min-w-0">
                  <button type="button" class="text-left font-medium min-h-6 hover:underline underline-offset-4" dir="auto" onclick={(e) => onopentalk(t.session, t.item.id, e)}>{t.item.title}</button>
                  <p class="meta" dir="auto">{t.session.name}{t.session.room != null ? ` · ${ix.meta.rooms[t.session.room]?.name}` : ''}</p>
                  <AreaTags {ix} {top} areas={t.item.areas ?? (t.item.theme ? [t.item.theme] : [])} extra={t.matched.length ? t.reason : ''} />
                  <Overlap items={overlaps(ix, plan, t.session, t.item.id)} />
                </div>
                <TalkAdd {ix} session={t.session} paperId={t.item.id} />
              </li>
            {/each}
          </ul>
        </div>
      {/each}
      {#if sessions.length}
        {#if tips.groups.length}<p class="meta pt-4">Whole sessions</p>{/if}
        <ul class="divide-y divide-border">{#each sessions as s (s.id)}<SessionItem {ix} {top} session={s} {onopentalk} />{/each}</ul>
      {:else if !tips.groups.length && profile.themes.length}<p class="meta py-3">Nothing matches your topics at this time.</p>{/if}
        {#if !isFixed(list)}
      {@const rest = list.filter((x) => !sessions.includes(x))}
      <div class="flex flex-wrap gap-2 py-2 -ml-3">
        {#if tips.more}<button type="button" class="btn-ghost" onclick={() => (limit += 6)}>More suggested talks<span class="sr"> at {range(block.start, block.end)}</span></button>{/if}
        {#if rest.length && tips.groups.length}<button type="button" class="btn-ghost" aria-expanded={all} onclick={() => (all = !all)}>{all ? 'Hide' : 'Show'} all {rest.length} other sessions<span class="sr">, {range(block.start, block.end)}</span></button>{/if}
      </div>
      {#if (all || !tips.groups.length) && rest.length}
        <p class="meta pt-2">Everything else at this time</p>
        <ul class="divide-y divide-border">{#each rest as s (s.id)}<SessionItem {ix} {top} session={s} {onopentalk} />{/each}</ul>
      {/if}
    {/if}
  </div>
</section>
