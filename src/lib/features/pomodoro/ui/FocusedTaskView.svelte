<script lang="ts">
  import { pomodoroStore } from "../pomodoro.store.svelte";
  import { taskStore } from "$lib/features/tasks/task.store.svelte";
  import {
    getSubtasks,
    getParentTask,
    getSubtaskProgress
  } from "../pomodoro-task.utils";
  import {
    completeFocusTask,
    markTaskInProgress,
    startFocusForTask,
    toggleSubtaskDone
  } from "../pomodoro-task.actions";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import {
    Brain,
    Check,
    ExternalLink,
    Play,
    Timer,
    ChevronRight,
    ListTree
  } from "lucide-svelte";

  interface Props {
    task: any;
  }

  let { task }: Props = $props();

  const parentTask = $derived(getParentTask(taskStore.tasks, task));
  const subtasks = $derived(getSubtasks(taskStore.tasks, task.id));
  const subtaskProgress = $derived(getSubtaskProgress(taskStore.tasks, task.id));
  const sessionCount = $derived(pomodoroStore.getTaskSessionCount(task.id));
  const isRunning = $derived(
    pomodoroStore.status === "running" &&
      pomodoroStore.focusedTaskId === task.id &&
      pomodoroStore.mode === "work"
  );

  function statusClass(type: string) {
    if (type === "in_progress") return "bg-blue-500/10 text-blue-700 border-blue-200 dark:text-blue-400";
    if (type === "done") return "bg-green-500/10 text-green-700 border-green-200";
    return "bg-muted text-muted-foreground border-border";
  }
</script>

<div class="flex-1 flex flex-col overflow-hidden">
  <div class="p-4 border-b bg-gradient-to-br from-primary/5 to-transparent shrink-0">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0 flex-1">
        <p class="text-[10px] font-semibold text-primary uppercase tracking-wider flex items-center gap-1 mb-1.5">
          <Brain class="size-3" />
          {#if isRunning}
            Focusing now
          {:else}
            Current focus
          {/if}
        </p>

        {#if parentTask}
          <p class="text-xs text-muted-foreground flex items-center gap-1 mb-1 truncate">
            <ListTree class="size-3 shrink-0" />
            {parentTask.title}
            <ChevronRight class="size-3 shrink-0" />
          </p>
        {/if}

        <h3 class="text-lg sm:text-xl font-bold leading-snug">{task.title}</h3>

        <div class="flex flex-wrap items-center gap-1.5 mt-2.5">
          {#if task.status_name}
            <span class="px-2 py-0.5 rounded-full text-[10px] font-medium border {statusClass(task.status_type)}">
              {task.status_name}
            </span>
          {/if}
          {#if task.priority_name}
            <Badge
              variant="outline"
              class="text-[10px] uppercase font-bold"
              style="color: {task.priority_color}; border-color: {task.priority_color}40; background-color: {task.priority_color}10"
            >
              {task.priority_name}
            </Badge>
          {/if}
          {#if task.category_name}
            <Badge variant="secondary" class="text-[10px]">{task.category_name}</Badge>
          {/if}
          <Badge variant="outline" class="text-[10px] gap-1 tabular-nums">
            <Timer class="size-3" />
            {sessionCount} pomodoro{sessionCount === 1 ? "" : "s"}
          </Badge>
        </div>
      </div>

      <Button
        variant="ghost"
        size="sm"
        class="shrink-0 text-xs"
        onclick={() => pomodoroStore.focusTask(null)}
      >
        Change
      </Button>
    </div>
  </div>

  <div class="flex-1 overflow-y-auto p-4 space-y-4">
    {#if subtasks.length > 0}
      <div class="space-y-2">
        <div class="flex items-center justify-between text-xs text-muted-foreground">
          <span class="font-medium">Subtasks</span>
          <span class="tabular-nums">
            {subtaskProgress.done}/{subtaskProgress.total} done
          </span>
        </div>
        <div class="h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            class="h-full bg-primary transition-all duration-300 rounded-full"
            style="width: {(subtaskProgress.done / subtaskProgress.total) * 100}%"
          ></div>
        </div>
        <ul class="space-y-1">
          {#each subtasks as subtask (subtask.id)}
            <li>
              <button
                type="button"
                class="w-full flex items-center gap-2.5 p-2.5 rounded-lg border border-border/60 hover:bg-muted/40 text-left transition-colors"
                onclick={() => toggleSubtaskDone(subtask.id)}
              >
                <span
                  class="size-4 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors
                    {subtask.status_type === 'done'
                    ? 'bg-green-500 border-green-500 text-white'
                    : 'border-muted-foreground/40'}"
                >
                  {#if subtask.status_type === "done"}
                    <Check class="size-2.5" />
                  {/if}
                </span>
                <span
                  class="text-sm flex-1 min-w-0 truncate
                    {subtask.status_type === 'done' ? 'line-through text-muted-foreground' : ''}"
                >
                  {subtask.title}
                </span>
              </button>
            </li>
          {/each}
        </ul>
      </div>
    {:else}
      <div class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        <p>No subtasks yet.</p>
        <Button href="/tasks" variant="link" size="sm" class="mt-1 h-auto p-0">
          Manage in Tasks
        </Button>
      </div>
    {/if}
  </div>

  <div class="p-4 border-t bg-muted/20 shrink-0 flex flex-col sm:flex-row gap-2">
    {#if pomodoroStore.status !== "running"}
      <Button class="flex-1 gap-2" onclick={() => startFocusForTask(task.id)}>
        <Play class="size-4" />
        {sessionCount > 0 ? "Start another session" : "Start focus session"}
      </Button>
    {:else if !isRunning}
      <Button class="flex-1 gap-2" onclick={async () => {
        await markTaskInProgress(task.id);
        pomodoroStore.focusTask(task.id);
        await pomodoroStore.start();
      }}>
        <Play class="size-4" />
        Focus this task
      </Button>
    {:else}
      <Button variant="secondary" class="flex-1" onclick={() => pomodoroStore.pause()}>
        Pause timer
      </Button>
    {/if}

    <div class="flex gap-2">
      <Button variant="outline" href="/tasks" class="gap-1.5 flex-1 sm:flex-none">
        <ExternalLink class="size-4" />
        <span class="hidden sm:inline">Open tasks</span>
      </Button>
      <Button variant="default" class="gap-1.5 flex-1 sm:flex-none" onclick={() => completeFocusTask(task.id)}>
        <Check class="size-4" />
        Done
      </Button>
    </div>
  </div>
</div>
