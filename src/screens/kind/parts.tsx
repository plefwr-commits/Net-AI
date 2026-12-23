// Women part 2: pieces Today and "Time for you" share. The kind thing with its
// two answers, and a good thing brought back on a hard day.

import type { ReactNode } from 'react';
import { View } from 'react-native';

import { dayNumber } from '@core/days.ts';
import type { FeelGoodDay } from '@core/feelGood.ts';
import { goodThingBack, kindDay, kindLately, kindThing } from '@core/kindness.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { copy } from '@/copy/en-US.ts';
import { anotherIdea, doKindThing, type KindData, turnOf } from '@/kind/kind.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, size, spacing } from '@/theme/tokens.ts';

/** "Dec 3". */
export function dayName(date: LocalDate): string {
  const [, m, d] = date.split('-').map(Number);
  return copy.time.shortDate(m, d);
}

/** Today's kind thing: done with one tap, or another idea (and `side`, a link beside it). */
export function KindThing({ today, minutes, day, data, side }: { today: LocalDate; minutes: number; day: FeelGoodDay | null; data: KindData; side?: ReactNode }) {
  const key = kindThing({ day, minutes, dayNumber: dayNumber(today), turn: turnOf(data, today), lately: kindLately(data.days, today) });
  const thing = copy.kind.things[key];
  return (
    <View style={styles.block}>
      <FadeIn key={key} style={styles.words}>
        <AppText variant="bodyLarge" weight="semibold" testID="kind-title">
          {thing.title}
        </AppText>
        <AppText tone="secondary">{thing.line}</AppText>
      </FadeIn>
      <SecondaryButton
        testID="kind-did"
        label={copy.kind.did}
        onPress={() => {
          playHaptic('milestone');
          void doKindThing(today, key);
        }}
      />
      <View style={styles.links}>
        <TextLink
          inline
          testID="kind-another"
          label={copy.kind.another}
          onPress={() => {
            playHaptic('select');
            void anotherIdea(today);
          }}
        />
        {side}
      </View>
    </View>
  );
}

/** The warm line after a kind thing, the same one all day. */
export function doneLine(today: LocalDate): string {
  const lines = copy.kind.doneLines;
  return lines[dayNumber(today) % lines.length];
}

/** On a hard day: something good they wrote earlier. */
export function GoodThingBack({ today, day, data }: { today: LocalDate; day: FeelGoodDay | null; data: KindData }) {
  const back = goodThingBack(data.days, day, today);
  if (!back) return null;
  return (
    <View style={styles.back} testID="kind-back">
      <AppText variant="small" weight="semibold" tone="accent">
        {copy.kind.backTitle}
      </AppText>
      <AppText variant="bodyLarge" weight="medium">
        {back.note}
      </AppText>
      <AppText variant="small" tone="secondary">
        {copy.kind.backFrom(dayName(back.date))}
      </AppText>
    </View>
  );
}

export const kindDone = (data: KindData, today: LocalDate): boolean => kindDay(data.days, today).kind !== null;

const styles = sheet(() => ({
  block: { gap: spacing.md },
  words: { gap: spacing.xxs },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.lg },
  back: { gap: spacing.xs, paddingLeft: spacing.lg, borderLeftWidth: size.borderWidth, borderLeftColor: color.borderGold },
}));
