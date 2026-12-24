// Today's gift on Today (and at the top of Rewards). Three states: the one small
// thing to do, with how far along it is and a button to where it's done; the gift
// ready to open; and, once it's open, the food card that was inside.

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FoodTile } from '@/components/FoodArt.tsx';
import { GiftBox } from '@/components/GiftBox.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { openNext } from '@/rewards/gifts.ts';
import { CARD_ART, giftProgress, giftRoute, giftTitle } from '@/rewards/giftWords.ts';
import type { GiftNow } from '@/rewards/useGift.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

function Bar({ progress }: { progress: number }) {
  const reduceMotion = useReduceMotion();
  const [fill] = useState(() => new Animated.Value(progress));
  useEffect(() => {
    if (reduceMotion) {
      fill.setValue(progress);
      return;
    }
    const grow = Animated.timing(fill, { toValue: progress, duration: duration.ringSweep, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    grow.start();
    return () => grow.stop();
  }, [progress, reduceMotion, fill]);
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.bar, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
    </View>
  );
}

/** `home`: on Today, where the opened gift leads to Rewards. */
export function GiftCard({ now, numbersOff, home = false }: { now: GiftNow; numbersOff: boolean; home?: boolean }) {
  const { view } = now;
  const t = copy.rewards.gift;
  if (!view) return null;

  if (view.state === 'opened') {
    const card = copy.rewards.cards.list[view.gift.card];
    const inside = (
      <>
        <FoodTile name={CARD_ART[view.gift.card]} big />
        <View style={styles.flex}>
          <AppText weight="semibold" testID="gift-opened-title">
            {t.openedTitle(card.name)}
          </AppText>
          <AppText variant="small" tone="secondary">
            {t.tomorrow}
          </AppText>
        </View>
      </>
    );
    return home ? (
      <Pressable
        testID="gift-opened"
        accessibilityRole="button"
        accessibilityLabel={`${t.openedTitle(card.name)}. ${t.tomorrow}`}
        accessibilityHint={copy.rewards.open}
        onPress={() => {
          playHaptic('select');
          router.push('/rewards');
        }}
        style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
      >
        <Card style={styles.row}>
          {inside}
          <Icon name="chevron-forward" tint={color.textMuted} small />
        </Card>
      </Pressable>
    ) : (
      <Card style={styles.row} testID="gift-opened">
        {inside}
      </Card>
    );
  }

  if (view.state === 'ready') {
    return (
      <Card raised style={styles.card} testID="gift-ready">
        <View style={styles.row}>
          <Pressable testID="gift-box-tap" accessibilityRole="button" accessibilityLabel={`${t.boxLabel}. ${t.openIt}`} onPress={() => openNext(now.set)}>
            <GiftBox ready />
          </Pressable>
          <View style={styles.flex}>
            <AppText variant="title" weight="bold">
              {t.readyTitle}
            </AppText>
            <AppText tone="secondary">{view.more > 0 ? `${t.readyLine} ${t.more(view.more)}` : t.readyLine}</AppText>
          </View>
        </View>
        <SecondaryButton testID="gift-open" label={t.openIt} onPress={() => openNext(now.set)} />
      </Card>
    );
  }

  const { step } = view;
  const progress = giftProgress(step, numbersOff);
  const route = giftRoute(step.thing, now.dinnerShows);
  return (
    <Card style={styles.card} testID="gift-todo">
      <View style={styles.row}>
        <GiftBox />
        <View style={styles.flex}>
          <AppText variant="small" weight="semibold" tone="gold">
            {t.title}
          </AppText>
          <AppText variant="bodyLarge" weight="semibold" testID="gift-thing">
            {giftTitle(step, numbersOff)}
          </AppText>
          <AppText variant="small" tone="secondary">
            {t.line}
          </AppText>
        </View>
      </View>
      {progress ? (
        <View style={styles.progress} accessible accessibilityLabel={progress}>
          <View style={styles.flex}>
            <Bar progress={step.progress} />
          </View>
          <AppText variant="small" weight="semibold" tone="secondary" testID="gift-progress">
            {progress}
          </AppText>
        </View>
      ) : null}
      <SecondaryButton
        testID="gift-go"
        label={t.go[step.thing]}
        onPress={() => {
          if (route) router.push(route);
          else {
            playHaptic('select');
            now.drink();
          }
        }}
      />
      {now.other ? (
        <TextLink
          testID="gift-other"
          tone="muted"
          label={t.other}
          onPress={() => {
            playHaptic('select');
            now.other?.();
          }}
        />
      ) : null}
    </Card>
  );
}

const styles = sheet(() => ({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: spacing.xxs },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  track: { height: size.pageDot, borderRadius: radius.pill, backgroundColor: color.track, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.pill, backgroundColor: color.gold },
}));
