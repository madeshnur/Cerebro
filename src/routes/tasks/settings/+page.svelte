<script lang="ts">
  import CategoryMaster from "$lib/features/tasks/ui/masters/CategoryMaster.svelte";
  import PriorityMaster from "$lib/features/tasks/ui/masters/PriorityMaster.svelte";
  import StatusMaster from "$lib/features/tasks/ui/masters/StatusMaster.svelte";
  import { Tags, Flag, CircleDot } from "lucide-svelte";
  import Header from "$lib/components/Header.svelte";

  type SettingsTab = "categories" | "priorities" | "statuses";

  let activeTab = $state<SettingsTab>("categories");

  const tabs: { id: SettingsTab; label: string; shortLabel: string; icon: typeof Tags }[] = [
    { id: "categories", label: "Categories", shortLabel: "Cats", icon: Tags },
    { id: "priorities", label: "Priorities", shortLabel: "Priority", icon: Flag },
    { id: "statuses", label: "Statuses", shortLabel: "Status", icon: CircleDot }
  ];
</script>

<div class="flex flex-col h-dvh max-h-dvh bg-background">
  <Header title="Task Settings" showBack={true} backUrl="/tasks" />

  <nav
    class="shrink-0 border-b bg-background overflow-x-auto no-scrollbar px-3 sm:px-4"
    aria-label="Settings sections"
  >
    <div class="flex gap-1 max-w-4xl mx-auto w-full py-2">
      {#each tabs as tab (tab.id)}
        {@const Icon = tab.icon}
        <button
          type="button"
          onclick={() => (activeTab = tab.id)}
          class="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap touch-manipulation
            {activeTab === tab.id
            ? 'bg-primary text-primary-foreground shadow-sm'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
        >
          <Icon class="size-3.5 sm:size-4 shrink-0" />
          <span class="sm:hidden">{tab.shortLabel}</span>
          <span class="hidden sm:inline">{tab.label}</span>
        </button>
      {/each}
    </div>
  </nav>

  <main class="flex-1 overflow-y-auto overscroll-contain">
    <div class="max-w-4xl mx-auto w-full p-3 sm:p-6 pb-8">
      <div class="bg-card rounded-xl border shadow-sm p-4 sm:p-6">
        {#if activeTab === 'categories'}
          <CategoryMaster />
        {:else if activeTab === 'priorities'}
          <PriorityMaster />
        {:else if activeTab === 'statuses'}
          <StatusMaster />
        {/if}
      </div>
    </div>
  </main>
</div>

<style>
  .no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
</style>
