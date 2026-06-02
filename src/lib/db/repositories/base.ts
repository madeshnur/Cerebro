import type { Table } from 'dexie';
import type { Repository } from '../types.js';

export abstract class BaseRepository<T extends { id: string }, CreateInput, UpdateInput = Partial<CreateInput>>
  implements Repository<T, CreateInput, UpdateInput>
{
  constructor(
    protected table: Table<T, string>
  ) {}

  async findById(id: string): Promise<T | null> {
    const item = await this.table.get(id);
    return item ?? null;
  }

  async findAll(): Promise<T[]> {
    return this.table.toArray();
  }

  async count(): Promise<number> {
    return this.table.count();
  }

  abstract create(input: CreateInput): Promise<T>;
  abstract update(id: string, input: UpdateInput): Promise<T | null>;

  async delete(id: string): Promise<boolean> {
    await this.table.delete(id);
    return true; // Dexie delete resolves successfully if key doesn't exist, we can just return true.
  }

  async deleteMany(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    await this.table.bulkDelete(ids);
    return ids.length;
  }

  protected generateId(): string {
    return crypto.randomUUID();
  }

  protected now(): string {
    return new Date().toISOString();
  }
}
