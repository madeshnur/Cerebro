<script lang="ts">
  import { financeStore } from "$lib/features/finance/finance.store.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Check, X, Edit2, Trash2, Code2 } from "lucide-svelte";
  import type { FinStatementTemplate } from "$lib/db/types";

  let isAdding = $state(false);
  let newName = $state("");
  let newRegex = $state("");
  let newDateFormat = $state("MMM dd, yyyy");

  let editingId = $state<string | null>(null);
  let editName = $state("");
  let editRegex = $state("");
  let editDateFormat = $state("");

  async function handleAdd() {
    if (!newName || !newRegex) return;
    const now = new Date().toISOString();
    await financeStore.statementTemplateRepo.create({
      id: crypto.randomUUID(),
      name: newName,
      regex_pattern: newRegex,
      date_format: newDateFormat,
      created_at: now,
      updated_at: now
    });
    await financeStore.loadAll();
    isAdding = false;
    newName = "";
    newRegex = "";
  }

  function startEdit(template: FinStatementTemplate) {
    editingId = template.id;
    editName = template.name;
    editRegex = template.regex_pattern;
    editDateFormat = template.date_format;
  }

  function cancelEdit() {
    editingId = null;
  }

  async function saveEdit() {
    if (!editingId || !editName || !editRegex) return;
    await financeStore.statementTemplateRepo.update(editingId, {
      name: editName,
      regex_pattern: editRegex,
      date_format: editDateFormat,
      updated_at: new Date().toISOString()
    });
    await financeStore.loadAll();
    cancelEdit();
  }

  async function handleDelete(id: string) {
    if (confirm("Delete this template?")) {
      await financeStore.statementTemplateRepo.delete(id);
      await financeStore.loadAll();
    }
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between">
    <div>
      <h3 class="font-semibold">Statement Templates</h3>
      <p class="text-sm text-muted-foreground">Manage Regex patterns used to extract transactions from PDF statements.</p>
    </div>
    <Button onclick={() => isAdding = true} size="sm" variant="outline" disabled={isAdding}>Add Template</Button>
  </div>

  {#if isAdding}
    <div class="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-4">
      <div class="space-y-1.5">
        <Label>Template Name</Label>
        <Input bind:value={newName} placeholder="e.g. HDFC Bank Statement" />
      </div>
      <div class="space-y-1.5">
        <Label>Regex Pattern (with named groups: date, desc, type, amount)</Label>
        <textarea 
          bind:value={newRegex} 
          rows="3"
          class="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm font-mono shadow-sm"
          placeholder="(?<date>...)\s+(?<desc>...)\s+(?<type>...)\s+(?<amount>...)"
        ></textarea>
        <p class="text-[10px] text-muted-foreground">Use \n for newlines. Valid named groups: date, time, desc, type (CREDIT/DEBIT), amount, ref.</p>
      </div>
      <div class="space-y-1.5">
        <Label>Date Format</Label>
        <Input bind:value={newDateFormat} placeholder="MMM dd, yyyy" />
      </div>
      
      <div class="flex items-center gap-2 pt-2">
        <Button onclick={handleAdd} size="sm">Save Template</Button>
        <Button onclick={() => isAdding = false} size="sm" variant="ghost">Cancel</Button>
      </div>
    </div>
  {/if}

  <div class="grid gap-3">
    {#each financeStore.templates as template (template.id)}
      <div class="p-4 rounded-xl border bg-card text-card-foreground shadow-sm group">
        {#if editingId === template.id}
          <div class="space-y-3">
            <div class="space-y-1.5">
              <Label>Template Name</Label>
              <Input bind:value={editName} />
            </div>
            <div class="space-y-1.5">
              <Label>Regex Pattern</Label>
              <textarea 
                bind:value={editRegex} 
                rows="3"
                class="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm font-mono shadow-sm"
              ></textarea>
            </div>
            <div class="space-y-1.5">
              <Label>Date Format</Label>
              <Input bind:value={editDateFormat} />
            </div>
            <div class="flex items-center gap-2 pt-2">
              <Button onclick={saveEdit} size="sm" class="gap-1"><Check class="w-4 h-4"/> Save</Button>
              <Button onclick={cancelEdit} size="sm" variant="ghost" class="gap-1"><X class="w-4 h-4"/> Cancel</Button>
            </div>
          </div>
        {:else}
          <div class="flex justify-between items-start">
            <div>
              <h4 class="font-bold flex items-center gap-2">
                <Code2 class="w-4 h-4 text-primary" /> {template.name}
              </h4>
              <p class="text-xs font-mono text-muted-foreground mt-2 line-clamp-2 bg-muted/50 p-2 rounded">{template.regex_pattern}</p>
            </div>
            <div class="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button onclick={() => startEdit(template)} size="icon" variant="ghost"><span><Edit2 class="w-4 h-4" /></span></Button>
              {#if template.id !== 'phonepe-default'}
                <Button onclick={() => handleDelete(template.id)} size="icon" variant="ghost" class="text-red-500"><span><Trash2 class="w-4 h-4" /></span></Button>
              {/if}
            </div>
          </div>
        {/if}
      </div>
    {:else}
      <div class="p-8 text-center text-muted-foreground border border-dashed rounded-xl">
        <p>No statement templates found.</p>
      </div>
    {/each}
  </div>
</div>
