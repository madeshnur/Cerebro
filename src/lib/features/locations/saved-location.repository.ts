import { BaseRepository } from '$lib/db/repositories/base.js';
import type { AppDatabase } from '$lib/db/index.js';
import type { SavedLocation } from '../../db/types.js';

export interface CreateSavedLocationInput {
  id?: string;
  user_id: string; // Added user_id
  name: string;
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  address?: string | null;
  is_current?: boolean;
}

export class SavedLocationRepository extends BaseRepository<
  SavedLocation,
  CreateSavedLocationInput,
  Partial<CreateSavedLocationInput>
> {
  constructor(db: AppDatabase) {
    super(db.saved_locations);
  }

  async create(input: CreateSavedLocationInput): Promise<SavedLocation> {
    const id = input.id || this.generateId();
    const now = this.now();
    const isCurrent = input.is_current ? 1 : 0;

    if (isCurrent) {
      await this.clearCurrent();
    }

    const loc = {
      id,
      user_id: input.user_id,
      name: input.name,
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy: input.accuracy ?? null,
      address: input.address ?? null,
      is_current: isCurrent,
      created_at: now,
      updated_at: now
    } as SavedLocation & { is_current: number, accuracy: number | null };

    await this.table.add(loc);
    return loc;
  }

  async update(id: string, input: Partial<CreateSavedLocationInput>): Promise<SavedLocation | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const now = this.now();
    if (input.is_current) {
      await this.clearCurrent();
    }

    const updated = {
      ...existing,
      name: input.name ?? existing.name,
      latitude: input.latitude ?? existing.latitude,
      longitude: input.longitude ?? existing.longitude,
      accuracy: input.accuracy !== undefined ? input.accuracy : (existing as any).accuracy,
      address: input.address !== undefined ? input.address : existing.address,
      is_current: input.is_current !== undefined ? (input.is_current ? 1 : 0) : (existing as any).is_current,
      updated_at: now,
      id
    } as SavedLocation;

    await this.table.put(updated);
    return updated;
  }

  private async clearCurrent() {
    // Find any currently set 'is_current = 1' and set to 0
    // Dexie doesn't have an updateAll where, we fetch and put.
    const currentLocs = await this.table.filter((l: any) => l.is_current === 1).toArray();
    for (const l of currentLocs) {
      await this.table.put({ ...l, is_current: 0, updated_at: this.now() });
    }
  }

  async findCurrent(): Promise<SavedLocation | null> {
    const arr = await this.table.filter((l: any) => l.is_current === 1).toArray();
    return arr[0] ?? null;
  }

  async setCurrent(id: string): Promise<SavedLocation | null> {
    return this.update(id, { is_current: true });
  }
}
