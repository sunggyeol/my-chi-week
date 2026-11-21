<script lang="ts">
  import { programme, editionFromUrl } from './lib/data.svelte.ts';
  import { user } from './lib/user.svelte.ts';
  import { buildIndex } from './lib/plan.ts';
  import { decodeFragment, type Decoded } from './lib/link.ts';
  import { topThemes } from './lib/ui.ts';
  import { ATTRIBUTION } from '../scripts/lib/attribution.ts';
  import Discover from './views/Discover.svelte'; // the swipe deck (views/Deck.svelte) is kept but off the main path
  import Week from './views/Week.svelte';
  import Share from './views/Share.svelte';
  import Recap from './views/Recap.svelte';
  import About from './views/About.svelte';
  import Design from './views/Design.svelte';
  import { CalendarDays, Sparkles, Users, Image, Settings } from '@lucide/svelte';

  type View = 'deck' | 'week' | 'share' | 'recap' | 'about';
  const TABS = [
    { v: 'week' as View, label: 'Week', icon: CalendarDays },
    { v: 'deck' as View, label: 'Discover', icon: Sparkles },
    { v: 'share' as View, label: 'Compare', icon: Users },
    { v: 'recap' as View, label: 'Recap', icon: Image },
  ];
  const TITLES: Record<View, string> = { week: 'My week', deck: 'Discover', share: 'Compare and share', recap: 'Recap card', about: 'About and settings' };
  const designMode = new URLSearchParams(location.search).get('view') === 'design';
  let view = $state<View>('deck');
  let discoverBlock = $state<number | null>(null);
  let incoming = $state<Decoded | null>(null);
  let linkError = $state('');
  let heading: HTMLElement | undefined = $state();

  const edition = editionFromUrl();
  // Read a #plan=/#bump= fragment once, then remove it from the address bar (it is personal data).
  function readHash() {
    if (!location.hash || location.hash.length < 6) return;
    try { incoming = decodeFragment(location.hash); view = 'share'; }
    catch { linkError = "This link looks incomplete or damaged, so nothing was loaded. Ask for it again, or paste it under Compare."; }
    history.replaceState(null, '', location.pathname + location.search);
  }
  readHash();
  window.addEventListener('hashchange', readHash);

  Promise.all([programme.load(edition), user.load(edition)]).then(async () => {
    if (!incoming && user.onboarded) view = 'week';
    // ?tab=week|deck|share|recap|about opens a tab directly (deep links, testing). Allowlisted.
    const tab = new URLSearchParams(location.search).get('tab');
    if (!incoming && tab && (['week', 'deck', 'share', 'recap', 'about'] as string[]).includes(tab)) view = tab as View;
    // Change alerts against the build this plan was last seen with (?since=N simulates an older build for demos).
    const since = Number(new URLSearchParams(location.search).get('since')) || user.build;
    if (since && since < programme.build) await programme.changesSince(since);
    else if (!user.build) { user.build = programme.build; user.save(); }
  });

  const ix = $derived(programme.meta ? buildIndex(programme.meta, programme.days) : null);
  const top = $derived(ix ? topThemes(ix, user.picks, user.likedSet, user.interests.themes) : []);

  function go(v: View) { if (v !== 'deck') discoverBlock = null; view = v; queueMicrotask(() => heading?.focus()); }
</script>

{#if designMode}
  <Design />
{:else}
<a class="sr focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 btn-primary" href="#main">Skip to content</a>
<div class="min-h-dvh md:grid md:grid-cols-[224px_1fr]">
  <!-- Desktop: left rail -->
  <aside class="hidden md:flex md:flex-col md:gap-6 md:sticky md:top-0 md:h-dvh md:pt-6 md:px-4 bg-surface-1 border-r border-border overflow-hidden">
    <div class="px-2">
      <img src="/brand/chi2027-logo.svg" alt="CHI 2027, May 10-14, Pittsburgh" width="176" height="72" class="block w-[176px] h-auto" />
      <p class="text-lg font-bold text-brand-ink mt-2">My CHI Week</p>
    </div>
    <nav aria-label="Main" class="flex flex-col gap-1">
      {#each TABS as t (t.v)}
        <button type="button" class="btn-ghost nav-item justify-start" aria-current={view === t.v ? 'page' : undefined} aria-pressed={view === t.v} onclick={() => go(t.v)}>
          <t.icon size={20} aria-hidden="true" /> {t.label}
        </button>
      {/each}
      <button type="button" class="btn-ghost nav-item justify-start" aria-current={view === 'about' ? 'page' : undefined} aria-pressed={view === 'about'} onclick={() => go('about')}>
        <Settings size={20} aria-hidden="true" /> About
      </button>
    </nav>
    <div class="mt-auto -mx-4">
      {#if view !== 'about'}<p class="px-6 pb-3 text-xs text-ink-2">{ATTRIBUTION}</p>{/if}
      <img src="/brand/chi2027-cityscape.svg" alt="" aria-hidden="true" loading="lazy" class="block w-full h-28 object-cover object-center" />
    </div>
  </aside>

  <div class="flex flex-col min-w-0">
    <!-- Phone: top bar -->
    <header class="md:hidden sticky top-0 z-20 flex items-center justify-between gap-2 px-4 h-14 bg-surface-1 border-b border-border">
      <p class="font-bold text-brand-ink flex items-center gap-2"><img src="/brand/chi2027-logo.svg" alt="CHI 2027" width="72" height="30" class="h-8 w-auto" />My CHI Week</p>
      <button type="button" class="btn-ghost" aria-label="About and settings" onclick={() => go('about')}><Settings size={20} aria-hidden="true" /></button>
    </header>

    <main id="main" tabindex="-1" class="flex-1 w-full max-w-[1040px] mx-auto md:mx-0 px-4 md:px-12 pt-4 md:pt-8 pb-28 md:pb-12 flex flex-col gap-4 md:gap-6 outline-none">
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 class="text-xl" tabindex="-1" bind:this={heading}>{TITLES[view]}</h1>
        {#if programme.meta}<p class="meta">{programme.meta.conference.name}{edition !== 'chi2026' ? ` · data set: ${edition}` : ''}</p>{/if}
      </div>
      {#if linkError}<p role="alert" class="panel text-sm">{linkError}</p>{/if}
      {#if programme.status === 'error'}
        <div role="alert" class="panel flex flex-col gap-3"><p>We couldn't load the programme. Check your connection.</p><div><button type="button" class="btn-primary" onclick={() => location.reload()}>Try again</button></div></div>
      {:else if !ix || !user.ready}
        <p role="status" class="meta">Loading the programme…</p>
      {:else}
        {#if programme.status === 'offline'}<p role="status" class="badge self-start">Offline: showing the last saved programme</p>{/if}
        {#if view === 'deck'}{#key discoverBlock}<Discover {ix} {top} ongoto={go} startBlock={discoverBlock} />{/key}
        {:else if view === 'week'}<Week {ix} {top} onplan={(b) => { discoverBlock = b; go('deck'); }} />
        {:else if view === 'share'}<Share {ix} {top} bind:incoming />
        {:else if view === 'recap'}<Recap {ix} {top} />
        {:else}<About {ix} />{/if}
      {/if}
      {#if view !== 'about'}<p class="md:hidden text-xs text-ink-2 pt-6">{ATTRIBUTION}</p>{/if}
    </main>

    <!-- Phone: bottom tab bar -->
    <nav aria-label="Main" class="md:hidden fixed bottom-0 inset-x-0 z-20 bg-surface-1 border-t border-border pb-[env(safe-area-inset-bottom)]">
      <ul class="grid grid-cols-4">
        {#each TABS as t (t.v)}
          <li><button type="button" class="relative w-full min-h-14 flex flex-col items-center justify-center gap-1 text-xs {view === t.v ? 'text-ink-1' : 'text-ink-2'}" aria-current={view === t.v ? 'page' : undefined} onclick={() => go(t.v)}>
            <t.icon size={22} strokeWidth={view === t.v ? 2.5 : 1.75} aria-hidden="true" /><span class={view === t.v ? 'font-semibold' : ''}>{t.label}</span>
          </button></li>
        {/each}
      </ul>
    </nav>
  </div>
</div>
{/if}
