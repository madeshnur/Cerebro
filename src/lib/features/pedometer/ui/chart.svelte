<script lang="ts">
  import { cn, getLocalDateString } from "$lib/utils";
  import {
    CheckCircle,
    TrendingUp,
    TrendingDown,
    Minus,
    ChevronRight,
    Flame,
    Target,
    Footprints,
  } from "lucide-svelte";

  interface Props {
    history: Record<string, number>;
    initialDays?: number;
    maxDays?: number;
    goal?: number;
    class?: string;
    showStats?: boolean;
    compact?: boolean;
    currentSteps?: number;
  }

  let {
    history,
    initialDays = 7,
    maxDays = 90,
    goal = 10000,
    class: className = "",
    showStats = true,
    compact = false,
    currentSteps,
  }: Props = $props();

  let loadedDays = $state(7);

  // Sync from prop on first render
  $effect(() => {
    loadedDays = initialDays;
    return () => {}; // run only once
  });
  let isLoadingMore = $state(false);
  let selectedDate = $state<string | null>(null);
  let chartContainerRef: HTMLDivElement | null = $state(null);

  // Derive data
  let chartData = $derived.by(() => {
    const data = [];
    const today = new Date();

    for (let i = 0; i < loadedDays; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = getLocalDateString(d);

      let steps = 0;
      if (i === 0 && typeof currentSteps === "number") {
        steps = currentSteps;
      } else {
        steps = history[dateStr] || 0;
      }

      const month = d.toLocaleDateString("en-US", { month: "short" });
      const dayNum = d.getDate();
      const dayName = d.toLocaleDateString("en-US", { weekday: "short" });

      data.push({
        date: dateStr,
        dayName,
        dayNum,
        month,
        fullDate: `${month} ${dayNum}`,
        steps,
        percentage: Math.min(100, (steps / goal) * 100),
        metGoal: steps >= goal,
        isToday: i === 0,
        isYesterday: i === 1,
        daysAgo: i,
      });
    }
    return data;
  });

  let maxSteps = $derived(Math.max(...chartData.map((d) => d.steps), goal));
  let goalLinePosition = $derived((goal / maxSteps) * 100);

  let averageSteps = $derived.by(() => {
    const daysWithData = chartData.filter((d) => d.steps > 0);
    if (daysWithData.length === 0) return 0;
    const total = daysWithData.reduce((acc, curr) => acc + curr.steps, 0);
    return Math.round(total / daysWithData.length);
  });

  let daysGoalMet = $derived(chartData.filter((d) => d.metGoal).length);

  let trend = $derived.by(() => {
    if (chartData.length < 4) return "neutral";
    const recent = chartData.slice(0, Math.floor(chartData.length / 2));
    const older = chartData.slice(Math.floor(chartData.length / 2));
    const recentAvg = recent.reduce((a, b) => a + b.steps, 0) / recent.length;
    const olderAvg = older.reduce((a, b) => a + b.steps, 0) / older.length;
    if (recentAvg > olderAvg * 1.1) return "up";
    if (recentAvg < olderAvg * 0.9) return "down";
    return "neutral";
  });

  async function loadMore() {
    if (loadedDays >= maxDays) return;
    isLoadingMore = true;
    await new Promise((r) => setTimeout(r, 300));
    loadedDays = Math.min(loadedDays + 7, maxDays);
    isLoadingMore = false;
  }

  let canLoadMore = $derived(loadedDays < maxDays);

  function formatSteps(steps: number): string {
    if (steps === 0) return "-";
    if (steps >= 10000) return (steps / 1000).toFixed(1) + "k";
    return steps.toLocaleString();
  }
</script>

<div class={cn("w-full space-y-4 min-w-0", className)}>
  {#if showStats && !compact}
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 w-full min-w-0">
      <div class="col-span-2 bg-blue-50 rounded-xl p-3 sm:p-4 border border-blue-100">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs text-blue-500 uppercase font-medium tracking-wider">Today</p>
            <p class="text-2xl sm:text-3xl font-bold tabular-nums text-blue-700">{(chartData[0]?.steps || 0).toLocaleString()}</p>
            <p class="text-xs text-blue-600/70">{Math.round(chartData[0]?.percentage || 0)}% of goal</p>
          </div>
          <div class="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center">
            <Footprints class="w-7 h-7 text-blue-500" />
          </div>
        </div>
      </div>
      <div class="bg-gray-50 rounded-xl p-3 flex flex-col justify-between">
        <p class="text-xs text-gray-500 uppercase font-medium tracking-wider">Average</p>
        <p class="text-lg sm:text-xl font-bold tabular-nums mt-1">{formatSteps(averageSteps)}</p>
      </div>
      <div class="bg-gray-50 rounded-xl p-3 flex flex-col justify-between">
        <p class="text-xs text-gray-500 uppercase font-medium tracking-wider">Goals</p>
        <div class="flex items-center gap-1.5 mt-1">
          <p class="text-lg sm:text-xl font-bold tabular-nums text-blue-600">{daysGoalMet}</p>
          <span class="text-xs text-gray-400">/ {loadedDays}</span>
        </div>
      </div>
    </div>
  {/if}

  <div class="relative w-full min-w-0 bg-gray-50 rounded-lg p-2 sm:p-3 border">
    <div class="overflow-x-auto overflow-y-visible pb-2 pt-14 scrollbar-thin scroll-smooth w-full min-w-0 flex items-end gap-1">
      {#each chartData as item (item.date)}
        <div class="flex flex-col items-center gap-1 flex-shrink-0 w-12 h-36">
          <div class="w-full border rounded-sm relative flex-1 flex items-end bg-gray-100">
            <div
              class={cn("w-full rounded-sm transition-all duration-700 ease-out", item.metGoal ? "bg-green-500" : "bg-blue-500")}
              style="height: {Math.max((item.steps / maxSteps) * 100, item.steps > 0 ? 8 : 2)}%"
            ></div>
          </div>
          <div class="flex flex-col items-center leading-none">
            <span class="text-[10px] font-medium text-gray-500">{item.isToday ? 'Today' : item.dayName}</span>
            <span class="text-[10px] font-semibold tabular-nums mt-0.5">{formatSteps(item.steps)}</span>
          </div>
        </div>
      {/each}
      {#if canLoadMore}
        <button onclick={loadMore} class="h-full px-2 text-xs text-gray-500 flex flex-col items-center justify-center hover:bg-gray-200">
          More
        </button>
      {/if}
    </div>
  </div>
</div>
