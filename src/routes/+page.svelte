<script lang="ts">
  import { preloadCode } from "$app/navigation";
  import { routineStore } from "$lib/features/routines/routine.store.svelte";
  import { locationsStore } from "$lib/features/locations/locations.store.svelte";
  import { pedometer } from "$lib/features/pedometer/pedometer.store.svelte";
  import { isCapacitor } from "$lib/platform";
  import PedometerWidget from "$lib/features/pedometer/ui/widget.svelte";
  import PedometerHistoryChart from "$lib/components/pedometer-history-chart.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Card, CardContent } from "$lib/components/ui/card";
  import { 
    ListTodo, 
    Footprints, 
    Timer, 
    MapPin, 
    CalendarCheck, 
    Sun, 
    Moon, 
    Coffee, 
    Play, 
    CheckCircle2,
    Wallet,
    BrainCircuit
  } from "lucide-svelte";

  let greeting = $state("");
  let greetingIcon = $state(Sun);

  $effect(() => {
    const hour = new Date().getHours();
    if (hour < 12) {
      greeting = "Good morning";
      greetingIcon = Coffee;
    } else if (hour < 18) {
      greeting = "Good afternoon";
      greetingIcon = Sun;
    } else {
      greeting = "Good evening";
      greetingIcon = Moon;
    }
  });

  const currentLocation = $derived(locationsStore.currentLocation?.name);
  const activeRoutineAction = $derived(routineStore.activeNow[0]);
  const isMobile = $derived(isCapacitor());

  const moduleRoutes = [
    "/tasks",
    "/pomodoro",
    "/routines",
    "/finance",
    "/locations",
    "/tools",
    "/pedometer",
    "/learn",
  ] as const;

  $effect(() => {
    const preloadModules = () => {
      for (const route of moduleRoutes) void preloadCode(route);
    };

    if ("requestIdleCallback" in globalThis) {
      const id = requestIdleCallback(preloadModules, { timeout: 2000 });
      return () => cancelIdleCallback(id);
    }

    const id = setTimeout(preloadModules, 300);
    return () => clearTimeout(id);
  });
</script>

<svelte:head>
  <title>Dashboard - Cerebro</title>
</svelte:head>

<div class="min-h-dvh bg-background/50 pb-20">
  <!-- Hero Section -->
  <div class="bg-card border-b px-4 py-8 sm:px-6 sm:py-10 shadow-sm relative overflow-hidden">
    <div class="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none"></div>
    <div class="max-w-3xl mx-auto relative z-10 space-y-1">
      <div class="flex items-center gap-2 text-primary font-medium mb-1">
        <greetingIcon class="size-5"></greetingIcon>
        <span>{greeting}</span>
      </div>
      <h1 class="text-3xl sm:text-4xl font-bold tracking-tight">Ready to focus?</h1>
      
      {#if currentLocation}
        <div class="flex items-center gap-1.5 text-muted-foreground mt-2">
          <MapPin class="size-4" />
          <span class="text-sm font-medium">Currently at {currentLocation}</span>
        </div>
      {/if}
    </div>
  </div>

  <main class="max-w-3xl mx-auto p-4 sm:p-6 space-y-6 mt-2">
    
    <!-- Current Routine Block -->
    <section class="space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-semibold tracking-tight">Current Action</h2>
        <Button href="/routines" variant="link" class="h-auto p-0 text-muted-foreground text-sm">View routine</Button>
      </div>

      {#if activeRoutineAction}
        <Card class="bg-primary/5 border-primary/20 overflow-hidden relative group">
          <div class="absolute top-0 left-0 w-1 h-full bg-primary"></div>
          <CardContent class="p-4 sm:p-5 flex items-center justify-between gap-4">
            <div class="min-w-0 flex-1">
              <p class="text-xs font-semibold text-primary uppercase tracking-wider mb-1">
                {activeRoutineAction.time_start} - {activeRoutineAction.time_end}
              </p>
              <h3 class="text-lg sm:text-xl font-bold truncate">{activeRoutineAction.title}</h3>
              <p class="text-sm text-muted-foreground capitalize mt-0.5">{activeRoutineAction.action_type} block</p>
            </div>
            
            <Button 
              size="icon" 
              class="rounded-full size-12 shrink-0 shadow-md"
              onclick={() => routineStore.completeAction(activeRoutineAction.id)}
            >
              <CheckCircle2 class="size-6" />
            </Button>
          </CardContent>
        </Card>
      {:else}
        <Card class="border-dashed bg-transparent shadow-none">
          <CardContent class="p-6 flex flex-col items-center justify-center text-center space-y-3 text-muted-foreground">
            <CalendarCheck class="size-8 opacity-50" />
            <div>
              <p class="font-medium text-foreground">No active routine</p>
              <p class="text-sm">You have no scheduled actions right now.</p>
            </div>
          </CardContent>
        </Card>
      {/if}
    </section>

    <!-- Pedometer Platform Widget -->
    <section class="space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-semibold tracking-tight">Activity</h2>
        <Button href="/pedometer" variant="link" class="h-auto p-0 text-muted-foreground text-sm">Details</Button>
      </div>

      <div class="w-full">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 md:h-[380px]">
          <div class="md:col-span-1 min-h-[380px] md:h-full">
            <PedometerWidget />
          </div>
          {#if !isMobile}
            <div class="md:col-span-2 h-[380px] md:h-full">
              <Card class="w-full h-full flex flex-col">
                <CardContent class="p-5 flex-1 flex flex-col">
                  <div class="flex items-center justify-between mb-4">
                    <div class="flex items-center gap-2">
                      <div class="p-1.5 bg-primary/10 rounded-full">
                        <Footprints class="size-5 text-primary" />
                      </div>
                      <div>
                        <h3 class="font-semibold">Step History</h3>
                        <p class="text-xs text-muted-foreground">Your 14-day activity trend</p>
                      </div>
                    </div>
                  </div>
                  <div class="flex-1 min-h-0 w-full relative">
                    <div class="absolute inset-0">
                      <PedometerHistoryChart
                        history={pedometer.history}
                        goal={pedometer.dailyGoal}
                        maxDays={14}
                        showStats={true}
                        currentSteps={pedometer.steps}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          {/if}
        </div>
      </div>
    </section>

    <!-- Quick Links Grid -->
    <section class="space-y-3 pt-2">
      <h2 class="text-lg font-semibold tracking-tight">Modules</h2>
      <div class="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-3">
        <Button href="/tasks" variant="outline" class="h-20 flex-col gap-2 p-2 hover:bg-primary/5 hover:border-primary/20 transition-colors">
          <ListTodo class="size-5 text-primary" />
          <span class="text-xs font-medium">Tasks</span>
        </Button>
        <Button href="/pomodoro" variant="outline" class="h-20 flex-col gap-2 p-2 hover:bg-primary/5 hover:border-primary/20 transition-colors">
          <Timer class="size-5 text-primary" />
          <span class="text-xs font-medium">Timer</span>
        </Button>
        <Button href="/routines" variant="outline" class="h-20 flex-col gap-2 p-2 hover:bg-primary/5 hover:border-primary/20 transition-colors">
          <CalendarCheck class="size-5 text-primary" />
          <span class="text-xs font-medium">Routine</span>
        </Button>
        <Button href="/finance" variant="outline" class="h-20 flex-col gap-2 p-2 hover:bg-primary/5 hover:border-primary/20 transition-colors">
          <Wallet class="size-5 text-primary" />
          <span class="text-xs font-medium">Finance</span>
        </Button>
        <Button href="/learn" variant="outline" class="h-20 flex-col gap-2 p-2 hover:bg-primary/5 hover:border-primary/20 transition-colors">
          <BrainCircuit class="size-5 text-primary" />
          <span class="text-xs font-medium">Learn AI</span>
        </Button>
        <Button href="/locations" variant="outline" class="h-20 flex-col gap-2 p-2 hover:bg-primary/5 hover:border-primary/20 transition-colors">
          <MapPin class="size-5 text-primary" />
          <span class="text-xs font-medium">Places</span>
        </Button>
        <Button href="/tools" variant="outline" class="h-20 flex-col gap-2 p-2 hover:bg-primary/5 hover:border-primary/20 transition-colors">
          <span class="font-bold text-lg text-primary tracking-widest leading-none">...</span>
          <span class="text-xs font-medium">More</span>
        </Button>
      </div>
    </section>
    
  </main>
</div>
