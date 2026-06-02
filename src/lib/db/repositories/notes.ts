import { BaseRepository } from './base.js';
import type { AppDatabase } from '../index.js';
import type { Note } from '../types.js';

export interface NoteWithTags extends Omit<Note, 'tags'> {
  tags: string[]; // Parsed array
}

export interface CreateNoteInput {
  title?: string;
  content?: string;
  user_id: string;
  is_pinned?: boolean;
  color?: string;
  tags?: string[];
}

export interface UpdateNoteInput {
  title?: string;
  content?: string;
  is_pinned?: boolean;
  is_archived?: boolean;
  color?: string | null;
  tags?: string[];
}

export class NotesRepository extends BaseRepository<Note, CreateNoteInput, UpdateNoteInput> {
  constructor(db: AppDatabase) {
    super(db.notes);
  }

  async create(input: CreateNoteInput): Promise<Note> {
    const id = this.generateId();
    const now = this.now();
    const note: Note = {
      id,
      user_id: input.user_id,
      title: input.title ?? 'Untitled',
      content: input.content ?? '',
      is_pinned: input.is_pinned ? 1 : 0,
      is_archived: 0,
      color: input.color ?? null,
      tags: JSON.stringify(input.tags ?? []),
      created_at: now,
      updated_at: now,
    };

    await this.table.add(note);
    return note;
  }

  async update(id: string, input: UpdateNoteInput): Promise<Note | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updated: Note = {
      ...existing,
      title: input.title ?? existing.title,
      content: input.content ?? existing.content,
      is_pinned: input.is_pinned !== undefined ? (input.is_pinned ? 1 : 0) : existing.is_pinned,
      is_archived: input.is_archived !== undefined ? (input.is_archived ? 1 : 0) : existing.is_archived,
      color: input.color !== undefined ? input.color : existing.color,
      tags: input.tags !== undefined ? JSON.stringify(input.tags) : existing.tags,
      updated_at: this.now(),
    };

    await this.table.put(updated);
    return updated;
  }

  /** Get all active (non-archived) notes for a user */
  async findActive(userId: string): Promise<Note[]> {
    return this.table
      .where('[user_id+is_archived]')
      .equals([userId, 0])
      .reverse()
      .sortBy('updated_at');
  }

  /** Get archived notes for a user */
  async findArchived(userId: string): Promise<Note[]> {
    return this.table
      .where('[user_id+is_archived]')
      .equals([userId, 1])
      .toArray();
  }

  /** Search notes by title or content */
  async search(userId: string, query: string): Promise<Note[]> {
    const q = query.toLowerCase();
    return this.table
      .where('[user_id+is_archived]')
      .equals([userId, 0])
      .filter((note) => {
        return note.title.toLowerCase().includes(q) || note.content.toLowerCase().includes(q);
      })
      .reverse()
      .sortBy('updated_at');
  }

  /** Toggle pinned state */
  async togglePin(id: string): Promise<Note | null> {
    const note = await this.findById(id);
    if (!note) return null;
    return this.update(id, { is_pinned: note.is_pinned === 0 });
  }

  /** Parse tags JSON to array */
  parseTags(note: Note): NoteWithTags {
    let tags: string[] = [];
    try {
      tags = JSON.parse(note.tags);
    } catch { /* empty */ }
    return { ...note, tags };
  }
}

let _repo: NotesRepository | null = null;

export function getNotesRepository(db: AppDatabase): NotesRepository {
  if (!_repo) _repo = new NotesRepository(db);
  return _repo;
}
