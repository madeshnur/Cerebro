<script lang="ts">
  import { syncStatus } from "./status.svelte";
  import { Cloud, CloudOff, RefreshCw, AlertCircle } from "lucide-svelte";
  import { Badge } from "$lib/components/ui/badge";

  // Using simple reactive classes based on sync status
  let statusColor = $derived(
    syncStatus.status === 'synced' ? 'bg-green-500/10 text-green-600 border-green-200' :
    syncStatus.status === 'syncing' ? 'bg-blue-500/10 text-blue-600 border-blue-200' :
    syncStatus.status === 'error' ? 'bg-red-500/10 text-red-600 border-red-200' :
    'bg-gray-500/10 text-gray-600 border-gray-200'
  );
</script>

<div class="inline-flex flex-col items-start gap-2">
  <Badge variant="outline" class="flex items-center gap-1.5 {statusColor} shadow-sm backdrop-blur-sm">
    {#if syncStatus.status === 'synced'}
      <Cloud class="size-3.5" />
      <span class="text-xs font-medium">Synced</span>
    {:else if syncStatus.status === 'syncing'}
      <RefreshCw class="size-3.5 animate-spin" />
      <span class="text-xs font-medium">
        Syncing {#if syncStatus.pendingUploads > 0}({syncStatus.pendingUploads}){/if}
      </span>
    {:else if syncStatus.status === 'error'}
      <AlertCircle class="size-3.5" />
      <span class="text-xs font-medium">Sync Error</span>
    {:else}
      <CloudOff class="size-3.5" />
      <span class="text-xs font-medium">Offline</span>
    {/if}
  </Badge>
  
  {#if syncStatus.error}
    <div class="text-[10px] text-destructive bg-destructive/10 px-2 py-1 rounded max-w-[200px] truncate shadow-sm backdrop-blur-sm">
      {syncStatus.error}
    </div>
  {/if}
</div>
