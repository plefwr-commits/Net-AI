// A choice about the app itself (its look, how it talks) that starts the same
// for everyone, follows the profile the first time it's known, and from then on
// only changes when the person changes it in Settings. A pick belongs to this
// phone, like the language: it stays through sign out. It's never sent anywhere.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Sex } from '@core/types.ts';

import type { Store } from './store.ts';

/** Where the choice came from: nobody has said yet, their profile, or their own pick. */
export type ChoiceFrom = 'start' | 'profile' | 'picked';

export type FollowedState<Name extends string, Value extends string> = { loaded: boolean; from: ChoiceFrom } & Record<Name, Value>;

interface Setup<Name extends string, Value extends string> {
  /** What the choice is called, in the store and where it's saved. */
  name: Name;
  key: string;
  store: Store<FollowedState<Name, Value>>;
  values: readonly Value[];
  /** What everyone starts with. */
  first: Value;
  /** What fits a profile. */
  forSex: (sex: Sex) => Value;
  /** Runs before the screens hear about a change, so they redraw with it in place. */
  before?: (value: Value) => void;
}

export function followedChoice<Name extends string, Value extends string>(setup: Setup<Name, Value>) {
  const { name, key, store, values, first, forSex, before } = setup;
  let loading: Promise<void> | null = null;

  const put = (value: Value, from: ChoiceFrom): void => {
    before?.(value);
    store.set({ loaded: true, [name]: value, from } as FollowedState<Name, Value>);
  };
  const keep = async (value: Value, from: 'profile' | 'picked'): Promise<void> => {
    put(value, from);
    // Unsaved, it still holds until the app closes.
    await AsyncStorage.setItem(key, JSON.stringify({ [name]: value, from })).catch(() => {});
  };

  /** Reads the choice from last time. Safe to call more than once. */
  const load = (): Promise<void> => {
    loading ??= (async () => {
      try {
        const saved = JSON.parse((await AsyncStorage.getItem(key)) ?? 'null') as Record<string, unknown> | null;
        const value = saved?.[name] as Value;
        if (values.includes(value)) return put(value, saved?.from === 'picked' ? 'picked' : 'profile');
      } catch {
        // Unreadable: start again.
      }
      put(first, 'start');
    })();
    return loading;
  };

  return {
    load,
    /** The first time someone's profile is known, the choice follows it. */
    async follow(sex: Sex): Promise<void> {
      // Straight away when it can be, so nothing is seen the other way first.
      if (!store.get().loaded) await load();
      if (store.get().from === 'start') await keep(forSex(sex), 'profile');
    },
    /** Their own pick, in Settings. */
    pick: (value: Value): Promise<void> => keep(value, 'picked'),
    /** Signed out or deleted: a choice that came from a profile goes with it. Deleting takes a pick too. */
    async clear({ erase }: { erase: boolean }): Promise<void> {
      if (!erase && store.get().from === 'picked') return;
      await AsyncStorage.removeItem(key).catch(() => {});
      put(first, 'start');
    },
    /** For tests. */
    reset(value: Value): void {
      loading = Promise.resolve();
      put(value, value === first ? 'start' : 'profile');
    },
  };
}
