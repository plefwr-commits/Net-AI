// The week on Progress opens like a story once: the first time its sentence is
// seen while the app is open. After that, coming back to the page (or from "Moves")
// finds it simply there. Kept in memory only.

import type { LocalDate } from '@core/types.ts';
import type { WeekStory } from '@core/weekStory.ts';

import { createStore, useStore } from '@/state/store.ts';

const toldStore = createStore<string | null>(null);

export const storyId = (today: LocalDate, story: WeekStory) => `${today}/${story.key}`;
export const useWeekTold = (): string | null => useStore(toldStore);
export const weekTold = (id: string | null) => toldStore.set(id);

/** The weeks that open slowly and quietly: no petals, no buzz. */
const SOFT: ReadonlySet<WeekStory['key']> = new Set(['heavy', 'back', 'quiet']);
export const softWeek = (story: WeekStory) => SOFT.has(story.key);
