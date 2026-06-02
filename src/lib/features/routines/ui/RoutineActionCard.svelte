<script lang="ts">
  import type { ActiveActionView } from "../models/routine.types";
  import { formatTimeRange, formatMinutesDuration, PRIORITY_OPTIONS } from "../routine.utils";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import {
    Check,
    SkipForward,
    RotateCcw,
    Timer,
    ListTodo,
    BookOpen,
    Dumbbell,
    Sparkles,
    Clock
  } from "lucide-svelte";
  import { cn } from "$lib/utils";

  interface Props {
    action: ActiveActionView;
    compact?: boolean;
    onComplete?: () => void;
    onSkip?: () => void;
    onUndo?: () => void;
  }

  let { action, compact = false, onComplete, onSkip, onUndo }: Props = $props();

  const typeIcons: Record<string, typeof Timer> = {
    pomodoro: Timer,
    task: ListTodo,
    learning: BookOpen,
    workout: Dumbbell,
    custom: Sparkles
  };

  const TypeIcon = $derived(typeIcons[action.action_type] ?? Sparkles);

  const priorityMeta = $derived(
    PRIORITY_OPTIONS.find((p) => p.value === action.priority) ?? PRIORITY_OPTIONS[1]
  );

  const priorityVariant = $derived(
    action.priority === "critical"
      ? "destructive"
      : action.priority === "high"
        ? "default"
        : "secondary"
  );
</script>

<article
  class={cn(
    "relative rounded-xl border bg-card transition-all",
    compact ? "p-2.5 sm:p-3" : "p-3 sm:p-4",
    action.isActive && "border-primary ring-2 ring-primary/20 shadow-md",
    action.isCompleted && "opacity-75 border-green-500/30 bg-green-500/5",
    action.isSkipped && "opacity-60 border-dashed"
  )}
>
  {#if action.isActive}
    <div class="absolute -left-px top-3 bottom-3 w-1 rounded-full bg-primary"></div>
  {/if}

  <div class="flex gap-3">
    <div
      class={cn(
        "flex shrink-0 items-center justify-center rounded-lg",
        compact ? "size-8" : "size-10",
        action.isActive ? "bg-primary text-primary-foreground" : "bg-muted"
      )}
    >
      <TypeIcon class={compact ? "size-4" : "size-5"} />
    </div>

    <div class="min-w-0 flex-1 space-y-2">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="min-w-0">
          {#if !compact}
            <div class="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock class="size-3.5" />
              <span>{formatTimeRange(action)}</span>
              {#if action.duration_minutes}
                <span class="hidden sm:inline">· {formatMinutesDuration(action.duration_minutes)}</span>
              {/if}
            </div>
          {/if}
          <h3
            class={cn(
              "font-semibold mt-0.5",
              compact ? "text-sm" : "text-sm sm:text-base",
              action.isCompleted && "line-through text-muted-foreground"
            )}
          >
            {action.title}
          </h3>
          {#if action.description && !compact}
            <p class="text-xs sm:text-sm text-muted-foreground mt-0.5 line-clamp-2">
              {action.description}
            </p>
          {/if}
        </div>

        <div class="flex flex-wrap gap-1 shrink-0">
          {#if action.isActive}
            <Badge variant="default" class="text-[10px]">Now</Badge>
          {/if}
          <Badge variant={priorityVariant} class="text-[10px] capitalize">
            {priorityMeta.label}
          </Badge>
          {#if action.required === 0}
            <Badge variant="outline" class="text-[10px]">Optional</Badge>
          {/if}
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        {#if action.isCompleted || action.isSkipped}
          <Button variant="outline" size="sm" class="h-8 text-xs" onclick={onUndo}>
            <RotateCcw class="size-3.5 mr-1" />
            Undo
          </Button>
          {#if action.isSkipped && action.completion?.skip_reason}
            <span class="text-xs text-muted-foreground self-center">
              Skipped: {action.completion.skip_reason}
            </span>
          {/if}
        {:else}
          <Button size="sm" class="h-8 text-xs" onclick={onComplete}>
            <Check class="size-3.5 mr-1" />
            Done
          </Button>
          <Button variant="outline" size="sm" class="h-8 text-xs" onclick={onSkip}>
            <SkipForward class="size-3.5 mr-1" />
            Skip
          </Button>
        {/if}
      </div>
    </div>
  </div>
</article>
