<script lang="ts">
  // Design review page (?view=design): every token and component.
  import { Check, Heart, Bookmark, BookmarkCheck, ArrowLeft, ArrowRight, Settings } from '@lucide/svelte';
  import { ATTRIBUTION } from '../../scripts/lib/attribution.ts';

  const COLOURS = ['surface-0', 'surface-1', 'surface-2', 'border', 'ink-1', 'ink-2', 'ink-3', 'topic-1', 'topic-2', 'topic-3', 'topic-other', 'focus'];
  const TYPE: [string, string][] = [['xs', 'Badges, captions'], ['sm', 'Secondary text, metadata'], ['md', 'Body'], ['lg', 'Card and sheet titles'], ['xl', 'Screen titles'], ['2xl', 'Hero numbers']];
  const SPACE = [1, 2, 3, 4, 6, 8, 12];
  let chip = $state(true);
  let seg = $state('week');
</script>

<div class="min-h-dvh bg-surface-0 p-4 md:p-8 flex flex-col gap-6">
  <header class="flex flex-col gap-1">
    <h1 class="text-xl">My CHI Week design system</h1>
    <p class="meta">Quiet interface, loud data. Tokens live in <code>src/lib/styles/tokens.css</code>; specs in <code>DESIGN.md</code>. <a class="link" href="./">Back to the app</a></p>
  </header>
  <div>
      <section class="rounded-md bg-surface-0 text-ink-1 p-6 flex flex-col gap-8 border border-border" aria-label="Tokens and components">

        <div class="flex flex-col gap-3">
          <h3 class="eyebrow">Colour</h3>
          <ul class="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {#each COLOURS as c (c)}
              <li class="flex items-center gap-2 text-sm"><span class="size-8 rounded-sm border border-border flex-none" style:background="var(--{c})"></span><code>--{c}</code></li>
            {/each}
          </ul>
        </div>

        <div class="flex flex-col gap-3">
          <h3 class="eyebrow">Brand accent (never a data colour)</h3>
          <ul class="flex flex-col gap-2 text-sm">
            <li class="flex items-center gap-3"><span class="size-8 rounded-sm bg-brand-gold flex-none"></span><code>--brand-gold</code> black on it 10.62:1 · on surface-1 1.81:1 (fill only)</li>
            <li class="flex items-center gap-3"><span class="size-8 rounded-sm bg-brand-gold-strong flex-none"></span><code>--brand-gold-strong</code> black on it 8.64:1</li>
            <li class="flex items-center gap-3"><span class="size-8 rounded-sm bg-brand-ink flex-none"></span><code>--brand-ink</code> white on it 9.71:1</li>
          </ul>
          <div class="flex flex-wrap items-center gap-3"><button type="button" class="btn-gold">Gold call to action</button><span class="flex items-center gap-2 font-semibold">My CHI Week</span></div>
        </div>

        <div class="flex flex-col gap-3">
          <h3 class="eyebrow">Type · Inter</h3>
          {#each TYPE as [k, use] (k)}<p class="text-{k}">{k} · {use} <span class="tabular">0123456789</span></p>{/each}
        </div>

        <div class="flex flex-col gap-3">
          <h3 class="eyebrow">Space (4px base) and radius</h3>
          <div class="flex items-end gap-2">{#each SPACE as n (n)}<div class="flex flex-col items-center gap-1"><span class="bg-ink-1 block" style:width="var(--space-{n})" style:height="var(--space-{n})"></span><span class="text-xs text-ink-2 tabular">{n * 4}</span></div>{/each}</div>
          <div class="flex gap-3"><span class="size-12 bg-surface-2 rounded-sm"></span><span class="size-12 bg-surface-2 rounded-md"></span><span class="h-12 w-20 bg-surface-2 rounded-full"></span></div>
        </div>

        <div class="flex flex-col gap-3">
          <h3 class="eyebrow">Buttons</h3>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn-primary">Primary</button>
            <button type="button" class="btn-secondary">Secondary</button>
            <button type="button" class="btn-ghost">Ghost</button>
            <button type="button" class="btn-ghost" aria-label="Settings"><Settings size={20} aria-hidden="true" /></button>
            <button type="button" class="btn-primary" disabled>Disabled</button>
            <button type="button" class="btn-secondary" aria-pressed="true">Pressed</button>
            <button type="button" class="btn-danger">Delete everything</button>
          </div>
        </div>

        <div class="flex flex-col gap-3">
          <h3 class="eyebrow">Chips, segmented control, badges</h3>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="chip" aria-pressed={chip} onclick={() => (chip = !chip)}>{#if chip}<Check size={16} aria-hidden="true" />{/if}Accessibility</button>
            <button type="button" class="chip" aria-pressed="false">Visualization</button>
            <button type="button" class="chip" disabled>Disabled</button>
          </div>
          <div class="seg self-start" role="group" aria-label="Example">
            {#each ['week', 'list', 'day'] as v (v)}<button type="button" aria-pressed={seg === v} onclick={() => (seg = v)}>{v}</button>{/each}
          </div>
          <div class="flex flex-wrap gap-2">
            <span class="badge">Open Door</span><span class="badge">Invite Only</span><span class="badge tabular">236 seats</span>
            <span class="badge"><span class="dot dot-1"></span>Human-AI</span><span class="badge"><span class="dot dot-2"></span>Accessibility</span><span class="badge"><span class="dot dot-3"></span>Health</span><span class="badge"><span class="dot dot-other"></span>Other</span>
          </div>
        </div>

        <div class="flex flex-col gap-3">
          <h3 class="eyebrow">Week grid cells</h3>
          <div class="grid grid-cols-3 gap-1 max-w-[420px]">
            <button type="button" class="cell cell-picked fill-1"><span class="cell-time">09:00</span><span class="cell-label">Blind and Low-Vision Interaction</span></button>
            <button type="button" class="cell cell-picked fill-2"><span class="cell-time">11:15</span><span class="cell-label">AI Governance</span><span class="clash-pill">+2</span></button>
            <button type="button" class="cell cell-picked fill-3"><span class="cell-time">14:15</span><span class="cell-label">Mental Wellbeing</span></button>
            <button type="button" class="cell cell-picked fill-other"><span class="cell-time">16:30</span><span class="cell-label">Social VR</span></button>
            <button type="button" class="cell cell-rest"><span class="cell-time">18:00</span><span class="cell-label">Rest</span></button>
            <button type="button" class="cell cell-empty cell-selected"><span class="cell-time">09:00</span><span class="cell-label">Open (selected)</span></button>
          </div>
        </div>

        <div class="flex flex-col gap-3">
          <h3 class="eyebrow">Session card</h3>
          <article class="panel flex flex-col gap-3 max-w-[420px]">
            <p class="eyebrow">Paper</p>
            <p class="text-lg">Blind and Low-Vision Interaction</p>
            <p class="meta tabular">Mon 13 Apr, 11:15-12:45 · P1 Room 111</p>
            <div><span class="badge"><span class="dot dot-1"></span>Accessibility & Disability</span></div>
            <ul class="flex flex-col">
              <li class="flex gap-3 py-2 text-sm border-t border-border first:border-0"><BookmarkCheck size={18} aria-hidden="true" />Screen readers and tactile maps</li>
              <li class="flex gap-3 py-2 text-sm border-t border-border"><Bookmark size={18} aria-hidden="true" />Captioning live talks</li>
            </ul>
          </article>
          <div class="grid grid-cols-2 gap-3 max-w-[420px]">
            <button type="button" class="btn-secondary"><ArrowLeft size={18} aria-hidden="true" />Skip</button>
            <button type="button" class="btn-primary">Interested<ArrowRight size={18} aria-hidden="true" /></button>
          </div>
          <div class="flex gap-2"><button type="button" class="btn-ghost" aria-pressed="true"><Heart size={16} fill="currentColor" aria-hidden="true" />Liked</button></div>
        </div>

        <div class="flex flex-col gap-3">
          <h3 class="eyebrow">Day view band, empty state, attribution</h3>
          <div class="grid grid-cols-[64px_1fr] gap-4 rounded-sm bg-surface-2 px-3 py-2"><span class="tabular text-sm text-ink-2">10:30</span><span class="text-sm text-ink-2">Coffee break · until 11:15</span></div>
          <div class="panel flex flex-col gap-3"><p>No sessions liked yet.</p><div><button type="button" class="btn-primary">Start swiping</button></div></div>
          <p class="text-xs text-ink-2">{ATTRIBUTION}</p>
        </div>
      </section>
  </div>
</div>
