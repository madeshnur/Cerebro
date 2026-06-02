<script lang="ts">
  import { financeStore } from "$lib/features/finance/finance.store.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Plus, Trash2, Edit2, Check, X, Hash } from "lucide-svelte";
  import type { FinTag } from "$lib/db/types";

  let isAdding = $state(false);
  let newName = $state("");
  let newColor = $state("#3b82f6");

  let editingId = $state<string | null>(null);
  let editName = $state("");
  let editColor = $state("");

  async function handleAdd() {
    if (!newName.trim()) return;
    await financeStore.tagRepo.create({
      id: crypto.randomUUID(),
      name: newName.trim(),
      color: newColor
    });
    await financeStore.loadAll();
    isAdding = false;
    newName = "";
    newColor = "#3b82f6";
  }

  function startEdit(tag: FinTag) {
    editingId = tag.id;
    editName = tag.name;
    editColor = tag.color || "#3b82f6";
  }

  function cancelEdit() {
    editingId = null;
    editName = "";
    editColor = "";
  }

  async function saveEdit() {
    if (!editingId || !editName.trim()) return;
    await financeStore.tagRepo.update(editingId, {
      name: editName.trim(),
      color: editColor
    });
    await financeStore.loadAll();
    cancelEdit();
  }

  async function handleDelete(id: string) {
    if(confirm("Are you sure you want to delete this tag?")) {
      await financeStore.tagRepo.delete(id);
      await financeStore.loadAll();
    }
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between">
    <div>
      <h3 class="text-lg font-medium">Tags</h3>
      <p class="text-sm text-muted-foreground">Manage your custom tags for tracking specific items.</p>
    </div>
    <Button onclick={() => isAdding = true} size="sm" class="gap-2">
      <Plus class="w-4 h-4" /> Add Tag
    </Button>
  </div>

  <div class="border rounded-md divide-y">
    {#if isAdding}
      <div class="p-3 flex items-center gap-3 bg-muted/30">
        <Input type="color" bind:value={newColor} class="w-12 h-9 p-1 cursor-pointer" />
        <Input placeholder="Tag Name" bind:value={newName} class="flex-1" />
        <div class="flex items-center gap-2">
          <Button onclick={handleAdd} size="sm" variant="default">Save</Button>
          <Button onclick={() => isAdding = false} size="sm" variant="ghost">Cancel</Button>
        </div>
      </div>
    {/if}

    {#each financeStore.tags as tag (tag.id)}
      <div class="p-3 flex items-center justify-between hover:bg-muted/10 transition-colors gap-3">
        {#if editingId === tag.id}
          <div class="flex items-center gap-3 w-full">
            <Input type="color" bind:value={editColor} class="w-12 h-9 p-1 cursor-pointer shrink-0" />
            <Input bind:value={editName} class="flex-1" />
            <div class="flex items-center gap-1">
              <Button onclick={saveEdit} size="icon" variant="ghost" class="text-green-600"><span><Check class="w-4 h-4" /></span></Button>
              <Button onclick={cancelEdit} size="icon" variant="ghost" class="text-red-500"><span><X class="w-4 h-4" /></span></Button>
            </div>
          </div>
        {:else}
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full flex items-center justify-center bg-muted" style="background-color: {tag.color || '#ccc'}20; color: {tag.color || '#ccc'}">
               <Hash class="w-4 h-4" />
            </div>
            <span class="font-medium">{tag.name}</span>
          </div>
          <div class="flex items-center gap-1 opacity-50 hover:opacity-100 transition-opacity">
            <Button onclick={() => startEdit(tag)} size="icon" variant="ghost"><span><Edit2 class="w-4 h-4" /></span></Button>
            <Button onclick={() => handleDelete(tag.id)} size="icon" variant="ghost" class="text-red-500"><span><Trash2 class="w-4 h-4" /></span></Button>
          </div>
        {/if}
      </div>
    {:else}
      {#if !isAdding}
        <div class="p-8 text-center text-muted-foreground text-sm">No tags found.</div>
      {/if}
    {/each}
  </div>
</div>
