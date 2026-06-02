<script lang="ts">
  import { financeStore } from "$lib/features/finance/finance.store.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { X } from "lucide-svelte";
  import { Combobox } from "$lib/components/ui/combobox/index.js";

  interface Props {
    open: boolean;
    onClose: () => void;
    transaction?: any;
  }
  
  let { open, onClose, transaction = null }: Props = $props();

  let amount = $state<number | "">("");
  let type = $state<"expense" | "income" | "opening_balance">("expense");
  let accountId = $state("");
  let categoryId = $state("");
  let notes = $state("");
  let date = $state(new Date().toISOString().split('T')[0]);

  $effect(() => {
    if (transaction) {
      amount = transaction.amount;
      type = transaction.type;
      accountId = transaction.account_id;
      categoryId = transaction.category_id || "";
      notes = transaction.notes || "";
      date = transaction.date.split('T')[0];
    } else {
      amount = "";
      type = "expense";
      accountId = "";
      categoryId = "";
      notes = "";
      date = new Date().toISOString().split('T')[0];
    }
  });

  async function handleSave() {
    if (!amount || !accountId || (type !== 'opening_balance' && !categoryId)) return;
    
    if (transaction) {
      // Revert old account balance first
      const oldAccount = financeStore.accounts.find(a => a.id === transaction.account_id);
      if (oldAccount) {
        let revBalance = oldAccount.balance;
        if (transaction.type === 'expense') revBalance += transaction.amount;
        else if (transaction.type === 'income' || transaction.type === 'opening_balance') revBalance -= transaction.amount;
        await financeStore.accountRepo.update(oldAccount.id, { balance: revBalance });
      }

      // Update transaction
      await financeStore.transactionRepo.update(transaction.id, {
        account_id: accountId,
        category_id: type === 'opening_balance' ? null : categoryId,
        amount: Number(amount),
        type,
        date: new Date(date).toISOString(),
        notes,
        updated_at: new Date().toISOString()
      });

      // Apply new account balance
      const newAccount = financeStore.accounts.find(a => a.id === accountId);
      if (newAccount) {
        let newBalance = newAccount.balance;
        if (type === 'expense') newBalance -= Number(amount);
        else if (type === 'income' || type === 'opening_balance') newBalance += Number(amount);
        await financeStore.accountRepo.update(newAccount.id, { balance: newBalance });
      }

      await financeStore.loadAll();
    } else {
      await financeStore.addTransaction({
        account_id: accountId,
        category_id: type === 'opening_balance' ? "" : categoryId,
        amount: Number(amount),
        type,
        date: new Date(date).toISOString(),
        notes,
        tags: []
      });
    }
    
    amount = "";
    notes = "";
    onClose();
  }
</script>

{#if open}
  <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 animate-in fade-in">
    <div class="bg-background w-full sm:max-w-md rounded-t-xl sm:rounded-xl shadow-xl flex flex-col max-h-[90dvh] animate-in slide-in-from-bottom-8 sm:slide-in-from-bottom-4">
      <div class="flex items-center justify-between p-4 border-b">
        <h3 class="font-semibold text-lg">{transaction ? 'Edit Transaction' : 'Add Transaction'}</h3>
        <Button size="icon" variant="ghost" onclick={onClose}><span><X class="w-5 h-5"/></span></Button>
      </div>
      
      <div class="p-4 overflow-y-auto flex-1 space-y-4">
        <!-- Type Selection -->
        <div class="grid grid-cols-3 gap-2 p-1 bg-muted rounded-lg">
          <button 
            type="button"
            onclick={() => { type = 'expense'; categoryId = ""; }} 
            class="py-2 text-sm font-medium rounded-md transition-colors {type === 'expense' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground'}"
          >
            Expense
          </button>
          <button 
            type="button"
            onclick={() => { type = 'income'; categoryId = ""; }} 
            class="py-2 text-sm font-medium rounded-md transition-colors {type === 'income' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground'}"
          >
            Income
          </button>
          <button 
            type="button"
            onclick={() => { type = 'opening_balance'; categoryId = ""; }} 
            class="py-2 text-xs font-medium rounded-md transition-colors {type === 'opening_balance' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground'}"
          >
            Opening Bal.
          </button>
        </div>

        <!-- Amount -->
        <div class="space-y-1.5">
          <Label>Amount</Label>
          <div class="relative">
            <span class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
            <Input type="number" bind:value={amount} placeholder="0.00" class="pl-8 text-lg font-bold" />
          </div>
        </div>

        <!-- Date -->
        <div class="space-y-1.5">
          <Label>Date</Label>
          <Input type="date" bind:value={date} />
        </div>

        <!-- Account -->
        <div class="space-y-1.5">
          <Label>Account</Label>
          <Combobox 
            bind:value={accountId} 
            placeholder="Select Account"
            options={financeStore.accounts.map(a => ({ value: a.id, label: `${a.name} (₹${a.balance.toFixed(2)})` }))}
            class="h-10 w-full"
          />
        </div>

        <!-- Category -->
        {#if type !== 'opening_balance'}
          {@const typeCategories = financeStore.categories.filter(c => c.type === type)}
          {@const categoryOptions = typeCategories.length > 0 ? typeCategories : financeStore.categories}
          <div class="space-y-1.5">
            <Label>Category</Label>
            <Combobox 
              bind:value={categoryId} 
              placeholder="Select Category"
              options={categoryOptions.map(c => ({ value: c.id, label: c.name }))}
              class="h-10 w-full"
            />
          </div>
        {/if}

        <!-- Notes -->
        <div class="space-y-1.5">
          <Label>Notes (Optional)</Label>
          <Input bind:value={notes} placeholder="What was this for?" />
        </div>
      </div>

      <div class="p-4 border-t bg-muted/20">
        <Button class="w-full" onclick={handleSave} disabled={!amount || !accountId || (type !== 'opening_balance' && !categoryId)}>
          Save Transaction
        </Button>
      </div>
    </div>
  </div>
{/if}
