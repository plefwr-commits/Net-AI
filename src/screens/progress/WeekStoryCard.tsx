// The top of Progress: one sentence about her last seven days with those days
// drawn under it, then one next step. The days are flowers in the blush look and
// gold marks in the marble one; for a sentence about a feeling they're her own
// check-ins, as faces, and for protein they're the week's bars.

import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { addDays, isoWeekday } from '@core/days.ts';
import type { FeelGoodDim } from '@core/feelGood.ts';
import type { LocalDate } from '@core/types.ts';
import { type DayLevels, type DayMarks, STORY_DAYS, type WeekStep, type WeekStory } from '@core/weekStory.ts';

import { DAY_FLOWER, DAY_FLOWER_GRID } from '@/art/flowers.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FeelFace } from '@/components/FeelFace.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import type { WeekNow } from '@/progress/weekNow.ts';
import { openTest } from '@/screens/why/TestParts.tsx';
import { openWhy } from '@/screens/why/WhyLink.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, flower, radius, size, spacing, wornLook } from '@/theme/tokens.ts';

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

/** The story's seven days, oldest first. Each one appears after the one before it. */
function DayStrip({ today, until, on, levels, dim }: { today: LocalDate; until: LocalDate } & ({ on: DayMarks; levels?: undefined; dim?: undefined } | { levels: DayLevels; dim: FeelGoodDim; on?: undefined })) {
  const dates = Array.from({ length: STORY_DAYS }, (_, i) => addDays(until, i - (STORY_DAYS - 1)));
  const said = dates.flatMap((date, i) => {
    if (levels) return levels[i] ? [`${weekdayOf(date)}, ${copy.feelGood.levels[dim][levels[i] - 1]}`] : [];
    return on[i] ? [weekdayOf(date)] : [];
  });
  const mark = (i: number): ReactNode => {
    const level = levels?.[i];
    if (level) return <FeelFace level={level} side={size.storyMark} picked={level >= 4} />;
    return on?.[i] ? <DayMark /> : <View style={styles.none} />;
  };
  return (
    <View style={styles.strip} testID="week-story-days" accessible accessibilityRole="image" accessibilityLabel={t.strip(said.join('; '))}>
      {dates.map((date, i) => (
        <View key={date} style={styles.day}>
          <AppText variant="caption" weight={date === today ? 'bold' : 'semibold'} tone={date === today ? 'accent' : 'secondary'}>
            {weekdayOf(date).slice(0, 1)}
          </AppText>
          <FadeIn delayMs={i * duration.barStagger} style={styles.mark}>
            {mark(i)}
          </FadeIn>
        </View>
      ))}
    </View>
  );
}

/** What the sentence is about, and the days it's true for. `chart` draws them for protein. */
export function WeekStoryCard({ story, today, numbersOff, chart }: { story: WeekStory; today: LocalDate; numbersOff: boolean; chart: ReactNode }) {
  const more = moreLine(story, numbersOff);
  const days =
    story.key === 'protein' ? (
      chart
    ) : story.key === 'better' || story.key === 'good' ? (
      <DayStrip today={today} until={story.until} levels={story.levels} dim={story.dim} />
    ) : 'on' in story && !(story.key === 'heavy' && story.n < 2) ? (
      <DayStrip today={today} until={story.until} on={story.on} />
    ) : null;
  return (
    <Card style={styles.story} testID="week-story">
      <View style={styles.words}>
        <AppText variant="small" weight="semibold" tone="accent">
          {t.kicker}
        </AppText>
        <AppText variant="title" weight="bold" accessibilityRole="header" testID="week-story-line">
          {storyLine(story)}
        </AppText>
        {more ? (
          <AppText tone="secondary" testID="week-story-more">
            {more}
          </AppText>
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
  story: { gap: spacing.lg },
  step: { gap: spacing.md },
  words: { gap: spacing.xxs },
  strip: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', gap: spacing.xs },
  mark: { height: size.storyMark, alignItems: 'center', justifyContent: 'center' },
  gold: { width: size.storyMark - spacing.xs, height: size.storyMark - spacing.xs, borderRadius: radius.pill, backgroundColor: color.gold, alignItems: 'center', justifyContent: 'center' },
  none: { width: size.labBubbleDot, height: size.labBubbleDot, borderRadius: radius.pill, backgroundColor: color.borderStrong },
}));
