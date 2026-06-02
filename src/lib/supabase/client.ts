/**
 * Supabase client singleton.
 * Uses environment variables injected at build time by Vite.
 *
 * Set in .env (never commit to git):
 *   VITE_SUPABASE_URL=https://your-project.supabase.co
 *   VITE_SUPABASE_ANON_KEY=your-anon-key
 */

import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Preferences } from '@capacitor/preferences';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    '[Supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. ' +
      'Cloud sync will be disabled. Set these in .env to enable sync.',
  );
}

let _client: SupabaseClient | null = null;

const capacitorStorage = {
  getItem: async (key: string) => {
    const { value } = await Preferences.get({ key });
    return value;
  },
  setItem: async (key: string, value: string) => {
    await Preferences.set({ key, value });
  },
  removeItem: async (key: string) => {
    await Preferences.remove({ key });
  }
};

const webStorage = {
  getItem: (key: string) => (typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null),
  setItem: (key: string, value: string) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  },
  removeItem: (key: string) => {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  },
};

export function getSupabaseClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseAnonKey) return null;
  if (!_client) {
    const isCapacitor = typeof window !== 'undefined' && 'Capacitor' in window;
    _client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        detectSessionInUrl: false, // Important for Tauri/Capacitor deep link handling
        storage: isCapacitor ? capacitorStorage : webStorage,
      },
      global: {
        headers: {
          'x-app-platform': typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
            ? 'tauri'
            : typeof window !== 'undefined' && 'Capacitor' in window
              ? 'capacitor'
              : 'web',
        },
      },
    });
  }
  return _client;
}

/** Typed alias — throws if Supabase is not configured */
export function requireSupabase(): SupabaseClient {
  const client = getSupabaseClient();
  if (!client) throw new Error('[Supabase] Not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env');
  return client;
}
