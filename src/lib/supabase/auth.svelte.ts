/**
 * Svelte 5 rune-based auth store.
 * Wraps Supabase Auth session with reactive $state runes.
 */

import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient } from './client.js';

// ─── Auth state ───────────────────────────────────────────────────────────────

interface AuthState {
  session: Session | null;
  user: User | null;
  loading: boolean;
  error: string | null;
}

function createAuthStore() {
  let state = $state<AuthState>({
    session: null,
    user: null,
    loading: true,
    error: null,
  });

  const supabase = getSupabaseClient();

  // Initialize from existing session
  if (supabase) {
    supabase.auth.getSession().then(({ data, error }) => {
      state.session = data.session;
      state.user = data.session?.user ?? null;
      state.loading = false;
      state.error = error?.message ?? null;
    });

    // Subscribe to auth state changes
    supabase.auth.onAuthStateChange((_event, session) => {
      state.session = session;
      state.user = session?.user ?? null;
      state.loading = false;
    });
  } else {
    state.loading = false;
  }

  return {
    get session() { return state.session; },
    get user() { return state.user; },
    get loading() { return state.loading; },
    get error() { return state.error; },
    get isAuthenticated() { return state.session !== null; },

    async signInWithEmail(email: string, password: string) {
      if (!supabase) throw new Error('Supabase not configured');
      state.loading = true;
      state.error = null;
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      state.loading = false;
      if (error) {
        state.error = error.message;
        throw error;
      }
    },

    async signUp(email: string, password: string) {
      if (!supabase) throw new Error('Supabase not configured');
      state.loading = true;
      state.error = null;
      const { error } = await supabase.auth.signUp({ email, password });
      state.loading = false;
      if (error) {
        state.error = error.message;
        throw error;
      }
    },

    async signOut() {
      if (!supabase) return;
      await supabase.auth.signOut();
      state.session = null;
      state.user = null;
    },
  };
}

// Export as a module-level singleton (Svelte 5 rune stores work at module scope)
export const auth = createAuthStore();
