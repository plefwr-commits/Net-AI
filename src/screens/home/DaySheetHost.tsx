// Shows a day's sheet for whichever screen opened it (Today or Progress), with
// its own Portion sheet for fixing a meal on that day, and Add for one of the 6
// days before today.

import { useState } from 'react';

import { dayStory } from '@core/dayOrbs.ts';
import { canLogEarlierDay } from '@core/earlierDay.ts';
import type { MergedHome } from '@core/homeSnapshot.ts';
import type { LocalDate } from '@core/types.ts';

import type { DaySheetState } from '@/days/useDaySheet.ts';
import { deleteMeal, editServings } from '@/meals/mealActions.ts';

import { DaySheet } from './DaySheet.tsx';
import { PortionSheet } from './PortionSheet.tsx';

export function DaySheetHost({
  sheet,
  merged,
  today,
  timeZone,
  proteinTargetG,
  showCalories = true,
}: {
  sheet: DaySheetState;
  merged: MergedHome;
  today: LocalDate;
  timeZone: string;
  proteinTargetG: number;
  /** Off from Progress, which never shows calories. */
  showCalories?: boolean;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const day = sheet.shownDay;
  if (!day) return null;
  const editing = editingId ? (merged.meals.get(editingId) ?? null) : null;

  return (
    <>
      <DaySheet
        story={dayStory({
          date: day,
          today,
          days: merged.days,
          meals: [...merged.meals.values()],
          workouts: [...merged.workouts.values()],
          timeZone,
          proteinTargetG,
        })}
        today={today}
        addedMealId={sheet.addedMealId}
        onEditMeal={setEditingId}
        showCalories={showCalories}
        onAdd={canLogEarlierDay(day, today) ? () => sheet.addTo(day) : undefined}
        onClose={() => {
          setEditingId(null);
          sheet.close();
        }}
      />
      {editing ? (
        <PortionSheet
          key={editing.id}
          meal={editing}
          showCalories={showCalories}
          onPick={(servings) => editServings(editing.id, servings)}
          onDelete={() => {
            deleteMeal(editing.id);
            setEditingId(null);
          }}
          onClose={() => setEditingId(null)}
        />
      ) : null}
    </>
  );
}
