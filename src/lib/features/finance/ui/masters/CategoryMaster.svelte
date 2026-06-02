<script lang="ts">
  import { financeStore } from "$lib/features/finance/finance.store.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Plus, Trash2, Edit2, Check, X, Tag } from "lucide-svelte";
  import { Combobox } from "$lib/components/ui/combobox/index.js";
  import type { FinCategory } from "$lib/db/types";

  let isAdding = $state(false);
  let newName = $state("");
  let newType = $state("expense");
  let newColor = $state("#3b82f6");

  let editingId = $state<string | null>(null);
  let editName = $state("");
  let editType = $state("");
  let editColor = $state("");

  async function handleAdd() {
    if (!newName.trim()) return;
    await financeStore.categoryRepo.create({
      id: crypto.randomUUID(),
      name: newName.trim(),
      type: newType,
      color: newColor,
      icon: "tag"
    });
    await financeStore.loadAll();
    isAdding = false;
    newName = "";
    newType = "expense";
    newColor = "#3b82f6";
  }

  function startEdit(category: FinCategory) {
    editingId = category.id;
    editName = category.name;
    editType = category.type;
    editColor = category.color || "#3b82f6";
  }

  function cancelEdit() {
    editingId = null;
    editName = "";
    editType = "";
    editColor = "";
  }

  async function saveEdit() {
    if (!editingId || !editName.trim()) return;
    await financeStore.categoryRepo.update(editingId, {
      name: editName.trim(),
      type: editType,
      color: editColor
    });
    await financeStore.loadAll();
    cancelEdit();
  }

  async function handleDelete(id: string) {
    if(confirm("Are you sure you want to delete this category?")) {
      await financeStore.categoryRepo.delete(id);
      await financeStore.loadAll();
    }
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between">
    <div>
      <h3 class="text-lg font-medium">Categories</h3>
      <p class="text-sm text-muted-foreground">Manage your expense and income categories.</p>
    </div>
    <Button onclick={() => isAdding = true} size="sm" class="gap-2">
      <Plus class="w-4 h-4" /> Add Category
    </Button>
  </div>

  <div class="border rounded-md divide-y">
    {#if isAdding}
      <div class="p-3 flex items-center gap-3 bg-muted/30">
        <Input type="color" bind:value={newColor} class="w-12 h-9 p-1 cursor-pointer" />
        <Input placeholder="Category Name" bind:value={newName} class="flex-1" />
        <Combobox 
          bind:value={newType} 
          options={[
            { value: "expense", label: "Expense" },
            { value: "income", label: "Income" }
          ]} 
          class="h-9 w-32"
        />
        <div class="flex items-center gap-2">
          <Button onclick={handleAdd} size="sm" variant="default">Save</Button>
          <Button onclick={() => isAdding = false} size="sm" variant="ghost">Cancel</Button>
        </div>
      </div>
    {/if}

    {#each financeStore.categories as category (category.id)}
      <div class="p-3 flex items-center justify-between hover:bg-muted/10 transition-colors gap-3">
        {#if editingId === category.id}
          <div class="flex items-center gap-3 w-full">
            <Input type="color" bind:value={editColor} class="w-12 h-9 p-1 cursor-pointer shrink-0" />
            <Input bind:value={editName} class="flex-1" />
            <Combobox 
              bind:value={editType} 
              options={[
                { value: "expense", label: "Expense" },
                { value: "income", label: "Income" }
              ]} 
              class="h-9 w-32"
            />
            <div class="flex items-center gap-1">
              <Button onclick={saveEdit} size="icon" variant="ghost" class="text-green-600"><span><Check class="w-4 h-4" /></span></Button>
              <Button onclick={cancelEdit} size="icon" variant="ghost" class="text-red-500"><span><X class="w-4 h-4" /></span></Button>
            </div>
          </div>
        {:else}
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full flex items-center justify-center bg-muted" style="background-color: {category.color || '#ccc'}20; color: {category.color || '#ccc'}">
               <Tag class="w-4 h-4" />
            </div>
            <div>
               <span class="font-medium">{category.name}</span>
               <p class="text-xs text-muted-foreground uppercase tracking-widest">{category.type}</p>
            </div>
          </div>
          <div class="flex items-center gap-1 opacity-50 hover:opacity-100 transition-opacity">
            <Button onclick={() => startEdit(category)} size="icon" variant="ghost"><span><Edit2 class="w-4 h-4" /></span></Button>
            <Button onclick={() => handleDelete(category.id)} size="icon" variant="ghost" class="text-red-500"><span><Trash2 class="w-4 h-4" /></span></Button>
          </div>
        {/if}
      </div>
    {:else}
      {#if !isAdding}
        <div class="p-8 text-center text-muted-foreground text-sm">No categories found.</div>
      {/if}
    {/each}
  </div>
</div>
