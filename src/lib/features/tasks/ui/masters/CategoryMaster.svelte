<script lang="ts">
  import { taskStore } from "$lib/features/tasks/task.store.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Plus, Trash2, Edit2, Check, X } from "lucide-svelte";
  import type { TMCategory } from "$lib/features/tasks/task.repository";

  let isAdding = $state(false);
  let newName = $state("");
  let newColor = $state("#3b82f6");

  let editingId = $state<string | null>(null);
  let editName = $state("");
  let editColor = $state("");

  async function handleAdd() {
    if (!newName.trim()) return;
    await taskStore.categoryRepo.create({
      name: newName.trim(),
      color: newColor,
      icon: 'tag'
    });
    isAdding = false;
    newName = "";
    newColor = "#3b82f6";
  }

  function startEdit(category: TMCategory) {
    editingId = category.id;
    editName = category.name;
    editColor = category.color || "#3b82f6";
  }

  function cancelEdit() {
    editingId = null;
    editName = "";
    editColor = "";
  }

  async function saveEdit() {
    if (!editingId || !editName.trim()) return;
    await taskStore.categoryRepo.update(editingId, {
      name: editName.trim(),
      color: editColor
    });
    cancelEdit();
  }

  async function handleDelete(id: string) {
    if(confirm("Are you sure you want to delete this category?")) {
      await taskStore.categoryRepo.delete(id);
    }
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between">
    <div>
      <h3 class="text-lg font-medium">Categories</h3>
      <p class="text-sm text-muted-foreground">Manage task categories and their colors.</p>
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
        <div class="flex items-center gap-2">
          <Button onclick={handleAdd} size="sm" variant="default">Save</Button>
          <Button onclick={() => isAdding = false} size="sm" variant="ghost">Cancel</Button>
        </div>
      </div>
    {/if}

    {#each taskStore.categories as category (category.id)}
      <div class="p-3 flex items-center justify-between hover:bg-muted/10 transition-colors">
        {#if editingId === category.id}
          <div class="flex items-center gap-3 w-full">
            <Input type="color" bind:value={editColor} class="w-12 h-9 p-1 cursor-pointer" />
            <Input bind:value={editName} class="flex-1" />
            <div class="flex items-center gap-1">
              <Button onclick={saveEdit} size="icon" variant="ghost" class="text-green-600"><Check class="w-4 h-4" /></Button>
              <Button onclick={cancelEdit} size="icon" variant="ghost" class="text-red-500"><X class="w-4 h-4" /></Button>
            </div>
          </div>
        {:else}
          <div class="flex items-center gap-3">
            <div class="w-4 h-4 rounded-full" style="background-color: {category.color || '#ccc'}"></div>
            <span class="font-medium">{category.name}</span>
          </div>
          <div class="flex items-center gap-1 opacity-50 hover:opacity-100 transition-opacity">
            <Button onclick={() => startEdit(category)} size="icon" variant="ghost"><Edit2 class="w-4 h-4" /></Button>
            <Button onclick={() => handleDelete(category.id)} size="icon" variant="ghost" class="text-red-500"><Trash2 class="w-4 h-4" /></Button>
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
