// Women part 2 on Today: one kind thing to do for yourself, picked from how today
// feels. Once it's done, the card shows the week's bouquet with its new flower,
// and in the evening it asks for one good thing to keep. On a hard day it starts
// with a good thing they wrote before.

import { router } from 'expo-router';
import { View } from 'react-native';

import { weekStart } from '@core/days.ts';
import type { FeelGoodDay } from '@core/feelGood.ts';
import { bouquetOf, EVENING_FROM, kindDay } from '@core/kindness.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { Bouquet } from '@/components/Bouquet.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { copy } from '@/copy/en-US.ts';
import type { KindData } from '@/kind/kind.ts';
import { sheet } from '@/theme/sheet.ts';
import { size, spacing } from '@/theme/tokens.ts';

import { doneLine, GoodThingBack, kindDone, KindThing } from './parts.tsx';

const open = () => router.push('/for-you');

export function KindCard({ today, minutes, day, data }: { today: LocalDate; minutes: number; day: FeelGoodDay | null; data: KindData }) {
  const done = kindDone(data, today);
  const { blooms } = bouquetOf(data.days, weekStart(today));
  const askGood = done && minutes >= EVENING_FROM && kindDay(data.days, today).note === null;
  return (
    <Card testID="kind-card" style={styles.card}>
      <GoodThingBack today={today} day={day} data={data} />
      {done ? (
        <FadeIn style={styles.block}>
          <View style={styles.done}>
            <Bouquet blooms={blooms} side={size.bouquetCard} testID="kind-bouquet" />
            <View style={styles.words}>
              <AppText variant="bodyLarge" weight="semibold" testID="kind-done">
                {copy.kind.doneTitle}
              </AppText>
              <AppText tone="secondary">{doneLine(today)}</AppText>
            </View>
          </View>
          <TextLink inline testID="kind-open" label={askGood ? copy.kind.noteLink : copy.kind.open} onPress={open} />
        </FadeIn>
      ) : (
        <View style={styles.block}>
          <AppText variant="small" weight="semibold" tone="secondary">
            {copy.kind.kindTitle}
          </AppText>
          <KindThing today={today} minutes={minutes} day={day} data={data} side={<TextLink inline testID="kind-open" label={copy.kind.open} onPress={open} />} />
        </View>
      )}
    </Card>
  );
}

const styles = sheet(() => ({
  card: { gap: spacing.lg },
  block: { gap: spacing.sm },
  done: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  words: { flex: 1, gap: spacing.xxs },
}));
