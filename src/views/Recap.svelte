<script lang="ts">
  import type { Index } from '../lib/plan.ts';
  import { user } from '../lib/user.svelte.ts';
  import { altText, arcLine, arcPath, field, numbers, ringSegments, shownPicks, CARD, GOLD } from '../lib/recap.ts';
  import { dayShort } from '../lib/time.ts';
  import interUrl from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
  import { colourOf, themeLabel } from '../lib/ui.ts';
  import { ATTRIBUTION } from '../../scripts/lib/attribution.ts';

  let { ix, top }: { ix: Index; top: string[] } = $props();

  let mode = $state<'plan' | 'rewind'>('plan');
  let svg: SVGSVGElement | undefined = $state();
  let status = $state('');

  const input = $derived({
    mode, conference: ix.meta.conference.name, picks: user.picks, attended: user.attendedSet, liked: user.liked.length,
    saved: user.saved.length, people: user.contacts.length, top: top.map((id) => ({ id, label: themeLabel(ix.meta, id) })),
  });
  const shown = $derived(shownPicks(mode, user.picks, user.attendedSet));
  const segs = $derived(ringSegments(ix, shown, top));
  // Legend lists only topics that actually appear in the ring.
  const shownTop = $derived(top.filter((t) => segs.some((x) => x.theme === t)));
  const nums = $derived(numbers(ix, input));
  const alt = $derived(altText(ix, input));
  const lines = $derived(field(ix, shown));
  const offered = $derived(lines.reduce((n, f) => n + f.count, 0));
  const hasOther = $derived(segs.some((x) => x.kind === 'other'));

  // Dial geometry.
  const CX = 620; // right of centre, so the topic key fits bottom left
  const dial = { cy: 484, r: 346 };
  // On this card "other topics" is ink-3: the usual grey is too close to the thin lines.
  const paint = (s: { kind: string; colour: string | null }) => (s.kind === 'other' ? CARD.ink3 : s.colour);
  const RING0 = 118, RING1 = 158, FIELD0 = 172;
  // One shared step, so a longer stack of lines means more sessions in parallel.
  const step = $derived((dial.r - FIELD0) / Math.max(1, ...lines.map((f) => f.count)));
  const days = $derived(ix.dates.map((d) => {
    const own = segs.filter((_, i) => ix.blocks[i].date === d);
    const a0 = own[0].a0, a1 = own[own.length - 1].a1, mid = (a0 + a1) / 2;
    return { d, a0, a1, flip: mid > Math.PI / 2 && mid < Math.PI * 1.5 };
  }));


  async function fontData(): Promise<string> {
    const blob = await (await fetch(interUrl)).blob();
    return new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = fail; r.readAsDataURL(blob); });
  }
  async function toPng(): Promise<Blob> {
    // An SVG loaded as an image cannot see the page's fonts, so Inter travels inside it.
    const copy = svg!.cloneNode(true) as SVGSVGElement;
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    style.textContent = `@font-face{font-family:"Inter Variable";font-weight:100 900;src:url(${await fontData()}) format("woff2")}`;
    copy.prepend(style);
    const xml = new XMLSerializer().serializeToString(copy);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
    try {
      await document.fonts?.ready;
      const img = new Image();
      await new Promise((ok, fail) => { img.onload = ok; img.onerror = fail; img.src = url; });
      const c = document.createElement('canvas'); c.width = c.height = 1080;
      c.getContext('2d')!.drawImage(img, 0, 0, 1080, 1080);
      return await new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('PNG failed'))), 'image/png'));
    } finally { URL.revokeObjectURL(url); }
  }
  async function exportCard() {
    status = 'Making your image…';
    try {
      const blob = await toPng();
      const file = new File([blob], `my-chi-${mode}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: mode === 'plan' ? 'My CHI plan' : 'My CHI rewind' }); status = 'Shared. Copy the alt text and paste it into the post\'s image description.'; return; } catch { /* cancelled: fall through to download */ }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); URL.revokeObjectURL(a.href);
      status = 'Image saved. Copy the alt text and paste it into the post\'s image description.';
    } catch { status = 'Could not make the image in this browser.'; }
  }
  async function copyAlt() { try { await navigator.clipboard.writeText(alt); status = 'Alt text copied.'; } catch { status = 'Select the alt text and copy it by hand.'; } }
</script>

<div class="flex flex-col gap-4">
  <div class="seg self-start" role="group" aria-label="Card type">
    <button type="button" aria-pressed={mode === 'plan'} onclick={() => (mode = 'plan')}>My CHI plan</button>
    <button type="button" aria-pressed={mode === 'rewind'} onclick={() => (mode = 'rewind')}>My CHI rewind</button>
  </div>
  {#if mode === 'rewind'}<p class="meta">Rewind counts the blocks you marked "I attended" in the calendar.</p>{/if}
</div>

<div class="w-full max-w-[540px]">
  <svg bind:this={svg} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080" role="img" aria-label={alt} class="w-full h-auto rounded-md border border-border" font-family="Inter Variable, Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif">
    <rect width="1080" height="1080" fill={CARD.bg} />
    <rect x="72" y="0" width="56" height="12" fill={GOLD} />

    
    <text x="72" y="92" font-size="44" font-weight="700" letter-spacing="-1" fill={CARD.ink1}>{mode === 'plan' ? 'My CHI plan' : 'My CHI rewind'}</text>
    <text x="1008" y="92" text-anchor="end" font-size="24" font-weight="600" fill={CARD.ink1}>{ix.meta.conference.name}</text>

    <!-- Every session on offer, one line each. Mine is the thick coloured one, tied to its block by a spoke. -->
    {#each segs as s, i (s.block)}
      {@const f = lines[i]}
      {@const mid = (s.a0 + s.a1) / 2}
      {#each { length: f.count } as _, k (k)}
        {#if k !== f.mine}<path d={arcLine(CX, dial.cy, FIELD0 + (k + 0.5) * step, s.a0, s.a1)} fill="none" stroke={CARD.ink3} stroke-opacity="0.5" stroke-width="1.5" />{/if}
      {/each}
      {#if f.mine >= 0}
        {@const r = FIELD0 + (f.mine + 0.5) * step}
        <line x1={CX + RING1 * Math.sin(mid)} y1={dial.cy - RING1 * Math.cos(mid)} x2={CX + r * Math.sin(mid)} y2={dial.cy - r * Math.cos(mid)} stroke={paint(s)} stroke-width="3" />
        <path d={arcLine(CX, dial.cy, r, s.a0, s.a1)} fill="none" stroke={paint(s)} stroke-width="9" />
      {/if}
      <path d={arcPath(CX, dial.cy, RING0, RING1, s.a0, s.a1)} fill={paint(s) ?? 'none'} stroke={s.colour ? 'none' : CARD.ink3} stroke-width="2" stroke-dasharray={s.kind === 'rest' ? '6 5' : undefined} />
    {/each}
    {#each days as d (d.d)}
      <path id="day-{d.d}" d={arcLine(CX, dial.cy, dial.r + (d.flip ? 34 : 16), d.a0, d.a1, d.flip)} fill="none" />
      <text font-size="24" font-weight="600" fill={CARD.ink1} text-anchor="middle"><textPath href="#day-{d.d}" startOffset="50%">{dayShort(d.d)}</textPath></text>
    {/each}
    <text x={CX} y={dial.cy + 22} text-anchor="middle" font-size="92" font-weight="700" letter-spacing="-3" fill={CARD.ink1}>{nums[0].value}</text>
    <text x={CX} y={dial.cy + 58} text-anchor="middle" font-size="24" fill={CARD.ink2}>of {offered} sessions</text>

    <!-- Key: topics on the left, how to read the dial on the right. -->
    {#each shownTop as t, i (t)}
      {@const y = dial.cy + dial.r + 34 - (shownTop.length - 1 - i + (hasOther ? 1 : 0)) * 30}
      <rect x="72" y={y - 16} width="18" height="18" fill={colourOf(t, top)} />
      <text x="102" y={y} font-size="22" fill={CARD.ink1}>{themeLabel(ix.meta, t)}</text>
    {/each}
    {#if hasOther}
      <rect x="72" y={dial.cy + dial.r + 18} width="18" height="18" fill={CARD.ink3} />
      <text x="102" y={dial.cy + dial.r + 34} font-size="22" fill={CARD.ink1}>Other topics</text>
    {/if}
    <text x="1008" y={dial.cy + dial.r + 4} text-anchor="end" font-size="22" fill={CARD.ink2}>Thin line: a session</text>
    <text x="1008" y={dial.cy + dial.r + 34} text-anchor="end" font-size="22" fill={CARD.ink1}>Thick line: mine</text>


    <line x1="72" y1="928" x2="1008" y2="928" stroke={CARD.border} stroke-width="2" />
    {#each nums as n, i (i)}
      <text x={72 + i * 240} y="972" font-size="32" font-weight="700" fill={CARD.ink1}>{n.value}</text>
      <text x={72 + i * 240} y="1000" font-size="22" fill={CARD.ink2}>{n.label}</text>
    {/each}
    <text x="72" y="1046" font-size="20" fill={CARD.ink2}>{ATTRIBUTION}</text>
  </svg>
</div>

<div class="flex flex-col gap-4 max-w-[540px]">
  <div><button type="button" class="btn-primary" onclick={exportCard}>Save or share image</button></div>
  <p class="meta" aria-live="polite">{status}</p>
  <div class="flex flex-wrap items-center gap-2">
    <button type="button" class="btn-secondary" onclick={copyAlt}>Copy alt text</button>
    <details class="w-full">
      <summary class="btn-ghost text-sm">Show alt text</summary>
      <label class="field mt-2">Alt text for the image (paste into LinkedIn's "Add alt text")<textarea class="input" rows="5" readonly value={alt}></textarea></label>
    </details>
  </div>
  <p class="meta">The image is made on this device. Nothing is uploaded.</p>
</div>
