<script lang="ts">
  import type { Index } from '../lib/plan.ts';
  import { CATEGORY_CHIPS, deckOrder, starterWeek } from '../lib/plan.ts';
  import { user } from '../lib/user.svelte.ts';
  import { categoryLabel, themeLabel, topicClass, when, where } from '../lib/ui.ts';
  import { Check, Bookmark, BookmarkCheck, ArrowLeft, ArrowRight } from '@lucide/svelte';

  let { ix, ongoto }: { ix: Index; ongoto: (view: 'week') => void } = $props();

  const ROUND = 30;
  let choosing = $state(!user.interests.themes.length && !user.interests.categories.length);
  let chosen = $state<string[]>([...user.interests.themes, ...user.interests.categories]);
  let inRound = $state(0);
  let announce = $state('');
  let dx = $state(0);
  let startX: number | null = null;

  const themeIds = $derived(ix.meta.themes.map((t) => t.id));
  const interests = $derived({ themes: chosen.filter((c) => themeIds.includes(c)), categories: chosen.filter((c) => !themeIds.includes(c)) });
  const seen = $derived(new Set([...user.liked, ...user.skipped]));
  const deck = $derived(choosing ? [] : deckOrder(ix, user.interests, seen));
  const card = $derived(inRound < ROUND ? deck[0] : undefined);
  // Deck topic colours follow the user's chosen topics (the deck comes before any picks).
  const deckTop = $derived(user.interests.themes.slice(0, 3));

  function toggleChip(id: string) {
    chosen = chosen.includes(id) ? chosen.filter((c) => c !== id) : chosen.length < 5 ? [...chosen, id] : chosen;
  }
  function saveInterests() { user.interests = interests; user.onboarded = true; user.save(); }
  function start() { saveInterests(); choosing = false; inRound = 0; }
  function skipDeck() {
    saveInterests();
    user.setPicks(starterWeek(ix, interests, user.likedSet, user.picks));
    ongoto('week');
  }
  function decide(like: boolean) {
    if (!card) return;
    if (like) user.liked = [...user.liked, card.id]; else user.skipped = [...user.skipped, card.id];
    user.save();
    announce = `${like ? 'Interested in' : 'Skipped'} ${card.name}.`;
    inRound++; dx = 0;
  }
  function buildWeek() { user.setPicks(starterWeek(ix, user.interests, user.likedSet, user.picks)); ongoto('week'); }

  function onkey(e: KeyboardEvent) {
    if (choosing || !card || (e.target as HTMLElement).closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); decide(true); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); decide(false); }
  }
  const down = (e: PointerEvent) => { if ((e.target as HTMLElement).closest('button, a, summary')) return; startX = e.clientX; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (startX != null) dx = e.clientX - startX; };
  const up = () => { if (startX == null) return; startX = null; if (Math.abs(dx) > 90) decide(dx > 0); else dx = 0; };
</script>

<svelte:window onkeydown={onkey} />

{#if choosing}
  <section aria-labelledby="chips-h" class="flex flex-col gap-6">
    <div class="flex flex-col gap-1">
      <h2 id="chips-h" class="text-lg">What are you into?</h2>
      <p class="meta">Pick 3 to 5. Topics and session types both count. <span class="tabular">{chosen.length}</span> chosen.</p>
    </div>
    <div class="flex flex-col gap-3">
      <h3 class="eyebrow">Topics</h3>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Topics">
        {#each ix.meta.themes as t (t.id)}
          <button type="button" class="chip" aria-pressed={chosen.includes(t.id)} disabled={!chosen.includes(t.id) && chosen.length >= 5} onclick={() => toggleChip(t.id)}>
            {#if chosen.includes(t.id)}<Check size={16} aria-hidden="true" />{/if}{t.label}
          </button>
        {/each}
      </div>
    </div>
    <div class="flex flex-col gap-3">
      <h3 class="eyebrow">Session types</h3>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Session types">
        {#each CATEGORY_CHIPS as c (c)}
          <button type="button" class="chip" aria-pressed={chosen.includes(c)} disabled={!chosen.includes(c) && chosen.length >= 5} onclick={() => toggleChip(c)}>
            {#if chosen.includes(c)}<Check size={16} aria-hidden="true" />{/if}{categoryLabel(ix.meta, c)}
          </button>
        {/each}
      </div>
    </div>
    <div class="flex flex-wrap gap-3">
      <button type="button" class="btn-primary" disabled={chosen.length < 3} onclick={start}>Start swiping</button>
      <button type="button" class="btn-ghost" disabled={chosen.length < 1} onclick={skipDeck}>Skip, build my week now</button>
    </div>
    <p class="meta">New to CHI? "Session types explained" is under About.</p>
  </section>
{:else if card}
  <div class="flex flex-col gap-4 w-full max-w-[560px]">
    <p class="meta tabular">Card {inRound + 1} of {ROUND} · swipe, or use the buttons or ← →</p>
    <article aria-labelledby="card-h" class="panel flex flex-col gap-4 select-none touch-pan-y transition-transform motion-reduce:transition-none"
      style:transform="translateX({dx}px) rotate({dx / 30}deg)"
      onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={() => { startX = null; dx = 0; }}>
      <div class="flex flex-col gap-2">
        <p class="eyebrow">{card.type ?? categoryLabel(ix.meta, card.category)}</p>
        <h2 id="card-h" class="text-lg" dir="auto">{card.name}</h2>
        <p class="meta tabular">{when(ix, card)}</p>
        <p class="meta">{where(ix.meta, card)}</p>
        <div class="flex flex-wrap gap-2 pt-1">
          <span class="badge"><span class="dot dot-{topicClass(card.theme, deckTop)}" aria-hidden="true"></span>{themeLabel(ix.meta, card.theme)}</span>
          {#if card.access}<span class="badge">{card.access === 'open' ? 'Open Door' : 'Invite Only'}</span>{/if}
        </div>
      </div>
      {#if card.paperIds.length}
        <div class="flex flex-col">
          <p class="eyebrow pb-1">Papers · tap to save</p>
          <ul class="flex flex-col">
            {#each card.paperIds.slice(0, 4) as pid (pid)}
              {@const p = ix.papers.get(pid)}
              {#if p}
                <li class="border-t border-border first:border-0">
                  <button type="button" class="w-full flex items-start gap-3 py-3 text-left text-sm min-h-11 hover:bg-surface-2 rounded-sm px-1" aria-pressed={user.savedSet.has(pid)} onclick={() => user.toggle('saved', pid)}>
                    {#if user.savedSet.has(pid)}<BookmarkCheck size={18} class="flex-none mt-0.5" aria-hidden="true" />{:else}<Bookmark size={18} class="flex-none mt-0.5" aria-hidden="true" />{/if}
                    <span dir="auto">{p.title}</span><span class="sr">{user.savedSet.has(pid) ? ' (saved)' : ''}</span>
                  </button>
                </li>
              {/if}
            {/each}
          </ul>
          {#if card.paperIds.length > 4}<p class="meta pt-1">and {card.paperIds.length - 4} more</p>{/if}
        </div>
      {/if}
    </article>
    <div class="grid grid-cols-2 gap-3">
      <button type="button" class="btn-secondary" onclick={() => decide(false)}><ArrowLeft size={18} aria-hidden="true" />Skip</button>
      <button type="button" class="btn-primary" onclick={() => decide(true)}>Interested<ArrowRight size={18} aria-hidden="true" /></button>
    </div>
    <div class="flex flex-wrap gap-2">
      <button type="button" class="btn-ghost" onclick={() => (choosing = true)}>Change interests</button>
      <button type="button" class="btn-ghost" onclick={buildWeek}>Build my week from my likes</button>
    </div>
  </div>
{:else}
  <section class="panel flex flex-col gap-4 max-w-[560px]">
    <h2 class="text-lg">{deck.length ? 'Round done' : 'You have seen every card'}</h2>
    <p class="meta">You liked <span class="tabular">{user.liked.length}</span> sessions so far.</p>
    <div class="flex flex-wrap gap-3">
      <button type="button" class="btn-primary" onclick={buildWeek}>Build my week</button>
      {#if deck.length}<button type="button" class="btn-secondary" onclick={() => (inRound = 0)}>Another 30 cards</button>{/if}
      <button type="button" class="btn-ghost" onclick={() => (choosing = true)}>Change interests</button>
    </div>
  </section>
{/if}
<p class="sr" aria-live="polite">{announce}</p>
