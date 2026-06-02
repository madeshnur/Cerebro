<script lang="ts">
  import { financeStore } from "$lib/features/finance/finance.store.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Plus, Trash2, Edit2, Check, X, Wallet } from "lucide-svelte";
  import { Combobox } from "$lib/components/ui/combobox/index.js";
  import type { FinAccount } from "$lib/db/types";

  let isAdding = $state(false);
  let newName = $state("");
  let newType = $state("bank");
  let newColor = $state("#3b82f6");
  let newAccountNumber = $state("");

  let editingId = $state<string | null>(null);
  let editName = $state("");
  let editType = $state("");
  let editColor = $state("");
  let editAccountNumber = $state("");

  async function handleAdd() {
    if (!newName.trim()) return;
    const now = new Date().toISOString();
    await financeStore.accountRepo.create({
      id: crypto.randomUUID(),
      name: newName.trim(),
      type: newType,
      balance: 0,
      currency: "INR",
      color: newColor,
      icon: "wallet",
      account_number: newAccountNumber.trim(),
      created_at: now,
      updated_at: now
    });
    await financeStore.loadAll();
    isAdding = false;
    newName = "";
    newType = "bank";
    newColor = "#3b82f6";
    newAccountNumber = "";
  }

  function startEdit(account: FinAccount) {
    editingId = account.id;
    editName = account.name;
    editType = account.type;
    editColor = account.color || "#3b82f6";
    editAccountNumber = account.account_number || "";
  }

  function cancelEdit() {
    editingId = null;
    editName = "";
    editType = "";
    editColor = "";
    editAccountNumber = "";
  }

  async function saveEdit() {
    if (!editingId || !editName.trim()) return;
    await financeStore.accountRepo.update(editingId, {
      name: editName.trim(),
      type: editType,
      color: editColor,
      account_number: editAccountNumber.trim(),
      updated_at: new Date().toISOString()
    });
    await financeStore.loadAll();
    cancelEdit();
  }

  async function handleDelete(id: string) {
    if(confirm("Are you sure you want to delete this account? Transactions linked to it might be orphaned.")) {
      await financeStore.accountRepo.delete(id);
      await financeStore.loadAll();
    }
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between">
    <div>
      <h3 class="text-lg font-medium">Accounts</h3>
      <p class="text-sm text-muted-foreground">Manage your banks, wallets, and credit cards.</p>
    </div>
    <Button onclick={() => isAdding = true} size="sm" class="gap-2">
      <Plus class="w-4 h-4" /> Add Account
    </Button>
  </div>

  <div class="border rounded-md divide-y">
    {#if isAdding}
      <div class="p-3 flex flex-col sm:flex-row items-start sm:items-center gap-3 bg-muted/30">
        <Input type="color" bind:value={newColor} class="w-12 h-9 p-1 cursor-pointer shrink-0" />
        <Input placeholder="Account Name" bind:value={newName} class="flex-1" />
        <Input placeholder="Account No" bind:value={newAccountNumber} class="w-full sm:w-32" />
        <Combobox 
          bind:value={newType} 
          options={[
            { value: "bank", label: "Bank" },
            { value: "cash", label: "Cash" },
            { value: "credit", label: "Credit Card" }
          ]} 
          class="h-9 w-full sm:w-32"
        />
        <div class="flex items-center gap-2">
          <Button onclick={handleAdd} size="sm" variant="default">Save</Button>
          <Button onclick={() => isAdding = false} size="sm" variant="ghost">Cancel</Button>
        </div>
      </div>
    {/if}

    {#each financeStore.accounts as account (account.id)}
      <div class="p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between hover:bg-muted/10 transition-colors gap-3">
        {#if editingId === account.id}
          <div class="flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full">
            <Input type="color" bind:value={editColor} class="w-12 h-9 p-1 cursor-pointer shrink-0" />
            <Input bind:value={editName} class="flex-1 w-full" />
            <Input placeholder="Account No" bind:value={editAccountNumber} class="w-full sm:w-32" />
            <Combobox 
              bind:value={editType} 
              options={[
                { value: "bank", label: "Bank" },
                { value: "cash", label: "Cash" },
                { value: "credit", label: "Credit Card" }
              ]} 
              class="h-9 w-full sm:w-32"
            />
            <div class="flex items-center gap-1">
              <Button onclick={saveEdit} size="icon" variant="ghost" class="text-green-600"><span><Check class="w-4 h-4" /></span></Button>
              <Button onclick={cancelEdit} size="icon" variant="ghost" class="text-red-500"><span><X class="w-4 h-4" /></span></Button>
            </div>
          </div>
        {:else}
          <div class="flex items-center gap-3 flex-1">
            <div class="w-8 h-8 rounded-full flex items-center justify-center bg-muted" style="background-color: {account.color || '#ccc'}20; color: {account.color || '#ccc'}">
               <Wallet class="w-4 h-4" />
            </div>
            <div>
              <span class="font-medium">{account.name}</span>
              <p class="text-xs text-muted-foreground uppercase tracking-widest">{account.type}</p>
            </div>
          </div>
          <div class="flex items-center gap-4">
            <span class="text-sm font-medium tabular-nums text-muted-foreground">
              {account.account_number || ''}
            </span>
            <div class="flex items-center gap-1 opacity-50 hover:opacity-100 transition-opacity">
              <Button onclick={() => startEdit(account)} size="icon" variant="ghost"><span><Edit2 class="w-4 h-4" /></span></Button>
              <Button onclick={() => handleDelete(account.id)} size="icon" variant="ghost" class="text-red-500"><span><Trash2 class="w-4 h-4" /></span></Button>
            </div>
          </div>
        {/if}
      </div>
    {:else}
      {#if !isAdding}
        <div class="p-8 text-center text-muted-foreground text-sm">No accounts found. Create one to start tracking money.</div>
      {/if}
    {/each}
  </div>
</div>
