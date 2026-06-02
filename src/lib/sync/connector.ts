/**
 * Dexie-to-Supabase Sync Connector (Single JSON Bridge, Offline-First)
 *
 * This sync bridge operates by:
 * 1. Initial Sync: Pulling all existing records from the `sync_bridge` table on boot.
 * 2. PUSH: Local mutations push to a local `sync_queue` table. A background daemon drains it.
 * 3. PULL: Subscribing to Supabase Realtime on `sync_bridge` to pull remote changes into Dexie.
 */

import { getSupabaseClient } from '$lib/supabase/client.js';
import { syncStatus } from './status.svelte.js';
import type { AppDatabase } from '$lib/db/index.js';
import Dexie from 'dexie';

let isDraining = false;
let _db: AppDatabase | null = null;
let _supabase: any | null = null;

export async function forceSync() {
  if (!_db || !_supabase) return;
  await drainSyncQueue(_db, _supabase);
}

export async function wipeAndResync() {
  if (!_db || !_supabase) return;
  
  syncStatus.setStatus('syncing');
  try {
    // 1. Clear all local application data tables
    await Dexie.ignoreTransaction(async () => {
      for (const table of _db!.tables) {
        if (table.name === 'system_schema') continue;
        await table.clear();
      }
    });

    // 2. Fetch fresh copy from Supabase
    const { data: remoteData, error } = await _supabase
      .from('sync_bridge')
      .select('table_name, record_id, payload');

    if (error) throw error;

    if (remoteData && remoteData.length > 0) {
      const byTable = remoteData.reduce((acc: any, row: any) => {
        if (!acc[row.table_name]) acc[row.table_name] = [];
        acc[row.table_name].push(row.payload);
        return acc;
      }, {} as Record<string, any[]>);

      await Dexie.ignoreTransaction(async () => {
        for (const [tableName, records] of Object.entries(byTable)) {
          if (_db!.tables.some(t => t.name === tableName)) {
            await _db!.table(tableName).bulkPut(records as any[]);
          }
        }
      });
    }
    syncStatus.setStatus('synced');
  } catch (err) {
    console.error('[Sync] Wipe & Resync failed:', err);
    syncStatus.setError(String(err));
    syncStatus.setStatus('error');
  }
}

async function drainSyncQueue(db: AppDatabase, supabase: any) {
  if (isDraining) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    syncStatus.setStatus('error');
    syncStatus.setError('Offline. Changes saved locally.');
    return;
  }

  isDraining = true;
  
  try {
    const queue = await db.sync_queue.orderBy('id').toArray();
    if (queue.length === 0) return;

    syncStatus.setStatus('syncing');
    syncStatus.setPendingUploads(queue.length);

    const upserts: any[] = [];
    const deletes: any[] = [];

    // Deduplicate: Keep only the latest action per record_id+table_name
    const latestActions = new Map<string, any>();
    for (const item of queue) {
      latestActions.set(`${item.table_name}:${item.record_id}`, item);
    }

    for (const item of latestActions.values()) {
      if (item.action === 'UPSERT') {
        upserts.push({
          table_name: item.table_name,
          record_id: item.record_id,
          payload: item.payload,
          updated_at: new Date(item.created_at).toISOString()
        });
      } else if (item.action === 'DELETE') {
        deletes.push({
          table_name: item.table_name,
          record_id: item.record_id
        });
      }
    }

    // 1. Execute Upserts
    if (upserts.length > 0) {
      const { error } = await supabase.from('sync_bridge').upsert(upserts, { onConflict: 'table_name,record_id' });
      if (error) throw error;
    }

    // 2. Execute Deletes
    if (deletes.length > 0) {
      for (const del of deletes) {
        await supabase.from('sync_bridge')
          .delete()
          .match({ table_name: del.table_name, record_id: del.record_id });
      }
    }

    // 3. Clear processed items from queue
    const processedIds = queue.map(q => q.id);
    await db.sync_queue.bulkDelete(processedIds);

    syncStatus.recordSync();
    syncStatus.setStatus('synced');
  } catch (err) {
    console.error('[Sync] Queue drain failed:', err);
    syncStatus.setStatus('error');
    syncStatus.setError('Network error. Will retry later.');
  } finally {
    isDraining = false;
    syncStatus.setPendingUploads(0);
  }
}

export async function initSync(db: AppDatabase) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    console.warn('[Sync] Supabase client not initialized.');
    return;
  }
  
  _db = db;
  _supabase = supabase;

  // 1. INITIAL SYNC: Download historical data from Supabase
  syncStatus.setStatus('syncing');
  try {
    const { data: remoteData, error } = await supabase
      .from('sync_bridge')
      .select('table_name, record_id, payload');

    if (error) throw error;

    if (remoteData && remoteData.length > 0) {
      // Group by table
      const byTable = remoteData.reduce((acc: any, row: any) => {
        if (!acc[row.table_name]) acc[row.table_name] = [];
        acc[row.table_name].push(row.payload);
        return acc;
      }, {} as Record<string, any[]>);

      // Bulk upsert into Dexie without triggering observable push events
      await Dexie.ignoreTransaction(async () => {
        for (const [tableName, records] of Object.entries(byTable)) {
          if (db.tables.some(t => t.name === tableName)) {
            await db.table(tableName).bulkPut(records as any[]);
          }
        }
      });
    }
  } catch (err) {
    console.error('[Sync] Initial sync failed:', err);
    syncStatus.setError(String(err));
  } finally {
    syncStatus.setStatus('synced');
    
    // Attempt initial drain of anything queued while offline
    drainSyncQueue(db, supabase).catch(console.warn);
  }

  // 2. PUSH: Listen to local Dexie changes and push to sync_queue
  db.on('changes', async (changes) => {
    const queueItems: any[] = [];
    
    for (const change of changes) {
      if (change.table === 'sync_queue') continue; // Don't queue the queue!
      
      queueItems.push({
        table_name: change.table,
        record_id: String(change.key),
        payload: change.type === 3 ? null : change.obj,
        action: change.type === 3 ? 'DELETE' : 'UPSERT',
        created_at: Date.now()
      });
    }

    if (queueItems.length > 0) {
      // Save to local queue offline-first
      await Dexie.ignoreTransaction(async () => {
        await db.sync_queue.bulkAdd(queueItems);
      });
      // Trigger background drain attempt
      drainSyncQueue(db, supabase).catch(console.warn);
    }
  });

  // 3. PULL: Subscribe to Supabase remote changes
  try {
    const channelName = 'public:sync_bridge';
    const existing = supabase.getChannels().find((c: any) => c.name === channelName || c.topic === `realtime:${channelName}`);
    if (existing) {
      await supabase.removeChannel(existing);
    }
  } catch (e) {
    console.warn('[Sync] Error clearing existing realtime channel:', e);
  }

  supabase.channel(`public:sync_bridge`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sync_bridge' }, async (payload) => {
      try {
        // Disable observable events for incoming sync so we don't create an infinite loop
        Dexie.ignoreTransaction(async () => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new as any;
            if (db.tables.some(t => t.name === row.table_name)) {
              await db.table(row.table_name).put(row.payload);
            }
          } else if (payload.eventType === 'DELETE') {
            const row = payload.old as any;
            if (db.tables.some(t => t.name === row.table_name)) {
              await db.table(row.table_name).delete(row.record_id);
            }
          }
        });
      } catch (err) {
        console.error(`[Sync] Failed to apply remote change`, err);
      }
    })
    .subscribe();

  // 4. NETWORK RECOVERY LISTENER
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      syncStatus.setStatus('synced');
      drainSyncQueue(db, supabase).catch(console.warn);
    });
    window.addEventListener('offline', () => {
      syncStatus.setStatus('error');
      syncStatus.setError('Offline. Changes saved locally.');
    });
  }
}
