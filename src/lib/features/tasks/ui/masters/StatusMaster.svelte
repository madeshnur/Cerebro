<script lang="ts">
  import { taskStore } from "$lib/features/tasks/task.store.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Plus, Trash2, Edit2, Check, X } from "lucide-svelte";
  import { Combobox } from "$lib/components/ui/combobox/index.js";
  import type { TMStatus } from "$lib/features/tasks/task.repository";

  let isAdding = $state(false);
  let newName = $state("");
  let newType = $state<"todo" | "in_progress" | "done" | "dropped">("todo");

  let editingId = $state<string | null>(null);
  let editName = $state("");
  let editType = $state<"todo" | "in_progress" | "done" | "dropped">("todo");

  async function handleAdd() {
    if (!newName.trim()) return;
    await taskStore.statusRepo.create({
      name: newName.trim(),
      type: newType,
      color: newType === 'done' ? '#10b981' : newType === 'in_progress' ? '#f59e0b' : '#64748b'
    });
    isAdding = false;
    newName = "";
    newType = "todo";
  }

  function startEdit(status: TMStatus) {
    editingId = status.id;
    editName = status.name;
    editType = status.type as "todo" | "in_progress" | "done";
  }

  function cancelEdit() {
    editingId = null;
    editName = "";
  }

  async function saveEdit() {
    if (!editingId || !editName.trim()) return;
    await taskStore.statusRepo.update(editingId, {
      name: editName.trim(),
      type: editType,
      color: editType === 'done' ? '#10b981' : editType === 'in_progress' ? '#f59e0b' : '#64748b'
    });
    cancelEdit();
  }

  async function handleDelete(id: string) {
    if(confirm("Are you sure you want to delete this status?")) {
      await taskStore.statusRepo.delete(id);
    }
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between">
    <div>
      <h3 class="text-lg font-medium">Statuses</h3>
      <p class="text-sm text-muted-foreground">Manage workflow states for your tasks.</p>
    </div>
    <Button onclick={() => isAdding = true} size="sm" class="gap-2">
      <Plus class="w-4 h-4" /> Add Status
    </Button>
  </div>

  <div class="border rounded-md divide-y">
    {#if isAdding}
      <div class="p-3 flex items-center gap-3 bg-muted/30">
        <Combobox 
          bind:value={newType} 
          options={[
            { value: "todo", label: "To Do" },
            { value: "in_progress", label: "In Progress" },
            { value: "done", label: "Done" },
            { value:"dropped", label:"Dropped"}
          ]} 
          class="h-9 w-32"
        />
        <Input placeholder="Status Name" bind:value={newName} class="flex-1" />
        <div class="flex items-center gap-2">
          <Button onclick={handleAdd} size="sm" variant="default">Save</Button>
          <Button onclick={() => isAdding = false} size="sm" variant="ghost">Cancel</Button>
        </div>
      </div>
    {/if}

    {#each taskStore.statuses as status (status.id)}
      <div class="p-3 flex items-center justify-between hover:bg-muted/10 transition-colors">
        {#if editingId === status.id}
          <div class="flex items-center gap-3 w-full">
            <Combobox 
              bind:value={editType} 
              options={[
                { value: "todo", label: "To Do" },
                { value: "in_progress", label: "In Progress" },
                { value: "done", label: "Done" },
                { value: "dropped", label: "Dropped"}
              ]} 
              class="h-9 w-32"
            />
            <Input bind:value={editName} class="flex-1" />
            <div class="flex items-center gap-1">
              <Button onclick={saveEdit} size="icon" variant="ghost" class="text-green-600"><Check class="w-4 h-4" /></Button>
              <Button onclick={cancelEdit} size="icon" variant="ghost" class="text-red-500"><X class="w-4 h-4" /></Button>
            </div>
          </div>
        {:else}
          <div class="flex items-center gap-3">
            <span class="px-2 py-0.5 rounded-full text-xs font-medium border"
                  class:bg-slate-100={status.type === 'todo'} class:text-slate-700={status.type === 'todo'} class:border-slate-200={status.type === 'todo'}
                  class:bg-amber-100={status.type === 'in_progress'} class:text-amber-700={status.type === 'in_progress'} class:border-amber-200={status.type === 'in_progress'}
                  class:bg-emerald-100={status.type === 'done'} class:text-emerald-700={status.type === 'done'} class:border-emerald-200={status.type === 'done'}>
              {status.name}
            </span>
            <span class="text-xs text-muted-foreground uppercase">{status.type.replace('_', ' ')}</span>
          </div>
          <div class="flex items-center gap-1 opacity-50 hover:opacity-100 transition-opacity">
            <Button onclick={() => startEdit(status)} size="icon" variant="ghost"><Edit2 class="w-4 h-4" /></Button>
            <Button onclick={() => handleDelete(status.id)} size="icon" variant="ghost" class="text-red-500"><Trash2 class="w-4 h-4" /></Button>
          </div>
        {/if}
      </div>
    {:else}
      {#if !isAdding}
        <div class="p-8 text-center text-muted-foreground text-sm">No statuses found.</div>
      {/if}
    {/each}
  </div>
</div>
