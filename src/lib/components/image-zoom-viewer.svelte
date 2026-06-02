<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import { ZoomIn, ZoomOut, RotateCcw, X } from 'lucide-svelte';

  interface Props {
    open?: boolean;
    src?: string;
    alt?: string;
    onClose?: () => void;
  }

  let { open = false, src = '', alt = '', onClose }: Props = $props();

  let scale = $state(1);
  let translateX = $state(0);
  let translateY = $state(0);
  let isDragging = $state(false);
  let dragStart = $state({ x: 0, y: 0, tx: 0, ty: 0 });

  const MIN_SCALE = 0.5;
  const MAX_SCALE = 4;
  const STEP = 0.25;

  function resetView() {
    scale = 1;
    translateX = 0;
    translateY = 0;
  }

  function zoomIn() {
    scale = Math.min(MAX_SCALE, +(scale + STEP).toFixed(2));
  }

  function zoomOut() {
    scale = Math.max(MIN_SCALE, +(scale - STEP).toFixed(2));
    if (scale <= 1) {
      translateX = 0;
      translateY = 0;
    }
  }

  function close() {
    resetView();
    onClose?.();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
    if (event.key === '+' || event.key === '=') zoomIn();
    if (event.key === '-') zoomOut();
    if (event.key === '0') resetView();
  }

  function handleWheel(event: WheelEvent) {
    event.preventDefault();
    if (event.deltaY < 0) zoomIn();
    else zoomOut();
  }

  function startDrag(event: PointerEvent) {
    if (scale <= 1) return;
    isDragging = true;
    dragStart = {
      x: event.clientX,
      y: event.clientY,
      tx: translateX,
      ty: translateY,
    };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent) {
    if (!isDragging) return;
    translateX = dragStart.tx + (event.clientX - dragStart.x);
    translateY = dragStart.ty + (event.clientY - dragStart.y);
  }

  function endDrag(event: PointerEvent) {
    if (!isDragging) return;
    isDragging = false;
    (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
  }

  $effect(() => {
    if (!open) resetView();
  });
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open && src}
  <div
    class="fixed inset-0 z-60 flex flex-col bg-black/90 backdrop-blur-sm animate-in fade-in duration-150"
    role="dialog"
    aria-modal="true"
    aria-label="Image viewer"
  >
    <div class="flex items-center justify-between gap-2 px-3 py-2 sm:px-4 border-b border-white/10 shrink-0">
      <p class="text-sm text-white/80 truncate min-w-0">{alt || 'Image preview'}</p>
      <div class="flex items-center gap-1 shrink-0">
        <Button
          variant="ghost"
          size="icon-sm"
          class="text-white hover:bg-white/10 hover:text-white"
          onclick={zoomOut}
          aria-label="Zoom out"
          disabled={scale <= MIN_SCALE}
        >
          <ZoomOut class="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          class="min-w-14 text-white hover:bg-white/10 hover:text-white tabular-nums"
          onclick={resetView}
          aria-label="Reset zoom"
        >
          {Math.round(scale * 100)}%
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          class="text-white hover:bg-white/10 hover:text-white"
          onclick={zoomIn}
          aria-label="Zoom in"
          disabled={scale >= MAX_SCALE}
        >
          <ZoomIn class="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          class="text-white hover:bg-white/10 hover:text-white"
          onclick={resetView}
          aria-label="Reset view"
        >
          <RotateCcw class="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          class="text-white hover:bg-white/10 hover:text-white"
          onclick={close}
          aria-label="Close"
        >
          <X class="size-4" />
        </Button>
      </div>
    </div>

    <button
      type="button"
      class="flex-1 flex items-center justify-center overflow-hidden p-4 cursor-default"
      onclick={close}
      aria-label="Close image viewer"
    >
      <div
        role="presentation"
        class="max-w-full max-h-full touch-none select-none {scale > 1 ? 'cursor-grab' : 'cursor-zoom-in'} {isDragging ? 'cursor-grabbing' : ''}"
        style="transform: translate({translateX}px, {translateY}px) scale({scale}); transition: {isDragging ? 'none' : 'transform 0.15s ease'};"
        onpointerdown={(event) => {
          event.stopPropagation();
          startDrag(event);
        }}
        onpointermove={moveDrag}
        onpointerup={endDrag}
        onpointercancel={endDrag}
        onwheel={handleWheel}
        ondblclick={(event) => {
          event.stopPropagation();
          if (scale === 1) zoomIn();
          else resetView();
        }}
        onclick={(event) => event.stopPropagation()}
      >
        <img
          {src}
          {alt}
          class="max-h-[calc(100dvh-5rem)] max-w-[min(100%,calc(100dvw-2rem))] object-contain rounded-lg shadow-2xl"
          draggable="false"
        />
      </div>
    </button>
  </div>
{/if}
