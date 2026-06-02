<script lang="ts">
  import { cn } from "$lib/utils";

  interface Props {
    value?: number;
    max?: number;
    size?: number;
    strokeWidth?: number;
    type?: string;
    class?: string;
    children?: import('svelte').Snippet;
  }

  let { 
    value = 0, 
    max = 100, 
    size = 140, 
    strokeWidth = 10, 
    type = "smooth", 
    class: clazz = "",
    children 
  }: Props = $props();

  const percentage = $derived(Math.min(Math.max((value / max) * 100, 0), 100));
  const radius = $derived((size - strokeWidth) / 2);
  const circumference = $derived(2 * Math.PI * radius);
  const dashOffset = $derived(circumference - (percentage / 100) * circumference);
</script>

<div class={cn("relative flex items-center justify-center", clazz)} style="width: {size}px; height: {size}px;">
  <svg class="w-full h-full -rotate-90 drop-shadow-sm" viewBox="0 0 {size} {size}">
    <!-- Background Track -->
    <circle
      cx={size / 2}
      cy={size / 2}
      r={radius}
      stroke="currentColor"
      stroke-width={strokeWidth}
      fill="transparent"
      class="text-muted/30"
    />
    <!-- Progress Indicator -->
    <circle
      cx={size / 2}
      cy={size / 2}
      r={radius}
      stroke="currentColor"
      stroke-width={strokeWidth}
      fill="transparent"
      stroke-dasharray={circumference}
      stroke-dashoffset={dashOffset}
      class="text-primary transition-all duration-1000 ease-out"
      stroke-linecap="round"
    />
  </svg>

  <div class="absolute inset-0 flex items-center justify-center">
    {@render children?.()}
  </div>
</div>
