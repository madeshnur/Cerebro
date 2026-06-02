import Dexie, { type Table } from 'dexie';
import dexieObservable from 'dexie-observable';
import type { Note, Subtask, SavedLocation, PedometerData, Routine, SystemSchema, FinAccount, FinCategory, FinTag, FinTransaction, FinBudget, FinInvestment, FinStatementTemplate, LearnProfile, LearnSession, LearnMessage, LearnAchievement, LearnCourse, LearnLesson } from './types.js';
import type { TMTask, TMCategory, TMPriority, TMStatus } from '../features/tasks/task.repository.js';

export class AppDatabase extends Dexie {
  notes!: Table<Note, string>;
  tm_tasks!: Table<TMTask, string>;
  tm_categories!: Table<TMCategory, string>;
  tm_priorities!: Table<TMPriority, string>;
  tm_statuses!: Table<TMStatus, string>;
  subtasks!: Table<Subtask, string>;
  saved_locations!: Table<SavedLocation, string>;
  pedometer_history!: Table<any, string>;
  pedometer_chunks!: Table<any, string>;
  routine_templates!: Table<any, string>;
  routine_actions!: Table<any, string>;
  routine_instances!: Table<any, string>;
  routine_completions!: Table<any, string>;
  system_schema!: Table<SystemSchema, string>;
  sync_queue!: Table<any, number>;

  // Finance tables
  fin_accounts!: Table<FinAccount, string>;
  fin_categories!: Table<FinCategory, string>;
  fin_tags!: Table<FinTag, string>;
  fin_transactions!: Table<FinTransaction, string>;
  fin_budgets!: Table<FinBudget, string>;
  fin_investments!: Table<FinInvestment, string>;
  fin_statement_templates!: Table<FinStatementTemplate, string>;

  // Learn tables
  learn_profiles!: Table<LearnProfile, string>;
  learn_sessions!: Table<LearnSession, string>;
  learn_messages!: Table<LearnMessage, string>;
  learn_achievements!: Table<LearnAchievement, string>;
  learn_courses!: Table<LearnCourse, string>;
  learn_lessons!: Table<LearnLesson, string>;

  constructor() {
    super('CerebroDB', { addons: [dexieObservable] });
    
    // Define schema
    // In Dexie, we only index fields we want to query against.
    // The first parameter is the primary key.
    this.version(1).stores({
      notes: 'id, user_id, [user_id+is_archived], updated_at',
      tm_tasks: 'id, parent_id, category_id, priority_id, status_id, created_at',
      tm_categories: 'id',
      tm_priorities: 'id',
      tm_statuses: 'id',
      subtasks: 'id, task_id',
      saved_locations: 'id, user_id, is_current',
      pedometer_history: 'id, date',
      pedometer_chunks: 'id, start_time',
      routine_templates: 'id, is_default, active',
      routine_actions: 'id, template_id',
      routine_instances: 'id, date',
      routine_completions: 'id, instance_id, action_id, [instance_id+action_id]',
      system_schema: 'id'
    });

    this.version(2).stores({
      sync_queue: '++id, table_name, record_id'
    });

    this.version(4).stores({
      fin_accounts: 'id, type',
      fin_categories: 'id, type',
      fin_tags: 'id',
      fin_transactions: 'id, account_id, category_id, date, type',
      fin_budgets: 'id, category_id',
      fin_investments: 'id',
      fin_statement_templates: 'id'
    });

    this.version(5).stores({
      learn_profiles: 'id',
      learn_sessions: 'id, profile_id, skill_id, status',
      learn_messages: 'id, session_id, created_at',
      learn_achievements: 'id, profile_id, badge_id'
    });

    this.version(6).stores({
      learn_courses: 'id, profile_id, skill_name, status',
      learn_lessons: 'id, course_id, day_number, status'
    });
  }
}

let _db: AppDatabase | null = null;
let _initPromise: Promise<AppDatabase> | null = null;

export async function initDb(): Promise<AppDatabase> {
  if (_db) return _db;
  if (_initPromise) return _initPromise;

  const db = new AppDatabase();
  _initPromise = db.open().then(() => {
    _db = db;
    return db;
  });

  return _initPromise;
}

export function getDb(): AppDatabase {
  if (!_db) {
    throw new Error('[DB] Database not initialized. Call initDb() first.');
  }
  return _db;
}

export function tryGetDb(): AppDatabase | null {
  return _db;
}

export type * from './types.js';
