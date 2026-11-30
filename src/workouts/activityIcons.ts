// Each workout activity's icon (Ionicons), shared by the workout screen and Home.

import type { WorkoutActivity } from '@core/workouts.ts';

import type { IconName } from '@/components/Icon.tsx';

export const ACTIVITY_ICON: Record<WorkoutActivity, IconName> = {
  walk: 'walk',
  run: 'stopwatch',
  bike: 'bicycle',
  strength: 'barbell',
  swim: 'water',
  yoga: 'body',
  hiit: 'flash',
  sports: 'basketball',
  dance: 'musical-notes',
  hike: 'trail-sign',
  other: 'fitness',
};
