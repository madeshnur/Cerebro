<script lang="ts">
  import { routineStore, type RoutineTab } from "$lib/features/routines/routine.store.svelte";
  import TodayRoutineView from "$lib/features/routines/ui/TodayRoutineView.svelte";
  import TemplatesPanel from "$lib/features/routines/ui/TemplatesPanel.svelte";
  import HistoryPanel from "$lib/features/routines/ui/HistoryPanel.svelte";
  import { cn } from "$lib/utils";
  import Header from "$lib/components/Header.svelte";

  const tabs: { id: RoutineTab; label: string }[] = [
    { id: "today", label: "Today" },
    { id: "templates", label: "Templates" },
    { id: "history", label: "History" }
  ];

  function setTab(tab: RoutineTab) {
    routineStore.activeTab = tab;
  }
</script>

<div class="flex flex-col h-dvh max-h-dvh bg-background">
  <Header title="Daily Routine" showBack={true} showHome={true} />
  
  <div class="shrink-0 border-b bg-background/95 backdrop-blur px-3 pb-3 sm:px-4">
    <nav
      class="flex gap-1 mt-3 max-w-3xl mx-auto w-full rounded-lg bg-muted/50 p-1"
      aria-label="Routine sections"
    >
      {#each tabs as tab (tab.id)}
        <button
          type="button"
          class={cn(
            "flex-1 rounded-md px-3 py-2 text-xs sm:text-sm font-medium transition-colors",
            routineStore.activeTab === tab.id
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
          onclick={() => setTab(tab.id)}
        >
          {tab.label}
        </button>
      {/each}
    </nav>
  </div>

  <main class="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4 pb-10">
    <div class="max-w-3xl mx-auto w-full">
      {#if routineStore.loading}
        <p class="text-sm text-muted-foreground text-center py-12">Loading routines…</p>
      {:else if routineStore.activeTab === "today"}
        <TodayRoutineView />
      {:else if routineStore.activeTab === "templates"}
        <TemplatesPanel />
      {:else}
        <HistoryPanel />
      {/if}
    </div>
  </main>
</div>
