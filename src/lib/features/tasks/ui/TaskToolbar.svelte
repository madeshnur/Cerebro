<script lang="ts">
  import { Input } from "$lib/components/ui/input";
  import { Button } from "$lib/components/ui/button";
  import { Search, SlidersHorizontal, X } from "lucide-svelte";
  import { Combobox } from "$lib/components/ui/combobox/index.js";
  import {
    SORT_OPTIONS,
    STATUS_FILTERS,
    type SortField,
    type SortDirection,
    type StatusFilter
  } from "$lib/features/tasks/task-list.utils";

  interface Props {
    search: string;
    sortField: SortField;
    sortDirection: SortDirection;
    statusFilter: StatusFilter;
    resultCount: number;
    onSearchChange: (value: string) => void;
    onSortFieldChange: (value: SortField) => void;
    onSortDirectionChange: (value: SortDirection) => void;
    onStatusFilterChange: (value: StatusFilter) => void;
    onClearFilters: () => void;
  }

  let {
    search,
    sortField,
    sortDirection,
    statusFilter,
    resultCount,
    onSearchChange,
    onSortFieldChange,
    onSortDirectionChange,
    onStatusFilterChange,
    onClearFilters
  }: Props = $props();

  let filtersOpen = $state(false);

  const hasActiveFilters = $derived(
    search.trim().length > 0 || statusFilter !== 'all'
  );
</script>

<div class="border-b bg-background px-3 py-2.5 sm:px-4 space-y-2.5">
  <div class="flex items-center gap-2">
    <div class="relative flex-1 min-w-0">
      <Search class="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
      <Input
        type="search"
        placeholder="Search tasks..."
        value={search}
        oninput={(e: Event & { currentTarget: HTMLInputElement }) => onSearchChange(e.currentTarget.value)}
        class="h-9 pl-9 pr-8"
      />
      {#if search}
        <button
          type="button"
          onclick={() => onSearchChange('')}
          class="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
          aria-label="Clear search"
        >
          <X class="size-3.5" />
        </button>
      {/if}
    </div>

    <Button
      variant={filtersOpen ? 'secondary' : 'outline'}
      size="icon"
      class="shrink-0 size-9 sm:hidden"
      onclick={() => (filtersOpen = !filtersOpen)}
      aria-label="Toggle filters"
      aria-expanded={filtersOpen}
    >
      <SlidersHorizontal class="size-4" />
    </Button>

    <div class="hidden sm:flex items-center gap-2 shrink-0">
      <div class="relative">
        <Combobox
          value={sortField}
          onValueChange={(val) => onSortFieldChange(val as SortField)}
          options={SORT_OPTIONS}
          class="h-9 w-40"
        />
      </div>
      <Button
        variant="outline"
        size="sm"
        onclick={() => onSortDirectionChange(sortDirection === 'asc' ? 'desc' : 'asc')}
        class="h-9 px-2.5 tabular-nums"
        aria-label="Toggle sort direction"
      >
        {sortDirection === 'asc' ? '↑ Asc' : '↓ Desc'}
      </Button>
    </div>
  </div>

  <div class="flex items-center justify-between gap-2">
    <div class="flex gap-1 overflow-x-auto no-scrollbar {filtersOpen ? 'flex' : 'hidden sm:flex'}">
      {#each STATUS_FILTERS as filter (filter)}
        <button
          type="button"
          onclick={() => onStatusFilterChange(filter.value)}
          class="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors
            {statusFilter === filter.value
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'}"
        >
          {filter.label}
        </button>
      {/each}
    </div>

    <div class="flex items-center gap-2 shrink-0 ml-auto">
      <span class="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
        {resultCount} {resultCount === 1 ? 'task' : 'tasks'}
      </span>
      {#if hasActiveFilters}
        <Button variant="ghost" size="xs" onclick={onClearFilters} class="text-xs h-7">
          Clear
        </Button>
      {/if}
    </div>
  </div>

  {#if filtersOpen}
    <div class="flex sm:hidden items-center gap-2 pt-0.5">
      <Combobox
        value={sortField}
        onValueChange={(val) => onSortFieldChange(val as SortField)}
        options={SORT_OPTIONS}
        class="h-9 flex-1"
      />
      <Button
        variant="outline"
        size="sm"
        onclick={() => onSortDirectionChange(sortDirection === 'asc' ? 'desc' : 'asc')}
        class="h-9 shrink-0"
      >
        {sortDirection === 'asc' ? '↑' : '↓'}
      </Button>
    </div>
  {/if}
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
