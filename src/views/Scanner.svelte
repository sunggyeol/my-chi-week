<script lang="ts">
  // In-app QR scanner for the bump. Uses the browser's native BarcodeDetector (no library).
  // Video frames stay on this device; nothing is recorded or uploaded.
  import { onDestroy } from 'svelte';

  let { onresult }: { onresult: (text: string) => void } = $props();

  type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
  const supported = typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;

  let open = $state(false);
  let status = $state('');
  let video: HTMLVideoElement | undefined = $state();
  let stream: MediaStream | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function start() {
    open = true; status = 'Starting the camera…';
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      await Promise.resolve();
      video!.srcObject = stream;
      await video!.play();
      const detector = new (window as unknown as { BarcodeDetector: new (o: object) => Detector }).BarcodeDetector({ formats: ['qr_code'] });
      status = 'Point the camera at their code.';
      const tick = async () => {
        if (!open || !video) return;
        try {
          const found = await detector.detect(video);
          const hit = found.find((f) => f.rawValue.includes('#bump=') || f.rawValue.includes('#plan='));
          if (hit) { stop(); onresult(hit.rawValue); return; }
          if (found.length) status = 'That code is not a My CHI Week code.';
        } catch { /* frame not ready */ }
        timer = setTimeout(tick, 250);
      };
      tick();
    } catch (e) {
      status = (e as Error).name === 'NotAllowedError' ? 'Camera permission was not given. You can paste their code below instead.' : 'Could not start the camera. Paste their code below instead.';
      stop(false);
    }
  }
  function stop(close = true) {
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    if (close) open = false;
  }
  onDestroy(() => stop());
</script>

{#if supported}
  {#if open}
    <div class="flex flex-col gap-3">
      <!-- svelte-ignore a11y_media_has_caption -->
      <video bind:this={video} playsinline muted class="w-full max-w-[360px] aspect-square object-cover rounded-md bg-surface-2" aria-label="Camera preview for scanning a QR code"></video>
      <p class="text-sm text-ink-2" aria-live="polite">{status}</p>
      <div><button type="button" class="btn-secondary" onclick={() => stop()}>Stop scanning</button></div>
    </div>
  {:else}
    <button type="button" class="btn-primary" onclick={start}>Scan their code</button>
    {#if status}<p class="text-sm text-ink-2" aria-live="polite">{status}</p>{/if}
  {/if}
{:else}
  <p class="text-sm text-ink-2">To scan their code, open your phone's camera app and point it at the code; the comparison opens here. Or paste their code below.</p>
{/if}
