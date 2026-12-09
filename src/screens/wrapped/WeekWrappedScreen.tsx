// Week Wrapped (Stage 27): your week as a story. Full-screen slides with
// progress bars along the top that fill and move on by themselves; tap the
// right side for the next one, the left side to go back, hold to pause.
//   1. "Your week, wrapped" and the dates.
//   2. You showed up: the days, with seven orbs popping in.
//   3. Protein this week: the grams counting up ("about 26 chicken breasts").
//   4. Your best day: its score and tier (confetti for On fire and Legendary).
//   5. Your signature dish (or your protein hero), with its picture.
//   6. You kept it moving: Power Up minutes, quests, flips, sleep.
//   7. The week's title: a mystery badge that flips to reveal it, with confetti.
//   8. The card to share, story-shaped, and "Share your week".
// Never calories or weight. Reduce Motion: nothing moves on by itself, and no
// counting, popping or flipping.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, type ReactNode, type Ref, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isoWeekday } from '@core/days.ts';
import type { DayTier } from '@core/dayScore.ts';
import type { LocalDate } from '@core/types.ts';
import type { Persona, WeekWrapped } from '@core/weekWrapped.ts';

import { track } from '@/analytics/index.ts';
import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FoodImage } from '@/components/FoodImage.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { useCheckins } from '@/checkin/dayCheckin.ts';
import { copy } from '@/copy/en-US.ts';
import { useHomeData } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { shareProgressCard } from '@/share/shareProgress.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { markWrappedSeen, wrappedFor, wrappedRange } from '@/wrapped/weekWrapped.ts';

const MINUTE_MS = 60_000;

type SlideKey = 'intro' | 'days' | 'protein' | 'best' | 'dish' | 'moves' | 'persona' | 'card';

export const PERSONA_ICON: Record<Persona, IconName> = {
  protein_machine: 'barbell',
  mover: 'flash',
  chef: 'restaurant',
  flipper: 'swap-horizontal',
  early_bird: 'sunny',
  dreamer: 'moon',
  steady: 'ribbon',
  fresh_start: 'sparkles',
};
export const PERSONA_COLORS: Record<Persona, readonly [string, string]> = {
  protein_machine: gradient.protein,
  mover: gradient.energy,
  chef: gradient.flame,
  flipper: gradient.swap,
  early_bird: gradient.flame,
  dreamer: gradient.flameHot,
  steady: gradient.primary,
  fresh_start: gradient.swap,
};
const SLIDE_COLORS: Record<Exclude<SlideKey, 'persona' | 'card'>, readonly [string, string]> = {
  intro: gradient.flameHot,
  days: gradient.energy,
  protein: gradient.protein,
  best: gradient.flame,
  dish: gradient.swap,
  moves: gradient.primary,
};
const BIG_TIERS = new Set<DayTier>(['fire', 'legendary']);

export function slidesFor(w: WeekWrapped, numbersOff = false): SlideKey[] {
  const slides: SlideKey[] = ['intro'];
  if (w.daysLogged > 0) slides.push('days');
  // Stage 45: with numbers off, the week's story has no grams.
  if (w.totalProteinG > 0 && !numbersOff) slides.push('protein');
  if (w.bestDay) slides.push('best');
  if (w.signatureDish || w.topMeal) slides.push('dish');
  if (w.workoutMinutes > 0 || w.questsDone > 0 || w.flips > 0 || w.averageSleep !== null) slides.push('moves');
  slides.push('persona', 'card');
  return slides;
}

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function WeekWrappedScreen() {
  const params = useLocalSearchParams<{ week?: string }>();
  const profile = useProfile();
  const data = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const checkins = useCheckins();
  if (!profile) return <Redirect href="/" />;
  const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const asked = typeof params.week === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.week) && isoWeekday(params.week) === 1 ? params.week : undefined;
  const wrapped = wrappedFor({ profile, merged, state, timeZone, nowMs, checkins, weekStart: asked });
  return <Story key={wrapped.weekStart} wrapped={wrapped} />;
}

function Story({ wrapped: w }: { wrapped: WeekWrapped }) {
  const reduceMotion = useReduceMotion();
  const insets = useSafeAreaInsets();
  const numbersOff = useNumbersOff();
  const [slides] = useState(() => slidesFor(w, numbersOff));
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [width, setWidth] = useState(0);
  const [progress] = useState(() => new Animated.Value(0));
  const slide = slides[index] ?? 'card';
  const last = index === slides.length - 1;

  useEffect(() => {
    void markWrappedSeen(w.weekStart);
    track('wrapped_viewed', { persona: w.persona, days: w.daysLogged });
  }, [w.weekStart, w.persona, w.daysLogged]);

  function go(next: number) {
    const to = Math.max(0, Math.min(slides.length - 1, next));
    if (to === index) return;
    progress.setValue(0);
    setPaused(false);
    setIndex(to);
    playHaptic('tick');
  }

  // Each slide fills its bar, then moves on (not with Reduce Motion, and not on the card).
  useEffect(() => {
    if (reduceMotion || paused || last) return;
    let current = 0;
    progress.stopAnimation((v) => {
      current = v;
    });
    const total = slide === 'persona' ? duration.wrappedPersonaSlide : duration.wrappedSlide;
    const anim = Animated.timing(progress, { toValue: 1, duration: total * (1 - current), easing: Easing.linear, useNativeDriver: true });
    anim.start(({ finished }) => {
      if (finished) {
        progress.setValue(0);
        setIndex((i) => Math.min(slides.length - 1, i + 1));
      }
    });
    return () => anim.stop();
  }, [index, paused, last, reduceMotion, progress, slide, slides.length]);

  const background = slide === 'card' ? gradient.card : slide === 'persona' ? PERSONA_COLORS[w.persona] : SLIDE_COLORS[slide];
  const onColor = slide !== 'card';

  return (
    <LinearGradient colors={background} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.root, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.md }]} testID="wrapped">
      <View style={styles.bars} accessibilityLabel={copy.wrapped.slideOf(index + 1, slides.length)} testID="wrapped-bars">
        {slides.map((key, i) => (
          <View key={key} style={[styles.bar, onColor ? styles.barOnColor : styles.barOnDark]}>
            {i < index || (i === index && (reduceMotion || last)) ? (
              <View style={[styles.barFill, onColor ? styles.barFillOnColor : styles.barFillOnDark]} />
            ) : i === index ? (
              <Animated.View style={[styles.barFill, onColor ? styles.barFillOnColor : styles.barFillOnDark, { transformOrigin: 'left', transform: [{ scaleX: progress }] }]} />
            ) : null}
          </View>
        ))}
      </View>
      <View style={styles.top}>
        <AppText variant="small" weight="extrabold" tone={onColor ? 'onPrimary' : 'gold'} style={styles.flex}>
          {copy.wrapped.title}
        </AppText>
        <Pressable testID="wrapped-close" accessibilityRole="button" accessibilityLabel={copy.wrapped.close} onPress={leave} hitSlop={size.hitSlop} style={styles.close}>
          <Icon name="close" tint={onColor ? color.onPrimary : color.text} />
        </Pressable>
      </View>

      {slide === 'card' ? (
        <CardSlide wrapped={w} onAgain={() => go(0)} />
      ) : (
        <Pressable
          testID="wrapped-tap"
          accessibilityRole="button"
          accessibilityLabel={copy.wrapped.next}
          accessibilityHint={copy.wrapped.holdToPause}
          style={styles.stage}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          delayLongPress={250}
          onLongPress={() => setPaused(true)}
          onPressOut={() => {
            if (paused) setPaused(false);
          }}
          onPress={(e) => {
            if (width > 0 && e.nativeEvent.locationX < width / 3) go(index - 1);
            else go(index + 1);
          }}
        >
          <FadeIn key={slide} style={styles.slide}>
            {slide === 'intro' ? <IntroSlide wrapped={w} /> : null}
            {slide === 'days' ? <DaysSlide wrapped={w} /> : null}
            {slide === 'protein' ? <ProteinSlide wrapped={w} /> : null}
            {slide === 'best' ? <BestSlide wrapped={w} /> : null}
            {slide === 'dish' ? <DishSlide wrapped={w} /> : null}
            {slide === 'moves' ? <MovesSlide wrapped={w} /> : null}
            {slide === 'persona' ? <PersonaSlide persona={w.persona} /> : null}
          </FadeIn>
        </Pressable>
      )}
    </LinearGradient>
  );
}

/** A number that pops in big and counts up. */
function Hero({ value, format, testID }: { value: number; format?: (n: number) => string; testID?: string }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0.6));
  useEffect(() => {
    if (reduceMotion) return;
    const anim = Animated.spring(pop, { toValue: 1, friction: 4, tension: 90, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [pop, reduceMotion]);
  return (
    <Animated.View style={{ transform: [{ scale: pop }] }}>
      <RollingNumber variant="hero" weight="extrabold" tone="onPrimary" align="center" value={value} from={0} durationMs={duration.recapCount} format={format} testID={testID} />
    </Animated.View>
  );
}

/** An icon in a glowing circle that bobs gently. */
function Bubble({ name }: { name: IconName }) {
  const reduceMotion = useReduceMotion();
  const [bob] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: duration.slow * 3, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: duration.slow * 3, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, reduceMotion]);
  return (
    <Animated.View style={[styles.bubble, { transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -spacing.sm] }) }] }]}>
      <Icon name={name} tint={color.onPrimary} big />
    </Animated.View>
  );
}

function Title({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <AppText variant="title" weight="extrabold" tone="onPrimary" align="center" accessibilityRole="header" testID={testID}>
      {children}
    </AppText>
  );
}

function Line({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <AppText variant="bodyLarge" weight="bold" tone="onPrimary" align="center" testID={testID}>
      {children}
    </AppText>
  );
}

function IntroSlide({ wrapped: w }: { wrapped: WeekWrapped }) {
  return (
    <>
      <Bubble name="sparkles" />
      <AppText variant="display" weight="extrabold" tone="onPrimary" align="center" accessibilityRole="header">
        {copy.wrapped.title}
      </AppText>
      <Line testID="wrapped-range">{wrappedRange(w.weekStart)}</Line>
      <AppText variant="small" weight="bold" tone="onPrimary" align="center" style={styles.hint}>
        {copy.wrapped.tapToStart}
      </AppText>
    </>
  );
}

function DaysSlide({ wrapped: w }: { wrapped: WeekWrapped }) {
  const line = w.daysLogged >= 7 ? copy.wrapped.showedUpLines.all : w.daysLogged >= 4 ? copy.wrapped.showedUpLines.most : copy.wrapped.showedUpLines.some;
  return (
    <>
      <Title>{copy.wrapped.showedUp}</Title>
      <Hero value={w.daysLogged} testID="wrapped-days" />
      <Line>{copy.wrapped.days(w.daysLogged, w.dayCount)}</Line>
      <View style={styles.orbs}>
        {w.logged.map((on, i) => (
          <FadeIn key={copy.weekdays[i]} delayMs={duration.stagger + i * duration.quickStagger * 2}>
            <View style={styles.orbCol}>
              <View style={[styles.orb, on ? styles.orbOn : styles.orbOff]} testID={`wrapped-orb-${i}`}>
                {on ? <Icon name="checkmark" tint={color.gold} small /> : null}
              </View>
              <AppText variant="caption" weight="extrabold" tone="onPrimary">
                {copy.weekdays[i]?.slice(0, 1)}
              </AppText>
            </View>
          </FadeIn>
        ))}
      </View>
      <Line>{line}</Line>
    </>
  );
}

function ProteinSlide({ wrapped: w }: { wrapped: WeekWrapped }) {
  return (
    <>
      <Bubble name="barbell" />
      <Title>{copy.wrapped.proteinTitle}</Title>
      <Hero value={w.totalProteinG} format={(n) => copy.wrapped.proteinGrams(Math.round(n))} testID="wrapped-protein" />
      {w.chickenBreasts > 0 ? <Line testID="wrapped-chicken">{copy.wrapped.chicken(w.chickenBreasts)}</Line> : null}
      <FadeIn delayMs={duration.recapCount}>
        <View style={styles.pill}>
          <Icon name="flame" tint={color.gold} small />
          <AppText weight="extrabold" tone="default">
            {copy.wrapped.proteinDays(w.proteinDays)}
          </AppText>
        </View>
      </FadeIn>
    </>
  );
}

function BestSlide({ wrapped: w }: { wrapped: WeekWrapped }) {
  const best = w.bestDay;
  useEffect(() => {
    if (best && BIG_TIERS.has(best.tier)) {
      playHaptic('milestone');
      playSound('badge');
    }
  }, [best]);
  if (!best) return null;
  const big = BIG_TIERS.has(best.tier);
  return (
    <>
      {big ? <Confetti delayMs={duration.recapCount} /> : null}
      <Title>{copy.wrapped.bestDayTitle}</Title>
      <AppText variant="headline" weight="extrabold" tone="onPrimary" align="center" testID="wrapped-best-day">
        {copy.weekdays[isoWeekday(best.date) - 1]}
      </AppText>
      <Hero value={best.score} testID="wrapped-best-score" />
      <Line>{copy.wrapped.outOf}</Line>
      <FadeIn delayMs={duration.recapCount}>
        <View style={styles.pill} testID="wrapped-best-tier">
          <Icon name={big ? 'trophy' : 'star'} tint={color.gold} small />
          <AppText weight="extrabold">{copy.dayRecap.tiers[best.tier]}</AppText>
        </View>
      </FadeIn>
    </>
  );
}

function DishSlide({ wrapped: w }: { wrapped: WeekWrapped }) {
  const dish = w.signatureDish;
  const name = dish?.name ?? w.topMeal?.name ?? '';
  const numbersOff = useNumbersOff();
  return (
    <>
      <Title>{dish ? copy.wrapped.dishTitle : copy.wrapped.heroTitle}</Title>
      <View style={styles.dishImage}>
        <FoodImage name={name} height={size.foodImageCard} tone="protein" />
      </View>
      <AppText variant="headline" weight="extrabold" tone="onPrimary" align="center" testID="wrapped-dish">
        {name}
      </AppText>
      {dish ? <Line>{copy.wrapped.dishTimes(dish.times)}</Line> : numbersOff ? null : <Line>{copy.wrapped.heroGrams(w.topMeal?.proteinG ?? 0)}</Line>}
    </>
  );
}

function MovesSlide({ wrapped: w }: { wrapped: WeekWrapped }) {
  const tiles: { key: string; icon: IconName; big: string; small: string }[] = [];
  if (w.workoutMinutes > 0) tiles.push({ key: 'minutes', icon: 'flash', big: copy.wrapped.minutes(w.workoutMinutes), small: `${copy.wrapped.minutesLabel} ${copy.wrapped.workoutDays(w.workoutDays)}` });
  if (w.questsDone > 0) tiles.push({ key: 'quests', icon: 'flag', big: String(w.questsDone), small: copy.wrapped.quests(w.questsDone) });
  if (w.flips > 0) tiles.push({ key: 'flips', icon: 'swap-horizontal', big: String(w.flips), small: copy.wrapped.flips(w.flips) });
  if (w.averageSleep !== null) tiles.push({ key: 'sleep', icon: 'moon', big: copy.goodMorning.hoursValue(w.averageSleep), small: copy.wrapped.sleep(w.averageSleep) });
  return (
    <>
      <Bubble name="rocket" />
      <Title>{copy.wrapped.movesTitle}</Title>
      <View style={styles.tiles}>
        {tiles.map((t, i) => (
          <FadeIn key={t.key} delayMs={duration.stagger * (i + 1)} style={styles.tileWrap}>
            <View style={styles.tile} testID={`wrapped-move-${t.key}`}>
              <Icon name={t.icon} tint={color.gold} />
              <AppText variant="title" weight="extrabold">
                {t.big}
              </AppText>
              <AppText variant="small" tone="muted" align="center">
                {t.small}
              </AppText>
            </View>
          </FadeIn>
        ))}
      </View>
    </>
  );
}

/** A mystery badge that flips over to show the week's title. */
function PersonaSlide({ persona }: { persona: Persona }) {
  const reduceMotion = useReduceMotion();
  const [shown, setShown] = useState(reduceMotion);
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const reveal = () => {
      setShown(true);
      playHaptic('milestone');
      playSound('level');
    };
    if (reduceMotion) {
      reveal();
      return;
    }
    const half = duration.cardFlip / 2;
    const anim = Animated.sequence([
      Animated.delay(duration.wrappedReveal),
      Animated.timing(turn, { toValue: 1, duration: half, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    anim.start(({ finished }) => {
      if (!finished) return;
      reveal();
      Animated.timing(turn, { toValue: 0, duration: half, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    });
    return () => anim.stop();
  }, [reduceMotion, turn]);
  const rotateY = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${size.wrappedRevealTurn}deg`] });
  return (
    <>
      {shown ? <Confetti /> : null}
      <Title>{copy.wrapped.personaTeaser}</Title>
      <Animated.View style={[styles.badge, { transform: [{ perspective: size.flipPerspective }, { rotateY }] }]} testID="wrapped-persona-badge">
        <Icon name={shown ? PERSONA_ICON[persona] : 'help'} tint={color.onPrimary} big />
      </Animated.View>
      {shown ? (
        <FadeIn>
          <View style={styles.personaText}>
            <AppText variant="headline" weight="extrabold" tone="onPrimary" align="center" testID="wrapped-persona">
              {copy.wrapped.personas[persona].name}
            </AppText>
            <Line>{copy.wrapped.personas[persona].line}</Line>
          </View>
        </FadeIn>
      ) : null}
    </>
  );
}

type ShareState = 'idle' | 'busy' | 'unavailable' | 'failed';

function CardSlide({ wrapped: w, onAgain }: { wrapped: WeekWrapped; onAgain: () => void }) {
  const card = useRef<ComponentRef<typeof View>>(null);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [share, setShare] = useState<ShareState>('idle');
  // As big as fits above the buttons, in a story's shape.
  const room = height - insets.top - insets.bottom - size.buttonHeight * 4;
  const cardWidth = Math.max(0, Math.min(width - spacing.lg * 2, room * size.wrappedCardAspect));
  return (
    <View style={styles.cardSlide}>
      <FadeIn>
        <StoryCard wrapped={w} cardRef={card} width={cardWidth} />
      </FadeIn>
      {share === 'unavailable' || share === 'failed' ? (
        <AppText variant="small" tone="muted" align="center" testID="wrapped-share-note">
          {share === 'unavailable' ? copy.wrapped.shareUnavailable : copy.wrapped.shareFailed}
        </AppText>
      ) : null}
      <View style={styles.actions}>
        <PrimaryButton
          testID="wrapped-share"
          label={copy.wrapped.share}
          busy={share === 'busy'}
          onPress={() => {
            setShare('busy');
            void shareProgressCard(card, copy.wrapped.shareTitle, 'wrapped_shared', { persona: w.persona }).then((r) => setShare(r === 'shared' ? 'idle' : r));
          }}
          leading={<Icon name="share-outline" tint={color.onPrimary} />}
        />
        <View style={styles.links}>
          <TextLink testID="wrapped-again" label={copy.wrapped.again} onPress={onAgain} />
          <TextLink testID="wrapped-done" label={copy.wrapped.done} onPress={leave} />
        </View>
      </View>
    </View>
  );
}

/** The story-shaped card that gets shared: the title, four numbers, the dish. */
export function StoryCard({ wrapped: w, cardRef, width }: { wrapped: WeekWrapped; cardRef?: Ref<ComponentRef<typeof View>>; width: number }) {
  const numbersOff = useNumbersOff();
  const stats: { key: string; value: string; label: string }[] = [
    { key: 'days', value: `${w.daysLogged}/${w.dayCount}`, label: copy.wrapped.cardDays },
    numbersOff
      ? { key: 'meals', value: String(w.mealCount), label: copy.wrapped.cardMeals }
      : { key: 'protein', value: copy.wrapped.proteinGrams(w.totalProteinG), label: copy.wrapped.cardProtein },
    { key: 'best', value: String(w.bestDay?.score ?? 0), label: copy.wrapped.cardBest },
    // The fourth: minutes moving, or (in a week without Power Ups) quests, or meals.
    w.workoutMinutes > 0
      ? { key: 'moves', value: copy.wrapped.minutes(w.workoutMinutes), label: copy.wrapped.cardMoves }
      : w.questsDone > 0 || numbersOff
        ? { key: 'quests', value: String(w.questsDone), label: copy.wrapped.cardQuests }
        : { key: 'meals', value: String(w.mealCount), label: copy.wrapped.cardMeals },
  ];
  const dish = w.signatureDish?.name ?? w.topMeal?.name ?? null;
  return (
    <View ref={cardRef} collapsable={false} style={[styles.storyCard, { width }]} testID="wrapped-card">
      <LinearGradient colors={PERSONA_COLORS[w.persona]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.storyTop}>
        <AppText variant="small" weight="extrabold" tone="onPrimary">
          {copy.wrapped.cardWeek(wrappedRange(w.weekStart))}
        </AppText>
        <View style={styles.storyBadge}>
          <Icon name={PERSONA_ICON[w.persona]} tint={color.onPrimary} big />
        </View>
        <AppText variant="title" weight="extrabold" tone="onPrimary" align="center" testID="wrapped-card-persona">
          {copy.wrapped.personas[w.persona].name}
        </AppText>
      </LinearGradient>
      <View style={styles.storyStats}>
        {stats.map((s) => (
          <View key={s.key} style={styles.storyStat} testID={`wrapped-card-${s.key}`}>
            <AppText variant="title" weight="extrabold" tone="gold">
              {s.value}
            </AppText>
            <AppText variant="caption" weight="bold" tone="muted">
              {s.label}
            </AppText>
          </View>
        ))}
      </View>
      {dish ? (
        <AppText variant="small" weight="bold" align="center" numberOfLines={2}>
          {copy.wrapped.cardDish(dish)}
        </AppText>
      ) : null}
      <View style={styles.brand}>
        <Icon name="leaf" tint={color.accent} small />
        <AppText variant="small" weight="extrabold" tone="accent">
          {copy.wrapped.cardBrand}
        </AppText>
      </View>
    </View>
  );
}

/** Home's card for the week's story (Sunday evening to Tuesday, until watched). */
export function WrappedHomeCard({ wrapped: w }: { wrapped: WeekWrapped }) {
  const reduceMotion = useReduceMotion();
  const [glow] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: size.wrappedGlow, duration: duration.slow * 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 1, duration: duration.slow * 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [glow, reduceMotion]);
  return (
    <Pressable
      testID="wrapped-home"
      accessibilityRole="button"
      onPress={() => {
        playHaptic('select');
        playSound('open');
        router.push({ pathname: '/wrapped', params: { week: w.weekStart } });
      }}
      style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
    >
      <LinearGradient colors={PERSONA_COLORS[w.persona]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.homeCard}>
        <Animated.View style={[styles.homeBadge, { transform: [{ scale: glow }] }]}>
          <Icon name="gift" tint={color.onPrimary} />
        </Animated.View>
        <View style={styles.flex}>
          <View style={styles.homeHead}>
            <AppText weight="extrabold" tone="onPrimary" style={styles.flex}>
              {copy.wrapped.homeTitle}
            </AppText>
            <View style={styles.newPill}>
              <AppText variant="caption" weight="extrabold" tone="gold">
                {copy.wrapped.homeNew}
              </AppText>
            </View>
          </View>
          <AppText variant="small" weight="bold" tone="onPrimary">
            {copy.wrapped.homeLine(copy.wrapped.personas[w.persona].name)}
          </AppText>
        </View>
        <Icon name="chevron-forward" tint={color.onPrimary} />
      </LinearGradient>
    </Pressable>
  );
}

/** Progress's way in, any day of the week. */
export function WrappedEntry({ weekStart }: { weekStart: LocalDate }) {
  return (
    <Pressable
      testID="wrapped-entry"
      accessibilityRole="button"
      onPress={() => {
        playHaptic('select');
        router.push({ pathname: '/wrapped', params: { week: weekStart } });
      }}
      style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
    >
      <LinearGradient colors={gradient.flameHot} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.homeCard}>
        <View style={styles.homeBadge}>
          <Icon name="gift" tint={color.onPrimary} />
        </View>
        <View style={styles.flex}>
          <AppText weight="extrabold" tone="onPrimary">
            {copy.wrapped.progressTitle}
          </AppText>
          <AppText variant="small" weight="bold" tone="onPrimary">
            {copy.wrapped.progressLine}
          </AppText>
        </View>
        <Icon name="chevron-forward" tint={color.onPrimary} />
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, paddingHorizontal: spacing.md, gap: spacing.sm },
  bars: { flexDirection: 'row', gap: spacing.xs },
  bar: { flex: 1, height: size.wrappedBar, borderRadius: radius.pill, overflow: 'hidden' },
  barOnColor: { backgroundColor: color.onPrimarySoft },
  barOnDark: { backgroundColor: color.ringTrack },
  barFill: { height: '100%', width: '100%', borderRadius: radius.pill },
  barFillOnColor: { backgroundColor: color.onPrimary },
  barFillOnDark: { backgroundColor: color.gold },
  top: { flexDirection: 'row', alignItems: 'center', minHeight: size.touchMin },
  close: { width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1 },
  slide: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingHorizontal: spacing.sm },
  hint: { marginTop: spacing.xl },
  bubble: {
    width: size.wrappedBadge * 0.75,
    height: size.wrappedBadge * 0.75,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbs: { flexDirection: 'row', gap: spacing.xs, justifyContent: 'center' },
  orbCol: { alignItems: 'center', gap: spacing.xxs },
  orb: { width: size.wrappedOrb, height: size.wrappedOrb, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: size.borderWidth },
  orbOn: { backgroundColor: color.onPrimary, borderColor: color.onPrimary },
  orbOff: { borderColor: color.onPrimary },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  dishImage: { width: '100%', borderRadius: radius.xl, overflow: 'hidden' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center', width: '100%' },
  tileWrap: { width: '47%' },
  tile: { alignItems: 'center', gap: spacing.xxs, borderRadius: radius.lg, backgroundColor: color.surface, padding: spacing.md },
  badge: {
    width: size.wrappedBadge,
    height: size.wrappedBadge,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth * 2,
    borderColor: color.onPrimary,
    backgroundColor: color.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personaText: { gap: spacing.sm, alignItems: 'center' },
  cardSlide: { flex: 1, alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  actions: { alignSelf: 'stretch', gap: spacing.xs },
  links: { flexDirection: 'row', justifyContent: 'space-around' },
  storyCard: {
    aspectRatio: size.wrappedCardAspect,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: color.background,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    justifyContent: 'space-between',
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  storyTop: { alignItems: 'center', gap: spacing.sm, padding: spacing.lg },
  storyBadge: {
    width: size.wrappedBadge * 0.7,
    height: size.wrappedBadge * 0.7,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyStats: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: spacing.sm, rowGap: spacing.md },
  storyStat: { width: '50%', alignItems: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  homeCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.xl, padding: spacing.md },
  homeBadge: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  newPill: { borderRadius: radius.pill, backgroundColor: color.onPrimary, paddingHorizontal: spacing.sm },
});
