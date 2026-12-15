// Stage 53: a server whose database update hasn't landed yet (no kitchens
// column) still loads and saves the profile, and the loved kitchens stay on
// the phone until it has.

import { getSupabase } from '@/lib/supabase.ts';
import { type Profile, profileStore } from '@/profile/profile.ts';
import { fetchProfile, missingKitchens, saveProfile } from '@/profile/profileApi.ts';

import { profile } from './fixtures.ts';

jest.mock('@/lib/supabase.ts', () => {
  const state = { hasKitchens: true, calls: [] as string[], row: null as Record<string, unknown> | null };
  const answer = (columns: string) =>
    !state.hasKitchens && columns.includes('kitchens')
      ? { data: null, error: { message: 'column profiles.kitchens does not exist' } }
      : { data: state.row, error: null };
  const from = () => ({
    select: (columns: string) => {
      state.calls.push(`select ${columns.includes('kitchens') ? 'with' : 'without'}`);
      return { eq: () => ({ maybeSingle: async () => answer(columns) }) };
    },
    upsert: (row: Record<string, unknown>) => {
      if (!state.hasKitchens && 'kitchens' in row) {
        state.calls.push('upsert with');
        return { select: () => ({ single: async () => ({ data: null, error: { message: "Could not find the 'kitchens' column of 'profiles' in the schema cache" } }) }) };
      }
      state.calls.push(`upsert ${'kitchens' in row ? 'with' : 'without'}`);
      state.row = { ...row, created_at: '2026-12-01T10:00:00Z' };
      return { select: (columns: string) => ({ single: async () => answer(columns) }) };
    },
  });
  return { getSupabase: () => ({ from, state }) };
});

const state = (getSupabase() as unknown as { state: { hasKitchens: boolean; calls: string[]; row: Record<string, unknown> | null } }).state;
const mine: Profile = { ...profile, kitchens: ['mexican', 'korean'] };

beforeEach(() => {
  state.calls = [];
  state.row = null;
  profileStore.set(null);
});

describe('the profile and the kitchens column', () => {
  it('reads the error that names the column', () => {
    expect(missingKitchens({ message: 'column profiles.kitchens does not exist' })).toBe(true);
    expect(missingKitchens({ message: 'JWT expired' })).toBe(false);
    expect(missingKitchens(null)).toBe(false);
  });

  it('saves and loads the kitchens once the server has them', async () => {
    state.hasKitchens = true;
    const saved = await saveProfile('user-1', mine);
    expect(saved.kitchens).toEqual(['mexican', 'korean']);
    expect(state.calls).toEqual(['upsert with']);
    expect((await fetchProfile('user-1'))?.kitchens).toEqual(['mexican', 'korean']);
  });

  it('saves everything else, and keeps the kitchens on the phone, before the server has them', async () => {
    state.hasKitchens = false;
    const saved = await saveProfile('user-1', mine);
    expect(state.calls).toEqual(['upsert with', 'upsert without']);
    expect(saved).toMatchObject({ goal: mine.goal, diet: mine.diet, kitchens: ['mexican', 'korean'] });
    expect(state.row).not.toHaveProperty('kitchens');

    profileStore.set(saved);
    const loaded = await fetchProfile('user-1');
    expect(state.calls.slice(-2)).toEqual(['select with', 'select without']);
    expect(loaded).toMatchObject({ goal: mine.goal, kitchens: ['mexican', 'korean'] });
  });
});
