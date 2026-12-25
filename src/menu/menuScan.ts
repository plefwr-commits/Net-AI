// Menu Scan on the phone: sends the photographed pages to be read (the
// menu-scan Edge Function, one AI action however many pages), checks the answer
// again, and keeps the last menu on this phone until the day ends at 2am, so
// opening it again costs nothing. The photos are never kept. No dish's name goes
// into a usage event.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import type { AiLimitScope } from '@core/aiLimits.ts';
import { toAppDay } from '@core/days.ts';
import { type MenuScan, readMenuScan } from '@core/menuScan.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { currentLanguage } from '@/copy/languageState.ts';
import { AI_WAIT_MS } from '@/lib/aiWait.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/menu-scan/v1';
const key = (userId: string) => `${KEY}/${userId}`;

/** A menu that was read, with the day it's for. */
export interface SavedMenu extends Pick<MenuScan, 'pages' | 'dishes'> {
  day: LocalDate;
}

export interface LastMenuState {
  userId: string | null;
  menu: SavedMenu | null;
}

export const lastMenuStore = createStore<LastMenuState>({ userId: null, menu: null });

const today = () => toAppDay(Date.now(), deviceTimeZone()).date;

function parse(raw: string | null): SavedMenu | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    const scan = readMenuScan(value);
    const day = (value as { day?: unknown }).day;
    return scan && typeof day === 'string' ? { day, ...scan } : null;
  } catch {
    return null;
  }
}

/** Reads the last menu. One from an earlier day is erased instead. */
export async function loadLastMenu(): Promise<void> {
  const userId = currentUserId();
  if (!userId) return;
  const state = lastMenuStore.get();
  if (state.userId === userId) {
    if (state.menu && state.menu.day !== today()) forget(userId);
    return;
  }
  const menu = parse(await AsyncStorage.getItem(key(userId)).catch(() => null));
  // A scan finished while this was being read: that one is newer.
  if (lastMenuStore.get().userId === userId) return;
  if (menu && menu.day !== today()) forget(userId);
  else lastMenuStore.set({ userId, menu });
}

function forget(userId: string): void {
  lastMenuStore.set({ userId, menu: null });
  void AsyncStorage.removeItem(key(userId)).catch(() => {});
}

/** Today's last menu, or null; `loaded` is false until the phone has looked. */
export function useLastMenu(): { menu: SavedMenu | null; loaded: boolean } {
  const state = useStore(lastMenuStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadLastMenu();
  }, [userId]);
  const mine = userId !== null && state.userId === userId;
  return { menu: mine ? state.menu : null, loaded: mine || userId === null };
}

export type MenuRead = { status: 'ok' } | { status: 'limit'; scope: AiLimitScope } | { status: 'not_menu' | 'unreadable' | 'failed' };

async function ask(pages: readonly string[], tags: boolean): Promise<MenuRead & { scan?: Pick<MenuScan, 'pages' | 'dishes'> }> {
  try {
    const { data, error } = await getSupabase().functions.invoke('menu-scan', {
      timeout: AI_WAIT_MS['menu-scan'],
      body: { tz: deviceTimeZone(), lang: currentLanguage(), pages, tags },
    });
    if (error || !data) return { status: 'failed' };
    if (data.status === 'limit') return { status: 'limit', scope: data.scope as AiLimitScope };
    if (data.status === 'not_menu' || data.status === 'unreadable') return { status: data.status };
    const scan = data.status === 'ok' ? readMenuScan(data) : null;
    return scan ? { status: 'ok', scan } : { status: 'failed' };
  } catch {
    return { status: 'failed' };
  }
}

/**
 * Reads the photographed pages (JPEGs, as base64). A menu that was read is kept
 * as the last one, even if the person has moved on by then: it was paid for.
 * `tags` asks what's in each dish, for someone who eats a certain way.
 */
export async function readMenu(pages: readonly string[], tags: boolean): Promise<MenuRead> {
  const userId = currentUserId();
  const began = Date.now();
  track('menu_scan_started', { pages: pages.length });
  const { scan, ...read } = await ask(pages, tags);
  if (read.status !== 'ok' || !scan) {
    track('menu_scan_failed', { pages: pages.length, reason: read.status });
    return read;
  }
  track('menu_scan_succeeded', { pages: pages.length, dishes: scan.dishes.length, ms: Date.now() - began });
  // Someone else signed in while it was read: it isn't theirs.
  if (!userId || currentUserId() !== userId) return { status: 'failed' };
  const menu: SavedMenu = { day: today(), ...scan };
  lastMenuStore.set({ userId, menu });
  void AsyncStorage.setItem(key(userId), JSON.stringify(menu)).catch(() => {});
  return read;
}

/** Forgets the menu in memory (sign out), and on the phone when the account is deleted. */
export async function clearLastMenu(userId: string | null, options: { erase: boolean }): Promise<void> {
  lastMenuStore.set({ userId: null, menu: null });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
