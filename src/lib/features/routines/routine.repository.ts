import { BaseRepository } from '$lib/db/repositories/base.js';
import type { AppDatabase } from '$lib/db/index.js';
import type {
  RoutineAction,
  RoutineCompletion,
  RoutineInstance,
  RoutineTemplate
} from './models/routine.types.js';

export interface CreateTemplateInput {
  id?: string;
  name: string;
  description?: string | null;
  color?: string;
  icon?: string;
  is_default?: boolean;
  schedule_days?: number[] | null;
  active?: boolean;
}

export interface CreateActionInput {
  id?: string;
  template_id: string;
  time_start: string;
  time_end?: string | null;
  duration_minutes?: number | null;
  action_type?: string;
  title: string;
  description?: string | null;
  priority?: string;
  icon?: string | null;
  required?: boolean;
  sort_order?: number;
  target_qty?: number | null;
}

export interface CreateInstanceInput {
  id?: string;
  date: string;
  template_id: string;
  status?: string;
}

export interface CreateCompletionInput {
  id?: string;
  instance_id: string;
  action_id: string;
  skipped?: boolean;
  skip_reason?: string | null;
  notes?: string | null;
  actual_duration?: number | null;
  actual_qty?: number | null;
}

export class RoutineTemplateRepository extends BaseRepository<
  RoutineTemplate,
  CreateTemplateInput,
  Partial<CreateTemplateInput>
> {
  constructor(db: AppDatabase) {
    super(db.routine_templates as any);
  }

  async create(input: CreateTemplateInput): Promise<RoutineTemplate> {
    const id = input.id || this.generateId();
    const now = this.now();
    const isDefault = input.is_default ? 1 : 0;

    if (isDefault) {
      await this.clearDefault();
    }

    const template = {
      id,
      name: input.name,
      description: input.description ?? null,
      color: input.color ?? '#6366f1',
      icon: input.icon ?? 'calendar',
      is_default: isDefault,
      schedule_days: input.schedule_days ? JSON.stringify(input.schedule_days) : null,
      active: input.active !== false ? 1 : 0,
      created_at: now,
      updated_at: now
    } as RoutineTemplate & { active: number, is_default: number };

    await this.table.add(template);
    return template;
  }

  async update(id: string, input: Partial<CreateTemplateInput>): Promise<RoutineTemplate | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const now = this.now();
    if (input.is_default) {
      await this.clearDefault();
    }

    const updated = {
      ...existing,
      name: input.name ?? existing.name,
      description: input.description !== undefined ? input.description : existing.description,
      color: input.color ?? existing.color,
      icon: input.icon ?? existing.icon,
      is_default: input.is_default !== undefined ? (input.is_default ? 1 : 0) : (existing as any).is_default,
      schedule_days: input.schedule_days !== undefined
        ? (input.schedule_days ? JSON.stringify(input.schedule_days) : null)
        : existing.schedule_days,
      active: input.active !== undefined ? (input.active ? 1 : 0) : (existing as any).active,
      updated_at: now,
      id
    } as RoutineTemplate;

    await this.table.put(updated);
    return updated;
  }

  private async clearDefault() {
    const arr = await this.table.filter((t: any) => t.is_default === 1).toArray();
    for (const t of arr) {
      await this.table.put({ ...t, is_default: 0, updated_at: this.now() });
    }
  }

  async findDefault(): Promise<RoutineTemplate | null> {
    const arr = await this.table.filter((t: any) => t.is_default === 1 && t.active === 1).toArray();
    return arr[0] ?? null;
  }

  async findActive(): Promise<RoutineTemplate[]> {
    const arr = await this.table.filter((t: any) => t.active === 1).toArray();
    return arr.sort((a: any, b: any) => {
      if (a.is_default !== b.is_default) return b.is_default - a.is_default;
      return a.name.localeCompare(b.name);
    });
  }
}

export class RoutineActionRepository extends BaseRepository<
  RoutineAction,
  CreateActionInput,
  Partial<CreateActionInput>
> {
  constructor(db: AppDatabase) {
    super(db.routine_actions as any);
  }

  async create(input: CreateActionInput): Promise<RoutineAction> {
    const id = input.id || this.generateId();
    const now = this.now();

    const action = {
      id,
      template_id: input.template_id,
      time_start: input.time_start,
      time_end: input.time_end ?? null,
      duration_minutes: input.duration_minutes ?? null,
      action_type: input.action_type ?? 'custom',
      title: input.title,
      description: input.description ?? null,
      priority: input.priority ?? 'medium',
      icon: input.icon ?? null,
      required: input.required !== false ? 1 : 0,
      sort_order: input.sort_order ?? 0,
      target_qty: input.target_qty ?? null,
      created_at: now,
      updated_at: now
    } as RoutineAction;

    await this.table.add(action);
    return action;
  }

  async update(id: string, input: Partial<CreateActionInput>): Promise<RoutineAction | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updated = {
      ...existing,
      ...input,
      required: input.required !== undefined ? (input.required ? 1 : 0) : (existing as any).required,
      updated_at: this.now(),
      id
    } as RoutineAction;

    await this.table.put(updated);
    return updated;
  }

  async findByTemplate(templateId: string): Promise<RoutineAction[]> {
    const arr = await this.table.where('template_id').equals(templateId).toArray();
    return arr.sort((a, b) => {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return a.time_start.localeCompare(b.time_start);
    });
  }

  async deleteByTemplate(templateId: string): Promise<number> {
    const actions = await this.table.where('template_id').equals(templateId).primaryKeys();
    await this.table.bulkDelete(actions);
    return actions.length;
  }
}

export class RoutineInstanceRepository extends BaseRepository<
  RoutineInstance,
  CreateInstanceInput,
  Partial<CreateInstanceInput & { status?: string; started_at?: string; completed_at?: string; stats_json?: string }>
> {
  constructor(db: AppDatabase) {
    super(db.routine_instances as any);
  }

  async create(input: CreateInstanceInput): Promise<RoutineInstance> {
    const id = input.id || this.generateId();
    const now = this.now();
    const status = input.status ?? 'pending';

    const inst = {
      id,
      date: input.date,
      template_id: input.template_id,
      status,
      started_at: status === 'active' ? now : null,
      completed_at: null,
      stats_json: null,
      created_at: now,
      updated_at: now
    } as RoutineInstance;

    await this.table.add(inst);
    return inst;
  }

  async update(
    id: string,
    input: Partial<
      CreateInstanceInput & {
        status?: string;
        started_at?: string | null;
        completed_at?: string | null;
        stats_json?: string | null;
      }
    >
  ): Promise<RoutineInstance | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updated = {
      ...existing,
      ...input,
      updated_at: this.now(),
      id
    } as RoutineInstance;

    await this.table.put(updated);
    return updated;
  }

  async findByDate(date: string): Promise<RoutineInstance | null> {
    const arr = await this.table.where('date').equals(date).reverse().sortBy('created_at');
    return arr[0] ?? null;
  }

  async findRecent(limit = 14): Promise<RoutineInstance[]> {
    return this.table.orderBy('date').reverse().limit(limit).toArray();
  }
}

export class RoutineCompletionRepository extends BaseRepository<
  RoutineCompletion,
  CreateCompletionInput,
  Partial<CreateCompletionInput>
> {
  constructor(db: AppDatabase) {
    super(db.routine_completions as any);
  }

  async create(input: CreateCompletionInput): Promise<RoutineCompletion> {
    const id = input.id || this.generateId();
    const comp = {
      id,
      instance_id: input.instance_id,
      action_id: input.action_id,
      completed_at: this.now(),
      skipped: input.skipped ? 1 : 0,
      skip_reason: input.skip_reason ?? null,
      notes: input.notes ?? null,
      actual_duration: input.actual_duration ?? null,
      actual_qty: input.actual_qty ?? null
    } as RoutineCompletion & { skipped: number };

    await this.table.add(comp);
    return comp;
  }

  async update(id: string, input: Partial<CreateCompletionInput>): Promise<RoutineCompletion | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updated = {
      ...existing,
      ...input,
      skipped: input.skipped !== undefined ? (input.skipped ? 1 : 0) : (existing as any).skipped,
      id
    } as RoutineCompletion;

    await this.table.put(updated);
    return updated;
  }

  async findByInstance(instanceId: string): Promise<RoutineCompletion[]> {
    return this.table.where('instance_id').equals(instanceId).toArray();
  }

  async findByInstanceAndAction(
    instanceId: string,
    actionId: string
  ): Promise<RoutineCompletion | null> {
    const arr = await this.table.where('[instance_id+action_id]').equals([instanceId, actionId]).toArray();
    return arr[0] ?? null;
  }

  async deleteByInstanceAndAction(instanceId: string, actionId: string): Promise<boolean> {
    const arr = await this.table.where('[instance_id+action_id]').equals([instanceId, actionId]).primaryKeys();
    if (arr.length > 0) {
      await this.table.bulkDelete(arr);
      return true;
    }
    return false;
  }
}
