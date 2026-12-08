// Coach memory on the phone (Stage 39). What the coach remembers about
// someone (core/coachMemory.ts), their Sunday notes experiments and which
// notes they've seen. Kept on this phone only, per user, and erased with the
// account. "Let the coach remember" turns it off: nothing new is kept, and
// nothing is used or sent while it's off.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';

import {
  addMemories,
  cleanMemoryText,
  leaveOutOf,
  lovesOf,
  MEMORY_KINDS,
  MEMORY_SENT,
  MEMORY_SOURCES,
  type MemoryDish,
  type MemoryFact,
  type MemoryItem,
  type MemoryKind,
  type MemorySource,
  winFact,
} from '@core/coachMemory.ts';
import { type Experiment, type ExperimentKey, EXPERIMENTS, notesWeek } from '@core/coachWeek.ts';
import type { Avoid } from '@core/personal.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/coach-memory/v1';
const WEEKS_KEPT = 12;

export interface CoachMemoryState {
  userId: string | null;
  /** "Let the coach remember". */
  on: boolean;
  items: MemoryItem[];
  /** Sunday notes experiments, newest first. */
  experiments: Experiment[];
  /** Weeks (their Mondays) whose notes have been shown. */
  notesSeen: LocalDate[];
  /** Weeks whose experiment was cheered once it was done. */
  cheered: LocalDate[];
}

const EMPTY: CoachMemoryState = { userId: null, on: true, items: [], experiments: [], notesSeen: [], cheered: [] };
export const coachMemoryStore = createStore<CoachMemoryState>(EMPTY);

export function useCoachMemory(): CoachMemoryState {
  return useStore(coachMemoryStore);
}

const isDate = (v: unknown): v is LocalDate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const dates = (v: unknown): LocalDate[] => (Array.isArray(v) ? v.filter(isDate).slice(0, WEEKS_KEPT) : []);

function parseDish(v: unknown): MemoryDish | undefined {
  const d = v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  if (!d || typeof d.name !== 'string' || typeof d.proteinG !== 'number') return undefined;
  return { name: d.name.slice(0, 60), proteinG: Math.max(0, Math.round(d.proteinG)), recipeKey: typeof d.recipeKey === 'string' ? d.recipeKey : null };
}

/** Memory comes back from this phone's own storage; anything off is dropped, not trusted. */
function parseItems(v: unknown): MemoryItem[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((x): MemoryItem[] => {
    const r = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
    const text = cleanMemoryText(r.text);
    if (typeof r.id !== 'string' || !(MEMORY_KINDS as readonly unknown[]).includes(r.kind) || !text) return [];
    const dish = parseDish(r.dish);
    return [
      {
        id: r.id,
        kind: r.kind as MemoryKind,
        text,
        at: typeof r.at === 'string' ? r.at : '',
        source: (MEMORY_SOURCES as readonly unknown[]).includes(r.source) ? (r.source as MemorySource) : 'you',
        ...(dish ? { dish } : {}),
      },
    ];
  });
}

function parseExperiments(v: unknown): Experiment[] {
  if (!Array.isArray(v)) return [];
  return v
    .flatMap((x): Experiment[] => {
      const r = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
      return (EXPERIMENTS as readonly unknown[]).includes(r.key) && isDate(r.week) ? [{ key: r.key as ExperimentKey, week: r.week }] : [];
    })
    .slice(0, WEEKS_KEPT);
}

/** Loads the signed-in user's memory (once per user). */
export async function loadCoachMemory(): Promise<void> {
  const userId = currentUserId();
  if (!userId || coachMemoryStore.get().userId === userId) return;
  let next: CoachMemoryState = { ...EMPTY, userId };
  try {
    const raw = await AsyncStorage.getItem(`${KEY}/${userId}`);
    const v = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
    if (v) {
      next = {
        userId,
        on: v.on !== false,
        items: parseItems(v.items),
        experiments: parseExperiments(v.experiments),
        notesSeen: dates(v.notesSeen),
        cheered: dates(v.cheered),
      };
    }
  } catch {
    // start fresh
  }
  if (currentUserId() === userId) coachMemoryStore.set(next);
}

function save(): void {
  const s = coachMemoryStore.get();
  if (!s.userId) return;
  const { userId, ...kept } = s;
  void AsyncStorage.setItem(`${KEY}/${userId}`, JSON.stringify(kept)).catch(() => {});
}

function ready(): boolean {
  const s = coachMemoryStore.get();
  return s.userId !== null && s.userId === currentUserId();
}

/** Keeps facts (when memory is on). Returns what was kept. */
export function remember(facts: readonly (MemoryFact & { dish?: MemoryDish })[], source: MemorySource): MemoryItem[] {
  const s = coachMemoryStore.get();
  if (!ready() || !s.on || facts.length === 0) return [];
  const { items, added } = addMemories(s.items, facts, source, new Date().toISOString(), randomUUID);
  if (added.length === 0) return [];
  coachMemoryStore.set((prev) => ({ ...prev, items }));
  save();
  for (const a of added) track('coach_memory_saved', { kind: a.kind, source });
  return added;
}

/** A dish from the coach that got made: it worked. */
export function rememberWin(name: string, proteinG: number, recipeKey: string | null): void {
  remember([winFact(name, proteinG, recipeKey)], 'cooked');
}

export function forgetMemory(ids: readonly string[]): void {
  const before = coachMemoryStore.get().items.length;
  coachMemoryStore.set((s) => ({ ...s, items: s.items.filter((i) => !ids.includes(i.id)) }));
  const count = before - coachMemoryStore.get().items.length;
  if (count === 0) return;
  save();
  track('coach_memory_forgotten', { count, all: false });
}

export function forgetAllMemory(): void {
  const count = coachMemoryStore.get().items.length;
  coachMemoryStore.set((s) => ({ ...s, items: [] }));
  save();
  track('coach_memory_forgotten', { count, all: true });
}

export function setMemoryOn(on: boolean): void {
  if (coachMemoryStore.get().on === on) return;
  coachMemoryStore.set((s) => ({ ...s, on }));
  save();
  track('coach_memory_set', { on });
}

/** "I'm in": the experiment for a week (one a week; a new pick replaces it). */
export function startExperiment(key: ExperimentKey, week: LocalDate): void {
  coachMemoryStore.set((s) => ({ ...s, experiments: [{ key, week }, ...s.experiments.filter((e) => e.week !== week)].slice(0, WEEKS_KEPT) }));
  save();
  track('coach_experiment_started', { key });
}

export function markNotesSeen(week: LocalDate): void {
  if (coachMemoryStore.get().notesSeen.includes(week)) return;
  coachMemoryStore.set((s) => ({ ...s, notesSeen: [week, ...s.notesSeen].slice(0, WEEKS_KEPT) }));
  save();
}

/** An experiment done: cheered once. Returns whether this is the first time. */
export function cheerExperiment(experiment: Experiment): boolean {
  if (coachMemoryStore.get().cheered.includes(experiment.week)) return false;
  coachMemoryStore.set((s) => ({ ...s, cheered: [experiment.week, ...s.cheered].slice(0, WEEKS_KEPT) }));
  save();
  track('coach_experiment_done', { key: experiment.key });
  return true;
}

/** What goes with a question to the coach: the newest facts, or nothing when it's off. */
export function memoryForCoach(s: CoachMemoryState = coachMemoryStore.get()): MemoryFact[] {
  return s.on ? s.items.slice(0, MEMORY_SENT).map(({ kind, text }) => ({ kind, text })) : [];
}

/** What every pick leaves out and puts first (nothing when it's off). */
export function memoryPicks(s: CoachMemoryState = coachMemoryStore.get()): { leaveOut: string[]; avoid: Avoid[]; loves: string[] } {
  if (!s.on) return { leaveOut: [], avoid: [], loves: [] };
  const out = leaveOutOf(s.items);
  return { leaveOut: out.words, avoid: out.avoid, loves: lovesOf(s.items) };
}

/** Sunday notes ready and not seen yet (with something logged that week): the week's Monday, or null. */
export function notesDue(s: CoachMemoryState, today: LocalDate, appMinutes: number, days: readonly { date: LocalDate; mealCount: number }[]): LocalDate | null {
  if (!s.userId || s.userId !== currentUserId()) return null;
  const w = notesWeek(today, appMinutes);
  if (!w.due || s.notesSeen.includes(w.weekStart)) return null;
  return days.some((d) => d.date >= w.weekStart && d.date <= w.through && d.mealCount > 0) ? w.weekStart : null;
}

export async function clearCoachMemory(userId: string | null, options: { erase: boolean }): Promise<void> {
  coachMemoryStore.set(EMPTY);
  if (userId && options.erase) await AsyncStorage.removeItem(`${KEY}/${userId}`).catch(() => {});
}
