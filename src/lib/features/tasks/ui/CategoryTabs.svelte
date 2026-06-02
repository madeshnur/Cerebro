<script lang="ts">
  import { LayoutGrid } from "lucide-svelte";
  import type { TMCategory } from "$lib/features/tasks/task.repository";
  import { countTasksByCategory } from "$lib/features/tasks/task-list.utils";

  interface Props {
    categories: TMCategory[];
    tasks: any[];
    activeCategoryId: string | null;
    onSelect: (categoryId: string | null) => void;
  }

  let { categories, tasks, activeCategoryId, onSelect }: Props = $props();

  const allCount = $derived(countTasksByCategory(tasks, null));
</script>

<div class="border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
  <div
    class="flex gap-1.5 overflow-x-auto px-3 py-2.5 sm:px-4 no-scrollbar scroll-smooth snap-x snap-mandatory"
    role="tablist"
    aria-label="Filter by category"
  >
    <button
      type="button"
      role="tab"
      aria-selected={activeCategoryId === null}
      onclick={() => onSelect(null)}
      class="snap-start shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors
        {activeCategoryId === null
        ? 'border-primary bg-primary text-primary-foreground shadow-sm'
        : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'}"
    >
      <LayoutGrid class="size-3.5" />
      All
      <span
        class="rounded-full px-1.5 py-0.5 text-[10px] tabular-nums
          {activeCategoryId === null ? 'bg-primary-foreground/20' : 'bg-background'}"
      >
        {allCount}
      </span>
    </button>

    {#each categories as category (category.id)}
      {@const count = countTasksByCategory(tasks, category.id)}
      {@const isActive = activeCategoryId === category.id}
      <button
        type="button"
        role="tab"
        aria-selected={isActive}
        onclick={() => onSelect(category.id)}
        class="snap-start shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors
          {isActive
          ? 'border-transparent text-white shadow-sm'
          : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'}"
        style={isActive
          ? `background-color: ${category.color ?? 'var(--primary)'}; border-color: ${category.color ?? 'var(--primary)'}`
          : undefined}
      >
        <span
          class="size-2 rounded-full shrink-0"
          style="background-color: {category.color ?? '#6b7280'}"
        ></span>
        {category.name}
        <span
          class="rounded-full px-1.5 py-0.5 text-[10px] tabular-nums
            {isActive ? 'bg-white/25' : 'bg-background'}"
        >
          {count}
        </span>
      </button>
    {/each}
  </div>
</div>

<style>
  .no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
</style>
