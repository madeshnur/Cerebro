<script lang="ts">
  import { onMount } from 'svelte';
  import { SvelteDate } from 'svelte/reactivity';
  import { getLocalDateString } from '$lib/utils';
  
  let { history = {}, goal = 10000, maxDays = 14, showStats = true, currentSteps = 0, class: clazz = "" } = $props();

  let mounted = $state(false);

  // Derived state to calculate the chart data dynamically
  const chartData = $derived.by(() => {
    const data = [];
    let totalSteps = 0;
    
    // Reverse loop to get oldest date first
    for (let i = maxDays - 1; i >= 0; i--) {
      const d = new SvelteDate();
      d.setDate(d.getDate() - i);
      const dateStr = getLocalDateString(d);
      
      let steps = history[dateStr] || 0;
      // If today and current live steps are higher, use that
      if (i === 0 && currentSteps > steps) {
        steps = currentSteps;
      }
      
      totalSteps += steps;
      
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const fullDate = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      
      // Calculate percentage height, capped at 100%
      const percentage = Math.min(Math.round((steps / goal) * 100), 100);
      
      data.push({
        dateStr,
        label,
        fullDate,
        steps,
        percentage,
        isToday: i === 0,
        reachedGoal: steps >= goal
      });
    }
    
    return {
      bars: data,
      avg: Math.round(totalSteps / maxDays),
      total: totalSteps
    };
  });

  onMount(() => {
    setTimeout(() => { mounted = true; }, 100);
  });
</script>

<div class="flex flex-col h-full w-full {clazz}">
  {#if showStats}
    <div class="flex items-center justify-between mb-4 shrink-0">
      <div>
        <p class="text-sm text-muted-foreground">Average</p>
        <p class="text-xl font-bold">
          {chartData.avg.toLocaleString()} <span class="text-xs font-normal text-muted-foreground">steps/day</span>
        </p>
      </div>
      <div class="text-right">
        <p class="text-sm text-muted-foreground">Total ({maxDays}d)</p>
        <p class="text-xl font-bold">{chartData.total.toLocaleString()}</p>
      </div>
    </div>
  {/if}

  <div class="flex-1 w-full relative min-h-0">
    <div class="absolute inset-0 flex items-end justify-start gap-[2px] sm:gap-[6px] pb-6 pt-14 overflow-x-auto no-scrollbar scroll-smooth">
      
      <!-- Goal line background -->
      <div class="absolute top-14 left-0 right-0 border-b border-dashed border-border/60 z-0 pointer-events-none">
        <span class="absolute -top-4 left-0 text-[9px] text-muted-foreground uppercase tracking-widest">{goal.toLocaleString()} Goal</span>
      </div>

      {#each chartData.bars as day, index (day.dateStr)}
        <div class="relative flex flex-col items-center h-full z-10 group cursor-default min-w-[8px] sm:min-w-[12px] flex-1 max-w-[32px]">
          
          <!-- Tooltip: positioned above the bar fill, not the column top -->
          <div
            class="absolute left-1/2 -translate-x-1/2 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs rounded-md py-1.5 px-2.5 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-xl pointer-events-none z-50"
            style="bottom: calc({mounted ? day.percentage : 0}% + 0.5rem)"
          >
            <p class="font-bold">{day.steps.toLocaleString()} steps</p>
            <p class="text-[10px] opacity-80">{day.fullDate}</p>
          </div>

          <!-- Bar Track -->
          <div class="w-full bg-secondary/30 rounded-t-sm h-full relative overflow-visible flex items-end justify-center">
            <!-- Animated Fill -->
            <div 
              class="w-full rounded-t-sm transition-all duration-1000 ease-out flex items-start justify-center {day.reachedGoal ? 'bg-primary' : 'bg-primary/50'}"
              style="height: {mounted ? day.percentage : 0}%; transition-delay: {index * 15}ms;"
            >
              {#if day.isToday}
                <div class="w-1.5 h-1.5 rounded-full bg-background mt-1 opacity-70"></div>
              {/if}
            </div>
          </div>
          
          <!-- X Axis Label -->
          <div class="absolute -bottom-5 text-[10px] font-medium {day.isToday ? 'text-primary font-bold' : 'text-muted-foreground'} whitespace-nowrap truncate w-full text-center">
            {day.label[0]}
          </div>
        </div>
      {/each}
    </div>
  </div>
</div>

<style>
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
  .no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
</style>
