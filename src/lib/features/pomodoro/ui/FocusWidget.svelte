<script lang="ts">
  import { pomodoroStore } from "../pomodoro.store.svelte";
  import { taskStore } from "$lib/features/tasks/task.store.svelte";
  import CircularTimer from "./CircularTimer.svelte";
  import TaskFocusPanel from "./TaskFocusPanel.svelte";
  import FocusedTaskView from "./FocusedTaskView.svelte";
  import { formatPomodoroTime } from "../pomodoro.utils";
  import { startFocusForTask } from "../pomodoro-task.actions";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import { Card } from "$lib/components/ui/card";
  import { Separator } from "$lib/components/ui/separator";
  import {
    Brain,
    Coffee,
    Play,
    Pause,
    RotateCcw,
    Target,
    Settings2,
    Footprints,
    Activity,
    BookOpen
  } from "lucide-svelte";

  const breakTasks = [
    { id: "walk", title: "Take a short walk", icon: Footprints },
    { id: "stretch", title: "Stretch your body", icon: Activity },
    { id: "water", title: "Drink a glass of water", icon: Coffee },
    { id: "read", title: "Read a few pages", icon: BookOpen },
    { id: "meditate", title: "Quick meditation", icon: Brain }
  ];

  let randomBreakTask = $state(breakTasks[0]);

  $effect(() => {
    if (pomodoroStore.mode === "break") {
      randomBreakTask = breakTasks[Math.floor(Math.random() * breakTasks.length)];
    }
  });

  const focusedTask = $derived(
    pomodoroStore.focusedTaskId
      ? taskStore.tasks.find((t) => t.id === pomodoroStore.focusedTaskId)
      : null
  );

  const timerColor = $derived(pomodoroStore.mode === "work" ? "currentColor" : "#f97316");

  const showFocusedView = $derived(
    pomodoroStore.mode === "work" && focusedTask && focusedTask.status_type !== "done"
  );
</script>

<Card class="h-full min-h-[560px] border-primary/10 shadow-sm overflow-hidden flex flex-col lg:flex-row p-0 gap-0">
  <!-- Timer panel -->
  <div
    class="w-full lg:w-[min(100%,340px)] shrink-0 bg-muted/30 border-b lg:border-b-0 lg:border-r p-4 sm:p-5 flex flex-col items-center justify-center gap-3 relative min-h-[280px] lg:min-h-0"
  >
    <div class="absolute top-3 left-3">
      <Badge variant="outline" class="gap-1 text-[10px] px-2 py-0.5 bg-background/60 backdrop-blur">
        {#if pomodoroStore.mode === "work"}
          <Brain class="size-3 text-primary" /> Focus
        {:else}
          <Coffee class="size-3 text-orange-500" /> Break
        {/if}
      </Badge>
    </div>

    <Button
      href="/pomodoro/settings"
      variant="ghost"
      size="icon-sm"
      class="absolute top-3 right-3 size-8 text-muted-foreground"
      aria-label="Pomodoro settings"
    >
      <Settings2 class="size-4" />
    </Button>

    <CircularTimer
      value={pomodoroStore.progress}
      max={100}
      size={168}
      strokeWidth={9}
      animation={pomodoroStore.timerAnimation}
      color={timerColor}
      class="text-primary"
    >
      <div class="flex flex-col items-center gap-2 px-2">
        <span class="text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight">
          {formatPomodoroTime(pomodoroStore.timeLeft)}
        </span>
        <div class="flex items-center gap-2">
          <Button
            size="icon"
            class="size-12 rounded-full shadow-md"
            onclick={() => pomodoroStore.toggle()}
            aria-label={pomodoroStore.status === "running" ? "Pause" : "Start"}
          >
            {#if pomodoroStore.status === "running"}
              <Pause class="size-5" />
            {:else}
              <Play class="size-5 ml-0.5" />
            {/if}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            class="size-9 text-muted-foreground"
            onclick={() => pomodoroStore.reset()}
            aria-label="Reset timer"
          >
            <RotateCcw class="size-4" />
          </Button>
        </div>
      </div>
    </CircularTimer>

    {#if focusedTask && pomodoroStore.mode === "work"}
      <div class="w-full max-w-[240px] text-center px-2">
        <p class="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">Working on</p>
        <p class="text-sm font-semibold truncate">{focusedTask.title}</p>
        {#if pomodoroStore.status !== "running" && pomodoroStore.focusedTaskId}
          <Button
            size="sm"
            class="mt-2 h-8 text-xs w-full"
            onclick={() => startFocusForTask(pomodoroStore.focusedTaskId!)}
          >
            <Play class="size-3.5 mr-1" />
            Start session
          </Button>
        {/if}
      </div>
    {/if}

    <div class="flex items-center gap-3 text-[11px] font-medium text-muted-foreground">
      <div class="flex items-center gap-1">
        <Target class="size-3" />
        <span>{pomodoroStore.sessions}/{pomodoroStore.dailyGoal}</span>
      </div>
      <Separator orientation="vertical" class="h-3" />
      <span>{pomodoroStore.efficiency}% eff.</span>
    </div>
  </div>

  <!-- Task / break panel -->
  <div class="flex-1 flex flex-col min-h-[320px] lg:min-h-0 bg-card overflow-hidden">
    {#if pomodoroStore.mode === "work"}
      {#if showFocusedView && focusedTask}
        <FocusedTaskView task={focusedTask} />
      {:else}
        <TaskFocusPanel />
      {/if}
    {:else}
      <div class="flex-1 flex flex-col items-center justify-center p-8 text-center bg-orange-50/40 dark:bg-orange-950/10">
        <div class="p-5 bg-orange-100 dark:bg-orange-900/30 rounded-full mb-5 animate-pulse">
          <randomBreakTask.icon class="size-10 text-orange-600 dark:text-orange-400" />
        </div>
        <h3 class="text-xl sm:text-2xl font-bold text-orange-900 dark:text-orange-100 mb-2">
          {randomBreakTask.title}
        </h3>
        <p class="text-sm text-muted-foreground max-w-sm mb-4">
          Step away from the screen. Recharge before your next focus session.
        </p>
        {#if focusedTask}
          <p class="text-xs text-muted-foreground">
            Next up: <span class="font-medium text-foreground">{focusedTask.title}</span>
          </p>
        {/if}
      </div>
    {/if}
  </div>
</Card>
