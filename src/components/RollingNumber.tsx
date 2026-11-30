// A number that counts to its new value instead of jumping. With Reduce Motion
// on, it shows the new value at once.

import { useEffect, useRef, useState } from 'react';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { duration } from '@/theme/tokens.ts';
import { formatNumber } from '@/copy/en-US.ts';

import { AppText, type AppTextProps } from './AppText.tsx';

export interface RollingNumberProps extends Omit<AppTextProps, 'children'> {
  value: number;
  /** Count up from this on first render (the reveal counts from 0). */
  from?: number;
  format?: (n: number) => string;
  durationMs?: number;
  delayMs?: number;
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) * (1 - t) * (1 - t);
}

export function RollingNumber({
  value,
  from,
  format = formatNumber,
  durationMs = duration.countUp,
  delayMs = 0,
  ...textProps
}: RollingNumberProps) {
  const reduceMotion = useReduceMotion();
  const instant = reduceMotion || durationMs <= 0;
  const [shown, setShown] = useState(from ?? value);
  const current = useRef(from ?? value);

  useEffect(() => {
    if (instant) {
      current.current = value;
      return;
    }
    const start = current.current;
    const delta = value - start;
    let frame: ReturnType<typeof requestAnimationFrame> | null = null;
    if (delta === 0) {
      // Already there (Reduce Motion was on): just line the count up with it.
      frame = requestAnimationFrame(() => setShown(value));
      return () => {
        if (frame !== null) cancelAnimationFrame(frame);
      };
    }
    let began: number | null = null;
    const step = () => {
      const time = performance.now();
      if (began === null) began = time + delayMs;
      const t = Math.min(1, Math.max(0, (time - began) / durationMs));
      const next = start + delta * easeOutCubic(t);
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [value, instant, durationMs, delayMs]);

  return <AppText {...textProps}>{format(Math.round(instant ? value : shown))}</AppText>;
}
