// The check-in's question about their body: what it asks about, and what was
// already said today. Today and Foods for today ask the same one.

import type { CycleNow, Symptom } from '@core/cycle.ts';
import type { ChangeDay, Trigger } from '@core/perimenopause.ts';
import type { LocalDate } from '@core/types.ts';

import type { CycleData } from '@/cycle/cycle.ts';
import type { ChangeNow } from '@/perimenopause/changeNow.ts';

export interface BodyToday {
  /** Where they are in their cycle, or null while they don't follow it. */
  now: CycleNow | null;
  kinds: readonly Symptom[];
  /** Hot flashes and what goes with them, or null without that help. */
  change: { day: ChangeDay | null; spotted: readonly Trigger[] } | null;
}

/** Null when there's nothing about their body to ask. */
export function bodyToday(cycle: CycleData, now: CycleNow | null, change: ChangeNow | null, today: LocalDate): BodyToday | null {
  if (!now && !change) return null;
  return {
    now,
    kinds: cycle.symptoms.find((s) => s.date === today)?.kinds ?? [],
    change: change ? { day: change.today, spotted: change.spotted } : null,
  };
}
