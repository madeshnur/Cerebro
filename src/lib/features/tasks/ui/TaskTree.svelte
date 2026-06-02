<script lang="ts">
  import type { TMTask } from "../task.repository.js";
  import TaskTree from "./TaskTree.svelte";
  import { ChevronRight, ChevronDown, Plus, Trash2, GripVertical, Timer } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import { taskStore } from "../task.store.svelte.js";
  
  interface Props {
    taskNode: any;
    level?: number;
    onAddChild: (parentId: string) => void;
    onEditTask: (task: TMTask) => void;
  }
  
  let { taskNode, level = 0, onAddChild, onEditTask }: Props = $props();
  
  let expanded = $state(true);
  
  function getStatusColor(type: string) {
    if (type === 'done') return 'bg-green-500/10 text-green-700 border-green-200 dark:text-green-400';
    if (type === 'in_progress') return 'bg-blue-500/10 text-blue-700 border-blue-200 dark:text-blue-400';
    return 'bg-muted text-muted-foreground border-border';
  }
  
  async function deleteTask(e: MouseEvent) {
      e.stopPropagation();
      if(confirm('Are you sure you want to delete this task?')) {
          await taskStore.taskRepo.delete(taskNode.id);
      }
  }
  
  async function toggleStatus(e: MouseEvent) {
      e.stopPropagation();
      const doneStatus = taskStore.statuses.find(s => s.type === 'done');
      const todoStatus = taskStore.statuses.find(s => s.type === 'todo');
      
      if (!doneStatus || !todoStatus) return;
      
      const newStatusId = taskNode.status_type === 'done' ? todoStatus.id : doneStatus.id;
      await taskStore.taskRepo.update(taskNode.id, { status_id: newStatusId });
  }

  const indentRem = $derived(level * (level > 0 ? 0.875 : 0));
</script>

<div
  class="group/task border-b border-border/50 hover:bg-muted/30 active:bg-muted/40 transition-colors"
  style="padding-left: {indentRem}rem"
>
  <div class="flex items-start gap-1.5 sm:gap-2 p-2.5 sm:p-3 min-h-[52px]">
    <!-- Expander -->
    <div class="w-7 sm:w-6 flex justify-center shrink-0 pt-0.5">
      {#if taskNode.children && taskNode.children.length > 0}
        <button
          type="button"
          onclick={() => expanded = !expanded}
          class="text-muted-foreground hover:text-foreground p-1 rounded-md touch-manipulation"
          aria-label={expanded ? 'Collapse subtasks' : 'Expand subtasks'}
        >
          {#if expanded}
            <ChevronDown class="size-4" />
          {:else}
            <ChevronRight class="size-4" />
          {/if}
        </button>
      {:else if level > 0}
        <GripVertical class="size-3.5 text-muted-foreground/30 mt-1" />
      {/if}
    </div>
    
    <!-- Checkbox -->
    <button 
        type="button"
        onclick={toggleStatus}
        class="mt-0.5 size-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors touch-manipulation
          {taskNode.status_type === 'done'
          ? 'bg-green-500 border-green-500 text-white'
          : 'border-muted-foreground/40 hover:border-muted-foreground'}"
        aria-label={taskNode.status_type === 'done' ? 'Mark as to do' : 'Mark as done'}
    >
        {#if taskNode.status_type === 'done'}
            <svg class="size-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
        {/if}
    </button>
    
    <!-- Content -->
    <button
      type="button"
      class="flex-1 min-w-0 text-left touch-manipulation"
      onclick={() => onEditTask(taskNode)}
    >
      <span
        class="block font-medium text-sm sm:text-base leading-snug
          {taskNode.status_type === 'done' ? 'line-through text-muted-foreground' : ''}"
      >
        {taskNode.title}
      </span>
      
      {#if taskNode.priority_name || taskNode.category_name || taskNode.status_name}
        <div class="flex flex-wrap items-center gap-1 mt-1.5">
          {#if taskNode.priority_name}
            <Badge
              variant="outline"
              class="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0"
              style="color: {taskNode.priority_color}; border-color: {taskNode.priority_color}40; background-color: {taskNode.priority_color}10"
            >
              {taskNode.priority_name}
            </Badge>
          {/if}
          {#if taskNode.category_name}
            <Badge variant="secondary" class="text-[10px] px-1.5 py-0">
              {taskNode.category_name}
            </Badge>
          {/if}
          {#if taskNode.status_name}
            <span class="px-1.5 py-0.5 rounded-full text-[10px] font-medium border {getStatusColor(taskNode.status_type)}">
              {taskNode.status_name}
            </span>
          {/if}
        </div>
      {/if}
    </button>
    
    <!-- Actions -->
    <div class="flex items-center gap-0.5 shrink-0 opacity-100 sm:opacity-0 sm:group-hover/task:opacity-100 sm:group-focus-within/task:opacity-100 transition-opacity">
      {#if taskNode.status_type !== "done"}
        <Button
          href="/pomodoro?task={taskNode.id}&start=1"
          variant="ghost"
          size="icon-sm"
          class="size-8 text-primary hover:text-primary hover:bg-primary/10 touch-manipulation"
          title="Start pomodoro"
          aria-label="Start pomodoro for this task"
        >
          <Timer class="size-4" />
        </Button>
      {/if}
      {#if level < 3}
        <Button
          variant="ghost"
          size="icon-sm"
          class="size-8 text-muted-foreground touch-manipulation"
          onclick={(e: MouseEvent) => { e.stopPropagation(); onAddChild(taskNode.id); }}
          title="Add subtask"
          aria-label="Add subtask"
        >
          <Plus class="size-4" />
        </Button>
      {/if}
      <Button
        variant="ghost"
        size="icon-sm"
        class="size-8 text-destructive hover:text-destructive hover:bg-destructive/10 touch-manipulation"
        onclick={deleteTask}
        title="Delete task"
        aria-label="Delete task"
      >
          <Trash2 class="size-4" />
      </Button>
    </div>
  </div>
</div>

{#if expanded && taskNode.children && taskNode.children.length > 0}
  <div class="flex flex-col w-full border-l border-border/30 ml-4 sm:ml-5">
    {#each taskNode.children as child (child.id)}
      <TaskTree taskNode={child} level={level + 1} {onAddChild} {onEditTask} />
    {/each}
  </div>
{/if}
