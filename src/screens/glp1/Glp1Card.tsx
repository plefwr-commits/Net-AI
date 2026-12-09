// Stage 46 on Home: the GLP-1 companion's card. A small quartered shield that
// fills as protein, water, fiber and meals come in, the four part chips (tap
// water to add a glass), where you are in your shot week, and the tummy check
// with a food tip. The first full shield of the day pops, chimes and throws
// confetti. Tap the top to open the companion.

import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Shield } from '@/components/Shield.tsx';
import { copy } from '@/copy/en-US.ts';
import type { Glp1Now } from '@/glp1/glp1Now.ts';
import { useShieldUp } from '@/glp1/shieldUp.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, opacity, size, spacing } from '@/theme/tokens.ts';

import { PartChips, TummyCheck, WeekChip } from './Glp1Parts.tsx';

const t = copy.glp1;

export function Glp1Card({ today, now, numbersOff }: { today: LocalDate; now: Glp1Now; numbersOff: boolean }) {
  const { shield } = now;
  const done = shield.done.length;
  const justUp = useShieldUp(today, shield.full);
  const line = shield.full ? t.shieldUp : now.note ? t.notes[now.note] : t.tapToOpen;

  return (
    <Card testID="glp1-card" accent={shield.full ? color.shieldUp : color.shieldWater}>
      {justUp ? <Confetti /> : null}
      <Pressable
        testID="glp1-open"
        accessibilityRole="button"
        accessibilityHint={t.open}
        onPress={() => {
          playHaptic('select');
          router.push('/glp1');
        }}
        style={({ pressed }) => [styles.top, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Shield parts={shield.parts} full={shield.full} width={size.shieldSmall} testID="glp1-shield" accessibilityLabel={t.shieldLabel(done)} />
        <View style={styles.flex}>
          <AppText variant="caption" weight="extrabold" tone="muted">
            {t.title.toUpperCase()}
          </AppText>
          <AppText variant="title" weight="extrabold" tone={shield.full ? 'gold' : 'default'} testID="glp1-count">
            {t.shieldCount(done)}
          </AppText>
          <WeekChip now={now} />
        </View>
        <Icon name="chevron-forward" tint={color.textMuted} small />
      </Pressable>
      {justUp ? (
        <FadeIn>
          <AppText weight="extrabold" tone="gold" testID="glp1-up">
            {t.shieldUp}
          </AppText>
        </FadeIn>
      ) : (
        <AppText variant="small" tone="muted" testID="glp1-line">
          {line}
        </AppText>
      )}
      <PartChips now={now} today={today} numbersOff={numbersOff} />
      <TummyCheck today={today} now={now} compact />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xxs },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
