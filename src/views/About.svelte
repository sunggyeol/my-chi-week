<script lang="ts">
  import type { Index } from '../lib/plan.ts';
  import { user } from '../lib/user.svelte.ts';
  import { ATTRIBUTION } from '../../scripts/lib/attribution.ts';

  let { ix }: { ix: Index } = $props();
  let confirmDelete = $state(false);
  let confirmReset = $state(false);
  let done = $state('');
</script>

<section aria-labelledby="data-reset-h" class="panel flex flex-col gap-4">
  <div class="flex flex-col gap-1">
    <h2 id="data-reset-h" class="text-lg">Your data</h2>
    <p class="meta">Stored only in this browser. To keep a backup, save your plan link first (Compare → Move your plan).</p>
  </div>
  <ul class="divide-y divide-border border-y border-border">
    <li class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
      <div class="flex flex-col gap-1 min-w-0 max-w-[52ch]">
        <p class="font-medium">Reset my plan</p>
        <p class="meta">Clears your picks, likes, saved papers and interests. Keeps your notes and the people you met.</p>
      </div>
      {#if confirmReset}
        <div class="flex gap-2" role="group" aria-label="Confirm reset">
          <button type="button" class="btn-ghost" onclick={() => (confirmReset = false)}>Cancel</button>
          <button type="button" class="btn-danger" onclick={() => { user.resetPlan(); confirmReset = false; done = 'Your plan was reset. Discover will start fresh.'; }}>Reset</button>
        </div>
      {:else}<button type="button" class="btn-secondary" onclick={() => { confirmReset = true; confirmDelete = false; }}>Reset…</button>{/if}
    </li>
    <li class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
      <div class="flex flex-col gap-1 min-w-0 max-w-[52ch]">
        <p class="font-medium">Delete everything</p>
        <p class="meta">Also removes your notes and the people you met. This cannot be undone.</p>
      </div>
      {#if confirmDelete}
        <div class="flex gap-2" role="group" aria-label="Confirm delete">
          <button type="button" class="btn-ghost" onclick={() => (confirmDelete = false)}>Cancel</button>
          <button type="button" class="btn-danger" onclick={async () => { await user.deleteAll(); confirmDelete = false; done = 'Everything was deleted from this device.'; }}>Delete</button>
        </div>
      {:else}<button type="button" class="btn-secondary" onclick={() => { confirmDelete = true; confirmReset = false; }}>Delete…</button>{/if}
    </li>
  </ul>
  <p class="meta" aria-live="polite">{done}</p>
</section>

<section aria-labelledby="privacy-h" class="panel flex flex-col gap-3">
  <h2 id="privacy-h" class="text-lg">Privacy</h2>
  <p class="text-sm">No account, cookies or tracking. Your plan and notes stay in this browser. Your plan leaves it only in a link or QR code you choose to share, and notes never do.</p>
  {#if !user.storageOk}<p class="rounded-md bg-surface-2 p-3 text-sm">This browser is not letting the app store data (private mode?). Your plan will be lost when you close the tab. Save your plan link from the Compare page.</p>{/if}
  <p class="text-sm">Safari may delete this data after 7 days without a visit, so keep your plan link as a backup.</p>
</section>

<section aria-labelledby="a11y-h" class="panel flex flex-col gap-3">
  <h2 id="a11y-h" class="text-lg">Accessibility</h2>
  <p class="text-sm">We aim for WCAG 2.2 AA. Everything works with a keyboard, and the List view shows your week as text. Tested with keyboard and automated checks; screen reader testing is still to come.</p>
  <p class="text-sm">Known issue: scanning a QR code needs a camera. You can use "Copy code" and paste it instead. Found a problem? Open an issue in the project's public repository.</p>
  {#if ix.meta.conference.accessibilityUrl}<p class="text-sm"><a class="link" href={ix.meta.conference.accessibilityUrl} target="_blank" rel="noopener noreferrer">Venue accessibility information from CHI</a></p>{/if}
</section>

<p class="text-xs text-ink-2">{ATTRIBUTION} Our processed files carry the same licence. CHI 2027 logo and artwork © ACM CHI 2027. App code: MIT.</p>
