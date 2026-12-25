// What was just ticked off the shopping list, on its way to the cart. It stays in
// its aisle until the ticking pauses, so nothing moves under a thumb that's going
// down the list; then everything ticked slides off together, one row after another.
// This is only how it looks: the list itself is saved at the tap. With Reduce
// Motion nothing is held, and a tick puts the row straight in the cart.

import { useEffect, useRef, useState } from 'react';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { duration } from '@/theme/tokens.ts';

/** Rows go one after another up to this many; the rest go with the last one. */
const ONE_BY_ONE = 6;

export interface Leaving {
  /** Sliding off now, or still in its place. */
  going: boolean;
  /** How long after the first one it goes. */
  delayMs: number;
}

const NONE: ReadonlyMap<string, Leaving> = new Map();
const STAYS: Leaving = { going: false, delayMs: 0 };

export function useLeaving(): {
  leaving: ReadonlyMap<string, Leaving>;
  /** Ticked: it stays where it is for a moment. `last`: there's nothing more to tick, so not for long. */
  hold: (id: string, last: boolean) => void;
  /** Unticked before it went. */
  keep: (id: string) => void;
} {
  const reduceMotion = useReduceMotion();
  const [leaving, setLeaving] = useState(NONE);
  const now = useRef(NONE);
  const quiet = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gone = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(
    () => () => {
      if (quiet.current) clearTimeout(quiet.current);
      for (const timer of gone.current) clearTimeout(timer);
    },
    [],
  );

  function put(next: ReadonlyMap<string, Leaving>) {
    now.current = next;
    setLeaving(next);
  }

  function go() {
    const ids = [...now.current].filter(([, l]) => !l.going).map(([id]) => id);
    if (ids.length === 0) return;
    const wait = (i: number) => Math.min(i, ONE_BY_ONE - 1) * duration.shopStagger;
    put(new Map([...now.current, ...ids.map((id, i) => [id, { going: true, delayMs: wait(i) }] as const)]));
    gone.current.push(
      setTimeout(() => put(new Map([...now.current].filter(([id]) => !ids.includes(id)))), wait(ids.length - 1) + duration.slideAway + duration.closeUp),
    );
  }

  return {
    leaving,
    hold: (id, last) => {
      if (reduceMotion) return;
      put(new Map([...now.current, [id, STAYS]]));
      if (quiet.current) clearTimeout(quiet.current);
      quiet.current = setTimeout(go, last ? duration.shopLast : duration.shopQuiet);
    },
    keep: (id) => {
      if (now.current.has(id)) put(new Map([...now.current].filter(([one]) => one !== id)));
    },
  };
}
