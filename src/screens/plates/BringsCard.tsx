// What the plates bring of the three things her stage asks more of: a gold bar
// for each, in words, with why it matters now. The amounts are small print, and
// gone with Numbers off.

import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { amountWord } from '@core/stageMeals.ts';
import type { StageGroup } from '@core/stageMoves.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import type { PlatesOn } from '@/meal/mealsNow.ts';
import { amountOf } from '@/meal/words.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, radius, size, spacing } from '@/theme/tokens.ts';

export function BringsCard({ on, group }: { on: PlatesOn; group: StageGroup }) {
  const t = copy.plates;
  const numbersOff = useNumbersOff();
  const own = on.plates.some((p) => p.recipe.key.startsWith('planned-'));
  return (
    <Card raised testID="plates-brings">
      <SectionLabel>{t.barsTitle}</SectionLabel>
      <View style={styles.bars}>
        {on.bars.map(({ nutrient, amount, of, share }, i) => {
          const word = t.amount[amountWord(share)];
          const because = t.because[group][nutrient];
          return (
            <View key={nutrient} style={styles.one} testID={`brings-${nutrient}`} accessible accessibilityLabel={`${t.nutrients[nutrient]}. ${word}. ${because}`}>
              <View style={styles.words}>
                <AppText weight="semibold" style={styles.flex}>
                  {t.nutrients[nutrient]}
                </AppText>
                <AppText variant="small" weight="semibold" tone="accent">
                  {word}
                </AppText>
              </View>
              <Bar share={share} delayMs={i * duration.barStagger} />
              <AppText variant="small" tone="secondary">
                {numbersOff ? because : `${because} ${amountOf(nutrient, amount, of)}`}
              </AppText>
            </View>
          );
        })}
      </View>
      <AppText variant="small" tone="secondary">
        {[own ? t.own : null, t.vitamin[group]].filter(Boolean).join(' ')}
      </AppText>
      <AppText variant="small" weight="semibold" testID="plates-start">
        {t.start}
      </AppText>
    </Card>
  );
}

/** It fills from the left, and moves to its new length when a plate changes. */
function Bar({ share, delayMs }: { share: number; delayMs: number }) {
  const reduceMotion = useReduceMotion();
  const [full] = useState(() => new Animated.Value(reduceMotion ? share : 0));
  useEffect(() => {
    if (reduceMotion) {
      full.setValue(share);
      return;
    }
    const grow = Animated.timing(full, { toValue: share, duration: duration.barGrow, delay: delayMs, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    grow.start();
    return () => grow.stop();
  }, [share, delayMs, reduceMotion, full]);
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, { width: full.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  bars: { gap: spacing.lg, paddingVertical: spacing.sm },
  one: { gap: spacing.xs },
  words: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  track: { height: size.changeBar, borderRadius: radius.pill, backgroundColor: color.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.accent },
}));
