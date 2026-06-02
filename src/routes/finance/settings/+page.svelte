<script lang="ts">
  import AccountMaster from "$lib/features/finance/ui/masters/AccountMaster.svelte";
  import CategoryMaster from "$lib/features/finance/ui/masters/CategoryMaster.svelte";
  import TagMaster from "$lib/features/finance/ui/masters/TagMaster.svelte";
  import TemplateMaster from "$lib/features/finance/ui/masters/TemplateMaster.svelte";
  import { Wallet, Tags, Hash, FileText } from "lucide-svelte";
  import Header from "$lib/components/Header.svelte";

  type SettingsTab = "accounts" | "categories" | "tags" | "templates";

  let activeTab = $state<SettingsTab>("accounts");

  const tabs: { id: SettingsTab; label: string; shortLabel: string; icon: typeof Tags }[] = [
    { id: "accounts", label: "Accounts", shortLabel: "Accounts", icon: Wallet },
    { id: "categories", label: "Categories", shortLabel: "Cats", icon: Tags },
    { id: "tags", label: "Tags", shortLabel: "Tags", icon: Hash },
    { id: "templates", label: "Templates", shortLabel: "Tmpl", icon: FileText }
  ];
</script>

<div class="flex flex-col h-dvh max-h-dvh bg-background">
  <Header title="Finance Settings" showBack={true} backUrl="/finance" />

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
        {#if activeTab === 'accounts'}
          <AccountMaster />
        {:else if activeTab === 'categories'}
          <CategoryMaster />
        {:else if activeTab === 'tags'}
          <TagMaster />
        {:else if activeTab === 'templates'}
          <TemplateMaster />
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
