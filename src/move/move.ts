// Her stage: what every workout goes easy on, what she has at home, and whether
// her doctor or midwife has said yes. Kept on this phone for each account and
// never sent anywhere, not even as an analytics event.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { GEAR, type Gear } from '@core/stageMoveList.ts';
import { EASY_ON, type EasyOn, type StageGroup } from '@core/stageMoves.ts';
import { WORKOUT_PLACES, type WorkoutPlace } from '@core/workoutIdeas.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/move/v1';
const key = (userId: string) => `${KEY}/${userId}`;

/** Her answer, for the pregnancy or the birth it was about: a yes for one is not a yes for the next. */
export interface Cleared {
  group: Exclude<StageGroup, 'change'>;
  yes: boolean;
}

export interface MoveData {
  easyOn: EasyOn[];
  gear: Gear[];
  cleared: Cleared | null;
  /** The length and place she last picked. */
  minutes: number | null;
  place: WorkoutPlace;
}

export interface MoveState extends MoveData {
  userId: string | null;
}

const EMPTY: MoveData = { easyOn: [], gear: [], cleared: null, minutes: null, place: 'home' };

export const moveStore = createStore<MoveState>({ userId: null, ...EMPTY });

const listed = <T extends string>(all: readonly T[], raw: unknown): T[] => (Array.isArray(raw) ? all.filter((x) => raw.includes(x)) : []);

function parse(raw: string | null): MoveData {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const c = v.cleared as Record<string, unknown> | null | undefined;
    return {
      easyOn: listed(EASY_ON, v.easyOn),
      gear: listed(GEAR, v.gear),
      cleared: c && (c.group === 'expecting' || c.group === 'born') && typeof c.yes === 'boolean' ? { group: c.group, yes: c.yes } : null,
      minutes: typeof v.minutes === 'number' && v.minutes >= 5 && v.minutes <= 60 ? v.minutes : null,
      place: WORKOUT_PLACES.find((p) => p === v.place) ?? 'home',
    };
  } catch {
    return EMPTY;
  }
}

let loading: Promise<void> | null = null;

export function loadMove(): Promise<void> {
  const userId = currentUserId();
  if (!userId || moveStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    moveStore.set({ userId, ...parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** `loaded` is false until this account's answers have been read, so nothing flashes on and off. */
export function useMove(): MoveData & { loaded: boolean } {
  const state = useStore(moveStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadMove();
  }, [userId]);
  return state.userId === userId && userId !== null ? { ...state, loaded: true } : { ...EMPTY, loaded: false };
}

export async function saveMove(change: Partial<MoveData>): Promise<void> {
  await loadMove();
  const userId = currentUserId();
  const { easyOn, gear, cleared, minutes, place } = { ...moveStore.get(), ...change };
  const next: MoveData = { easyOn, gear, cleared, minutes, place };
  moveStore.set({ userId, ...next });
  if (userId) await AsyncStorage.setItem(key(userId), JSON.stringify(next)).catch(() => {});
}

export async function clearMove(userId: string | null, options: { erase: boolean }): Promise<void> {
  moveStore.set({ userId: null, ...EMPTY });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
