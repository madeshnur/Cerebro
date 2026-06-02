<script lang="ts">
  import { pedometer } from "../pedometer.store.svelte";
  import {
    startPedometer,
    stopPedometer,
    syncPedometer,
    checkPedometerStatus,
    syncHistory,
  } from "../pedometer.service";
  import { Footprints, Play, Pause, Trophy, Dumbbell, ChevronDown } from "lucide-svelte";
  import AnimatedNumber from "$lib/components/animated-number.svelte";
  import AnimatedProgress from "$lib/components/animated-progress.svelte";
  import PedometerHistoryChart from "$lib/components/pedometer-history-chart.svelte";
  import { Capacitor } from "@capacitor/core";
  import { isCapacitor } from "$lib/platform";
  import { Button } from "$lib/components/ui/button";

  let showMobileHistory = $state(false);
  $effect(() => {
    checkPedometerStatus();
    syncPedometer();
    syncHistory(30);
    // Optimized: Sync every 30 seconds instead of 5 seconds (6x less frequent)
    const interval = setInterval(() => {
      syncPedometer();
      checkPedometerStatus();
    }, 30000); 
    
    return () => clearInterval(interval);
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
</script>

<div
  class="bg-card text-card-foreground rounded-xl border shadow-sm p-4 sm:p-6 flex flex-col items-center gap-3 sm:gap-4 relative w-full h-auto min-h-[380px]"
>
  <!-- Header -->
  <div class="flex items-center justify-between w-full">
    <div class="flex items-center gap-2">
      <div class="p-1.5 sm:p-2 bg-primary/10 rounded-full">
        <Footprints class="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
      </div>
      <h3 class="font-semibold text-base sm:text-lg">Pedometer</h3>
    </div>
    <div class="flex items-center gap-1 sm:gap-2">
      {#if Capacitor.getPlatform() === "android"}
        <Button
          onclick={toggleTracking}
          variant="ghost"
          size="icon-sm"
          class="h-8 w-8"
          aria-label={pedometer.isTracking
            ? "Pause Tracking"
            : "Start Tracking"}
        >
          {#if pedometer.isTracking}
            <Pause class="w-4 h-4 sm:w-5 sm:h-5 text-destructive" />
          {:else}
            <Play class="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
          {/if}
        </Button>
      {/if}
    </div>
  </div>

  <!-- Progress Circle -->
  <AnimatedProgress
    value={pedometer.steps}
    max={pedometer.dailyGoal}
    size={160}
    strokeWidth={12}
    type={"smooth"}
    class="relative mt-2"
  >
    <div class="flex flex-col items-center group">
      <div class="flex items-center gap-2">
        <span class="text-3xl font-black tabular-nums tracking-tighter">
          <AnimatedNumber
            value={pedometer.steps}
            type={"smooth"}
          />
        </span>
      </div>
      <span class="text-xs font-semibold text-muted-foreground uppercase tracking-widest mt-1">/ {pedometer.dailyGoal}</span>
    </div>
  </AnimatedProgress>

  <!-- Activity Status -->
  <div class="flex flex-col items-center gap-2 mt-auto pb-2">
    <div class="flex items-center gap-2 text-sm text-muted-foreground font-medium">
      <span class="relative flex h-2.5 w-2.5">
        {#if pedometer.isTracking}
          <span
            class="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"
          ></span>
          <span
            class="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"
          ></span>
        {:else}
          <span
            class="relative inline-flex rounded-full h-2.5 w-2.5 bg-gray-300"
          ></span>
        {/if}
      </span>
      {pedometer.isTracking ? "Monitoring..." : "Paused"}
    </div>

    <!-- Gym Pause Notice -->
    {#if pedometer.isPausedByGym}
      <div
        class="flex items-center gap-2 px-3 py-1.5 bg-orange-500/10 border border-orange-500/20 rounded-lg text-xs font-medium"
      >
        <Dumbbell class="w-3.5 h-3.5 text-orange-500" />
        <span class="text-orange-600 dark:text-orange-400">Paused at Gym</span>
        <Button
          onclick={resumeFromGym}
          variant="ghost"
          size="sm"
          class="h-6 px-2 text-xs ml-2 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400"
        >
          Resume
        </Button>
      </div>
    {/if}
  </div>

  <!-- Native app only: collapsible history (web mobile uses the dashboard history card) -->
  {#if isCapacitor()}
    <button
      class="w-full mt-2 py-1.5 flex items-center justify-center text-muted-foreground hover:bg-muted/50 rounded-lg transition-colors border border-transparent hover:border-border/50"
      onclick={() => showMobileHistory = !showMobileHistory}
      aria-label="Toggle History"
      aria-expanded={showMobileHistory}
    >
      <ChevronDown class="w-5 h-5 transition-transform duration-300 {showMobileHistory ? 'rotate-180' : ''}" />
    </button>

    {#if showMobileHistory}
      <div class="w-full h-[280px] mt-2 border-t border-border/50 pt-4 animate-in slide-in-from-top-4 fade-in duration-300">
        <PedometerHistoryChart
          history={pedometer.history}
          goal={pedometer.dailyGoal}
          maxDays={14}
          showStats={true}
          currentSteps={pedometer.steps}
          class="w-full h-full"
        />
      </div>
    {/if}
  {/if}

  <!-- Celebration Overlay -->
  {#if pedometer.steps >= pedometer.dailyGoal && !pedometer.goalReached}
    <div
      class="absolute inset-0 bg-black/50 flex items-center justify-center backdrop-blur-sm animate-in fade-in z-10 rounded-xl"
    >
      <div
        class="bg-background p-6 rounded-xl flex flex-col items-center gap-4 text-center shadow-xl border mx-4"
      >
        <Trophy class="w-12 h-12 text-yellow-500 animate-bounce" />
        <div>
          <h4 class="font-bold text-xl">Goal Reached!</h4>
          <p class="text-muted-foreground">You crushed it today!</p>
        </div>
        <p class="text-sm font-bold text-primary tracking-widest uppercase mt-2">Target Completed!</p>
      </div>
    </div>
  {/if}
</div>
