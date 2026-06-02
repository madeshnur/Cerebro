<script lang="ts">
  import { routineStore } from "../routine.store.svelte";
  import RoutineTimeline from "./RoutineTimeline.svelte";
  import { Button } from "$lib/components/ui/button";
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle
  } from "$lib/components/ui/card";
  import { Badge } from "$lib/components/ui/badge";
  import {
    Play,
    Loader2,
    Sun,
    Zap,
    CheckCircle2,
    CalendarDays
  } from "lucide-svelte";

  let starting = $state(false);

  async function handleStart(templateId?: string) {
    starting = true;
    try {
      await routineStore.startToday(templateId);
    } finally {
      starting = false;
    }
  }

  async function handleComplete(actionId: string) {
    await routineStore.completeAction(actionId);
  }

  async function handleSkip(actionId: string) {
    await routineStore.skipAction(actionId, "Skipped");
  }

  async function handleUndo(actionId: string) {
    await routineStore.undoAction(actionId);
  }

  const hasStarted = $derived(!!routineStore.todayInstance);
  const dateLabel = $derived(
    new Date().toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric"
    })
  );
</script>

<div class="space-y-4 sm:space-y-6">
  <!-- Progress header -->
  <Card class="border-primary/20 overflow-hidden">
    <CardHeader class="pb-2">
      <div class="flex items-start justify-between gap-3">
        <div>
          <CardDescription class="flex items-center gap-1.5">
            <CalendarDays class="size-3.5" />
            {dateLabel}
          </CardDescription>
          <CardTitle class="text-lg sm:text-xl mt-1">
            {#if routineStore.todayTemplate}
              {routineStore.todayTemplate.name}
            {:else}
              Daily Routine
            {/if}
          </CardTitle>
        </div>
        {#if routineStore.todayTemplate?.color}
          <div
            class="size-10 rounded-xl shrink-0"
            style="background-color: {routineStore.todayTemplate.color}20; border: 2px solid {routineStore.todayTemplate.color}"
          >
            <Sun class="size-5 m-auto mt-2.5" style="color: {routineStore.todayTemplate.color}" />
          </div>
        {/if}
      </div>
    </CardHeader>
    <CardContent class="space-y-4">
      {#if hasStarted}
        <div class="space-y-2">
          <div class="flex items-center justify-between text-sm">
            <span class="text-muted-foreground">Progress</span>
            <span class="font-medium">{routineStore.todayProgress}%</span>
          </div>
          <div class="h-2.5 rounded-full bg-muted overflow-hidden">
            <div
              class="h-full rounded-full bg-primary transition-all duration-500"
              style="width: {routineStore.todayProgress}%"
            ></div>
          </div>
          <div class="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span>{routineStore.todayStats.completed} completed</span>
            <span>·</span>
            <span>{routineStore.todayStats.skipped} skipped</span>
            <span>·</span>
            <span>{routineStore.todayStats.total} required</span>
          </div>
        </div>

        {#if routineStore.activeNow.length > 0}
          <div class="flex items-center gap-2 rounded-lg bg-primary/10 border border-primary/20 p-3">
            <Zap class="size-4 text-primary shrink-0" />
            <div class="min-w-0">
              <p class="text-xs font-medium text-primary">Active now</p>
              <p class="text-sm truncate">{routineStore.activeNow.map((a) => a.title).join(", ")}</p>
            </div>
          </div>
        {/if}

        {#if routineStore.todayInstance?.status === "completed"}
          <Badge variant="secondary" class="gap-1">
            <CheckCircle2 class="size-3.5" />
            Day complete
          </Badge>
        {/if}
      {:else if routineStore.templatesForToday.length === 0}
        <p class="text-sm text-muted-foreground">
          No templates scheduled for today. Create one in the Templates tab.
        </p>
      {:else}
        <p class="text-sm text-muted-foreground">
          Start your routine to track completions throughout the day.
        </p>
        <Button
          class="w-full sm:w-auto"
          disabled={starting}
          onclick={() => handleStart()}
        >
          {#if starting}
            <Loader2 class="size-4 mr-2 animate-spin" />
          {:else}
            <Play class="size-4 mr-2" />
          {/if}
          Start today's routine
        </Button>
      {/if}
    </CardContent>
  </Card>

  {#if hasStarted || routineStore.todayActions.length > 0}
    <RoutineTimeline
      actions={routineStore.todayActionViews}
      onComplete={handleComplete}
      onSkip={handleSkip}
      onUndo={handleUndo}
    />
  {/if}
</div>
