// Deleting the account: everything the phone kept for it goes too, whatever
// feature saved it. Signing out keeps it for the next sign-in on this phone,
// and nobody else's is touched.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { sessionStore } from '@/auth/session.ts';
import { deleteAccount, signOut } from '@/settings/account.ts';

const mockInvoke = jest.fn();
const mockSignOut = jest.fn(async () => ({ error: null }));
jest.mock('@/lib/supabase.ts', () => ({ getSupabase: () => ({ functions: { invoke: mockInvoke }, auth: { signOut: mockSignOut } }) }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(async () => {}), restore: jest.fn() }) }));
jest.mock('@/report/makeReport', () => ({ reportMaker: { kind: 'file', make: jest.fn(), share: jest.fn(), print: jest.fn(), forget: jest.fn() } }));

/** Every name the app saves something under, read from its code, so a new one is checked on its own. */
function names(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
    const path = join(dir, f.name);
    if (f.isDirectory()) return names(path);
    return /\.tsx?$/.test(f.name) ? [...readFileSync(path, 'utf8').matchAll(/['`](net-ai\/[a-z0-9/-]+\/v1)/g)].map((m) => m[1]) : [];
  });
}

const NAMES = [...new Set(names(join(__dirname, '../../src')))];
const mine = [...NAMES.map((n) => `${n}/user-1`), 'net-ai/water/v1/user-1/2026-11-30'];
const theirs = NAMES.map((n) => `${n}/user-10`);
const kept = async () => (await AsyncStorage.getAllKeys()).filter((k) => k.split('/').includes('user-1')).sort();

beforeEach(async () => {
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  for (const k of [...mine, ...theirs]) await AsyncStorage.setItem(k, '{}');
});

describe('deleting the account', () => {
  it('leaves nothing of theirs on the phone, and nothing of anyone else touched', async () => {
    expect(NAMES).toEqual(expect.arrayContaining(['net-ai/why/v1', 'net-ai/cycle/v1', 'net-ai/water/v1', 'net-ai/meal-photos/v1']));
    mockInvoke.mockResolvedValue({ data: { status: 'deleted' }, error: null });
    expect(await deleteAccount()).toBe('deleted');
    expect(await kept()).toEqual([]);
    expect((await AsyncStorage.getAllKeys()).filter((k) => k.endsWith('/user-10'))).toHaveLength(theirs.length);
  });

  it('erases nothing when the server could not delete it', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: new Error('offline') });
    expect(await deleteAccount()).toBe('failed');
    expect(await kept()).toEqual([...mine].sort());
  });

  it('keeps her days for the next sign-in when she only signs out', async () => {
    await signOut();
    for (const k of ['net-ai/cycle/v1/user-1', 'net-ai/feel-good/v1/user-1', 'net-ai/why/v1/user-1', 'net-ai/water/v1/user-1/2026-11-30']) expect(await kept()).toContain(k);
  });
});
