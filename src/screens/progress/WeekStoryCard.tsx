// The top of Progress: one sentence about her last seven days with those days
// drawn under it, then one next step. The days are flowers in the blush look and
// gold marks in the marble one; for a sentence about a feeling they're her own
// check-ins, as faces, and for protein they're the week's bars.
//
// The first time it's seen it opens like a story: the sentence comes up, then the
// days open one after another out of a row of small buds, and the last one lets a
// few petals go. A hard or a quiet week opens slowly, with nothing flying
// (progress/weekTold.ts). With Reduce Motion it's all simply there.

import { router } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { flowerOf } from '@core/dayFlower.ts';
import { addDays, isoWeekday } from '@core/days.ts';
import type { FeelGoodDim } from '@core/feelGood.ts';
import type { LocalDate } from '@core/types.ts';
import { type DayLevels, type DayMarks, STORY_DAYS, type WeekStep, type WeekStory } from '@core/weekStory.ts';

import { DAY_BLOOMS, DAY_FLOWER, DAY_FLOWER_GRID } from '@/art/flowers.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FeelFace } from '@/components/FeelFace.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PetalBurst } from '@/components/PetalBurst.tsx';
import { TickBurst } from '@/components/TickBurst.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import type { WeekNow } from '@/progress/weekNow.ts';
import { softWeek, storyId, weekTold } from '@/progress/weekTold.ts';
import { openTest } from '@/screens/why/TestParts.tsx';
import { openWhy } from '@/screens/why/WhyLink.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, flower, opacity, radius, size, spacing, wornLook } from '@/theme/tokens.ts';

const t = copy.weekStory;

/** A few days read as a few days, not as a week with holes in it. */
const FEW_DAYS = 3;

/** The sentence. */
export function storyLine(story: WeekStory): string {
  switch (story.key) {
    case 'better':
      return t.better[story.dim];
    case 'good':
      return t.good[story.dim](story.n);
    case 'heavy':
      return story.n >= 2 ? t.heavy(story.n) : t.heavyPlain;
    case 'logged':
      return story.n <= FEW_DAYS ? t.loggedFew(story.n) : t.logged(story.n);
    case 'protein':
    case 'moved':
    case 'kind':
      return t[story.key](story.n);
    case 'every':
    case 'first':
    case 'back':
    case 'quiet':
      return t[story.key];
  }
}

/** The small line under it, when there's something more to say. */
function moreLine(story: WeekStory, numbersOff: boolean): string | null {
  if (story.key === 'better') return numbersOff ? null : t.upFrom(String(story.now), String(story.before));
  if (story.key === 'back' || story.key === 'quiet') return t.stillHere;
  return 'more' in story && story.more > 0 ? t.more(story.more) : null;
}

const weekdayOf = (date: LocalDate) => copy.weekdays[isoWeekday(date) - 1];

/** One day it happened: a flower, or a gold mark in the marble look. */
function DayMark() {
  if (wornLook() !== 'blush') {
    return (
      <View style={styles.gold}>
        <Icon name="checkmark" tint={color.onPrimary} small />
      </View>
    );
  }
  return (
    <Svg width={size.storyMark} height={size.storyMark} viewBox={`0 0 ${DAY_FLOWER_GRID} ${DAY_FLOWER_GRID}`}>
      {DAY_FLOWER.map((p, i) => (
        <Path key={i} d={p.d} fill={flower[p.paint]} stroke={flower.line} strokeWidth={flower.dayWidth} strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

/** A day opening out of its bud: it turns as it grows. In a soft week it only comes up, slowly. */
function Opening({ delayMs, soft, children }: { delayMs: number; soft: boolean; children: ReactNode }) {
  const [open] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const opens = soft
      ? Animated.timing(open, { toValue: 1, duration: duration.clueTurnSoft, delay: delayMs, useNativeDriver: true })
      : Animated.spring(open, { toValue: 1, friction: 5, tension: 60, delay: delayMs, useNativeDriver: true });
    opens.start();
    return () => {
      opens.stop();
      open.setValue(1);
    };
  }, [open, delayMs, soft]);
  return (
    <Animated.View
      style={{
        opacity: open.interpolate({ inputRange: [0, soft ? 1 : 0.2], outputRange: [opacity.none, opacity.full], extrapolate: 'clamp' }),
        transform: soft ? [] : [{ scale: open }, { rotate: open.interpolate({ inputRange: [0, 1], outputRange: ['-100deg', '0deg'] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** How the strip arrives: opening like a story, slowly in a soft week, or simply there. */
interface Arrives {
  opens: boolean;
  soft: boolean;
}

/** The story's seven days, oldest first. Each one appears after the one before it. */
function DayStrip({ today, until, on, levels, dim, opens, soft }: { today: LocalDate; until: LocalDate } & Arrives & ({ on: DayMarks; levels?: undefined; dim?: undefined } | { levels: DayLevels; dim: FeelGoodDim; on?: undefined })) {
  const dates = Array.from({ length: STORY_DAYS }, (_, i) => addDays(until, i - (STORY_DAYS - 1)));
  const said = dates.flatMap((date, i) => {
    if (levels) return levels[i] ? [`${weekdayOf(date)}, ${copy.feelGood.levels[dim][levels[i] - 1]}`] : [];
    return on[i] ? [weekdayOf(date)] : [];
  });
  const marked = dates.map((_, i) => Boolean(levels ? levels[i] : on[i]));
  const step = soft ? duration.weekDaySoft : duration.weekDay;
  const after = (i: number) => duration.weekWait + i * step;
  const last = marked.lastIndexOf(true);
  // One small buzz as each day opens.
  const buzzes = opens && !soft ? marked.flatMap((is, i) => (is ? [after(i)] : [])).join() : '';
  useEffect(() => {
    const timers = buzzes === '' ? [] : buzzes.split(',').map((ms) => setTimeout(() => playHaptic('tick'), Number(ms)));
    return () => timers.forEach(clearTimeout);
  }, [buzzes]);
  const mark = (i: number): ReactNode => {
    const level = levels?.[i];
    const what = level ? <FeelFace level={level} side={size.storyMark} picked={level >= 4} /> : <DayMark />;
    if (!opens) return <FadeIn delayMs={i * duration.barStagger}>{marked[i] ? what : <View style={styles.none} />}</FadeIn>;
    return (
      <>
        <View style={styles.none} />
        {marked[i] ? (
          <View style={styles.over}>
            {i === last && !soft ? wornLook() === 'blush' ? <PetalBurst art={DAY_BLOOMS[flowerOf(today)]} delayMs={after(i) + duration.petalsAfter} toLeft={i >= dates.length / 2} /> : <TickBurst delayMs={after(i) + duration.petalsAfter} /> : null}
            <Opening delayMs={after(i)} soft={soft}>
              {what}
            </Opening>
          </View>
        ) : null}
      </>
    );
  };
  return (
    <View style={styles.strip} testID="week-story-days" accessible accessibilityRole="image" accessibilityLabel={t.strip(said.join('; '))}>
      {dates.map((date, i) => (
        <View key={date} style={[styles.day, i === last ? styles.last : null]}>
          <AppText variant="caption" weight={date === today ? 'bold' : 'semibold'} tone={date === today ? 'accent' : 'secondary'}>
            {weekdayOf(date).slice(0, 1)}
          </AppText>
          <View style={styles.mark}>{mark(i)}</View>
        </View>
      ))}
    </View>
  );
}

/** What the sentence is about, and the days it's true for. `chart` draws them for protein. `opens`: it hasn't been told yet. */
export function WeekStoryCard({ story, today, numbersOff, chart, opens: untold }: { story: WeekStory; today: LocalDate; numbersOff: boolean; chart: ReactNode; opens: boolean }) {
  const more = moreLine(story, numbersOff);
  // How it began is how it goes on: being told doesn't change it halfway.
  const [opens] = useState(untold);
  const soft = softWeek(story);
  const id = storyId(today, story);
  useEffect(() => {
    if (!opens) return;
    const told = setTimeout(() => weekTold(id), duration.weekTold);
    return () => {
      clearTimeout(told);
      weekTold(id);
    };
  }, [opens, id]);
  const days =
    story.key === 'protein' ? (
      chart
    ) : story.key === 'better' || story.key === 'good' ? (
      <DayStrip today={today} until={story.until} levels={story.levels} dim={story.dim} opens={opens} soft={soft} />
    ) : 'on' in story && !(story.key === 'heavy' && story.n < 2) ? (
      <DayStrip today={today} until={story.until} on={story.on} opens={opens} soft={soft} />
    ) : null;
  return (
    <Card style={styles.story} testID="week-story">
      <View style={styles.words}>
        <AppText variant="small" weight="semibold" tone="accent">
          {t.kicker}
        </AppText>
        <FadeIn delayMs={opens ? duration.fast : 0} rise={opens} slow={opens}>
          <AppText variant="title" weight="bold" accessibilityRole="header" testID="week-story-line">
            {storyLine(story)}
          </AppText>
        </FadeIn>
        {more ? (
          <FadeIn delayMs={opens ? duration.weekStep : 0}>
            <AppText tone="secondary" testID="week-story-more">
              {more}
            </AppText>
          </FadeIn>
        ) : null}
      </View>
      {days}
    </Card>
  );
}

interface StepWords {
  title: string;
  line?: string;
  button: string;
  go: () => void;
}

function stepWords(step: WeekStep, { test, food }: Pick<WeekNow, 'test' | 'food'>, wrappedWeek: LocalDate): StepWords {
  const change = test ? copy.weekTest.changes[test.change].title : undefined;
  const push = (path: '/eat' | '/for-you' | '/nutrients' | '/workout' | '/log') => () => router.push(path);
  switch (step.key) {
    case 'seeTest':
      return { title: copy.weekTest.ready, line: change, button: copy.weekTest.see, go: () => openTest() };
    case 'tick':
      return { ...t.steps.tick, line: change, go: () => openTest() };
    case 'why':
      return { ...t.steps.why, go: () => openWhy() };
    case 'change':
      return { title: t.hard[step.dim], line: t.steps.change.title, button: t.steps.change.button, go: () => openTest({ feel: step.dim }) };
    case 'nutrients': {
      const name = copy.feelGood.score.nutrientNames[step.nutrient];
      return { title: food === null ? t.addAny(name) : t.addFood(food, name), button: t.foodsButton, go: push('/nutrients') };
    }
    case 'eat':
    case 'protein':
    case 'spread':
      return { ...t.steps[step.key], go: push('/eat') };
    case 'rest':
      return { ...t.steps.rest, go: push('/for-you') };
    case 'moving':
      return { ...t.steps.moving, go: push('/workout') };
    case 'log':
      return { ...t.steps.log, go: push('/log') };
    case 'story':
      return { ...t.steps.story, go: () => router.push({ pathname: '/wrapped', params: { week: wrappedWeek } }) };
  }
}

/** One thing to do next, and the page's one gold button. */
export function WeekStepCard({ now, wrappedWeek }: { now: WeekNow; wrappedWeek: LocalDate }) {
  const { title, line, button, go } = stepWords(now.step, now, wrappedWeek);
  return (
    <Card style={styles.step} testID="week-step">
      <View style={styles.words}>
        <AppText variant="small" weight="semibold" tone="accent">
          {t.stepKicker}
        </AppText>
        <AppText variant="bodyLarge" weight="semibold" testID="week-step-title">
          {title}
        </AppText>
        {line ? <AppText tone="secondary">{line}</AppText> : null}
      </View>
      <PrimaryButton testID="week-step-go" label={button} onPress={go} />
      {/* No "from" here: that these days were hard is never part of a usage event. */}
      {now.story.key === 'heavy' ? <TextLink testID="week-step-support" label={copy.feelGood.roughAction} onPress={() => router.push('/support')} /> : null}
    </Card>
  );
}

const styles = sheet(() => ({
  // Petals fall past its edge.
  story: { gap: spacing.lg, overflow: 'visible' },
  step: { gap: spacing.md },
  words: { gap: spacing.xxs },
  strip: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', gap: spacing.xs },
  mark: { height: size.storyMark, minWidth: size.storyMark, alignItems: 'center', justifyContent: 'center' },
  over: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  // Its petals fly over the days beside it.
  last: { zIndex: 1 },
  gold: { width: size.storyMark - spacing.xs, height: size.storyMark - spacing.xs, borderRadius: radius.pill, backgroundColor: color.gold, alignItems: 'center', justifyContent: 'center' },
  none: { width: size.labBubbleDot, height: size.labBubbleDot, borderRadius: radius.pill, backgroundColor: color.borderStrong },
}));
