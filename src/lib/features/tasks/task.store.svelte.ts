import { browser } from '$app/environment';
import { getDb } from '$lib/db/index';
import { TaskRepository, CategoryRepository, PriorityRepository, StatusRepository } from './task.repository.js';
import type { TMTaskWithRelations, TMCategory, TMPriority, TMStatus } from './task.repository.js';
import { liveQuery } from 'dexie';

export class TaskStore {
    tasks = $state<TMTaskWithRelations[]>([]);
    categories = $state<TMCategory[]>([]);
    priorities = $state<TMPriority[]>([]);
    statuses = $state<TMStatus[]>([]);
    
    // Derived state for the 4-level nested tree
    taskTree = $derived(this.buildTree(this.tasks));

    private initialized = false;
    private initPromise: Promise<void> | null = null;
    
    private subscriptions: Array<() => void> = [];

    taskRepo!: TaskRepository;
    categoryRepo!: CategoryRepository;
    priorityRepo!: PriorityRepository;
    statusRepo!: StatusRepository;

    async init(): Promise<void> {
        if (!browser) return;
        if (this.initPromise) return this.initPromise;
        if (this.initialized) return;
        
        this.initPromise = this._doInit();
        return this.initPromise;
    }

    private async _doInit(): Promise<void> {
        try {
            const db = getDb();
            this.taskRepo = new TaskRepository(db);
            this.categoryRepo = new CategoryRepository(db);
            this.priorityRepo = new PriorityRepository(db);
            this.statusRepo = new StatusRepository(db);
            
            // Reactive bindings using Dexie liveQuery
            this.subscriptions.push(
                liveQuery(() => this.taskRepo.getTasksWithRelations()).subscribe(rows => {
                    this.tasks = rows;
                }).unsubscribe
            );

            this.subscriptions.push(
                liveQuery(() => this.categoryRepo.findAll()).subscribe(rows => {
                    this.categories = rows;
                }).unsubscribe
            );

            this.subscriptions.push(
                liveQuery(() => this.priorityRepo.findAll()).subscribe(rows => {
                    this.priorities = rows;
                }).unsubscribe
            );

            this.subscriptions.push(
                liveQuery(() => this.statusRepo.findAll()).subscribe(rows => {
                    this.statuses = rows;
                }).unsubscribe
            );
            
            // Seed defaults if empty
            await this.seedDefaultsIfNeeded();
            this.initialized = true;
        } catch (e) {
            console.error('[TaskStore] init failed', e);
        }
    }

    private buildTree(flatTasks: any[]): any[] {
        const map = new Map();
        const roots: any[] = [];
        
        // Setup nodes
        for (const t of flatTasks) {
            map.set(t.id, { ...t, children: [] });
        }
        
        // Link children to parents
        for (const t of flatTasks) {
            const node = map.get(t.id);
            if (t.parent_id && map.has(t.parent_id)) {
                map.get(t.parent_id).children.push(node);
            } else {
                roots.push(node);
            }
        }
        
        return roots;
    }

    private async seedDefaultsIfNeeded() {
        // Seeding logic removed as requested
    }

    destroy() {
        this.subscriptions.forEach(unsub => unsub());
        this.subscriptions = [];
        this.initialized = false;
        this.initPromise = null;
    }
}

export const taskStore = new TaskStore();
