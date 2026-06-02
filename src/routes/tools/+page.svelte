<script lang="ts">
  import SyncIndicator from "$lib/sync/SyncIndicator.svelte";
  import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "$lib/components/ui/card";
  import { RefreshCw, TriangleAlert } from "lucide-svelte";
  import { forceSync, wipeAndResync } from "$lib/sync/connector";
  import Header from "$lib/components/Header.svelte";

  let isPushing = $state(false);
  let isWiping = $state(false);

  async function handleForceSync() {
    isPushing = true;
    await forceSync();
    isPushing = false;
  }

  async function handleWipe() {
    const confirmed = confirm("WARNING: This will delete ALL local data on this device and replace it with a fresh copy from Supabase. Are you absolutely sure?");
    if (confirmed) {
      isWiping = true;
      await wipeAndResync();
      isWiping = false;
    }
  }
</script>

<svelte:head>
  <title>Tools & Settings - Cerebro</title>
</svelte:head>

<Header title="System Tools" showBack={true} showHome={true} />

<div class="container mx-auto p-6 max-w-4xl space-y-6">

  <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
    <Card>
      <CardHeader>
        <CardTitle class="text-lg">Database Sync Engine</CardTitle>
        <CardDescription>Monitor your local offline-first connection to the cloud.</CardDescription>
      </CardHeader>
      <CardContent class="pt-2">
        <SyncIndicator />
      </CardContent>
      <CardFooter class="flex flex-col gap-2 items-start mt-4 bg-muted/30 p-4 border-t">
        <button 
          onclick={handleForceSync}
          disabled={isPushing || isWiping}
          class="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          <RefreshCw class="size-4 {isPushing ? 'animate-spin' : ''}" />
          Force Push Sync
        </button>
        
        <button 
          onclick={handleWipe}
          disabled={isPushing || isWiping}
          class="flex w-full items-center justify-center gap-2 rounded-md bg-destructive px-3 py-2 text-sm font-medium text-destructive-foreground shadow-sm transition-colors hover:bg-destructive/90 disabled:opacity-50"
        >
          <TriangleAlert class="size-4" />
          {isWiping ? 'Wiping...' : 'Wipe & Resync'}
        </button>
      </CardFooter>
    </Card>
  </div>
</div>
