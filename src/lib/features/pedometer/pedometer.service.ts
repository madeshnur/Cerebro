import { registerPlugin, Capacitor } from '@capacitor/core';
import { pedometer } from './pedometer.store.svelte';

export interface PedometerPlugin {
  start(): Promise<void>;
  stop(): Promise<void>;
  getSteps(options: { date: string }): Promise<{ steps: number }>;
  getChunks(options: { date: string }): Promise<{ chunks: StepChunk[] }>;
  deleteChunk(options: { id: number }): Promise<void>;
  updateChunk(options: { id: number, steps: number }): Promise<void>;
  getStatus(): Promise<{ isRunning: boolean }>;
  setSettings(options: { userHeight?: number, sensitivityMultiplier?: number }): Promise<void>;
}

export interface StepChunk {
    id: number;
    startTime: number;
    endTime: number;
    steps: number;
}

const PedometerNative = registerPlugin<PedometerPlugin>('Pedometer');

const isWeb = Capacitor.getPlatform() === 'web';

export async function startPedometer() {
    if (isWeb) return;
    try {
        await PedometerNative.start();
        pedometer.setTracking(true);
        console.debug('Pedometer started');
    } catch (e) {
        console.error('Error starting pedometer', e);
    }
}

export async function stopPedometer() {
    if (isWeb) return;
    try {
        await PedometerNative.stop();
        pedometer.setTracking(false);
        console.debug('Pedometer stopped');
    } catch (e) {
        console.error('Error stopping pedometer', e);
    }
}

export async function syncPedometer() {
    if (isWeb) return;
    try {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const today = `${year}-${month}-${day}`;
        
        const res = await PedometerNative.getSteps({ date: today });
        pedometer.steps = res.steps;
        
        // Update history for today
        pedometer.history[today] = res.steps;
        pedometer.checkStreak();
        
        // Persist to DB
        await pedometer.updateHistory();
        
        // Also fetch chunks if needed
        const chunksRes = await PedometerNative.getChunks({ date: today });
        pedometer.chunks = chunksRes.chunks;
    } catch (e) {
        console.error('Error syncing pedometer', e);
    }
}

export async function syncHistory(days: number = 30) {
    if (isWeb) return;
    try {
        const today = new Date();
        const historyUpdates: { date: string; steps: number }[] = [];
        
        // Iterate backwards
        for (let i = 0; i < days; i++) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            const dateStr = `${year}-${month}-${day}`;

            // If we don't have data for this date, or if it's today (always refresh today), fetch it
            if (pedometer.history[dateStr] === undefined || i === 0) {
                 try {
                    const res = await PedometerNative.getSteps({ date: dateStr });
                    if (res.steps > 0 || i === 0) {
                        pedometer.history[dateStr] = res.steps;
                        historyUpdates.push({ date: dateStr, steps: res.steps });
                    }
                 } catch (err) {
                     // Ignore errors for individual days, maybe data doesn't exist
                     console.debug(`Could not fetch steps for ${dateStr}`, err);
                 }
            }
        }
        
        // Persist all history updates to database
        if (historyUpdates.length > 0) {
            await pedometer.saveHistoryBatch(historyUpdates);
        }
        
        pedometer.checkStreak();
    } catch (e) {
        console.error('Error syncing history', e);
    }
}

export async function deleteChunk(id: number) {
    if (isWeb) return;
    try {
        await PedometerNative.deleteChunk({ id });
        await syncPedometer();
    } catch (e) {
        console.error('Error deleting chunk', e);
    }
}

export async function updateChunk(id: number, steps: number) {
    if (isWeb) return;
    try {
        await PedometerNative.updateChunk({ id, steps });
        await syncPedometer();
    } catch (e) {
        console.error('Error updating chunk', e);
    }
}

export async function checkPedometerStatus() {
    if (isWeb) return;
    try {
        const res = await PedometerNative.getStatus();
        pedometer.setTracking(res.isRunning);
    } catch (e) {
        console.error('Error checking status', e);
    }
}

export async function setPedometerSettings(userHeight: number, sensitivityMultiplier: number) {
    if (isWeb) return;
    try {
        await PedometerNative.setSettings({ userHeight, sensitivityMultiplier });
    } catch (e) {
        console.error('Error setting pedometer settings', e);
    }
}
