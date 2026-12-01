// The current time, re-rendering on an interval (for "Still saving" after 3
// seconds and for the day rolling over at 2am).

import { useEffect, useState } from 'react';

/** `active: false` stops the ticking (a screen under another one needn't redraw). */
export function useNow(intervalMs: number, active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, intervalMs);
    // Catch up at once when ticking resumes.
    const catchUp = setTimeout(tick, 0);
    return () => {
      clearInterval(id);
      clearTimeout(catchUp);
    };
  }, [intervalMs, active]);
  return now;
}
