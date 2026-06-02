<script lang="ts">
  import { taskStore } from "$lib/features/tasks/task.store.svelte.js";
  import TaskTree from "$lib/features/tasks/ui/TaskTree.svelte";
  import TaskEditor from "$lib/features/tasks/ui/TaskEditor.svelte";
  import CategoryTabs from "$lib/features/tasks/ui/CategoryTabs.svelte";
  import TaskToolbar from "$lib/features/tasks/ui/TaskToolbar.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Plus, Settings, SearchX, Timer, ListTodo } from "lucide-svelte";
  import Header from "$lib/components/Header.svelte";
  import type { TMTask } from "$lib/features/tasks/task.repository.js";
  import {
    getFilteredTaskTree,
    countTasksInTree,
    type SortField,
    type SortDirection,
    type StatusFilter
  } from "$lib/features/tasks/task-list.utils";

  let editorOpen = $state(false);
  let activeTask = $state<TMTask | null>(null);
  let parentIdForNewTask = $state<string | null>(null);

  let activeCategoryId = $state<string | null>(null);
  let search = $state("");
  let sortField = $state<SortField>("updated_at");
  let sortDirection = $state<SortDirection>("desc");
  let statusFilter = $state<StatusFilter>("all");

  const filteredTree = $derived(
    getFilteredTaskTree(taskStore.tasks, {
      categoryId: activeCategoryId,
      statusFilter,
      search,
      sortField,
      sortDirection
    })
  );

  const resultCount = $derived(countTasksInTree(filteredTree));
  const hasAnyTasks = $derived(taskStore.tasks.length > 0);

  function handleAddTask() {
    activeTask = null;
    parentIdForNewTask = null;
    editorOpen = true;
  }

  function handleAddSubtask(parentId: string) {
    activeTask = null;
    parentIdForNewTask = parentId;
    editorOpen = true;
  }

  function handleEditTask(task: TMTask) {
    activeTask = task;
    parentIdForNewTask = null;
    editorOpen = true;
  }

  function clearFilters() {
    search = "";
    statusFilter = "all";
  }
</script>

<div class="flex flex-col h-dvh max-h-dvh bg-background">
  <!-- Header -->
  {#snippet taskActions()}
    <Button href="/pomodoro" variant="ghost" size="icon" class="size-10 rounded-full" aria-label="Focus timer">
      <Timer class="size-5" />
    </Button>
    <Button onclick={handleAddTask} size="sm" class="hidden sm:inline-flex gap-1.5 h-9 rounded-full px-4">
      <Plus class="size-4" />
      New Task
    </Button>
  {/snippet}

  <Header 
    title="Tasks" 
    showBack={true} 
    showHome={true}
    customActions={taskActions}
    dropdownActions={[
      { label: "Settings", icon: Settings, href: "/tasks/settings" }
    ]}
  />

  {#if hasAnyTasks}
    <CategoryTabs
      categories={taskStore.categories}
      tasks={taskStore.tasks}
      activeCategoryId={activeCategoryId}
      onSelect={(id) => (activeCategoryId = id)}
    />

    <TaskToolbar
      {search}
      {sortField}
      {sortDirection}
      {statusFilter}
      {resultCount}
      onSearchChange={(v) => (search = v)}
      onSortFieldChange={(v) => (sortField = v)}
      onSortDirectionChange={(v) => (sortDirection = v)}
      onStatusFilterChange={(v) => (statusFilter = v)}
      onClearFilters={clearFilters}
    />
  {/if}

  <!-- Task list -->
  <main class="flex-1 overflow-y-auto overscroll-contain">
    <div class="max-w-5xl mx-auto w-full min-h-full">
      {#if !hasAnyTasks}
        <div class="flex flex-col items-center justify-center text-center px-6 py-16 sm:py-24 space-y-4">
          <div class="p-4 bg-muted/50 rounded-full">
            <ListTodo class="size-8 text-muted-foreground/50" />
          </div>
          <div>
            <h3 class="font-semibold text-lg">No tasks yet</h3>
            <p class="text-muted-foreground text-sm max-w-xs mt-1.5 mx-auto">
              Create your first task. Nest up to 4 levels to organize complex projects.
            </p>
          </div>
          <Button onclick={handleAddTask} variant="outline" class="mt-2">
            Create Task
          </Button>
        </div>
      {:else if filteredTree.length === 0}
        <div class="flex flex-col items-center justify-center text-center px-6 py-16 space-y-4">
          <div class="p-4 bg-muted/50 rounded-full">
            <SearchX class="size-8 text-muted-foreground/50" />
          </div>
          <div>
            <h3 class="font-semibold text-lg">No matching tasks</h3>
            <p class="text-muted-foreground text-sm max-w-xs mt-1.5 mx-auto">
              Try a different category, status, or search term.
            </p>
          </div>
          <Button variant="outline" onclick={clearFilters}>Clear filters</Button>
        </div>
      {:else}
        <div class="pb-24 sm:pb-6">
          {#each filteredTree as node (node.id)}
            <TaskTree
              taskNode={node}
              onAddChild={handleAddSubtask}
              onEditTask={handleEditTask}
            />
          {/each}
        </div>
      {/if}
    </div>
  </main>

  <!-- Mobile FAB -->
  {#if hasAnyTasks}
    <Button
      onclick={handleAddTask}
      size="icon-lg"
      class="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-20 size-14 rounded-full shadow-lg sm:hidden"
      aria-label="New task"
    >
      <Plus class="size-6" />
    </Button>
  {/if}
</div>

<TaskEditor
  open={editorOpen}
  task={activeTask}
  parentTaskId={parentIdForNewTask}
  defaultCategoryId={activeCategoryId}
  onClose={() => (editorOpen = false)}
/>
