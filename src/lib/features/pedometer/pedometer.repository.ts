import { BaseRepository } from '$lib/db/repositories/base.js';
import type { AppDatabase } from '$lib/db/index.js';
import type { PedometerChunk } from './models/PedometerChunk.js';
import type { PedometerHistory } from './models/PedometerHistory.js';

export class PedometerHistoryRepository extends BaseRepository<PedometerHistory, Partial<PedometerHistory>> {
  constructor(db: AppDatabase) {
    super(db.pedometer_history as any);
  }

  async create(input: Partial<PedometerHistory>): Promise<PedometerHistory> {
    const id = input.id || this.generateId();
    const history = {
      id,
      date: input.date!,
      steps: input.steps || 0,
      created_at: this.now(),
      updated_at: this.now()
    } as PedometerHistory;

    await this.table.add(history);
    return history;
  }

  async update(id: string, input: Partial<PedometerHistory>): Promise<PedometerHistory | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updated = {
      ...existing,
      steps: input.steps ?? existing.steps,
      updated_at: this.now()
    };
    await this.table.put(updated);
    return updated;
  }

  async findByDate(date: string): Promise<PedometerHistory | null> {
    const arr = await this.table.where('date').equals(date).toArray();
    return arr[0] ?? null;
  }
}

export class PedometerChunkRepository extends BaseRepository<PedometerChunk, Partial<PedometerChunk>> {
  constructor(db: AppDatabase) {
    super(db.pedometer_chunks as any);
  }

  async create(input: Partial<PedometerChunk>): Promise<PedometerChunk> {
    const id = input.id || this.generateId();
    const chunk = {
      id,
      start_time: input.start_time!,
      end_time: input.end_time!,
      steps: input.steps || 0,
      activity: input.activity || 'unknown',
      created_at: this.now(),
      updated_at: this.now()
    } as PedometerChunk;
    
    await this.table.add(chunk);
    return chunk;
  }

  async update(id: string, input: Partial<PedometerChunk>): Promise<PedometerChunk | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updated = {
      ...existing,
      steps: input.steps ?? existing.steps,
      activity: input.activity ?? existing.activity,
      updated_at: this.now()
    };
    
    await this.table.put(updated);
    return updated;
  }

  async findRecent(limit = 50): Promise<PedometerChunk[]> {
    return this.table.orderBy('start_time').reverse().limit(limit).toArray();
  }
}
