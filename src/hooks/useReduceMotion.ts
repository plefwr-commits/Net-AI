// The phone's Reduce Motion setting, kept live. When it is on, every animation
// in the app shows its final state instantly. Boot reads the setting once, so
// even the first frame of a screen knows it and no animation starts by mistake.

import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

let latest: boolean | null = null;

/** Reads the setting into the shared value. Boot awaits this before the first screen. */
export async function primeReduceMotion(): Promise<boolean> {
  try {
    latest = await AccessibilityInfo.isReduceMotionEnabled();
  } catch {
    latest = latest ?? false;
  }
  return latest;
}

/** The setting right now, for code outside a component (an animation started from a gesture). */
export function reduceMotionNow(): boolean {
  return latest ?? false;
}

export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(latest ?? false);
  useEffect(() => {
    let mounted = true;
    const update = (value: boolean) => {
      latest = value;
      if (mounted) setReduce(value);
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .then(update)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', update);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  return reduce;
}
