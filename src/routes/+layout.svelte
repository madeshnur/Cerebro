<script lang="ts">
  import '../app.css';
  import { navigating } from '$app/state';
  import { initDb, getDb } from '$lib/db/index';
  import { initSync } from '$lib/sync/connector';
  import { pedometer } from '$lib/features/pedometer/pedometer.store.svelte';
  import { taskStore } from '$lib/features/tasks/task.store.svelte';
  import { pomodoroStore } from '$lib/features/pomodoro/pomodoro.store.svelte';
  import { locationsStore } from '$lib/features/locations/locations.store.svelte';
  import { routineStore } from '$lib/features/routines/routine.store.svelte';
  import { financeStore } from '$lib/features/finance/finance.store.svelte';
  import { learnStore } from '$lib/features/learn/learn.store.svelte';

  let { children } = $props();

  let dbReady = $state(false);

  $effect(() => {
    (async () => {
      try {
        // Initialize local Dexie NoSQL DB
        await initDb();
        dbReady = true;
  
        // Initialize Dexie-Supabase Sync async
        initSync(getDb()).catch(console.warn);
  
        // Initialize pedometer store
        pedometer.init().catch(console.warn);
        pedometer.initEffects();
  
        // Initialize task manager store
        taskStore.init().catch(console.warn);
  
        // Initialize pomodoro timer
        pomodoroStore.init().catch(console.warn);
        pomodoroStore.initEffects();
  
        locationsStore.init().catch(console.warn);
  
        routineStore.init().catch(console.warn);
        routineStore.initEffects();

        await financeStore.init();
        await learnStore.init();
      } catch (err) {
        console.error('[App] DB initialization failed:', err);
      }
    })();
  });
</script>

{#if !dbReady}
  <p>Initializing database backend...</p>
{:else}
  {#if navigating}
    <div
      class="fixed top-0 inset-x-0 z-50 h-0.5 bg-primary origin-left animate-pulse"
      role="progressbar"
      aria-label="Loading page"
    ></div>
  {/if}
  {@render children()}
{/if}
