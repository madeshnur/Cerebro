<script lang="ts">
  import { financeStore } from "$lib/features/finance/finance.store.svelte";
  import { parseStatement, extractTextFromPDF, type ParsedTransaction } from "$lib/features/finance/statement-parser";
  import Header from "$lib/components/Header.svelte";
  import { Card, CardContent } from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";  
  import { Label } from "$lib/components/ui/label";
  import { AlertTriangle,  FileText,   Save } from "lucide-svelte";
  import { Combobox } from "$lib/components/ui/combobox/index.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";

  let step = $state<1 | 2>(1);
  let selectedAccountId = $state("");
  let selectedTemplateId = $state("phonepe-default");
  let fileInput = $state<HTMLInputElement | null>(null);
  let isParsing = $state(false);
  let errorMsg = $state("");

  let parsedTxs = $state<ParsedTransaction[]>([]);
  let debugText = $state("");

  // Derived: ready for import
  const validTxs = $derived(parsedTxs.filter(t => !t.isDuplicate));

  async function handleFileSelect(e: Event) {
    const target = e.target as HTMLInputElement;
    if (!target.files || target.files.length === 0) return;
    if (!selectedTemplateId) {
      errorMsg = "Please select a Template first.";
      return;
    }

    const file = target.files[0];
    const template = financeStore.templates.find(t => t.id === selectedTemplateId);
    if (!template) {
      errorMsg = "Template not found.";
      return;
    }

    isParsing = true;
    errorMsg = "";

    try {
      const fullText = await extractTextFromPDF(file);

      // The old global auto-detect is no longer strictly needed if we map per transaction,
      // but we can still try to set it as a fallback if the user chose "Auto-detect".
      if (!selectedAccountId) {
        // Try to find ANY matching account in the whole text as a default fallback
        let matchedAccount = financeStore.accounts.find(a => a.account_number && fullText.includes(a.account_number));
        if (matchedAccount) {
          selectedAccountId = matchedAccount.id;
        }
      }

      const txs = await parseStatement(file, template.regex_pattern);
      
      // Auto-categorize, check duplicates, and map accounts
      for (const tx of txs) {
        const dateISO = new Date(tx.date).toISOString();
        tx.isDuplicate = financeStore.findDuplicate(dateISO, tx.amount, tx.type);
        
        const prediction = financeStore.predictCategoryAndTags(tx.description, tx.type);
        if (prediction.categoryId) tx.predictedCategoryId = prediction.categoryId;

        // Auto-map Account per transaction
        if (tx.accountId) {
           const mask = tx.accountId;
           // XXXXXX9473 -> ^.*9473$, 652902XXXXXXXX91 -> ^652902.*91$
           const pattern = '^' + mask.toUpperCase().replace(/[X*]+/g, '.*') + '$';
           try {
             const regex = new RegExp(pattern);
             const maskDigits = mask.replace(/[^0-9]/g, '');
             const matchedAcc = financeStore.accounts.find(a => {
                if (!a.account_number) return false;
                const cleanStored = a.account_number.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
                return regex.test(cleanStored) || cleanStored.endsWith(maskDigits);
             });
             if (matchedAcc) tx.targetAccountId = matchedAcc.id;
           } catch(e) {}
        }
        // Fallback to global selected if not mapped
        if (!tx.targetAccountId && selectedAccountId) {
          tx.targetAccountId = selectedAccountId;
        }
      }

      parsedTxs = txs;
      debugText = txs.length === 0 ? fullText : "";
      step = 2;
    } catch (err: any) {
      errorMsg = err.message || "Failed to parse PDF.";
      debugText = "";
    } finally {
      isParsing = false;
      if (fileInput) fileInput.value = "";
    }
  }

  function toggleDuplicate(id: string) {
    const idx = parsedTxs.findIndex(t => t.id === id);
    if (idx !== -1) {
      parsedTxs[idx].isDuplicate = !parsedTxs[idx].isDuplicate;
    }
  }

  function updateCategory(id: string, categoryId: string) {
    const idx = parsedTxs.findIndex(t => t.id === id);
    if (idx !== -1) {
      parsedTxs[idx].predictedCategoryId = categoryId;
    }
  }

  async function handleImport() {
    // Only import valid ones that have a target account mapped
    const readyTxs = validTxs.filter(t => t.targetAccountId);
    if (readyTxs.length === 0) {
       errorMsg = "No transactions ready. Please ensure Target Accounts are selected.";
       return;
    }
    
    for (const tx of readyTxs) {
      let finalDate = new Date().toISOString();
      try {
        finalDate = new Date(tx.date).toISOString();
      } catch (e) { /* ignore */ }

      await financeStore.addTransaction({
        account_id: tx.targetAccountId!,
        category_id: tx.predictedCategoryId || "",
        amount: tx.amount,
        type: tx.type,
        date: finalDate,
        notes: tx.description + (tx.referenceNo ? ` [Ref: ${tx.referenceNo}]` : ""),
        tags: []
      });
    }
    
    await goto(resolve('/finance/transactions'));
  }

</script>

<div class="flex flex-col h-dvh max-h-dvh bg-background">
  <Header title="Import Statement" showBack={true} backUrl="/finance" />

  <main class="flex-1 overflow-y-auto overscroll-contain p-4 space-y-6">
    <div class="max-w-4xl mx-auto w-full space-y-6">
      
      <!-- Stepper -->
      <div class="flex items-center justify-center gap-4 py-4">
        <div class="flex items-center gap-2 {step >= 1 ? 'text-primary' : 'text-muted-foreground'}">
          <div class="w-8 h-8 rounded-full flex items-center justify-center {step >= 1 ? 'bg-primary text-primary-foreground' : 'bg-muted'} font-bold">1</div>
          <span class="font-medium">Setup</span>
        </div>
        <div class="w-12 h-0.5 bg-muted">
          <div class="h-full bg-primary transition-all {step === 2 ? 'w-full' : 'w-0'}"></div>
        </div>
        <div class="flex items-center gap-2 {step >= 2 ? 'text-primary' : 'text-muted-foreground'}">
          <div class="w-8 h-8 rounded-full flex items-center justify-center {step >= 2 ? 'bg-primary text-primary-foreground' : 'bg-muted'} font-bold">2</div>
          <span class="font-medium">Review</span>
        </div>
      </div>

      {#if step === 1}
        <Card class="bg-card/50 shadow-sm border-border/60">
          <CardContent class="p-6 space-y-6">
            {#if errorMsg}
              <div class="p-3 bg-red-500/10 border border-red-500/20 text-red-600 rounded-md text-sm flex items-start gap-2">
                <AlertTriangle class="w-4 h-4 mt-0.5" />
                <p>{errorMsg}</p>
              </div>
            {/if}

            <div class="space-y-4">
              <div class="space-y-1.5">
                <Label>1. Target Account</Label>
                <Combobox 
                  bind:value={selectedAccountId} 
                  options={[
                    { value: "", label: "Auto-detect from statement" },
                    ...financeStore.accounts.map(a => ({ value: a.id, label: `${a.name} (₹${a.balance.toFixed(2)})` }))
                  ]}
                  class="h-10 w-full"
                />
                <p class="text-xs text-muted-foreground">Imported transactions will update this account's balance.</p>
              </div>

              <div class="space-y-1.5">
                <Label>2. Statement Format</Label>
                <Combobox 
                  bind:value={selectedTemplateId} 
                  options={financeStore.templates.map(t => ({ value: t.id, label: t.name }))}
                  class="h-10 w-full"
                />
                <div class="flex justify-between items-center mt-1">
                  <p class="text-xs text-muted-foreground">Select how the PDF should be parsed.</p>
                  <Button href="/finance/settings?tab=templates" variant="link" class="h-auto p-0 text-xs">Manage Templates</Button>
                </div>
              </div>

              <div class="pt-4 border-t">
                <Label class="mb-2 block">3. Upload Statement (PDF)</Label>
                <div class="border-2 border-dashed border-primary/20 rounded-lg p-10 flex flex-col items-center justify-center text-center hover:bg-primary/5 transition-colors relative cursor-pointer group">
                  <input 
                    type="file" 
                    accept="application/pdf"
                    class="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    bind:this={fileInput}
                    onchange={handleFileSelect}
                    disabled={isParsing}
                  />
                  <FileText class="w-12 h-12 text-primary/50 group-hover:text-primary transition-colors mb-3" />
                  <p class="font-medium text-foreground">{isParsing ? 'Parsing Statement...' : 'Click or drag PDF here'}</p>
                  <p class="text-xs text-muted-foreground mt-1">Files are processed locally in your browser.</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      {:else}
        
        <div class="flex items-center justify-between">
          <div>
            <h2 class="font-bold text-lg">Review Transactions</h2>
            <p class="text-sm text-muted-foreground">Found {parsedTxs.length} transactions. {validTxs.length} ready to import.</p>
          </div>
          <div class="flex gap-2">
            <Button variant="outline" size="sm" onclick={() => step = 1}>Back</Button>
            <Button size="sm" onclick={handleImport} class="gap-2" disabled={validTxs.length === 0}>
              <Save class="w-4 h-4" /> Import {validTxs.length} 
            </Button>
          </div>
        </div>

        {#if parsedTxs.length === 0}
          <div class="bg-red-50 text-red-800 p-4 rounded-md border border-red-200">
            <h3 class="font-bold mb-2">No transactions could be parsed!</h3>
            <p class="text-sm mb-4">The statement format might have changed or does not match the selected template. Here is the raw text we extracted from the PDF (first 1000 characters) for debugging:</p>
            <pre class="bg-white p-3 rounded text-xs overflow-auto max-h-[300px] whitespace-pre-wrap">{debugText.substring(0, 1000)}</pre>
          </div>
        {:else}
          <div class="bg-card rounded-xl border shadow-sm overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="text-xs text-muted-foreground uppercase bg-muted/50 border-b">
                <tr>
                  <th class="px-4 py-3">Import</th>
                  <th class="px-4 py-3">Date</th>
                  <th class="px-4 py-3">Details</th>
                  <th class="px-4 py-3">Account</th>
                  <th class="px-4 py-3">Category</th>
                  <th class="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                {#each parsedTxs as tx (tx.id)}
                  <tr class="hover:bg-muted/30 transition-colors {tx.isDuplicate ? 'opacity-60 bg-red-500/5' : ''}">
                    <td class="px-4 py-3">
                      <input 
                        type="checkbox" 
                        class="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
                        checked={!tx.isDuplicate}
                        onchange={() => toggleDuplicate(tx.id)}
                      />
                    </td>
                    <td class="px-4 py-3 whitespace-nowrap">{tx.date}</td>
                    <td class="px-4 py-3 max-w-[200px] truncate" title={tx.description}>
                      <div class="font-medium">{tx.description}</div>
                      {#if tx.referenceNo}
                        <div class="text-xs text-muted-foreground">Ref: {tx.referenceNo}</div>
                      {/if}
                      {#if tx.isDuplicate}
                        <span class="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-red-600 bg-red-100 px-1.5 py-0.5 rounded-full">
                          <AlertTriangle class="w-3 h-3" /> Possible Duplicate
                        </span>
                      {/if}
                    </td>
                    <td class="px-4 py-3">
                      <Combobox 
                        value={tx.targetAccountId || ""}
                        onValueChange={(val) => {
                          const idx = parsedTxs.findIndex(t => t.id === tx.id);
                          if (idx !== -1) parsedTxs[idx].targetAccountId = val;
                        }}
                        placeholder="Select Acc"
                        options={financeStore.accounts.map(a => ({ value: a.id, label: a.name }))}
                        class="h-8 w-full max-w-[120px] {!tx.targetAccountId ? 'border-red-500' : ''}"
                      />
                      {#if tx.accountId}
                         <div class="text-[9px] text-muted-foreground mt-0.5 truncate max-w-[120px]">Matches: {tx.accountId}</div>
                      {/if}
                    </td>
                    <td class="px-4 py-3">
                      <Combobox 
                        value={tx.predictedCategoryId || ""}
                        onValueChange={(val) => updateCategory(tx.id, val)}
                        placeholder="Uncategorized"
                        options={financeStore.categories.map(c => ({ 
                          value: c.id, 
                          label: tx.predictedCategoryId === c.id ? `✨ ${c.name}` : c.name 
                        }))}
                        class="h-8 w-full max-w-[150px]"
                      />
                    </td>
                    <td class="px-4 py-3 text-right font-bold tabular-nums {tx.type === 'expense' ? 'text-foreground' : 'text-green-600'}">
                      {tx.type === 'expense' ? '-' : '+'}₹{tx.amount.toFixed(2)}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </div>
        {/if}

      {/if}
      
    </div>
  </main>
</div>
