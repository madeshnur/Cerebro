<script lang="ts">
  import { pomodoroStore } from "../pomodoro.store.svelte";
  import { taskStore } from "$lib/features/tasks/task.store.svelte";
  import CategoryTabs from "$lib/features/tasks/ui/CategoryTabs.svelte";
  import {
    filterFocusTasks,
    FOCUS_STATUS_FILTERS,
    getActiveTasks,
    type FocusTaskFilters
  } from "../pomodoro-task.utils";
  import { selectFocusTask, startFocusForTask } from "../pomodoro-task.actions";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import { Input } from "$lib/components/ui/input";
  import {
    Target,
    Search,
    Plus,
    Check,
    X,
    Play,
    Timer,
    ArrowRight
  } from "lucide-svelte";

  let activeCategoryId = $state<string | null>(null);
  let search = $state("");
  let statusFilter = $state<FocusTaskFilters["statusFilter"]>("all");
  let isCreating = $state(false);
  let newTaskTitle = $state("");

  const activeTasks = $derived(getActiveTasks(taskStore.tasks));

  const filteredTasks = $derived(
    filterFocusTasks(taskStore.tasks, {
      categoryId: activeCategoryId,
      search,
      statusFilter
    }).filter((t) => t.id !== pomodoroStore.focusedTaskId)
  );

  async function handleQuickAdd() {
    if (!newTaskTitle.trim()) return;
    const todoStatus = taskStore.statuses.find((s) => s.type === "todo");
    const created = await taskStore.taskRepo.create({
      id: crypto.randomUUID(),
      title: newTaskTitle.trim(),
      parent_id: null,
      category_id: activeCategoryId,
      priority_id: null,
      status_id: todoStatus?.id ?? null,
      notes_data: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
    newTaskTitle = "";
    isCreating = false;
    await startFocusForTask(created.id);
  }

  function statusClass(type: string) {
    if (type === "in_progress") return "bg-blue-500/10 text-blue-700 border-blue-200 dark:text-blue-400";
    return "bg-muted text-muted-foreground border-border";
  }
</script>

<div class="flex-1 flex flex-col overflow-hidden min-h-0">
  <div class="shrink-0 border-b">
    <div class="px-3 py-2.5 flex items-center justify-between gap-2 bg-muted/10">
      <h3 class="font-semibold text-sm flex items-center gap-1.5">
        <Target class="size-4 text-primary" />
        Pick a task to focus
      </h3>
      <Button href="/tasks" variant="ghost" size="sm" class="h-8 text-xs gap-1">
        All tasks
        <ArrowRight class="size-3.5" />
      </Button>
    </div>

    {#if activeTasks.length > 0}
      <CategoryTabs
        categories={taskStore.categories}
        tasks={activeTasks}
        {activeCategoryId}
        onSelect={(id) => (activeCategoryId = id)}
      />
    {/if}

    <div class="px-3 py-2 space-y-2 border-b bg-background">
      <div class="relative">
        <Search class="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
        <Input
          type="search"
          placeholder="Search tasks..."
          bind:value={search}
          class="h-9 pl-9"
        />
      </div>
      <div class="flex gap-1 overflow-x-auto no-scrollbar">
        {#each FOCUS_STATUS_FILTERS as filter (filter)}
          <button
            type="button"
            onclick={() => (statusFilter = filter.value)}
            class="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors
              {statusFilter === filter.value
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted/60 text-muted-foreground hover:bg-muted'}"
          >
            {filter.label}
          </button>
        {/each}
      </div>
    </div>
  </div>

  <div class="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
    {#if isCreating}
      <div class="flex items-center gap-2 p-2 rounded-lg border bg-background sticky top-0 z-10">
        <Input
          bind:value={newTaskTitle}
          placeholder="What are you working on?"
          class="h-9"
          onkeydown={(e: KeyboardEvent) => e.key === "Enter" && handleQuickAdd()}
        />
        <Button size="icon-sm" class="size-9 shrink-0" onclick={handleQuickAdd}>
          <Check class="size-4" />
        </Button>
        <Button variant="ghost" size="icon-sm" class="size-9 shrink-0" onclick={() => (isCreating = false)}>
          <X class="size-4" />
        </Button>
      </div>
    {:else}
      <Button
        variant="outline"
        class="w-full justify-start text-muted-foreground border-dashed h-10"
        onclick={() => (isCreating = true)}
      >
        <Plus class="size-4 mr-2" />
        Quick add & focus
      </Button>
    {/if}

    {#each filteredTasks as task (task.id)}
      {@const sessions = pomodoroStore.getTaskSessionCount(task.id)}
      <div
        class="group rounded-xl border border-border/70 bg-card hover:border-primary/30 hover:shadow-sm transition-all overflow-hidden"
      >
        <button
          type="button"
          class="w-full text-left p-3 flex items-start gap-3"
          onclick={() => selectFocusTask(task.id)}
        >
          <div class="flex-1 min-w-0 space-y-1.5">
            <p class="text-sm font-semibold leading-snug line-clamp-2">{task.title}</p>
            <div class="flex flex-wrap items-center gap-1">
              {#if task.status_name}
                <span class="px-1.5 py-0.5 rounded-full text-[10px] font-medium border {statusClass(task.status_type)}">
                  {task.status_name}
                </span>
              {/if}
              {#if task.priority_name}
                <Badge
                  variant="outline"
                  class="text-[10px] px-1.5 py-0"
                  style="color: {task.priority_color}; border-color: {task.priority_color}40"
                >
                  {task.priority_name}
                </Badge>
              {/if}
              {#if task.category_name}
                <Badge variant="secondary" class="text-[10px] px-1.5 py-0">{task.category_name}</Badge>
              {/if}
              {#if sessions > 0}
                <Badge variant="outline" class="text-[10px] px-1.5 py-0 gap-0.5 tabular-nums">
                  <Timer class="size-2.5" />
                  {sessions}
                </Badge>
              {/if}
            </div>
          </div>
        </button>
        <div class="px-3 pb-3 flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            class="flex-1 h-8 text-xs"
            onclick={() => selectFocusTask(task.id)}
          >
            Select
          </Button>
          <Button
            size="sm"
            class="flex-1 h-8 text-xs gap-1"
            onclick={() => startFocusForTask(task.id)}
          >
            <Play class="size-3.5" />
            Start now
          </Button>
        </div>
      </div>
    {:else}
      {#if !isCreating}
        <div class="text-center py-12 px-4">
          <p class="text-sm text-muted-foreground">
            {#if activeTasks.length === 0}
              No active tasks. Create one to start focusing.
            {:else}
              No tasks match your filters.
            {/if}
          </p>
          {#if activeTasks.length === 0}
            <Button variant="outline" size="sm" class="mt-3" onclick={() => (isCreating = true)}>
              Add task
            </Button>
          {/if}
        </div>
      {/if}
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
