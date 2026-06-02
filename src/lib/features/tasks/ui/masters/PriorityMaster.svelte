<script lang="ts">
  import { taskStore } from "$lib/features/tasks/task.store.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Plus, Trash2, Edit2, Check, X } from "lucide-svelte";
  import type { TMPriority } from "$lib/features/tasks/task.repository";

  let isAdding = $state(false);
  let newName = $state("");
  let newLevel = $state(1);
  let newColor = $state("#ef4444");

  let editingId = $state<string | null>(null);
  let editName = $state("");
  let editLevel = $state(1);
  let editColor = $state("");

  async function handleAdd() {
    if (!newName.trim()) return;
    await taskStore.priorityRepo.create({
      name: newName.trim(),
      level: newLevel,
      color: newColor
    });
    isAdding = false;
    newName = "";
    newLevel = 1;
    newColor = "#ef4444";
  }

  function startEdit(priority: TMPriority) {
    editingId = priority.id;
    editName = priority.name;
    editLevel = priority.level;
    editColor = priority.color || "#ef4444";
  }

  function cancelEdit() {
    editingId = null;
    editName = "";
  }

  async function saveEdit() {
    if (!editingId || !editName.trim()) return;
    await taskStore.priorityRepo.update(editingId, {
      name: editName.trim(),
      level: editLevel,
      color: editColor
    });
    cancelEdit();
  }

  async function handleDelete(id: string) {
    if(confirm("Are you sure you want to delete this priority?")) {
      await taskStore.priorityRepo.delete(id);
    }
  }

  const sortedPriorities = $derived(
    [...taskStore.priorities].sort((a, b) => b.level - a.level)
  );
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between">
    <div>
      <h3 class="text-lg font-medium">Priorities</h3>
      <p class="text-sm text-muted-foreground">Manage task priorities (Higher level = higher priority).</p>
    </div>
    <Button onclick={() => isAdding = true} size="sm" class="gap-2">
      <Plus class="w-4 h-4" /> Add Priority
    </Button>
  </div>

  <div class="border rounded-md divide-y">
    {#if isAdding}
      <div class="p-3 flex items-center gap-3 bg-muted/30">
        <Input type="color" bind:value={newColor} class="w-12 h-9 p-1 cursor-pointer" />
        <Input placeholder="Priority Name" bind:value={newName} class="flex-1" />
        <Input type="number" placeholder="Level" bind:value={newLevel} class="w-24" />
        <div class="flex items-center gap-2">
          <Button onclick={handleAdd} size="sm" variant="default">Save</Button>
          <Button onclick={() => isAdding = false} size="sm" variant="ghost">Cancel</Button>
        </div>
      </div>
    {/if}

    {#each sortedPriorities as priority (priority.id)}
      <div class="p-3 flex items-center justify-between hover:bg-muted/10 transition-colors">
        {#if editingId === priority.id}
          <div class="flex items-center gap-3 w-full">
            <Input type="color" bind:value={editColor} class="w-12 h-9 p-1 cursor-pointer" />
            <Input bind:value={editName} class="flex-1" />
            <Input type="number" bind:value={editLevel} class="w-24" />
            <div class="flex items-center gap-1">
              <Button onclick={saveEdit} size="icon" variant="ghost" class="text-green-600"><Check class="w-4 h-4" /></Button>
              <Button onclick={cancelEdit} size="icon" variant="ghost" class="text-red-500"><X class="w-4 h-4" /></Button>
            </div>
          </div>
        {:else}
          <div class="flex items-center gap-3">
            <div class="w-4 h-4 rounded-sm" style="background-color: {priority.color || '#ccc'}"></div>
            <span class="font-medium text-sm px-2 py-0.5 rounded border uppercase tracking-wider" style="color: {priority.color}; border-color: {priority.color}40; background-color: {priority.color}10">
              {priority.name}
            </span>
            <span class="text-xs text-muted-foreground ml-2">Level {priority.level}</span>
          </div>
          <div class="flex items-center gap-1 opacity-50 hover:opacity-100 transition-opacity">
            <Button onclick={() => startEdit(priority)} size="icon" variant="ghost"><Edit2 class="w-4 h-4" /></Button>
            <Button onclick={() => handleDelete(priority.id)} size="icon" variant="ghost" class="text-red-500"><Trash2 class="w-4 h-4" /></Button>
          </div>
        {/if}
      </div>
    {:else}
      {#if !isAdding}
        <div class="p-8 text-center text-muted-foreground text-sm">No priorities found.</div>
      {/if}
    {/each}
  </div>
</div>
