<script lang="ts">
  import { financeStore } from "$lib/features/finance/finance.store.svelte";
  import Header from "$lib/components/Header.svelte";
  import { Card, CardContent } from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { PieChart, Plus, Check, X, Edit2, Trash2 } from "lucide-svelte";
  import { Combobox } from "$lib/components/ui/combobox/index.js";
  import type { FinBudget } from "$lib/db/types";

  let isAdding = $state(false);
  let newCategoryId = $state("");
  let newAmount = $state(0);

  let editingId = $state<string | null>(null);
  let editAmount = $state(0);

  // Derived: Budgets with current utilization
  const budgetsWithProgress = $derived.by(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const monthTxs = financeStore.transactions.filter(t => {
      const d = new Date(t.date);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear && t.type === 'expense';
    });

    return financeStore.budgets.map(budget => {
      const category = financeStore.categories.find(c => c.id === budget.category_id);
      const spent = monthTxs.filter(t => t.category_id === budget.category_id).reduce((sum, t) => sum + t.amount, 0);
      const percent = Math.min(100, Math.round((spent / budget.amount) * 100));
      return {
        ...budget,
        category,
        spent,
        percent
      };
    });
  });

  async function handleAdd() {
    if (!newCategoryId || newAmount <= 0) return;
    const now = new Date().toISOString();
    await financeStore.budgetRepo.create({
      id: crypto.randomUUID(),
      category_id: newCategoryId,
      amount: newAmount,
      period: 'monthly',
      created_at: now,
      updated_at: now
    });
    await financeStore.loadAll();
    isAdding = false;
    newCategoryId = "";
    newAmount = 0;
  }

  function startEdit(budget: FinBudget) {
    editingId = budget.id;
    editAmount = budget.amount;
  }

  function cancelEdit() {
    editingId = null;
    editAmount = 0;
  }

  async function saveEdit() {
    if (!editingId || editAmount <= 0) return;
    await financeStore.budgetRepo.update(editingId, {
      amount: editAmount,
      updated_at: new Date().toISOString()
    });
    await financeStore.loadAll();
    cancelEdit();
  }

  async function handleDelete(id: string) {
    if (confirm("Delete this budget limit?")) {
      await financeStore.budgetRepo.delete(id);
      await financeStore.loadAll();
    }
  }
</script>

<div class="flex flex-col h-dvh max-h-dvh bg-background">
  <Header title="Monthly Budget" showBack={true} backUrl="/finance" />

  <main class="flex-1 overflow-y-auto overscroll-contain p-4 space-y-6">
    <div class="max-w-3xl mx-auto w-full space-y-6">
      
      <div class="flex items-center justify-between">
        <p class="text-sm text-muted-foreground">Track your monthly spending limits.</p>
        <Button onclick={() => isAdding = true} size="sm" variant="outline" class="gap-2">
          <Plus class="w-4 h-4" /> Add Budget
        </Button>
      </div>

      {#if isAdding}
        <Card class="border-primary/50 bg-primary/5 shadow-sm">
          <CardContent class="p-4 flex flex-col sm:flex-row gap-3">
            <Combobox 
              bind:value={newCategoryId} 
              placeholder="Select Category"
              options={financeStore.categories.filter(c => c.type === 'expense').map(c => ({ value: c.id, label: c.name }))}
              class="h-9 w-full"
            />
            <div class="relative w-full sm:w-48">
              <span class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
              <Input type="number" bind:value={newAmount} placeholder="Amount" class="pl-8" />
            </div>
            <div class="flex items-center gap-2">
              <Button onclick={handleAdd} size="sm">Save</Button>
              <Button onclick={() => isAdding = false} size="sm" variant="ghost">Cancel</Button>
            </div>
          </CardContent>
        </Card>
      {/if}

      <div class="grid gap-4">
        {#each budgetsWithProgress as budget (budget.id)}
          <Card class="bg-card/50 backdrop-blur-sm border-border/60 shadow-sm overflow-hidden group">
            <CardContent class="p-4 space-y-4">
              
              {#if editingId === budget.id}
                <div class="flex items-center gap-3">
                  <div class="relative flex-1">
                    <span class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
                    <Input type="number" bind:value={editAmount} class="pl-8" />
                  </div>
                  <Button onclick={saveEdit} size="icon" variant="ghost" class="text-green-600"><span><Check class="w-4 h-4" /></span></Button>
                  <Button onclick={cancelEdit} size="icon" variant="ghost" class="text-red-500"><span><X class="w-4 h-4" /></span></Button>
                </div>
              {:else}
                <div class="flex justify-between items-start">
                  <div>
                    <h3 class="font-medium text-lg flex items-center gap-2">
                      <div class="w-3 h-3 rounded-full" style="background-color: {budget.category?.color || '#ccc'}"></div>
                      {budget.category?.name || 'Unknown Category'}
                    </h3>
                    <p class="text-sm text-muted-foreground mt-1">
                      ₹{budget.spent.toFixed(2)} spent of ₹{budget.amount.toFixed(2)}
                    </p>
                  </div>
                  
                  <div class="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button onclick={() => startEdit(budget)} size="icon" variant="ghost"><span><Edit2 class="w-4 h-4" /></span></Button>
                    <Button onclick={() => handleDelete(budget.id)} size="icon" variant="ghost" class="text-red-500"><span><Trash2 class="w-4 h-4" /></span></Button>
                  </div>
                </div>

                <div class="h-3 w-full bg-muted rounded-full overflow-hidden">
                  <div 
                    class="h-full rounded-full transition-all duration-500 {budget.percent >= 100 ? 'bg-red-500' : budget.percent >= 80 ? 'bg-amber-500' : 'bg-primary'}" 
                    style="width: {budget.percent}%"
                  ></div>
                </div>
                
                {#if budget.percent >= 100}
                  <p class="text-xs font-semibold text-red-500">Over budget by ₹{(budget.spent - budget.amount).toFixed(2)}!</p>
                {/if}
              {/if}
              
            </CardContent>
          </Card>
        {:else}
           {#if !isAdding}
            <div class="p-12 flex flex-col items-center justify-center text-center border rounded-xl bg-muted/20 border-dashed">
              <PieChart class="w-12 h-12 text-muted-foreground/50 mb-3" />
              <p class="font-medium text-muted-foreground">No Budgets Set</p>
              <p class="text-sm text-muted-foreground mt-1">Create a budget to track your category spending limits.</p>
            </div>
           {/if}
        {/each}
      </div>
      
    </div>
  </main>
</div>
