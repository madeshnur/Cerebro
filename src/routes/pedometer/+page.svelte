<script lang="ts">
  import { formatDate } from "$lib/utils";
  import { pedometer } from "$lib/features/pedometer/pedometer.store.svelte";
  import {
    startPedometer,
    stopPedometer,
    syncPedometer,
    deleteChunk,
    updateChunk,
    checkPedometerStatus,
    syncHistory,
  } from "$lib/features/pedometer/pedometer.service";
  import {
    Footprints,
    Play,
    Pause,
    Trash2,
    X,
    Pencil,
    Check,
    Flame,
    Dumbbell,
    ChevronDown,
    ChevronUp,
    History,
    Activity
  } from "lucide-svelte";
  import { onMount, onDestroy } from "svelte";
  import AnimatedNumber from "$lib/components/animated-number.svelte";
  import AnimatedProgress from "$lib/components/animated-progress.svelte";
  import PedometerHistoryChart from "$lib/components/pedometer-history-chart.svelte";
  import { Capacitor } from "@capacitor/core";
  import { Button } from "$lib/components/ui/button";
  import { Card, CardContent } from "$lib/components/ui/card";
  import Header from "$lib/components/Header.svelte";

  let progress = $derived(
    Math.min((pedometer.steps / pedometer.dailyGoal) * 100, 100),
  );

  let showHistory = $state(false);
  let editingChunkId = $state<number | null>(null);
  let editValue = $state(0);
  let interval: any;

  onMount(() => {
    checkPedometerStatus();
    syncPedometer();
    syncHistory(30);
    interval = setInterval(() => {
      syncPedometer();
      checkPedometerStatus();
    }, 30000); 
  });

  onDestroy(() => {
    if (interval) clearInterval(interval);
  });

  function toggleTracking() {
    if (pedometer.isTracking) {
      stopPedometer();
    } else {
      startPedometer();
    }
  }

  async function resumeFromGym() {
    await pedometer.resumeFromGym();
  }

  function formatTime(ms: number) {
    return formatDate(ms, "time");
  }

  function startEdit(chunk: any) {
    editingChunkId = chunk.id;
    editValue = chunk.steps;
  }

  async function saveEdit(id: number) {
    await updateChunk(id, editValue);
    editingChunkId = null;
  }
</script>

<Header title="Activity" showBack={true} showHome={true} />

<div class="w-full max-w-lg mx-auto pb-24 bg-background min-h-dvh flex flex-col gap-6 sm:gap-8">
  <!-- Hero Section with Giant Progress -->
  <div class="flex flex-col items-center pt-8 pb-4 relative px-4">
    <AnimatedProgress
      value={pedometer.steps}
      max={pedometer.dailyGoal}
      size={260}
      strokeWidth={18}
      type={"smooth"}
      class="relative"
    >
      <div class="flex flex-col items-center text-center px-4">
        <Footprints class="w-8 h-8 text-primary/40 mb-2" />
        <span class="text-5xl font-black tabular-nums tracking-tighter text-foreground drop-shadow-sm">
          <AnimatedNumber value={pedometer.steps} type={"smooth"} />
        </span>
        <span class="text-sm text-muted-foreground font-bold mt-1 uppercase tracking-widest">
          / {pedometer.dailyGoal}
        </span>
      </div>
    </AnimatedProgress>

    <!-- Tracking Status -->
    <div class="mt-10 w-full flex items-center justify-center">
      {#if Capacitor.getPlatform() === "android"}
        <Button
          onclick={toggleTracking}
          size="lg"
          variant={pedometer.isTracking ? "outline" : "default"}
          class="rounded-full shadow-lg gap-2 font-bold px-10 h-14 w-full sm:w-auto min-w-[200px]"
        >
          {#if pedometer.isTracking}
            <Pause class="w-5 h-5 text-destructive" /> <span class="text-base">Pause Tracking</span>
          {:else}
            <Play class="w-5 h-5" /> <span class="text-base">Resume Tracking</span>
          {/if}
        </Button>
      {:else}
         <div class="px-6 py-3 rounded-full bg-secondary/50 text-secondary-foreground text-sm font-medium border border-border/50">
           Tracking on device
         </div>
      {/if}
    </div>

    <!-- Gym Pause Notice -->
    {#if pedometer.isPausedByGym}
      <div class="mt-5 flex items-center w-full max-w-sm justify-between gap-3 px-4 py-3 bg-orange-500/10 border border-orange-500/30 rounded-xl text-sm shadow-sm animate-in fade-in slide-in-from-bottom-2">
        <div class="flex items-center gap-2">
          <Dumbbell class="w-5 h-5 text-orange-500" />
          <span class="text-orange-600 dark:text-orange-400 font-bold">Paused at Gym</span>
        </div>
        <Button onclick={resumeFromGym} variant="outline" size="sm" class="h-8 px-4 text-xs hover:bg-orange-500/20 border-orange-500/30 text-orange-600 dark:text-orange-400">
          Resume
        </Button>
      </div>
    {/if}
  </div>

  <!-- Stats Grid -->
  <div class="px-4 grid grid-cols-2 gap-4">
    <Card class="bg-card/50 backdrop-blur-sm border-border/60 shadow-sm overflow-hidden">
      <CardContent class="p-5 flex flex-col items-center text-center gap-2 relative">
        <div class="absolute -right-4 -top-4 opacity-5 pointer-events-none">
          <Flame class="w-24 h-24" />
        </div>
        <div class="p-2.5 bg-orange-500/10 rounded-full mb-1 ring-4 ring-background">
          <Flame class="w-6 h-6 text-orange-500" />
        </div>
        <div class="space-y-0.5">
          <p class="text-2xl font-black text-foreground tabular-nums tracking-tight">{pedometer.streak}</p>
          <p class="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">Day Streak</p>
        </div>
      </CardContent>
    </Card>

    <Card class="bg-card/50 backdrop-blur-sm border-border/60 shadow-sm overflow-hidden">
      <CardContent class="p-5 flex flex-col items-center text-center gap-2 relative">
        <div class="absolute -right-4 -top-4 opacity-5 pointer-events-none">
          <Activity class="w-24 h-24" />
        </div>
        <div class="p-2.5 bg-primary/10 rounded-full mb-1 ring-4 ring-background">
          <Activity class="w-6 h-6 text-primary" />
        </div>
        <div class="space-y-0.5 flex flex-col items-center">
          <p class="text-base font-bold text-foreground mt-1 tabular-nums">
            {#if pedometer.isTracking}
               <span class="text-green-500 flex items-center gap-2 justify-center">
                 <span class="w-2.5 h-2.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)] animate-pulse"></span> Active
               </span>
            {:else}
               <span class="text-muted-foreground flex items-center gap-2 justify-center">
                 <span class="w-2.5 h-2.5 rounded-full bg-muted-foreground"></span> Paused
               </span>
            {/if}
          </p>
          <p class="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">Status</p>
        </div>
      </CardContent>
    </Card>
  </div>

  <!-- History Chart (Collapsible) -->
  <div class="px-4">
    <Card class="overflow-hidden bg-card/80 backdrop-blur border-border/60 shadow-sm transition-all duration-300">
      <button 
        class="w-full p-4 flex items-center justify-between hover:bg-muted/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
        onclick={() => showHistory = !showHistory}
        aria-expanded={showHistory}
      >
        <div class="flex items-center gap-3">
          <div class="p-2 bg-primary/10 rounded-full">
            <History class="w-4 h-4 text-primary" />
          </div>
          <div class="text-left">
            <h3 class="font-bold text-foreground leading-none mb-1">Historical Trends</h3>
            <p class="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold">Past 60 Days</p>
          </div>
        </div>
        <div class="p-1 bg-muted/50 rounded-full">
          {#if showHistory}
            <ChevronUp class="w-4 h-4 text-muted-foreground" />
          {:else}
            <ChevronDown class="w-4 h-4 text-muted-foreground" />
          {/if}
        </div>
      </button>

      {#if showHistory}
        <div class="border-t border-border/50 animate-in slide-in-from-top-4 fade-in duration-300">
          <CardContent class="p-4 sm:p-5 h-[340px]">
            <PedometerHistoryChart
              history={pedometer.history}
              goal={pedometer.dailyGoal}
              maxDays={60}
              showStats={true}
              currentSteps={pedometer.steps}
              class="w-full h-full"
            />
          </CardContent>
        </div>
      {/if}
    </Card>
  </div>

  <!-- Today's Logs -->
  <div class="px-4 flex flex-col gap-3">
    <div class="flex items-center gap-2 pl-1 mb-1">
      <h3 class="font-bold text-sm text-foreground uppercase tracking-widest">Today's Sessions</h3>
      <span class="px-2 py-0.5 rounded-full bg-secondary/50 text-secondary-foreground text-[10px] font-bold">{pedometer.chunks.length}</span>
    </div>
    
    {#if pedometer.chunks.length === 0}
      <div class="p-8 text-center text-muted-foreground bg-muted/30 rounded-2xl border border-dashed flex flex-col items-center">
        <Footprints class="w-10 h-10 mb-3 opacity-20" />
        <p class="text-sm font-bold text-foreground">No activity recorded yet.</p>
        <p class="text-xs mt-1 opacity-70 font-medium">Start walking to see your sessions appear here.</p>
      </div>
    {:else}
      <div class="flex flex-col gap-2.5">
        {#each [...pedometer.chunks].sort((a, b) => b.startTime - a.startTime) as chunk (chunk.id)}
          <Card class="bg-card/50 backdrop-blur-sm border-border/60 shadow-sm hover:bg-muted/30 hover:border-border/80 transition-colors group">
            <CardContent class="p-3 sm:p-4 flex items-center justify-between gap-3">
              <div class="flex-1 min-w-0">
                {#if editingChunkId === chunk.id}
                  <div class="flex items-center gap-2 mb-1">
                    <input
                      type="number"
                      bind:value={editValue}
                      class="w-24 px-3 py-1 text-sm border border-input rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary font-bold tabular-nums"
                    />
                    <Button onclick={() => saveEdit(chunk.id)} size="icon-sm" variant="default" class="h-8 w-8 rounded-lg">
                      <Check class="w-4 h-4" />
                    </Button>
                    <Button onclick={() => editingChunkId = null} size="icon-sm" variant="ghost" class="h-8 w-8 rounded-lg">
                      <X class="w-4 h-4" />
                    </Button>
                  </div>
                {:else}
                  <div class="font-bold text-base flex items-center gap-2 text-foreground mb-0.5">
                    {chunk.steps.toLocaleString()} steps
                    <button onclick={() => startEdit(chunk)} class="text-muted-foreground/40 hover:text-primary transition-colors p-1 rounded-full opacity-0 group-hover:opacity-100 focus:opacity-100">
                      <Pencil class="w-3.5 h-3.5" />
                    </button>
                  </div>
                {/if}
                <div class="text-[11px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                  <span>{formatTime(chunk.startTime)}</span>
                  <span class="opacity-50">—</span>
                  <span>{formatTime(chunk.endTime)}</span>
                </div>
              </div>
              <button
                onclick={() => deleteChunk(chunk.id)}
                class="p-2.5 text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 rounded-full transition-colors shrink-0"
                aria-label="Delete entry"
              >
                <Trash2 class="w-4.5 h-4.5" />
              </button>
            </CardContent>
          </Card>
        {/each}
      </div>
    {/if}
  </div>
</div>
