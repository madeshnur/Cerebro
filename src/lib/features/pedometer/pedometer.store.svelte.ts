import { browser } from '$app/environment';
import { getLocalDateString } from '$lib/utils';
import { getDb } from '$lib/db/index';
import { liveQuery } from 'dexie';
import { PedometerHistoryRepository, PedometerChunkRepository } from './pedometer.repository';
import type { PedometerHistory } from './models/PedometerHistory';
import type { PedometerChunk } from './models/PedometerChunk';
import { locationsStore } from '../locations/locations.store.svelte';
import { stopPedometer, startPedometer } from './pedometer.service';

export class PedometerStore {
    steps = $state(0);
    isTracking = $state(false);
    activity = $state('idle'); 
    dailyGoal = $state(10000);
    goalReached = $state(false);
    chunks = $state<any[]>([]);
    history = $state<Record<string, number>>({});
    streak = $state(0);
    lastStepTime = 0;

    userHeight = $state(170); // cm
    sensitivity = $state(1.0);
    
    isPausedByGym = $state(false);
    wasTrackingBeforeGym = $state(false);
    
    private initialized = false;
    private initPromise: Promise<void> | null = null;

    private effectCleanup: (() => void) | null = null;
    private subscriptions: (() => void)[] = [];
    private updateTimeout: ReturnType<typeof setTimeout> | null = null;
    private readonly DEBOUNCE_MS = 5000;

    private historyRepo!: PedometerHistoryRepository;
    private chunkRepo!: PedometerChunkRepository;

    initEffects() {
        if (browser && !this.effectCleanup) {
            this.effectCleanup = $effect.root(() => {
                $effect(() => {
                    localStorage.setItem('cerebro_pedometer_settings', JSON.stringify({
                        dailyGoal: this.dailyGoal,
                        userHeight: this.userHeight,
                        sensitivity: this.sensitivity
                    }));
                });
                
                $effect(() => {
                    const currentLocation = locationsStore.currentLocation?.name;
                    const isAtGym = currentLocation === 'Gym' || currentLocation === 'gym';
                    
                    if (isAtGym && this.isTracking && !this.isPausedByGym) {
                        this.wasTrackingBeforeGym = true;
                        this.isPausedByGym = true;
                        stopPedometer().catch(e => console.error('Failed to pause at Gym', e));
                    } else if (!isAtGym && this.isPausedByGym && this.wasTrackingBeforeGym) {
                        this.isPausedByGym = false;
                        const wasTracking = this.wasTrackingBeforeGym;
                        this.wasTrackingBeforeGym = false;
                        
                        if (wasTracking) {
                            startPedometer().catch(e => console.error('Failed to resume after Gym', e));
                        }
                    }
                });
            });
        }
    }

    async init(): Promise<void> {
        if (!browser) return;
        if (this.initPromise) return this.initPromise;
        if (this.initialized) return;
        
        this.initPromise = this._doInit();
        return this.initPromise;
    }
    
    private async _doInit(): Promise<void> {
        try {
            const saved = localStorage.getItem('cerebro_pedometer_settings');
            if (saved) {
                const data = JSON.parse(saved);
                this.dailyGoal = data.dailyGoal || 10000;
                this.userHeight = data.userHeight || 170;
                this.sensitivity = data.sensitivity || 1.0;
            }

            const db = getDb();
            this.historyRepo = new PedometerHistoryRepository(db);
            this.chunkRepo = new PedometerChunkRepository(db);

            await this.loadData();

            this.subscriptions.push(
                liveQuery(() => this.historyRepo.findAll()).subscribe(rows => {
                    const historyMap: Record<string, number> = {};
                    for (const row of rows) historyMap[row.date] = row.steps;
                    this.history = historyMap;
                    this.checkStreak();
                    const today = getLocalDateString();
                    this.steps = this.history[today] || 0;
                }).unsubscribe
            );
            
            this.subscriptions.push(
                liveQuery(() => this.chunkRepo.findRecent(50)).subscribe(rows => {
                    this.chunks = rows.map(c => ({
                        id: c.id,
                        startTime: c.start_time,
                        endTime: c.end_time,
                        steps: c.steps,
                        activity: c.activity
                    }));
                }).unsubscribe
            );

            this.initialized = true;
        } catch (e) {
            console.error('init failed', e);
            throw e;
        }
    }
    
    async resumeFromGym(): Promise<void> {
        if (!this.isPausedByGym) return;
        try {
            await startPedometer();
            this.isPausedByGym = false;
            this.wasTrackingBeforeGym = false;
        } catch (e) {
            console.error('Failed to resume from Gym', e);
            throw e;
        }
    }

    destroy() {
        this.subscriptions.forEach(unsub => unsub());
        this.subscriptions = [];
        if (this.effectCleanup) {
            this.effectCleanup();
            this.effectCleanup = null;
        }
        this.initialized = false;
        this.initPromise = null;
    }

    async loadData(): Promise<void> {
        try {
            const histRows = await this.historyRepo.findAll();
            const historyMap: Record<string, number> = {};
            for (const row of histRows) historyMap[row.date] = row.steps;
            this.history = historyMap;
            
            const chunkRows = await this.chunkRepo.findRecent(50);
            this.chunks = chunkRows.map(c => ({
                id: c.id,
                startTime: c.start_time,
                endTime: c.end_time,
                steps: c.steps,
                activity: c.activity
            }));

            this.checkStreak();
            
            const today = getLocalDateString();
            this.steps = this.history[today] || 0;
        } catch (e) {
            console.error('Failed to load pedometer data', e);
        }
    }

    increment() {
        this.steps += 1;
        this.updateHistory();
    }

    async addChunk(chunk: any) {
        await this.chunkRepo.create({
            start_time: chunk.startTime,
            end_time: chunk.endTime,
            steps: chunk.steps,
            activity: chunk.activity
        });
        await this.loadData();
    }

    async updateHistory() {
        const today = getLocalDateString();
        const newTotal = this.steps; 
        
        if (!this.goalReached && newTotal >= this.dailyGoal) {
            this.goalReached = true;
        }

        if (this.updateTimeout) clearTimeout(this.updateTimeout);

        this.updateTimeout = setTimeout(async () => {
             await this.saveHistoryToDB(today, newTotal);
             this.updateTimeout = null;
        }, this.DEBOUNCE_MS);
    }

    private async saveHistoryToDB(date: string, steps: number) {
        try {
            const existing = await this.historyRepo.findByDate(date);
            if (existing) {
                await this.historyRepo.update(existing.id, { steps });
            } else {
                await this.historyRepo.create({ date, steps });
            }
        } catch (e) {
            console.error('Failed to save history', e);
        }
    }

    async saveHistoryBatch(entries: { date: string; steps: number }[]) {
        for (const entry of entries) {
            await this.saveHistoryToDB(entry.date, entry.steps);
        }
    }

    checkStreak() {
        const today = getLocalDateString();
        let currentStreak = 0;
        let date = new Date();
        
        for (let i = 0; i < 365; i++) {
            const d = new Date(date);
            d.setDate(d.getDate() - i);
            const dateStr = getLocalDateString(d);
            
            if ((this.history[dateStr] || 0) >= this.dailyGoal) {
                currentStreak++;
            } else if (dateStr !== today) {
                break;
            }
        }
        this.streak = currentStreak;
    }

    reset() {
        this.steps = 0;
        this.goalReached = false;
    }

    setActivity(act: string) {
        this.activity = act;
    }

    setTracking(tracking: boolean) {
        this.isTracking = tracking;
        if (!tracking && this.isPausedByGym) {
            this.isPausedByGym = false;
            this.wasTrackingBeforeGym = false;
        }
    }
}

export const pedometer = new PedometerStore();
