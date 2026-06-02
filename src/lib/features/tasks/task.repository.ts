import { BaseRepository } from '$lib/db/repositories/base.js';
import type { AppDatabase } from '$lib/db/index.js';

export interface TMTask {
  id: string;
  title: string;
  parent_id: string | null;
  category_id: string | null;
  priority_id: string | null;
  status_id: string | null;
  notes_data: string | null;
  created_at: string;
  updated_at: string;
}

export interface TMCategory {
  id: string;
  name: string;
  color: string | null;
  icon: string | null;
  created_at: string;
  updated_at: string;
}

export interface TMPriority {
  id: string;
  name: string;
  level: number;
  color: string | null;
  created_at: string;
  updated_at: string;
}

export interface TMStatus {
  id: string;
  name: string;
  type: string; // 'todo', 'in_progress', 'done'
  color: string | null;
  created_at: string;
  updated_at: string;
}

/** Extended task type returned by getTasksWithRelations() with joined fields. */
export interface TMTaskWithRelations extends TMTask {
  category_name: string | null;
  category_color: string | null;
  category_icon: string | null;
  priority_name: string | null;
  priority_level: number | null;
  priority_color: string | null;
  status_name: string | null;
  status_type: string | null;
  status_color: string | null;
}

export class TaskRepository extends BaseRepository<TMTask, Partial<TMTask>> {
  constructor(private appDb: AppDatabase) {
    super(appDb.tm_tasks);
  }

  async create(input: Partial<TMTask>): Promise<TMTask> {
    const id = input.id || this.generateId();
    const created_at = this.now();
    
    const task: TMTask = {
      id,
      title: input.title || 'Untitled',
      parent_id: input.parent_id || null,
      category_id: input.category_id || null,
      priority_id: input.priority_id || null,
      status_id: input.status_id || null,
      notes_data: input.notes_data || null,
      created_at,
      updated_at: created_at,
    };

    await this.table.add(task);
    return task;
  }

  async update(id: string, input: Partial<TMTask>): Promise<TMTask | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updated = {
      ...existing,
      ...input,
      updated_at: this.now(),
      id // ensure id isn't overwritten
    };

    await this.table.put(updated);
    return updated;
  }

  async getTasksWithRelations(): Promise<TMTaskWithRelations[]> {
    // Fetch everything locally. Very fast in Dexie.
    const tasks = await this.table.orderBy('created_at').reverse().toArray();
    const categories = await this.appDb.tm_categories.toArray();
    const priorities = await this.appDb.tm_priorities.toArray();
    const statuses = await this.appDb.tm_statuses.toArray();

    // Create lookup maps
    const catMap = new Map(categories.map(c => [c.id, c]));
    const prioMap = new Map(priorities.map(p => [p.id, p]));
    const statusMap = new Map(statuses.map(s => [s.id, s]));

    return tasks.map(t => {
      const c = t.category_id ? catMap.get(t.category_id) : null;
      const p = t.priority_id ? prioMap.get(t.priority_id) : null;
      const s = t.status_id ? statusMap.get(t.status_id) : null;

      return {
        ...t,
        category_name: c?.name || null,
        category_color: c?.color || null,
        category_icon: c?.icon || null,
        priority_name: p?.name || null,
        priority_level: p?.level || null,
        priority_color: p?.color || null,
        status_name: s?.name || null,
        status_type: s?.type || null,
        status_color: s?.color || null,
      };
    });
  }
}

export class CategoryRepository extends BaseRepository<TMCategory, Partial<TMCategory>> {
  constructor(db: AppDatabase) { super(db.tm_categories); }
  
  async create(input: Partial<TMCategory>): Promise<TMCategory> {
    const id = input.id || this.generateId();
    const cat: TMCategory = {
      id,
      name: input.name || '',
      color: input.color || null,
      icon: input.icon || null,
      created_at: this.now(),
      updated_at: this.now(),
    };
    await this.table.add(cat);
    return cat;
  }

  async update(id: string, input: Partial<TMCategory>): Promise<TMCategory | null> {
    const existing = await this.findById(id);
    if (!existing) return null;
    const updated = { ...existing, ...input, updated_at: this.now(), id };
    await this.table.put(updated);
    return updated;
  }
}

export class PriorityRepository extends BaseRepository<TMPriority, Partial<TMPriority>> {
  constructor(db: AppDatabase) { super(db.tm_priorities); }
  
  async create(input: Partial<TMPriority>): Promise<TMPriority> {
    const id = input.id || this.generateId();
    const prio: TMPriority = {
      id,
      name: input.name || '',
      level: input.level || 0,
      color: input.color || null,
      created_at: this.now(),
      updated_at: this.now()
    };
    await this.table.add(prio);
    return prio;
  }

  async update(id: string, input: Partial<TMPriority>): Promise<TMPriority | null> {
    const existing = await this.findById(id);
    if (!existing) return null;
    const updated = { ...existing, ...input, updated_at: this.now(), id };
    await this.table.put(updated);
    return updated;
  }
}

export class StatusRepository extends BaseRepository<TMStatus, Partial<TMStatus>> {
  constructor(db: AppDatabase) { super(db.tm_statuses); }
  
  async create(input: Partial<TMStatus>): Promise<TMStatus> {
    const id = input.id || this.generateId();
    const stat: TMStatus = {
      id,
      name: input.name || '',
      type: input.type || 'todo',
      color: input.color || null,
      created_at: this.now(),
      updated_at: this.now()
    };
    await this.table.add(stat);
    return stat;
  }

  async update(id: string, input: Partial<TMStatus>): Promise<TMStatus | null> {
    const existing = await this.findById(id);
    if (!existing) return null;
    const updated = { ...existing, ...input, updated_at: this.now(), id };
    await this.table.put(updated);
    return updated;
  }
}
