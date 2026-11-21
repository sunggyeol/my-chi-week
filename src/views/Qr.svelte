<script lang="ts">
  // QR drawn as one SVG path from module data: no innerHTML, CSP-safe.
  import qrcode from 'qrcode-generator';
  let { text, label }: { text: string; label: string } = $props();
  const qr = $derived.by(() => {
    try { const q = qrcode(0, 'L'); q.addData(text, 'Byte'); q.make(); return q; } catch { return null; } // too long for a QR
  });
  const n = $derived(qr ? qr.getModuleCount() : 0);
  const d = $derived.by(() => {
    let p = '';
    if (qr) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) p += `M${c + 4} ${r + 4}h1v1h-1z`;
    return p;
  });
</script>

{#if qr}
  <svg class="w-full max-w-[240px] h-auto rounded-md" viewBox="0 0 {n + 8} {n + 8}" role="img" aria-label={label} shape-rendering="crispEdges">
    <rect width={n + 8} height={n + 8} fill="#fff" />
    <path {d} fill="#000" />
  </svg>
  {#if n > 89}<p class="meta">This code is dense. If a camera struggles, use the link or file instead.</p>{/if}
{:else}
  <p class="meta">Too much to fit in a QR code. Use the link or the file below instead.</p>
{/if}
