<script lang="ts">
  import { financeStore } from "$lib/features/finance/finance.store.svelte";
  import Header from "$lib/components/Header.svelte";
  import { Card, CardContent } from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Combobox } from "$lib/components/ui/combobox/index.js";
  import { Plus, Check, X, Edit2, Trash2, TrendingUp, TrendingDown } from "lucide-svelte";
  import type { FinInvestment } from "$lib/db/types";

  let isAdding = $state(false);
  let newName = $state("");
  let newTicker = $state("");
  let newQuantity = $state<number | "">("");
  let newAvgBuyPrice = $state<number | "">("");
  let newCurrentPrice = $state<number | "">("");
  let newType = $state("stock");

  let editingId = $state<string | null>(null);
  let editName = $state("");
  let editTicker = $state("");
  let editQuantity = $state<number>(0);
  let editAvgBuyPrice = $state<number>(0);
  let editCurrentPrice = $state<number>(0);
  let editType = $state("");

  const totalInvested = $derived.by(() => {
    return financeStore.investments.reduce((sum, inv) => sum + (inv.quantity * inv.avg_buy_price), 0);
  });

  const totalCurrentValue = $derived.by(() => {
    return financeStore.investments.reduce((sum, inv) => sum + (inv.quantity * inv.current_price), 0);
  });

  const totalPL = $derived(totalCurrentValue - totalInvested);
  const totalPLPercent = $derived(totalInvested === 0 ? 0 : (totalPL / totalInvested) * 100);

  async function handleAdd() {
    if (!newName || !newQuantity || !newAvgBuyPrice || !newCurrentPrice) return;
    
    await financeStore.investmentRepo.create({
      id: crypto.randomUUID(),
      name: newName,
      ticker: newTicker || null,
      quantity: Number(newQuantity),
      avg_buy_price: Number(newAvgBuyPrice),
      current_price: Number(newCurrentPrice),
      type: newType,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
    
    await financeStore.loadAll();
    isAdding = false;
    newName = "";
    newTicker = "";
    newQuantity = "";
    newAvgBuyPrice = "";
    newCurrentPrice = "";
  }

  function startEdit(inv: FinInvestment) {
    editingId = inv.id;
    editName = inv.name;
    editTicker = inv.ticker || "";
    editQuantity = inv.quantity;
    editAvgBuyPrice = inv.avg_buy_price;
    editCurrentPrice = inv.current_price;
    editType = inv.type;
  }

  function cancelEdit() {
    editingId = null;
  }

  async function saveEdit() {
    if (!editingId || !editName || editQuantity <= 0 || editAvgBuyPrice <= 0 || editCurrentPrice <= 0) return;
    
    await financeStore.investmentRepo.update(editingId, {
      name: editName,
      ticker: editTicker || null,
      quantity: editQuantity,
      avg_buy_price: editAvgBuyPrice,
      current_price: editCurrentPrice,
      type: editType,
      updated_at: new Date().toISOString()
    });
    
    await financeStore.loadAll();
    cancelEdit();
  }

  async function handleDelete(id: string) {
    if (confirm("Remove this investment?")) {
      await financeStore.investmentRepo.delete(id);
      await financeStore.loadAll();
    }
  }
</script>

<div class="flex flex-col h-dvh max-h-dvh bg-background">
  <Header title="Investments" showBack={true} backUrl="/finance" />

  <main class="flex-1 overflow-y-auto overscroll-contain p-4 space-y-6 pb-24">
    <div class="max-w-3xl mx-auto w-full space-y-6">
      
      <!-- Portfolio Summary -->
      <section class="grid grid-cols-2 gap-4">
        <Card class="bg-card/50 shadow-sm border-border/60">
          <CardContent class="p-4">
            <p class="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-1">Total Value</p>
            <p class="text-2xl font-bold tabular-nums">₹{totalCurrentValue.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card class="bg-card/50 shadow-sm border-border/60">
          <CardContent class="p-4">
            <p class="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-1">Total P/L</p>
            <div class="flex items-center gap-2">
              <p class="text-2xl font-bold tabular-nums {totalPL >= 0 ? 'text-green-600' : 'text-red-500'}">
                {totalPL >= 0 ? '+' : ''}₹{totalPL.toFixed(2)}
              </p>
              <div class="flex items-center text-xs font-medium px-2 py-0.5 rounded-full {totalPL >= 0 ? 'bg-green-500/10 text-green-700' : 'bg-red-500/10 text-red-700'}">
                {totalPL >= 0 ? '+' : ''}{totalPLPercent.toFixed(2)}%
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <div class="flex items-center justify-between mt-4">
        <h3 class="font-semibold text-lg">Holdings</h3>
        <Button onclick={() => isAdding = true} size="sm" variant="outline" class="gap-2">
          <Plus class="w-4 h-4" /> Add Asset
        </Button>
      </div>

      {#if isAdding}
        <Card class="border-primary/50 bg-primary/5 shadow-sm">
          <CardContent class="p-4 space-y-4">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div class="col-span-2 sm:col-span-2 space-y-1">
                <Label>Asset Name</Label>
                <Input bind:value={newName} placeholder="e.g. S&P 500 ETF" />
              </div>
              <div class="space-y-1">
                <Label>Ticker</Label>
                <Input bind:value={newTicker} placeholder="VOO" />
              </div>
              <div class="space-y-1">
                <Label>Type</Label>
                <Combobox 
                  bind:value={newType} 
                  options={[
                    { value: "stock", label: "Stock/ETF" },
                    { value: "crypto", label: "Crypto" },
                    { value: "mutual_fund", label: "Mutual Fund" },
                    { value: "real_estate", label: "Real Estate" },
                    {value: "ssa", label:"Sukanya Account"},
                    {value: "ppf", label:"Public PF"},
                    {value: "pf", label:"Provident Fund"},
                    {value: "rd", label:"Recurring Deposit"},
                    {value:"fd", label: "Fixed Deposit"},
                    { value: "other", label: "Other" }
                  ]} 
                  class="h-10 w-full"
                />
              </div>
              
              <div class="space-y-1">
                <Label>Quantity</Label>
                <Input type="number" bind:value={newQuantity} placeholder="10" />
              </div>
              <div class="space-y-1">
                <Label>Avg Buy Price</Label>
                <div class="relative">
                  <span class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
                  <Input type="number" bind:value={newAvgBuyPrice} placeholder="100.00" class="pl-8" />
                </div>
              </div>
              <div class="space-y-1 col-span-2 sm:col-span-2">
                <Label>Current Price</Label>
                <div class="relative">
                  <span class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
                  <Input type="number" bind:value={newCurrentPrice} placeholder="110.00" class="pl-8" />
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2 pt-2 border-t border-primary/20">
              <Button onclick={handleAdd} size="sm">Save Asset</Button>
              <Button onclick={() => isAdding = false} size="sm" variant="ghost">Cancel</Button>
            </div>
          </CardContent>
        </Card>
      {/if}

      <div class="grid gap-3">
        {#each financeStore.investments as inv (inv.id)}
          {@const invested = inv.quantity * inv.avg_buy_price}
          {@const currentValue = inv.quantity * inv.current_price}
          {@const pl = currentValue - invested}
          {@const plPct = invested === 0 ? 0 : (pl / invested) * 100}
          
          <Card class="bg-card/50 backdrop-blur-sm border-border/60 shadow-sm group">
            <CardContent class="p-4">
              {#if editingId === inv.id}
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                   <div class="col-span-2 space-y-1">
                     <Label>Name & Ticker</Label>
                     <div class="flex gap-2">
                       <Input bind:value={editName} class="flex-1" />
                       <Input bind:value={editTicker} class="w-20" placeholder="Ticker" />
                     </div>
                   </div>
                   <div class="col-span-2 space-y-1">
                     <Label>Type</Label>
                     <Combobox 
                        bind:value={editType} 
                        options={[
                          { value: "stock", label: "Stock/ETF" },
                          { value: "crypto", label: "Crypto" },
                          { value: "mutual_fund", label: "Mutual Fund" },
                          { value: "real_estate", label: "Real Estate" },
                          { value: "other", label: "Other" }
                        ]} 
                        class="h-10 w-full"
                     />
                   </div>
                   <div class="space-y-1">
                     <Label>Qty</Label>
                     <Input type="number" bind:value={editQuantity} />
                   </div>
                   <div class="space-y-1">
                     <Label>Buy Price</Label>
                     <Input type="number" bind:value={editAvgBuyPrice} />
                   </div>
                   <div class="space-y-1 col-span-2">
                     <Label>Current Price</Label>
                     <Input type="number" bind:value={editCurrentPrice} />
                   </div>
                </div>
                <div class="flex items-center justify-end gap-2 mt-4 pt-2 border-t">
                  <Button onclick={saveEdit} size="sm" variant="default" class="gap-1"><Check class="w-4 h-4"/> Save</Button>
                  <Button onclick={cancelEdit} size="sm" variant="ghost" class="gap-1"><X class="w-4 h-4"/> Cancel</Button>
                </div>
              {:else}
                <div class="flex justify-between items-start">
                  <div>
                    <h3 class="font-bold text-lg">{inv.name}</h3>
                    <p class="text-sm text-muted-foreground uppercase tracking-widest">{inv.ticker || inv.type}</p>
                  </div>
                  <div class="text-right">
                    <p class="font-bold text-lg tabular-nums">₹{currentValue.toFixed(2)}</p>
                    <div class="flex items-center justify-end gap-1 text-sm font-medium {pl >= 0 ? 'text-green-600' : 'text-red-500'}">
                      {#if pl >= 0}
                        <TrendingUp class="w-3.5 h-3.5" />
                      {:else}
                        <TrendingDown class="w-3.5 h-3.5" />
                      {/if}
                      {pl >= 0 ? '+' : ''}{plPct.toFixed(2)}%
                    </div>
                  </div>
                </div>
                
                <div class="mt-4 pt-3 border-t grid grid-cols-3 gap-2 text-sm">
                   <div>
                     <p class="text-muted-foreground text-xs uppercase">Qty</p>
                     <p class="font-medium">{inv.quantity}</p>
                   </div>
                   <div>
                     <p class="text-muted-foreground text-xs uppercase">Avg Buy</p>
                     <p class="font-medium">₹{inv.avg_buy_price.toFixed(2)}</p>
                   </div>
                   <div class="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button onclick={() => startEdit(inv)} size="icon" variant="ghost" class="h-8 w-8"><span><Edit2 class="w-4 h-4" /></span></Button>
                      <Button onclick={() => handleDelete(inv.id)} size="icon" variant="ghost" class="h-8 w-8 text-red-500"><span><Trash2 class="w-4 h-4" /></span></Button>
                   </div>
                </div>
              {/if}
            </CardContent>
          </Card>
        {:else}
           {#if !isAdding}
            <div class="p-12 flex flex-col items-center justify-center text-center border rounded-xl bg-muted/20 border-dashed">
              <TrendingUp class="w-12 h-12 text-muted-foreground/50 mb-3" />
              <p class="font-medium text-muted-foreground">No Investments</p>
              <p class="text-sm text-muted-foreground mt-1">Start tracking your portfolio by adding an asset.</p>
            </div>
           {/if}
        {/each}
      </div>
      
    </div>
  </main>
</div>
