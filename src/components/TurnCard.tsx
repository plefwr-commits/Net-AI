// A card lying face down that turns over: by itself after a moment, or with a
// tap. The flower on its back opens as it goes, and the card grows to the size
// of what's on it, so what's under it slides down instead of jumping. `soft`
// turns it slowly, with no bounce, for a hard day. With Reduce Motion there is
// no back: what's on the card is simply there.

import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Animated, Easing, type LayoutChangeEvent, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { OpeningArt } from '@/art/flowers.ts';
import { GLINT } from '@/art/lidArt.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, flower, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import { rockAngle, rocks } from './GiftBox.tsx';
import { Icon } from './Icon.tsx';
import { OpeningFlower } from './OpeningFlower.tsx';

export interface TurnCardProps {
  testID: string;
  /** It was turned over before, so it's simply there. */
  seen: boolean;
  /** How long before it turns by itself, or null when it waits for a tap. */
  turnsAfter: number | null;
  soft?: boolean;
  /** What its back says while it waits. */
  title: string;
  line: string;
  art: OpeningArt;
  /** Rocks once, to say it can be tapped. */
  beckons?: boolean;
  onTurn: () => void;
  /** `turned` is true when it was turned over just now, so what's on it can move too. */
  children: (turned: boolean) => ReactNode;
}

/** The gold stars on both sides of the flower, biggest next to it. */
const GROWING = [0.5, 0.7, 1] as const;
const SHRINKING = [1, 0.7, 0.5] as const;

function Row({ sizes }: { sizes: readonly number[] }) {
  return (
    <View style={styles.stars}>
      {sizes.map((n) => (
        <Svg key={n} width={size.clueStar * n} height={size.clueStar * n} viewBox="0 0 24 24">
          <Path d={GLINT} fill={color.borderGold} />
        </Svg>
      ))}
    </View>
  );
}

export function TurnCard({ testID, seen, turnsAfter, soft = false, title, line, art, beckons = false, onTurn, children }: TurnCardProps) {
  const reduceMotion = useReduceMotion();
  const [phase, setPhase] = useState<'down' | 'turning' | 'open'>(seen || reduceMotion ? 'open' : 'down');
  const [turned, setTurned] = useState(false);
  // One that turns by itself has no words on its back: nobody could read them in time.
  const [waited] = useState(turnsAfter === null);
  const [turn] = useState(() => new Animated.Value(0));
  const [height] = useState(() => new Animated.Value(size.clueBack));
  const [rock] = useState(() => new Animated.Value(0));
  const going = useRef(false);
  const at = reduceMotion ? 'open' : phase;

  function begin() {
    if (phase !== 'down') return;
    setTurned(true);
    setPhase('turning');
    if (!soft) playHaptic('cardFlip');
    onTurn();
  }

  const byItself = useEffectEvent(begin);
  useEffect(() => {
    if (at !== 'down' || turnsAfter === null) return;
    const timer = setTimeout(() => byItself(), turnsAfter);
    return () => clearTimeout(timer);
  }, [at, turnsAfter]);

  useEffect(() => {
    if (at !== 'down' || !beckons) return;
    const nudge = Animated.sequence([Animated.delay(duration.clueBeckon), rocks(rock, duration.giftRock)]);
    nudge.start();
    return () => {
      nudge.stop();
      rock.setValue(0);
    };
  }, [at, beckons, rock]);

  // However it goes, what's on the card ends up in plain sight.
  useEffect(() => {
    if (at !== 'turning') return;
    const timer = setTimeout(() => setPhase('open'), (soft ? duration.clueTurnSoft : duration.clueTurn) + duration.slow);
    return () => clearTimeout(timer);
  }, [at, soft]);

  /** The front has its size now, so the card can turn and grow to it in one go. */
  function measured(e: LayoutChangeEvent) {
    if (at !== 'turning' || going.current) return;
    going.current = true;
    const ms = soft ? duration.clueTurnSoft : duration.clueTurn;
    Animated.parallel([
      Animated.timing(turn, { toValue: 1, duration: ms, easing: soft ? Easing.inOut(Easing.sin) : Easing.bezier(0.45, 0, 0.3, 1.3), useNativeDriver: true }),
      // Grown by the time the front comes into view, so it never lies over what's under it.
      Animated.timing(height, { toValue: e.nativeEvent.layout.height, duration: ms * 0.45, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
    ]).start(({ finished }) => {
      if (finished) setPhase('open');
    });
  }

  const side = (degrees: [string, string, string]) => ({
    transform: [{ perspective: size.flipPerspective }, { rotateY: turn.interpolate({ inputRange: [0, 0.5, 1], outputRange: degrees }) }],
  });

  return (
    <Animated.View style={at === 'turning' ? { height } : null} accessibilityLiveRegion="polite">
      {at === 'open' ? null : (
        <Animated.View
          style={[
            at === 'turning' ? styles.over : null,
            side(['0deg', '90deg', '90deg']),
            { opacity: turn.interpolate({ inputRange: [0, 0.499, 0.5], outputRange: [opacity.full, opacity.full, opacity.none], extrapolate: 'clamp' }) },
          ]}
        >
          <Animated.View style={{ transform: [{ rotate: rockAngle(rock, size.clueRock) }] }}>
            <Pressable
              testID={testID}
              accessibilityRole="button"
              accessibilityLabel={`${title}. ${line}`}
              onPress={begin}
              style={({ pressed }) => [styles.back, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              <View style={[styles.frame, waited ? null : styles.alone]}>
                {waited ? null : <Row sizes={GROWING} />}
                <OpeningFlower open={turn} side={size.clueFlower} art={art} lineWidth={flower.smallWidth} />
                {waited ? null : <Row sizes={SHRINKING} />}
                {waited ? (
                  <>
                    <View style={styles.words}>
                      <AppText variant="bodyLarge" weight="semibold">
                        {title}
                      </AppText>
                      <AppText variant="small" tone="secondary">
                        {line}
                      </AppText>
                    </View>
                    <Icon name="sync-outline" tint={color.accent} />
                  </>
                ) : null}
              </View>
            </Pressable>
          </Animated.View>
        </Animated.View>
      )}
      {at === 'down' ? null : (
        <Animated.View
          onLayout={measured}
          style={
            at === 'turning'
              ? [styles.over, side(['-90deg', '-90deg', '0deg']), { opacity: turn.interpolate({ inputRange: [0.499, 0.5], outputRange: [opacity.none, opacity.full], extrapolate: 'clamp' }) }]
              : null
          }
        >
          {children(turned)}
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = sheet(() => ({
  over: { position: 'absolute', left: 0, right: 0, top: 0 },
  back: { height: size.clueBack, borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.borderGold, backgroundColor: color.surfaceRaised, padding: spacing.xs },
  /** The gold line inside the edge, like on the back of a playing card. */
  frame: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.lg - spacing.xs, borderWidth: size.hairline, borderColor: color.borderGold, paddingHorizontal: spacing.md },
  alone: { justifyContent: 'center', gap: 0 },
  stars: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  words: { flex: 1, gap: spacing.xxs },
}));
