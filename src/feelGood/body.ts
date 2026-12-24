// The check-in's question about their body: what it asks about, and what was
// already said today. Today and Foods for today ask the same one.

import { type BabyDay, type BabyNow, type BabySign, babySigns } from '@core/baby.ts';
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
  /** What a pregnancy or a new baby can feel like at her stage, or null. */
  baby: { asked: readonly BabySign[]; signs: readonly BabySign[] } | null;
}

/** Where she is with a pregnancy or a new baby, and what she said today. */
export interface BabyToday {
  now: BabyNow | null;
  days: readonly BabyDay[];
}

export function babySaid(days: readonly BabyDay[], today: LocalDate): readonly BabySign[] {
  return days.find((d) => d.date === today)?.signs ?? [];
}

/** Null when there's nothing about their body to ask. */
export function bodyToday(cycle: CycleData, now: CycleNow | null, change: ChangeNow | null, baby: BabyToday, today: LocalDate): BodyToday | null {
  const asked = babySigns(baby.now);
  if (!now && !change && asked.length === 0) return null;
  return {
    now,
    kinds: cycle.symptoms.find((s) => s.date === today)?.kinds ?? [],
    change: change ? { day: change.today, spotted: change.spotted } : null,
    baby: asked.length > 0 ? { asked, signs: babySaid(baby.days, today).filter((s) => asked.includes(s)) } : null,
  };
}
