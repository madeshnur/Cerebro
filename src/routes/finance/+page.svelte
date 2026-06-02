<script lang="ts">
  import { financeStore } from "$lib/features/finance/finance.store.svelte";
  import Header from "$lib/components/Header.svelte";
  import { Card, CardContent } from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import TransactionForm from "$lib/features/finance/ui/TransactionForm.svelte";
  import { 
    Plus, 
    ArrowUpRight, 
    ArrowDownRight, 
    Wallet, 
    ListFilter, 
    PieChart, 
    TrendingUp,
    Settings 
  } from "lucide-svelte";
  import AnimatedNumber from "$lib/components/animated-number.svelte";

  let showAddTransaction = $state(false);
</script>

<div class="flex flex-col h-dvh max-h-dvh bg-background">
  <Header 
    title="Finance" 
    showBack={true} 
    showHome={true}
    dropdownActions={[
      { label: "Settings", icon: Settings, href: "/finance/settings" }
    ]}
  />

  <main class="flex-1 overflow-y-auto overscroll-contain p-4 pb-24 space-y-6">
    <div class="max-w-3xl mx-auto w-full space-y-6">
      
      <!-- Net Worth Hero -->
      <section class="flex flex-col items-center py-6">
        <p class="text-sm font-semibold text-muted-foreground uppercase tracking-widest mb-2">Total Net Worth</p>
        <h1 class="text-5xl font-black tabular-nums tracking-tighter">
          ₹<AnimatedNumber value={financeStore.totalNetWorth} type="smooth" />
        </h1>
        <div class="flex gap-4 mt-6 w-full max-w-sm">
          <Card class="flex-1 bg-green-500/10 border-green-500/20 shadow-none">
            <CardContent class="p-3 text-center">
              <div class="flex items-center justify-center gap-1 text-green-600 mb-1">
                <ArrowUpRight class="w-4 h-4" />
                <span class="text-xs font-bold uppercase tracking-wider">Income</span>
              </div>
              <p class="text-lg font-bold text-green-700 dark:text-green-400 tabular-nums">₹{financeStore.currentMonthIncome.toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card class="flex-1 bg-red-500/10 border-red-500/20 shadow-none">
            <CardContent class="p-3 text-center">
              <div class="flex items-center justify-center gap-1 text-red-600 mb-1">
                <ArrowDownRight class="w-4 h-4" />
                <span class="text-xs font-bold uppercase tracking-wider">Expenses</span>
              </div>
              <p class="text-lg font-bold text-red-700 dark:text-red-400 tabular-nums">₹{financeStore.currentMonthExpenses.toFixed(2)}</p>
            </CardContent>
          </Card>
        </div>
      </section>

      <!-- Quick Actions Grid -->
      <section class="grid grid-cols-4 gap-3">
        <Button href="/finance/transactions" variant="outline" class="h-20 flex-col gap-2 p-2 hover:bg-primary/5 border-border/50">
          <ListFilter class="w-5 h-5 text-primary" />
          <span class="text-xs font-medium">Log</span>
        </Button>
        <Button href="/finance/budget" variant="outline" class="h-20 flex-col gap-2 p-2 hover:bg-primary/5 border-border/50">
          <PieChart class="w-5 h-5 text-primary" />
          <span class="text-xs font-medium">Budget</span>
        </Button>
        <Button href="/finance/investments" variant="outline" class="h-20 flex-col gap-2 p-2 hover:bg-primary/5 border-border/50">
          <TrendingUp class="w-5 h-5 text-primary" />
          <span class="text-xs font-medium">Invest</span>
        </Button>
        <Button href="/finance/settings" variant="outline" class="h-20 flex-col gap-2 p-2 hover:bg-primary/5 border-border/50">
          <Wallet class="w-5 h-5 text-primary" />
          <span class="text-xs font-medium">Accounts</span>
        </Button>
      </section>

      <!-- Account Balances -->
      <section class="space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold tracking-tight">Account Balances</h2>
          <Button href="/finance/settings" variant="link" class="h-auto p-0 text-muted-foreground text-sm">Manage</Button>
        </div>
        
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {#each financeStore.accounts as account (account.id)}
            {@const balance = financeStore.transactions
              .filter(t => t.account_id === account.id)
              .reduce((sum, t) => t.type === 'expense' ? sum - t.amount : sum + t.amount, 0)}
            <Card class="bg-card/50 backdrop-blur-sm border-border/60 shadow-sm">
              <CardContent class="p-4 flex items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                  <div class="w-9 h-9 rounded-full flex items-center justify-center bg-muted" style="background-color: {account.color || '#ccc'}20; color: {account.color || '#ccc'}">
                    <Wallet class="w-4 h-4" />
                  </div>
                  <div>
                    <p class="font-medium text-sm leading-none">{account.name}</p>
                    <span class="text-[10px] text-muted-foreground uppercase tracking-wider mt-1.5 inline-block">{account.type}</span>
                  </div>
                </div>
                <div class="text-right flex flex-col justify-center items-end">
                  <p class="font-bold text-base tabular-nums leading-none {balance < 0 ? 'text-destructive' : 'text-foreground'}">
                    ₹{balance.toFixed(2)}
                  </p>
                  {#if account.account_number}
                    <span class="text-[10px] text-muted-foreground mt-1.5 leading-none">{account.account_number}</span>
                  {/if}
                </div>
              </CardContent>
            </Card>
          {:else}
            <div class="col-span-2 p-8 text-center text-muted-foreground bg-muted/30 rounded-xl border border-dashed text-sm">
              No accounts added yet. <a href="/finance/settings" class="text-primary hover:underline font-medium">Add one</a> to see balances.
            </div>
          {/each}
        </div>
      </section>

      <!-- Recent Transactions -->
      <section class="space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold tracking-tight">Recent Transactions</h2>
          <Button href="/finance/transactions" variant="link" class="h-auto p-0 text-muted-foreground text-sm">View all</Button>
        </div>
        
        <div class="space-y-2">
          {#each financeStore.transactions.slice(0, 5) as tx (tx.id)}
            <Card class="bg-card/50 backdrop-blur-sm border-border/60 shadow-sm">
              <CardContent class="p-3 sm:p-4 flex items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-full flex items-center justify-center" style="background-color: {tx.category_color || '#ccc'}20; color: {tx.category_color || '#ccc'}">
                    {#if tx.type === 'expense'}
                      <span><ArrowDownRight class="w-5 h-5" /></span>
                    {:else}
                      <span><ArrowUpRight class="w-5 h-5" /></span>
                    {/if}
                  </div>
                  <div>
                    <p class="font-medium">{tx.category_name || 'Uncategorized'}</p>
                    <p class="text-xs text-muted-foreground">{tx.account_name} · {tx.notes || (tx.type === 'expense' ? 'Expense' : tx.type === 'income' ? 'Income' : 'Opening Balance')}</p>
                  </div>
                </div>
                <div class="text-right">
                  <p class="font-bold tabular-nums {tx.type === 'expense' ? 'text-foreground' : 'text-green-600'}">
                    {tx.type === 'expense' ? '-' : '+'}₹{tx.amount.toFixed(2)}
                  </p>
                  <p class="text-xs text-muted-foreground">{new Date(tx.date).toLocaleDateString(undefined, {month: 'short', day: 'numeric'})}</p>
                </div>
              </CardContent>
            </Card>
          {:else}
            <div class="p-8 text-center text-muted-foreground bg-muted/30 rounded-xl border border-dashed text-sm">
              No transactions recorded yet. Add one to get started!
            </div>
          {/each}
        </div>
      </section>
    </div>
  </main>
  
  <!-- Floating Add Button -->
  <div class="absolute bottom-6 right-6 z-40">
    <Button 
      onclick={() => showAddTransaction = true} 
      size="icon" 
      class="w-14 h-14 rounded-full shadow-lg shadow-primary/30"
    >
      <span><Plus class="w-6 h-6" /></span>
    </Button>
  </div>
</div>

<TransactionForm 
  open={showAddTransaction} 
  onClose={() => showAddTransaction = false} 
/>
