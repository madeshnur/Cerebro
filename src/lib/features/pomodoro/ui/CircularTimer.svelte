<script lang="ts">
  import { cn } from "$lib/utils";
  import type { TimerAnimation } from "$lib/features/pomodoro/pomodoro.utils";

  interface Props {
    value: number;
    max?: number;
    size?: number;
    strokeWidth?: number;
    animation?: TimerAnimation;
    color?: string;
    class?: string;
    children?: import('svelte').Snippet;
  }

  let {
    value,
    max = 100,
    size = 160,
    strokeWidth = 8,
    animation = 'classic',
    color = 'currentColor',
    class: className,
    children
  }: Props = $props();

  const percentage = $derived(Math.min(Math.max((value / max) * 100, 0), 100));
  const radius = $derived((size - strokeWidth) / 2);
  const circumference = $derived(2 * Math.PI * radius);
  const dashOffset = $derived(circumference - (percentage / 100) * circumference);
  const waveHeight = $derived(100 - percentage);
</script>

<div
  class={cn('relative flex items-center justify-center', className)}
  style="width: {size}px; height: {size}px;"
>
  {#if animation === 'wave'}
    <div
      class="absolute inset-0 rounded-full overflow-hidden bg-background"
      style="border: {strokeWidth}px solid color-mix(in oklch, var(--muted) 40%, transparent)"
    >
      <div
        class="absolute bottom-0 left-0 w-full bg-primary/20 transition-all duration-500 ease-out"
        style="height: {waveHeight}%;"
      >
        <div
          class="absolute w-[200%] h-[200%] bg-primary/30 rounded-[40%] animate-[wave_6s_linear_infinite] -left-1/4 -top-[10%]"
        ></div>
        <div
          class="absolute w-[200%] h-[200%] bg-primary/20 rounded-[35%] animate-[wave_8s_linear_infinite_reverse] -left-1/4 -top-[5%]"
        ></div>
      </div>
    </div>
  {:else}
    <svg class="w-full h-full -rotate-90" viewBox="0 0 {size} {size}">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke="currentColor"
        stroke-width={strokeWidth}
        fill="transparent"
        class="text-muted/30"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={color === 'currentColor' ? 'currentColor' : color}
        stroke-width={strokeWidth}
        fill="transparent"
        stroke-dasharray={circumference}
        stroke-dashoffset={dashOffset}
        class="text-primary transition-all duration-500 ease-out"
        stroke-linecap="round"
      />
    </svg>
  {/if}

  <div class="absolute inset-0 flex items-center justify-center">
    {@render children?.()}
  </div>
</div>

<style>
  @keyframes wave {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
</style>
