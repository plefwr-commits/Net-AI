// Opening a gift. The page clears, the box rocks, its lid flies off, light and
// confetti burst out and the food card rises up and turns to face you. With Reduce
// Motion the card is simply there. The card was already kept when the gift was
// opened, so closing early loses nothing.

import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import type { CardKey } from '@core/foodCards.ts';

import { GIFT_BOX, GIFT_LID } from '@/art/giftArt.ts';
import { Ambient } from '@/components/Ambient.tsx';
import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Drawing } from '@/components/FoodArt.tsx';
import { rockAngle, rocks } from '@/components/GiftBox.tsx';
import { loopOf } from '@/components/loopOf.ts';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useFullScreenMoment } from '@/moments/fullScreen.ts';
import { type OpeningGift, openingStore, openNext } from '@/rewards/gifts.ts';
import { useStore } from '@/state/store.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gutter, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { FoodCard } from './FoodCard.tsx';

const ROCKS = 4;
const RAYS = 12;
/** When the lid comes off, and when the words arrive under the card. */
const OPEN_AT = duration.giftWait + duration.giftRock * (ROCKS + 1);
const WORDS_AT = OPEN_AT + duration.giftRise;

/** Wherever a gift can be opened: shows the moment while one is, on the screen in front. */
export function GiftMomentHost({ set, onRewards = false }: { set: readonly CardKey[]; onRewards?: boolean }) {
  const opening = useStore(openingStore);
  const focused = useIsFocused();
  if (!opening || !focused) return null;
  return <GiftMoment key={opening.gift.date} opening={opening} set={set} onRewards={onRewards} />;
}

export function GiftMoment({ opening, set, onRewards }: { opening: OpeningGift; set: readonly CardKey[]; onRewards: boolean }) {
  useFullScreenMoment();
  const reduceMotion = useReduceMotion();
  const [rock] = useState(() => new Animated.Value(0));
  const [lid] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [rise] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [turn] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const ring = () => {
      playHaptic('proteinWin');
      playSound('badge');
    };
    if (reduceMotion) {
      lid.setValue(1);
      rise.setValue(1);
      ring();
      return;
    }
    const open = Animated.sequence([
      Animated.delay(duration.giftWait),
      rocks(rock, duration.giftRock, ROCKS),
      Animated.parallel([
        Animated.timing(lid, { toValue: 1, duration: duration.giftLid, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.spring(rise, { toValue: 1, friction: 7, tension: 45, useNativeDriver: true }),
      ]),
    ]);
    const spin = loopOf(Animated.timing(turn, { toValue: 1, duration: duration.unlockRaysTurn, easing: Easing.linear, useNativeDriver: true }));
    open.start();
    spin.start();
    const timer = setTimeout(ring, OPEN_AT);
    return () => {
      open.stop();
      spin.stop();
      clearTimeout(timer);
    };
  }, [reduceMotion, rock, lid, rise, turn]);

  const t = copy.rewards.moment;
  const { card, isNew, isToday, held, total, more } = opening;
  const wordsAt = reduceMotion ? 0 : WORDS_AT;

  const lidUp = lid.interpolate({ inputRange: [0, 1], outputRange: [0, -size.giftLidRise] });
  const lidTip = lid.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${size.giftLidTip}deg`] });
  const lidFade = lid.interpolate({ inputRange: [0, 0.5, 1], outputRange: [opacity.full, opacity.full, opacity.none] });
  // The box sinks away as the card takes its place.
  const boxFade = rise.interpolate({ inputRange: [0.2, 0.7], outputRange: [opacity.full, opacity.none], extrapolate: 'clamp' });
  const boxDown = rise.interpolate({ inputRange: [0, 1], outputRange: [0, size.giftLidRise / 2], extrapolate: 'clamp' });
  const cardFade = rise.interpolate({ inputRange: [0, 0.15], outputRange: [opacity.none, opacity.full], extrapolate: 'clamp' });
  const cardScale = rise.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const cardUp = rise.interpolate({ inputRange: [0, 1], outputRange: [size.giftBoxBig / 4, 0] });
  const cardTip = rise.interpolate({ inputRange: [0, 1], outputRange: ['-10deg', '0deg'] });
  const raysTurn = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={styles.page} testID="gift-moment">
      <Ambient tone="energy" />
      <FadeIn delayMs={wordsAt} style={styles.words}>
        <AppText variant="small" weight="semibold" tone="gold" align="center">
          {isToday ? t.inside : t.insideEarlier}
        </AppText>
        <AppText variant="title" weight="bold" align="center" accessibilityLiveRegion="polite" testID="gift-moment-title">
          {isNew ? t.newCard : t.again}
        </AppText>
      </FadeIn>

      <View style={styles.stage}>
        <Animated.View pointerEvents="none" style={[styles.rays, { opacity: cardFade, transform: [{ rotate: raysTurn }] }]}>
          {Array.from({ length: RAYS }, (_, i) => (
            <View key={i} style={[styles.ray, { transform: [{ rotate: `${(i * 180) / RAYS}deg` }] }]} />
          ))}
        </Animated.View>
        <Animated.View style={{ opacity: cardFade, transform: [{ translateY: cardUp }, { rotate: cardTip }, { scale: cardScale }] }}>
          <FoodCard card={card} testID="gift-moment-card" />
        </Animated.View>
        {reduceMotion ? null : (
          <View style={styles.boxStage} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
            <Animated.View style={[styles.box, { opacity: boxFade, transform: [{ translateY: boxDown }, { rotate: rockAngle(rock, size.giftRock) }] }]}>
              <Drawing shapes={GIFT_BOX} width={size.giftBoxBig} />
              <Animated.View style={[StyleSheet.absoluteFill, { opacity: lidFade, transform: [{ translateY: lidUp }, { rotate: lidTip }] }]}>
                <Drawing shapes={GIFT_LID} width={size.giftBoxBig} />
              </Animated.View>
            </Animated.View>
          </View>
        )}
        <Confetti delayMs={OPEN_AT} />
      </View>

      <FadeIn delayMs={wordsAt} style={styles.actions}>
        <AppText variant="small" weight="semibold" tone="secondary" align="center" testID="gift-moment-count">
          {held === total ? t.complete : t.of(held, total)}
        </AppText>
        <SecondaryButton testID="gift-keep" label={more > 0 ? t.next : t.keep} onPress={() => (more > 0 ? openNext(set) : openingStore.set(null))} />
        {onRewards && more === 0 ? null : (
          <TextLink
            testID="gift-see-cards"
            tone="muted"
            label={onRewards ? t.keep : t.seeCards}
            onPress={() => {
              openingStore.set(null);
              if (!onRewards) router.push('/rewards');
            }}
          />
        )}
      </FadeIn>
    </View>
  );
}

const styles = sheet(() => ({
  page: {
    ...StyleSheet.absoluteFill,
    backgroundColor: color.scrim,
    justifyContent: 'center',
    paddingHorizontal: gutter,
    paddingVertical: spacing.xxl,
    gap: spacing.xl,
  },
  words: { gap: spacing.xxs },
  stage: { alignItems: 'center', justifyContent: 'center' },
  rays: { position: 'absolute', width: size.unlockRays, height: size.unlockRays, alignItems: 'center', justifyContent: 'center' },
  ray: { position: 'absolute', width: size.unlockRayWidth, height: size.unlockRays * size.burstScale, borderRadius: radius.pill, backgroundColor: color.unlockRay },
  boxStage: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  box: { width: size.giftBoxBig, height: size.giftBoxBig, transformOrigin: 'bottom' },
  actions: { gap: spacing.sm },
}));
