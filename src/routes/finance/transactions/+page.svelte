<script lang="ts">
  import { financeStore } from "$lib/features/finance/finance.store.svelte";
  import Header from "$lib/components/Header.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Combobox } from "$lib/components/ui/combobox/index.js";
  import TransactionForm from "$lib/features/finance/ui/TransactionForm.svelte";
  import { resolve } from "$app/paths";
  import type { FinTransactionWithRelations } from "$lib/features/finance/finance.repository";
  import { 
    Plus, Trash2, Upload, Search, Calendar, CreditCard, Tag, FileText, Edit2, CheckSquare, Square
  } from "lucide-svelte";

  let searchQuery = $state("");
  let selectedType = $state("all");
  let selectedCategory = $state("all");
  let selectedAccount = $state("all");
  let sortBy = $state("date-desc");
  
  let showAddTransaction = $state(false);
  let editingTransaction = $state<FinTransactionWithRelations | null>(null);
  let selectedTxIds = $state<string[]>([]);
  
  // Filtered transactions
  const filteredTransactions = $derived.by(() => {
    let list = [...financeStore.transactions];
    
    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(t => 
        (t.notes && t.notes.toLowerCase().includes(q)) ||
        (t.category_name && t.category_name.toLowerCase().includes(q)) ||
        (t.account_name && t.account_name.toLowerCase().includes(q))
      );
    }
    
    // Type filter
    if (selectedType !== "all") {
      list = list.filter(t => t.type === selectedType);
    }
    
    // Category filter
    if (selectedCategory !== "all") {
      list = list.filter(t => t.category_id === selectedCategory);
    }
    
    // Account filter
    if (selectedAccount !== "all") {
      list = list.filter(t => t.account_id === selectedAccount);
    }
    
    // Sort
    list.sort((a, b) => {
      if (sortBy === "date-desc") return new Date(b.date).getTime() - new Date(a.date).getTime();
      if (sortBy === "date-asc") return new Date(a.date).getTime() - new Date(b.date).getTime();
      if (sortBy === "amount-desc") return b.amount - a.amount;
      if (sortBy === "amount-asc") return a.amount - b.amount;
      return 0;
    });
    
    return list;
  });

  // Calculate sum of visible transactions
  const totalAmount = $derived.by(() => {
    return filteredTransactions.reduce((sum, t) => {
      if (t.type === 'expense') return sum - t.amount;
      return sum + t.amount;
    }, 0);
  });

  // Bulk selection controls
  const isAllSelected = $derived(
    filteredTransactions.length > 0 && 
    filteredTransactions.every(t => selectedTxIds.includes(t.id))
  );

  function toggleSelectAll() {
    if (isAllSelected) {
      selectedTxIds = [];
    } else {
      selectedTxIds = filteredTransactions.map(t => t.id);
    }
  }

  function toggleSelectRow(id: string) {
    if (selectedTxIds.includes(id)) {
      selectedTxIds = selectedTxIds.filter(i => i !== id);
    } else {
      selectedTxIds = [...selectedTxIds, id];
    }
  }

  async function handleDelete(id: string) {
    if (confirm("Are you sure you want to delete this transaction? This will reverse the account balance change.")) {
      const tx = financeStore.transactions.find(t => t.id === id);
      if (tx) {
        const account = financeStore.accounts.find(a => a.id === tx.account_id);
        if (account) {
          let reversedBalance = account.balance;
          if (tx.type === 'expense') reversedBalance += tx.amount;
          else if (tx.type === 'income' || tx.type === 'opening_balance') reversedBalance -= tx.amount;
          
          await financeStore.accountRepo.update(account.id, { balance: reversedBalance });
        }
        await financeStore.transactionRepo.delete(id);
        await financeStore.loadAll();
      }
    }
  }

  async function handleBulkDelete() {
    if (selectedTxIds.length === 0) return;
    if (confirm(`Are you sure you want to delete the ${selectedTxIds.length} selected transactions? This will reverse their account balance changes.`)) {
      for (const id of selectedTxIds) {
        const tx = financeStore.transactions.find(t => t.id === id);
        if (tx) {
          const account = financeStore.accounts.find(a => a.id === tx.account_id);
          if (account) {
            let reversedBalance = account.balance;
            if (tx.type === 'expense') reversedBalance += tx.amount;
            else if (tx.type === 'income' || tx.type === 'opening_balance') reversedBalance -= tx.amount;
            await financeStore.accountRepo.update(account.id, { balance: reversedBalance });
          }
          await financeStore.transactionRepo.delete(id);
        }
      }
      selectedTxIds = [];
      await financeStore.loadAll();
    }
  }

  function openEdit(tx: FinTransactionWithRelations) {
    editingTransaction = tx;
  }
</script>

<div class="flex flex-col h-dvh max-h-dvh bg-background">
  <Header title="Transactions" showBack={true} backUrl="/finance" />

  <!-- Notion Table Toolbar -->
  <div class="border-b bg-card/30 p-3 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
    <!-- Left: Search and Filters -->
    <div class="flex flex-wrap items-center gap-2 flex-1 max-w-4xl">
      <!-- Search Input -->
      <div class="relative w-full md:w-60">
        <Search class="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input 
          bind:value={searchQuery} 
          placeholder="Search transactions..." 
          class="pl-9 h-8 text-xs bg-background" 
        />
      </div>

      <!-- Type Filter -->
      <div class="w-36">
        <Combobox 
          bind:value={selectedType}
          placeholder="All Types"
          options={[
            { value: "all", label: "All Types" },
            { value: "expense", label: "Expense" },
            { value: "income", label: "Income" },
            { value: "opening_balance", label: "Opening Bal." }
          ]}
          class="h-8 text-xs bg-background"
        />
      </div>

      <!-- Account Filter -->
      <div class="w-40">
        <Combobox 
          bind:value={selectedAccount}
          placeholder="All Accounts"
          options={[
            { value: "all", label: "All Accounts" },
            ...financeStore.accounts.map(a => ({ value: a.id, label: a.name }))
          ]}
          class="h-8 text-xs bg-background"
        />
      </div>

      <!-- Category Filter -->
      <div class="w-44">
        <Combobox 
          bind:value={selectedCategory}
          placeholder="All Categories"
          options={[
            { value: "all", label: "All Categories" },
            ...financeStore.categories.map(c => ({ value: c.id, label: c.name }))
          ]}
          class="h-8 text-xs bg-background"
        />
      </div>
    </div>

    <!-- Right: Sorting and Actions -->
    <div class="flex items-center gap-2 justify-end">
      <!-- Sort Select -->
      <div class="w-40">
        <Combobox 
          bind:value={sortBy}
          placeholder="Sort By"
          options={[
            { value: "date-desc", label: "Date: Newest" },
            { value: "date-asc", label: "Date: Oldest" },
            { value: "amount-desc", label: "Amount: High-Low" },
            { value: "amount-asc", label: "Amount: Low-High" }
          ]}
          class="h-8 text-xs bg-background"
        />
      </div>
    </div>
  </div>

  <!-- Main Table Container -->
  <main class="flex-1 overflow-auto bg-background p-4 relative pb-24">
    <div class="max-w-6xl mx-auto w-full border rounded-lg bg-card shadow-sm overflow-hidden border-border/60">
      <div class="overflow-x-auto min-w-full">
        <table class="w-full text-left text-xs border-collapse">
          <!-- Header -->
          <thead>
            <tr class="bg-muted/40 border-b border-border/50 text-muted-foreground font-semibold uppercase tracking-wider select-none h-9">
              <!-- Checkbox header -->
              <th class="w-10 px-3 py-2 text-center border-r border-border/30">
                <button onclick={toggleSelectAll} class="text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center w-full">
                  {#if isAllSelected}
                    <CheckSquare class="w-4 h-4 text-primary" />
                  {:else}
                    <Square class="w-4 h-4" />
                  {/if}
                </button>
              </th>
              
              <!-- Columns -->
              <th class="w-24 px-3 py-2 border-r border-border/30 inline-flex items-center gap-1.5 h-9"><Calendar class="w-3.5 h-3.5" /> Date</th>
              <th class="w-32 px-3 py-2 border-r border-border/30"><span class="inline-flex items-center gap-1.5"><Tag class="w-3.5 h-3.5" /> Category</span></th>
              <th class="w-36 px-3 py-2 border-r border-border/30"><span class="inline-flex items-center gap-1.5"><CreditCard class="w-3.5 h-3.5" /> Account</span></th>
              <th class="px-3 py-2 border-r border-border/30"><span class="inline-flex items-center gap-1.5"><FileText class="w-3.5 h-3.5" /> Notes</span></th>
              <th class="w-36 px-3 py-2 text-right border-r border-border/30">Amount</th>
              <th class="w-20 px-3 py-2 text-center">Actions</th>
            </tr>
          </thead>
          
          <!-- Body -->
          <tbody class="divide-y divide-border/40">
            {#each filteredTransactions as tx (tx.id)}
              <tr 
                class="hover:bg-muted/30 transition-colors group h-9" 
                onclick={() => openEdit(tx)}
              >
                <!-- Row Checkbox -->
                <td class="w-10 px-3 py-1 text-center border-r border-border/20" onclick={(e) => e.stopPropagation()}>
                  <button onclick={() => toggleSelectRow(tx.id)} class="text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center w-full">
                    {#if selectedTxIds.includes(tx.id)}
                      <CheckSquare class="w-4 h-4 text-primary" />
                    {:else}
                      <Square class="w-4 h-4 opacity-50 group-hover:opacity-100" />
                    {/if}
                  </button>
                </td>

                <!-- Date -->
                <td class="w-24 px-3 py-1 border-r border-border/20 whitespace-nowrap text-muted-foreground tabular-nums">
                  {new Date(tx.date).toLocaleDateString(undefined, { month: 'short', day: '2-digit', year: 'numeric' })}
                </td>

                <!-- Category -->
                <td class="w-32 px-3 py-1 border-r border-border/20 whitespace-nowrap">
                  {#if tx.category_name}
                    <span 
                      class="px-2 py-0.5 rounded text-[10px] font-medium inline-flex items-center gap-1"
                      style="background-color: {tx.category_color || '#ccc'}15; color: {tx.category_color || '#777'}"
                    >
                      <span class="w-1.5 h-1.5 rounded-full" style="background-color: {tx.category_color || '#777'}"></span>
                      {tx.category_name}
                    </span>
                  {:else}
                    <span class="text-muted-foreground/60 italic">Uncategorized</span>
                  {/if}
                </td>

                <!-- Account -->
                <td class="w-36 px-3 py-1 border-r border-border/20 whitespace-nowrap font-medium text-muted-foreground">
                  {tx.account_name}
                </td>

                <!-- Notes -->
                <td class="px-3 py-1 border-r border-border/20 truncate max-w-[200px]" title={tx.notes}>
                  <span class="text-foreground">{tx.notes || (tx.type === 'expense' ? 'Expense' : tx.type === 'income' ? 'Income' : 'Opening Balance')}</span>
                </td>

                <!-- Amount -->
                <td class="w-36 px-3 py-1 text-right border-r border-border/20 font-bold tabular-nums {tx.type === 'expense' ? 'text-foreground' : 'text-green-600'}">
                  {tx.type === 'expense' ? '-' : '+'}₹{tx.amount.toFixed(2)}
                </td>

                <!-- Row Actions -->
                <td class="w-20 px-3 py-1 text-center" onclick={(e) => e.stopPropagation()}>
                  <div class="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button 
                      size="icon" 
                      variant="ghost" 
                      class="w-6 h-6 h-auto text-muted-foreground hover:text-foreground"
                      onclick={() => openEdit(tx)}
                    >
                      <span><Edit2 class="w-3 h-3" /></span>
                    </Button>
                    <Button 
                      size="icon" 
                      variant="ghost" 
                      class="w-6 h-6 h-auto text-red-500 hover:bg-red-500/10"
                      onclick={() => handleDelete(tx.id)}
                    >
                      <span><Trash2 class="w-3 h-3" /></span>
                    </Button>
                  </div>
                </td>
              </tr>
            {:else}
              <tr>
                <td colspan="7" class="py-12 text-center text-muted-foreground text-sm">
                  <p class="font-medium mb-1">No transactions found</p>
                  <p class="text-xs">Adjust your search or filters to see more results.</p>
                </td>
              </tr>
            {/each}
          </tbody>

          <!-- Footer/Totals -->
          {#if filteredTransactions.length > 0}
            <tfoot>
              <tr class="bg-muted/15 border-t border-border/50 font-semibold h-9 text-muted-foreground select-none">
                <!-- Checkbox col empty -->
                <td class="w-10 px-3 border-r border-border/20 text-center"></td>
                <!-- Date col empty -->
                <td class="w-24 px-3 border-r border-border/20">Count: {filteredTransactions.length}</td>
                <!-- Category empty -->
                <td class="w-32 px-3 border-r border-border/20"></td>
                <!-- Account empty -->
                <td class="w-36 px-3 border-r border-border/20"></td>
                <!-- Notes empty -->
                <td class="px-3 border-r border-border/20 text-right pr-4">Total:</td>
                <!-- Amount Sum -->
                <td class="w-36 px-3 text-right border-r border-border/20 font-bold tabular-nums {totalAmount < 0 ? 'text-red-500' : 'text-green-600'}">
                  {totalAmount < 0 ? '-' : '+'}₹{Math.abs(totalAmount).toFixed(2)}
                </td>
                <!-- Actions col empty -->
                <td class="w-20 px-3"></td>
              </tr>
            </tfoot>
          {/if}
        </table>
      </div>
    </div>
  </main>

  <!-- Notion-Style Floating Bulk Actions Bar -->
  {#if selectedTxIds.length > 0}
    <div class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-popover text-popover-foreground border shadow-xl rounded-full px-4 py-2 flex items-center gap-3 animate-in slide-in-from-bottom-6 duration-200">
      <span class="text-xs font-medium border-r pr-3 border-border">{selectedTxIds.length} selected</span>
      <Button 
        size="sm" 
        variant="ghost" 
        class="h-7 text-xs text-red-500 hover:bg-red-500/10 gap-1.5"
        onclick={handleBulkDelete}
      >
        <Trash2 class="w-3.5 h-3.5" /> Delete Selected
      </Button>
      <Button 
        size="sm" 
        variant="ghost" 
        class="h-7 text-xs"
        onclick={() => selectedTxIds = []}
      >
        Clear
      </Button>
    </div>
  {/if}

  <!-- Floating Add & Import Buttons (shown only if nothing selected to keep it clean) -->
  {#if selectedTxIds.length === 0}
    <div class="absolute bottom-6 right-6 z-40 flex items-center gap-2">
      <Button 
        href={resolve('/finance/import')} 
        size="icon" 
        variant="secondary" 
        class="rounded-full shadow-lg"
        title="Import statement"
      >
        <span><Upload class="w-5 h-5" /></span>
      </Button>
      <Button 
        onclick={() => showAddTransaction = true} 
        size="icon" 
        class="w-14 h-14 rounded-full shadow-lg shadow-primary/30"
        title="Add transaction"
      >
        <span><Plus class="w-6 h-6" /></span>
      </Button>
    </div>
  {/if}
</div>

<!-- Forms -->
<TransactionForm 
  open={showAddTransaction} 
  onClose={() => showAddTransaction = false} 
/>

<TransactionForm 
  open={!!editingTransaction} 
  transaction={editingTransaction}
  onClose={() => editingTransaction = null} 
/>
