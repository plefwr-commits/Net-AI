// The one Supabase client. Created lazily so tests and screens that never touch
// the backend don't need it configured.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { config } from '@/config.ts';

let client: SupabaseClient | null = null;
let appStateHooked = false;

export function getSupabase(): SupabaseClient {
  if (client) return client;
  client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  if (!appStateHooked) {
    appStateHooked = true;
    // Refresh tokens only while the app is in the foreground.
    AppState.addEventListener('change', (state) => {
      if (!client) return;
      if (state === 'active') client.auth.startAutoRefresh();
      else client.auth.stopAutoRefresh();
    });
  }
  return client;
}

/** For tests: swap in a fake client. */
export function setSupabaseForTests(fake: SupabaseClient | null): void {
  client = fake;
}
