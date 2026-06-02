/**
 * Sync status rune store.
 * Provides reactive sync state for the UI (connection badge, indicators).
 */

export type SyncStatusType = 'offline' | 'connecting' | 'syncing' | 'synced' | 'error';

interface SyncState {
  status: SyncStatusType;
  lastSyncAt: Date | null;
  pendingUploads: number;
  error: string | null;
  bytesDownloaded: number;
}

function createSyncStatus() {
  let state = $state<SyncState>({
    status: 'offline',
    lastSyncAt: null,
    pendingUploads: 0,
    error: null,
    bytesDownloaded: 0,
  });

  return {
    // Getters
    get status() { return state.status; },
    get lastSyncAt() { return state.lastSyncAt; },
    get pendingUploads() { return state.pendingUploads; },
    get error() { return state.error; },
    get bytesDownloaded() { return state.bytesDownloaded; },
    get isOnline() { return state.status !== 'offline'; },
    get isSyncing() { return state.status === 'syncing' || state.status === 'connecting'; },

    // Update helpers (called by the PowerSync connector)
    setStatus(s: SyncStatusType) { state.status = s; },
    setError(err: string | null) { state.error = err; },
    setPendingUploads(n: number) { state.pendingUploads = n; },
    recordSync() {
      state.lastSyncAt = new Date();
      state.status = 'synced';
      state.error = null;
    },
    addBytes(n: number) { state.bytesDownloaded += n; },

    /** Human-readable status label */
    get label(): string {
      switch (state.status) {
        case 'offline': return 'Offline';
        case 'connecting': return 'Connecting…';
        case 'syncing': return 'Syncing…';
        case 'synced': return state.lastSyncAt
          ? `Synced ${formatRelative(state.lastSyncAt)}`
          : 'Synced';
        case 'error': return `Sync error`;
        default: return 'Unknown';
      }
    },
  };
}

function formatRelative(date: Date): string {
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return date.toLocaleDateString();
}

export const syncStatus = createSyncStatus();
