// What the photo scan got wrong and someone fixed, kept on this phone only: the
// next photo of the same meal comes up the way they left it. Never sent, not
// even as an analytics event, and erased with the account. "Use what I learn"
// (What I've learned) turns it off, and each fix can be forgotten there.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { cleanFix, joinFixes, MAX_SCAN_FIXES, type ScanFix, type ScanLogged, type ScanRead, withLoggedScan, withoutFix } from '@core/scanFixes.ts';

import { currentUserId } from '@/auth/session.ts';
import { learnStore, loadLearning } from '@/learn/taste.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/scan-fixes/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export interface ScanFixState {
  userId: string | null;
  fixes: readonly ScanFix[];
}

export const scanFixesStore = createStore<ScanFixState>({ userId: null, fixes: [] });

function parse(raw: string | null): ScanFix[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return (Array.isArray(v) ? v : []).map(cleanFix).filter((f): f is ScanFix => f !== null).slice(0, MAX_SCAN_FIXES);
  } catch {
    return [];
  }
}

let loading: Promise<void> | null = null;

/** Reads this account's fixes, and whether learning is on. */
export function loadScanFixes(): Promise<void> {
  const userId = currentUserId();
  if (!userId) return Promise.resolve();
  if (scanFixesStore.get().userId === userId) return loadLearning();
  loading ??= (async () => {
    const [raw] = await Promise.all([AsyncStorage.getItem(key(userId)).catch(() => null), loadLearning()]);
    scanFixesStore.set({ userId, fixes: parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(fixes: readonly ScanFix[]): void {
  const userId = currentUserId();
  scanFixesStore.set({ userId, fixes });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(fixes)).catch(() => {});
}

/** The fixes, newest first, and whether they're used (learning can be off). */
export function useScanFixes(): { fixes: readonly ScanFix[]; on: boolean } {
  const state = useStore(scanFixesStore);
  const on = useStore(learnStore, (l) => l.on);
  const userId = currentUserId();
  useEffect(() => {
    void loadScanFixes();
  }, [userId]);
  return { fixes: state.userId === userId && userId !== null ? state.fixes : [], on };
}

/** The fixes a new scan may use: none while learning is off. */
export async function fixesForScan(): Promise<readonly ScanFix[]> {
  await loadScanFixes();
  return learnStore.get().on ? scanFixesStore.get().fixes : [];
}

/** A scanned meal went into the log: keep what they changed, or forget an old fix the scan no longer needs. */
export async function rememberScan(read: ScanRead, logged: ScanLogged, atMs: number = Date.now()): Promise<void> {
  await loadScanFixes();
  if (!learnStore.get().on) return;
  save(withLoggedScan(scanFixesStore.get().fixes, read, logged, new Date(atMs).toISOString()));
}

export function forgetScanFix(seen: string): void {
  save(withoutFix(scanFixesStore.get().fixes, seen));
}

/** A guest joined an account: their fixes come along, the newest one for each dish. */
export async function moveScanFixes(guestId: string, userId: string): Promise<void> {
  const [guest, theirs] = await Promise.all([guestId, userId].map((id) => AsyncStorage.getItem(key(id)).catch(() => null)));
  const mine = parse(guest);
  if (mine.length > 0) await AsyncStorage.setItem(key(userId), JSON.stringify(joinFixes(mine, parse(theirs)))).catch(() => {});
  await AsyncStorage.removeItem(key(guestId)).catch(() => {});
  scanFixesStore.set({ userId: null, fixes: [] });
  await loadScanFixes();
}

/** Sign out forgets them in memory (they're back at the next sign-in); Delete account erases them. */
export async function clearScanFixes(userId: string | null, options: { erase: boolean }): Promise<void> {
  scanFixesStore.set({ userId: null, fixes: [] });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
