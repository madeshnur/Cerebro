/**
 * Core database abstraction types for NoSQL (Dexie.js).
 */

export interface SystemSchema {
  id: string; // usually 'schema_version'
  version: number;
  applied_at: string;
}

export interface Note {
  id: string;
  user_id: string;
  title: string;
  content: string;
  is_pinned: number;
  is_archived: number;
  color: string | null;
  tags: string; // or string[] directly in NoSQL, but keeping string for easy migration
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  status: string; // 'TODO', 'IN_PROGRESS', 'DONE'
  priority: string; // 'LOW', 'MEDIUM', 'HIGH'
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Subtask {
  id: string;
  task_id: string;
  title: string;
  is_completed: number;
  created_at: string;
  updated_at: string;
}

export interface SavedLocation {
  id: string;
  user_id: string;
  name: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  address: string | null;
  is_current: number;
  created_at: string;
  updated_at: string;
}

export interface PedometerData {
  id: string;
  user_id: string;
  date: string; // YYYY-MM-DD
  steps: number;
  distance_meters: number;
  calories: number;
  created_at: string;
  updated_at: string;
}

export interface Routine {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  cron_schedule: string;
  created_at: string;
  updated_at: string;
}

// ─── Finance ──────────────────────────────────────────────────────────

export interface FinAccount {
  id: string;
  name: string;
  type: string; // 'cash' | 'bank' | 'credit' | 'investment'
  balance: number;
  currency: string;
  color: string;
  icon: string;
  account_number?: string;
  created_at: string;
  updated_at: string;
}

export interface FinCategory {
  id: string;
  name: string;
  type: string; // 'income' | 'expense'
  color: string;
  icon: string;
}

export interface FinTag {
  id: string;
  name: string;
  color: string;
}

export interface FinTransaction {
  id: string;
  account_id: string;
  category_id: string;
  amount: number;
  type: string; // 'income' | 'expense' | 'transfer'
  date: string;
  notes: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface FinBudget {
  id: string;
  category_id: string;
  amount: number;
  period: string; // 'monthly'
  created_at: string;
  updated_at: string;
}

export interface FinInvestment {
  id: string;
  name: string;
  ticker: string | null;
  quantity: number;
  avg_buy_price: number;
  current_price: number;
  type: string; // 'stock' | 'crypto' | 'mutual_fund' | 'real_estate' | 'other'
  created_at: string;
  updated_at: string;
}

export interface FinStatementTemplate {
  id: string;
  name: string;
  regex_pattern: string;
  date_format: string; // e.g., 'MMM dd, yyyy'
  created_at: string;
  updated_at: string;
}

// ─── Repository base ──────────────────────────────────────────────────────────

export interface Repository<T, CreateInput, UpdateInput = Partial<CreateInput>> {
  findById(id: string): Promise<T | null>;
  findAll(): Promise<T[]>;
  create(input: CreateInput): Promise<T>;
  update(id: string, input: UpdateInput): Promise<T | null>;
  delete(id: string): Promise<boolean>;
}

// ─── Learning with AI ──────────────────────────────────────────────────────────

export interface LearnProfile {
  id: string;
  name: string;
  age_group: 'kid' | 'adult';
  interests: string[];
  avatar: string;
  points: number;
  created_at: string;
  updated_at: string;
}

export interface LearnSession {
  id: string;
  profile_id: string;
  skill_id: string; // 'english' | 'logic' | 'curiosity' | 'story' | 'quiz'
  topic: string;
  status: 'active' | 'completed';
  difficulty: string;
  progress: number;
  created_at: string;
  updated_at: string;
}

export interface LearnMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface LearnAchievement {
  id: string;
  profile_id: string;
  badge_id: string;
  title: string;
  description: string;
  icon: string;
  unlocked_at: string;
}

export interface LearnCourse {
  id: string;
  profile_id: string;
  skill_name: string;
  current_level: string; // 'beginner' | 'intermediate' | 'advanced'
  duration_days: number;
  selected_modes: string[];
  special_notes: string;
  status: 'active' | 'completed';
  created_at: string;
  updated_at: string;
}

export interface LearnLesson {
  id: string;
  course_id: string;
  day_number: number;
  title: string;
  concept_brief: string;
  learning_mode: string; // 'chat' | 'puzzle' | 'game' | 'video' | 'story'
  activity_content: string; // JSON configuration or instructions for Svelte UI
  status: 'locked' | 'unlocked' | 'completed';
  evaluation_score: number;
  evaluation_feedback: string;
  addon_prompt_next: string;
  completed_at: string | null;
}

