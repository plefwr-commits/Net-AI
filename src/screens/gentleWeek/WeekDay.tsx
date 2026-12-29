// One day of her gentle week, on the gold thread that joins them: what her moves
// are and what's for dinner. A tap opens the rest of it right there.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { addDays } from '@core/days.ts';
import { buildStageWorkout, type Wish } from '@core/stageMoves.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { type HerMealsData, letPlatesGo } from '@/meal/herMeals.ts';
import type { PlatesOn } from '@/meal/mealsNow.ts';
import { cookPlate, useHeldPlates } from '@/meal/plateActions.ts';
import { saveWish } from '@/move/move.ts';
import type { MovesNow } from '@/move/movesNow.ts';
import { dayLabel } from '@/screens/plan/PlanScreen.tsx';
import { DayPlates } from '@/screens/plates/DayPlates.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, size, spacing } from '@/theme/tokens.ts';

import { DayMark, dayName } from './parts.tsx';

interface Props {
  day: MovesNow;
  on: PlatesOn;
  data: HerMealsData;
  today: LocalDate;
  index: number;
  last: boolean;
  /** There's a strong day somewhere in these seven. */
  strongWeek: boolean;
  open: boolean;
  onToggle: () => void;
}

const THREAD_REACH = { left: size.weekMark + spacing.md };

export function WeekDay({ day, on, data, today, index, last, strongWeek, open, onToggle }: Props) {
  const t = copy.gentleWeek;
  const label = dayLabel(day.date, today);
  const name = day.rest || day.done ? dayName(day) : t.minutes(dayName(day), day.minutes);
  const dinner = on.plates.find((p) => p.meal === 'dinner') ?? null;
  const dinnerLine = dinner ? t.dinner(dinner.recipe.name) : null;
  return (
    <FadeIn rise delayMs={index * duration.barStagger} style={styles.row}>
      <View style={styles.rail}>
        {/* A day that changes gets its new mark softly. */}
        <FadeIn key={`${day.aim}-${day.rest}-${day.done}`}>
          <DayMark day={day} />
        </FadeIn>
        {last ? null : <View style={styles.thread} />}
      </View>
      <View style={[styles.body, last ? null : styles.apart]}>
        <Pressable
          testID={`gentle-day-${index}`}
          accessibilityRole="button"
          accessibilityLabel={[label, name, dinnerLine].filter(Boolean).join('. ')}
          accessibilityHint={open ? undefined : t.open}
          accessibilityState={{ expanded: open }}
          aria-expanded={open}
          hitSlop={THREAD_REACH}
          onPress={onToggle}
          style={({ pressed }) => [styles.head, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <View style={styles.flex}>
            <AppText variant="small" weight="semibold" tone={index === 0 ? 'accent' : 'secondary'}>
              {label}
            </AppText>
            <AppText weight="semibold" testID={`gentle-day-${index}-name`}>
              {name}
            </AppText>
            {dinnerLine ? (
              <AppText variant="small" tone="secondary" testID={`gentle-day-${index}-dinner`}>
                {dinnerLine}
              </AppText>
            ) : null}
          </View>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} tint={color.textMuted} small />
        </Pressable>
        {open ? (
          <FadeIn>
            <OpenDay day={day} on={on} data={data} today={today} strongWeek={strongWeek} />
          </FadeIn>
        ) : null}
      </View>
    </FadeIn>
  );
}

function OpenDay({ day, on, data, today, strongWeek }: Pick<Props, 'day' | 'on' | 'data' | 'today' | 'strongWeek'>) {
  const t = copy.gentleWeek;
  const [said, setSaid] = useState<Wish | null>(null);
  const isToday = day.date === today;
  // Today and tomorrow stay the way she saw them, here and on Meals for you. Further days still move with the week.
  useHeldPlates(on, day.date <= addDays(today, 1));

  const firstWeek = !day.onToday && day.baby?.kind === 'born';
  const why = day.call ? null : firstWeek ? t.why.first : day.rest ? t.why.rest : day.aim === 'strong' ? t.why.strong : day.aim === 'ease' || !strongWeek ? t.why.soft : t.why.softer;
  // The very same workout as on Moves for you.
  const moves = day.rest || day.done ? null : buildStageWorkout(day.her, { aim: day.aim, place: day.place, minutes: day.minutes, day: day.date, turn: 0 }).main.map((m) => m.name);
  const wish: Wish | null = !day.onToday || day.call || day.done ? null : day.rest ? 'move' : 'rest';

  async function change(next: Wish) {
    playHaptic('stepDone');
    setSaid(next);
    await saveWish(day.date, next, today);
    await letPlatesGo(day.date);
  }

  return (
    <View style={styles.open} testID="gentle-open">
      <View style={styles.why}>
        {day.call ? <AppText variant="small">{copy.move.callWhy}</AppText> : null}
        {why ? (
          <AppText variant="small" testID="gentle-why">
            {why}
          </AppText>
        ) : null}
        {moves ? (
          <AppText variant="small" tone="secondary" testID="gentle-moves">
            {t.movesLike(moves.join(', '))}
          </AppText>
        ) : null}
        {isToday && day.onToday && !day.call ? <TextLink inline testID="gentle-open-moves" label={t.seeMoves} onPress={() => router.push('/workout-ideas')} /> : null}
      </View>
      <DayPlates on={on} data={data} onCook={(plate) => cookPlate(today, plate)} />
      {said ? (
        <AppText variant="small" weight="semibold" tone="accent" accessibilityLiveRegion="polite" testID="gentle-said">
          {said === 'rest' ? t.nowRest : t.nowMove}
        </AppText>
      ) : null}
      {wish ? <TextLink inline testID={`gentle-${wish}`} label={wish === 'rest' ? t.restInstead : t.moveInstead} onPress={() => void change(wish)} /> : null}
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1, gap: spacing.xxs },
  row: { flexDirection: 'row', gap: spacing.md },
  rail: { alignItems: 'center' },
  thread: { flex: 1, width: size.weekThread, backgroundColor: color.accentSoft },
  body: { flex: 1 },
  apart: { paddingBottom: spacing.xl },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.weekMark },
  open: { gap: spacing.lg, paddingTop: spacing.md },
  why: { gap: spacing.sm },
}));
