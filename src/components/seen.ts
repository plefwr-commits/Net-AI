// Tells a part of a page when it first comes into view, so a chart below the fold
// comes to life when it's looked at and not before. For something straight inside
// a scrolling Screen: `const { seen, onLayout } = useSeen()`. With Reduce Motion,
// and outside a Screen, it's seen from the start.

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { duration, size } from '@/theme/tokens.ts';

type Stop = () => void;
/** Takes where the part starts, from the top of the page, and what to do when it's seen. */
export type WatchFor = (y: number, seen: () => void) => Stop;

const Context = createContext<WatchFor | null>(null);
export const SeenProvider = Context.Provider;

export function useSeen(): { seen: boolean; onLayout: (event: LayoutChangeEvent) => void } {
  const watchFor = useContext(Context);
  const reduceMotion = useReduceMotion();
  const [seen, setSeen] = useState(false);
  const stop = useRef<Stop | null>(null);
  useEffect(() => {
    // Nothing stays unseen because the phone never said where it is.
    const never = setTimeout(() => {
      if (stop.current === null) setSeen(true);
    }, duration.seenAnyway);
    return () => {
      clearTimeout(never);
      stop.current?.();
    };
  }, []);
  return {
    seen: seen || reduceMotion || watchFor === null,
    onLayout: (event) => {
      if (seen || watchFor === null) return;
      stop.current?.();
      stop.current = watchFor(event.nativeEvent.layout.y, () => setSeen(true));
    },
  };
}

/** What a scrolling page keeps: how much of it shows, and who is waiting to be seen. */
export class SeenPage {
  private top = 0;
  private height = 0;
  private waiting: { y: number; seen: () => void }[] = [];

  look(change: { top?: number; height?: number }): void {
    this.top = change.top ?? this.top;
    this.height = change.height ?? this.height;
    const inView = this.waiting.filter((w) => w.y + size.seenAfter < this.top + this.height);
    if (inView.length === 0) return;
    this.waiting = this.waiting.filter((w) => !inView.includes(w));
    for (const w of inView) w.seen();
  }

  watchFor: WatchFor = (y, seen) => {
    const one = { y, seen };
    this.waiting.push(one);
    this.look({});
    return () => {
      this.waiting = this.waiting.filter((w) => w !== one);
    };
  };
}
