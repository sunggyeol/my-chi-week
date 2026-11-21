<script lang="ts">
  // Schedule on EventCalendar (MIT, Svelte 5). Phone: day time-grid + week strip. Desktop: N-day week time-grid.
  // Feed times are floating wall clock encoded as UTC, so events are passed as offset-less ISO strings
  // with timeZone 'UTC': the calendar shows them exactly as the programme states them.
  import { Calendar, TimeGrid } from '@event-calendar/core';
  import type { Calendar as EC } from '@event-calendar/core';
  import '@event-calendar/core/index.css';
  import type { Index } from '../lib/plan.ts';
  import { REST, clashes } from '../lib/plan.ts';
  import { isFixed, offered, planTitle } from '../lib/discover.ts';
  import { user } from '../lib/user.svelte.ts';
  import { themeLabel, topicClass } from '../lib/ui.ts';
  import { dayLabel, dayShort, range, time } from '../lib/time.ts';
  import { MapPin, Mic, Plus } from '@lucide/svelte';

  let { ix, top, wide, onopen }: { ix: Index; top: string[]; wide: boolean; onopen: (blockId: number) => void } = $props();

  let day = $state<string | null>(null);
  // Week fits every screen (Mon–Fri, no horizontal scroll); Day shows full names. Desktop always has room for week.
  let mode = $state<'week' | 'day'>('week');
  const isWeek = $derived(wide || mode === 'week');
  const compact = $derived(!wide && isWeek);
  const curDay = $derived(day ?? ix.dates[0]);
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 19); // floating wall-clock string
  const hhmm = (ms: number) => new Date(ms).toISOString().slice(11, 16) + ':00';

  // Time axis from timeSlots (blocks + breaks), never hard-coded; rounded out to the hour.
  const bounds = $derived.by(() => {
    const all = isWeek ? [...ix.blocks, ...ix.meta.breaks] : [...ix.blocks, ...ix.meta.breaks].filter((b) => b.date === curDay);
    const minH = Math.min(...all.map((b) => new Date(b.start).getUTCHours()));
    const max = Math.max(...all.map((b) => { const d = new Date(b.end); return d.getUTCHours() + (d.getUTCMinutes() ? 1 : 0); }));
    return { min: `${String(minH).padStart(2, '0')}:00:00`, max: `${String(Math.min(24, max)).padStart(2, '0')}:00:00` };
  });

  type Kind = 'picked' | 'split' | 'fixed' | 'rest' | 'empty';
  interface Info { blockId: number; kind: Kind; title: string; room: string | null; topic: string; clash: number; label: string; start: number; end: number }
  function info(blockId: number): Info {
    const b = ix.blocks.find((x) => x.id === blockId)!;
    return { ...infoBase(b), start: b.start, end: b.end };
  }
  function infoBase(b: Index['blocks'][number]): Omit<Info, 'start' | 'end'> {
    const blockId = b.id;
    const when = `${dayLabel(b.date, true)}, ${range(b.start, b.end)}`;
    const p = user.picks[blockId];
    const plan = user.plans[blockId];
    if (p === undefined) {
      const only = offered(ix, blockId);
      if (isFixed(only)) return { blockId, kind: 'empty', title: compact ? 'Add' : `${only[0].name} · not added`, room: null, topic: 'other', clash: 0, label: compact ? `Add ${only[0].name}. ${when}, not added yet` : `${only[0].name} · not added. ${when}, activate to add it` };
      return { blockId, kind: 'empty', title: 'Add', room: null, topic: 'other', clash: 0, label: `Add. ${when}, open block, activate to add a session` };
    }
    if (p === REST) return { blockId, kind: 'rest', title: 'Rest', room: null, topic: 'other', clash: 0, label: `Rest. ${when}, chosen break` };
    const s = ix.sessions.get(p);
    const room = s?.room != null ? ix.meta.rooms[s.room]?.name ?? null : null;
    const sessions = (plan?.sessionIds ?? [p]).map((id) => ix.sessions.get(id)).filter(Boolean);
    if (plan && plan.paperIds.length && sessions.length > 1) {
      const title = planTitle(ix, plan, s);
      return { blockId, kind: 'split', title, room: null, topic: topicClass(s?.theme ?? null, top), clash: 0, label: `${title}. ${when}, ${plan.paperIds.length} talks picked` };
    }
    const title = planTitle(ix, plan, s);
    const n = clashes(ix, blockId, user.picks, user.likedSet).length;
    const fixed = s?.category === 'plenary';
    return { blockId, kind: fixed ? 'fixed' : 'picked', title, room, topic: topicClass(s?.theme ?? null, top), clash: n,
      // Label in Name: starts with the visible text in on-screen order (title, room, +N).
      // The phone week view hides the room, so there it moves after the visible part.
      label: (compact ? `${title}${n ? ` +${n} liked at the same time` : ''}. ${room ? `${room}, ` : ''}` : `${title}${room ? ` ${room}` : ''}${n ? ` +${n} liked at the same time` : ''}. `) + `${when}${s?.theme ? `, topic ${themeLabel(ix.meta, s.theme)}` : ''}, picked` };
  }

  const events = $derived([
    ...ix.blocks.map((b) => { const i = info(b.id); return { id: `b${b.id}`, start: iso(b.start), end: iso(b.end), title: i.title, classNames: [`mcw-ev`, `mcw-${i.kind}`], extendedProps: i }; }),
    ...ix.meta.breaks.map((x, n) => ({ id: `x${n}`, start: iso(x.start), end: iso(x.end), display: 'background', classNames: ['mcw-break'], // Overlapping breaks share one label, on the one drawn last (on top).
      title: ix.meta.breaks.slice(n + 1).some((y) => y.start < x.end && x.start < y.end) ? '' : x.kind === 'LUNCH' ? 'Lunch' : 'Coffee break' })),
  ]);

  const options = $derived<EC.Options>({
    view: isWeek ? 'timeGridWeek' : 'timeGridDay',
    views: { timeGridWeek: { duration: { days: ix.dates.length } } },
    date: isWeek ? ix.dates[0] : curDay,
    timeZone: 'UTC',
    headerToolbar: { start: '', center: '', end: '' },
    allDaySlot: false,
    nowIndicator: false,
    slotMinTime: bounds.min,
    slotMaxTime: bounds.max,
    slotDuration: '00:30:00',
    // A 90-minute block = 3 slots: tall enough for a 3–4 line name plus the room.
    slotHeight: wide ? 40 : isWeek ? 34 : 44,
    height: 'auto',
    dayHeaderFormat: (d: Date) => dayShort(d.toISOString().slice(0, 10)),
    slotLabelFormat: { hour: 'numeric' } as const,
    slotLabelInterval: '01:00',
    eventTimeFormat: { hour: '2-digit', minute: '2-digit', hour12: false } as const,
    events: events as EC.EventInput[],
    eventClick: ({ event }: EC.EventClickInfo) => { const i = event.extendedProps as unknown as Info; if (i?.blockId != null) onopen(i.blockId); },
    // Keyboard and screen reader access: each block event is a focusable button with a full label.
    eventDidMount: ({ el, event }: EC.EventDidMountInfo) => {
      const i = event.extendedProps as unknown as Info;
      if (!i?.blockId) { el.setAttribute('aria-hidden', 'true'); return; }
      el.tabIndex = 0;
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', i.label);
      el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onopen(i.blockId); } };
    },
  });

  const blocksOn = (d: string) => ix.blocks.filter((b) => b.date === d);

  // The library marks its grid as an ARIA table whose time-grid children aren't valid rows (axe: aria-required-children).
  // Our List view is the screen reader's primary path, so flatten those roles: the calendar becomes a labelled region of event buttons.
  let wrap: HTMLDivElement | undefined = $state();
  $effect(() => {
    void options;
    const fix = () => wrap?.querySelectorAll('[role=table],[role=row],[role=rowgroup],[role=columnheader],[role=rowheader],[role=cell],[role=gridcell]').forEach((e) => { e.setAttribute('role', 'none'); for (const a of ['aria-colindex', 'aria-rowindex', 'aria-colcount', 'aria-rowcount']) e.removeAttribute(a); });
    fix(); requestAnimationFrame(fix);
  });
</script>

{#if !wide}
  <div class="flex flex-col gap-3">
    <div class="seg seg-fill" role="group" aria-label="Calendar layout">
      <button type="button" aria-pressed={mode === 'week'} onclick={() => (mode = 'week')}>Week at a glance</button>
      <button type="button" aria-pressed={mode === 'day'} onclick={() => (mode = 'day')}>Day, full names</button>
    </div>
    {#if mode === 'day'}
      <div class="grid gap-1" style:grid-template-columns="repeat({ix.dates.length}, minmax(0, 1fr))" role="group" aria-label="Choose a day; squares show each block's status">
        {#each ix.dates as d (d)}
          <button type="button" class="flex flex-col items-center gap-1 rounded-sm py-2 min-h-11 {curDay === d ? 'bg-surface-1 ring-1 ring-ink-1' : 'hover:bg-surface-2'}" aria-pressed={curDay === d} onclick={() => (day = d)}
            aria-label="{dayShort(d)}, {dayLabel(d, true)}: {blocksOn(d).filter((b) => user.picks[b.id] !== undefined).length} of {blocksOn(d).length} blocks planned">
            <span class="text-xs font-medium">{dayShort(d)}</span>
            <span class="flex gap-0.5" aria-hidden="true">
              {#each blocksOn(d) as b (b.id)}
                {@const i = info(b.id)}
                <span class="block w-1.5 h-3 rounded-[2px] {i.kind === 'empty' ? 'border border-border' : i.kind === 'rest' ? 'border border-dashed border-ink-3' : i.kind === 'fixed' ? 'bg-ink-2' : `fill-${i.topic}`}"></span>
              {/each}
            </span>
          </button>
        {/each}
      </div>
    {/if}
  </div>
{/if}

<div bind:this={wrap} role="region" aria-label="{isWeek ? 'Week' : dayLabel(curDay, true)} calendar. Each block is a button; the List view has the same schedule as text." class="mcw-calendar {isWeek ? 'mcw-week' : 'mcw-day'} {wide ? 'mcw-wide' : 'mcw-narrow'}">
  <Calendar plugins={[TimeGrid]} {options}>
    {#snippet eventContent({ event }: EC.EventContentInfo)}
      {@const i = event.extendedProps as unknown as Info}
      {#if i?.blockId}
        <span class="mcw-ev-inner {i.kind === 'picked' || i.kind === 'split' ? `fill-${i.topic}` : ''} {i.clash ? 'mcw-has-clash' : ''}">
          <span class="mcw-plate">
            {#if !isWeek}<span class="mcw-time tabular">{range(i.start, i.end)}</span>{/if}
            {#if i.kind === 'fixed'}<Mic size={12} aria-hidden="true" />{/if}
            {#if i.kind === 'empty'}<Plus size={12} aria-hidden="true" />{/if}
            <span class="mcw-title" dir="auto" lang="en">{i.title}</span>
            {#if i.room && !compact}<span class="mcw-room"><MapPin size={11} aria-hidden="true" class="inline -mt-px mr-0.5" />{i.room}</span>{/if}
          </span>
          {#if i.clash}<span class="clash-pill" aria-hidden="true">+{i.clash}{compact ? '' : ' liked'}</span>{/if}
        </span>
      {:else}<span class="mcw-break-label">{compact && event.title === 'Coffee break' ? 'Break' : event.title}</span>{/if}
    {/snippet}
  </Calendar>
</div>
