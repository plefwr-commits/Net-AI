// "Test this for 7 days": she has a guess about how she feels, picks one small
// change, and a week later her own check-ins say how those days felt next to the
// ones before. The one page shows where she is: picking a change, the days as they
// go, the answer, or what she has tested so far.
//
// Made on the phone. Nothing is sent, and opening, starting or finishing one is
// never counted.

import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';

import { FEEL_GOOD_DIMS, type FeelGoodDim } from '@core/feelGood.ts';
import {
  canAddWeek,
  CHANGE_KEYS,
  CHANGE_OF_PATTERN,
  type ChangeKey,
  changesFor,
  changesForFeeling,
  currentTest,
  NEED_DAYS,
  normalNeeded,
  periodInTheWay,
  type TestInput,
  type TestNow,
  testNow,
  type TestResult,
  testResult,
  type WeekTest,
} from '@core/weekTest.ts';
import { type ClueKey, CLUES } from '@core/why.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { Icon } from '@/components/Icon.tsx';
import { FoldRow, LinkGroup } from '@/components/LinkRow.tsx';
import { OpeningFlower } from '@/components/OpeningFlower.tsx';
import { OptionCard } from '@/components/OptionCard.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { copy } from '@/copy/en-US.ts';
import type { FeelNow } from '@/feel/feel.ts';
import { isExpecting } from '@/feelGood/feelGood.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { openPhoneSettings, resyncReminders, setTestNote } from '@/reminders/index.ts';
import { PatternCard } from '@/screens/feel/PatternCard.tsx';
import { goBack } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { VisitLink } from '@/screens/visit/VisitLink.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, size, spacing } from '@/theme/tokens.ts';
import { testInput, useBetterDays } from '@/why/testInput.ts';
import { useWhy } from '@/why/useWhy.ts';
import { addWeek, seeTest, startTest, stopTest, useWeekTests } from '@/why/weekTests.ts';
import { saveVote } from '@/why/why.ts';

import { BeforeAfter, CHANGE_ICON, testStatus, TestWeek, TickChip } from './TestParts.tsx';
import { openWhy } from './WhyLink.tsx';

const t = copy.weekTest;

/** Where a test would start from: a guess, a feeling, or a habit her good days share. */
interface From {
  dim: FeelGoodDim;
  clue: ClueKey | null;
  change: ChangeKey | null;
}

function shortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return copy.time.shortDate(m, d);
}

function Note({ icon, children, testID }: { icon: 'sync-outline' | 'calendar-outline' | 'medkit-outline'; children: string; testID: string }) {
  return (
    <View style={styles.point} testID={testID}>
      <Icon name={icon} tint={color.accent} small />
      <AppText variant="small" tone="secondary" style={styles.flex}>
        {children}
      </AppText>
    </View>
  );
}

function How() {
  return (
    <Section title={t.howTitle}>
      <Card testID="seven-days-how">
        {t.how.map((line, i) => (
          <View key={line} style={styles.point}>
            <AppText weight="bold" tone="accent" style={styles.number}>
              {String(i + 1)}
            </AppText>
            <AppText style={styles.flex}>{line}</AppText>
          </View>
        ))}
      </Card>
    </Section>
  );
}

/** Picking one small change for a guess (or for a feeling, with no guess to start from). */
function Start({ from, input, expecting, note, onStart }: { from: From; input: TestInput; expecting: boolean; note: string | null; onStart: (change: ChangeKey) => void }) {
  const fits = from.clue ? changesFor(from.clue, from.dim) : changesForFeeling(from.dim, expecting);
  const options = from.change && !fits.includes(from.change) ? [from.change, ...fits] : fits;
  const [picked, setPicked] = useState<ChangeKey>(from.change ?? options[0]);
  const need = normalNeeded(input.today, input.feels);
  return (
    <Screen back={goBack} leaveID="seven-days-back" footer={<PrimaryButton testID="seven-days-start" label={t.start} onPress={() => onStart(picked)} />}>
      <ScreenHeader title={t.title} line={t.line} testID="seven-days-title" />
      {note ? (
        <FadeIn>
          <AppText weight="semibold" tone="accent" testID="seven-days-note">
            {note}
          </AppText>
        </FadeIn>
      ) : null}
      <Section title={options.length > 1 ? t.pickTitle : t.oneTitle} line={from.clue ? t.guess(copy.why.clues[from.clue].title) : t.feeling(copy.why.off[from.dim])}>
        <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel={t.pickTitle}>
          {options.map((change) => (
            <OptionCard
              key={change}
              testID={`seven-days-change-${change}`}
              icon={CHANGE_ICON[change]}
              title={t.changes[change].title}
              detail={t.changes[change].line}
              selected={picked === change}
              onPress={() => {
                playHaptic('select');
                setPicked(change);
              }}
            />
          ))}
        </View>
        {periodInTheWay(input.today, input.cycle) ? (
          <Note icon="sync-outline" testID="seven-days-month-soon">
            {t.monthSoon}
          </Note>
        ) : null}
        {need > 0 ? (
          <Note icon="calendar-outline" testID="seven-days-normal-first">
            {t.normalFirst(need)}
          </Note>
        ) : null}
      </Section>
      <How />
    </Screen>
  );
}

/** One quiet note a day, only when asked for. There are no phone notes on the web link. */
function Remind({ test }: { test: WeekTest }) {
  const [blocked, setBlocked] = useState(false);
  if (Platform.OS === 'web') return null;
  return (
    <Card testID="seven-days-remind-card">
      <Toggle
        testID="seven-days-remind"
        label={t.remind}
        detail={t.remindLine}
        value={test.remind}
        onChange={(on) => {
          playHaptic('select');
          setBlocked(false);
          void (async () => setBlocked((await setTestNote(on)) === 'blocked'))();
        }}
      />
      {test.remind && blocked ? (
        <View style={styles.words}>
          <AppText variant="small" tone="secondary" testID="seven-days-remind-blocked">
            {copy.settings.remindersBlocked}
          </AppText>
          <TextLink inline testID="seven-days-remind-settings" label={copy.settings.openPhoneSettings} onPress={openPhoneSettings} />
        </View>
      ) : null}
    </Card>
  );
}

/** The days as they go. */
function Going({ now, answered, today, past, onStopped }: { now: TestNow; /** Today's check-in is in. */ answered: boolean; today: string; past: ReactNode; onStopped: () => void }) {
  const [asking, setAsking] = useState(false);
  const { test, state } = now;
  return (
    <Screen back={goBack} leaveID="seven-days-back">
      <ScreenHeader kicker={testStatus(now)} kickerTestID="seven-days-status" title={t.titleOn} testID="seven-days-title" />
      <Card testID="seven-days-going">
        <View>
          <AppText variant="bodyLarge" weight="semibold" testID="seven-days-change">
            {t.changes[test.change].title}
          </AppText>
          <AppText tone="secondary">{t.changes[test.change].line}</AppText>
        </View>
        {state === 'on' ? (
          <View style={styles.going}>
            <TestWeek now={now} />
            <TickChip now={now} today={today} testID="seven-days-did" />
            {now.day > 1 ? (
              <AppText variant="small" tone="secondary">
                {t.fix}
              </AppText>
            ) : null}
            {answered ? null : <TextLink inline testID="seven-days-answer" label={t.answerToday} onPress={() => router.dismissTo('/home')} />}
          </View>
        ) : null}
        {state === 'normal' ? <AppText testID="seven-days-normal">{t.normalLine(now.need)}</AppText> : null}
      </Card>
      {state === 'normal' ? null : <Remind test={test} />}
      <How />
      {asking ? (
        <FadeIn>
          <Card testID="seven-days-stop-ask">
            <AppText weight="semibold">{t.stopAsk}</AppText>
            <View style={styles.links}>
              <TextLink inline testID="seven-days-stop-no" label={t.stopNo} onPress={() => setAsking(false)} />
              <TextLink
                inline
                tone="muted"
                testID="seven-days-stop-yes"
                label={t.stopYes}
                onPress={() => {
                  playHaptic('select');
                  onStopped();
                }}
              />
            </View>
          </Card>
        </FadeIn>
      ) : (
        <TextLink inline tone="muted" testID="seven-days-stop" label={t.stop} onPress={() => setAsking(true)} />
      )}
      {past}
    </Screen>
  );
}

/** All seven are behind her: the answer opens with a tap. */
function Ready({ now, onSee }: { now: TestNow; onSee: () => void }) {
  return (
    <Screen back={goBack} leaveID="seven-days-back" footer={<PrimaryButton testID="seven-days-see" label={t.see} onPress={onSee} />}>
      <ScreenHeader kicker={t.changes[now.test.change].title} title={t.ready} line={t.readyLine} testID="seven-days-title" />
      <Card testID="seven-days-ready">
        <TestWeek now={now} />
        <AppText variant="small" tone="secondary">
          {t.fix}
        </AppText>
      </Card>
    </Screen>
  );
}

function verdictLine(test: Pick<WeekTest, 'dim'>, r: TestResult): string {
  const better = t.better[test.dim];
  switch (r.verdict) {
    case 'helped':
      return t.helped(better);
    case 'maybe':
      return t.maybe(better);
    case 'same':
      return t.same;
    case 'worse':
      return t.worse;
    case 'few':
      return r.short === 'done' ? t.fewDone(r.done) : t.fewFelt(Math.min(r.before.felt.length, r.during.felt.length), NEED_DAYS);
  }
}

/** What the days said, with the days themselves under it. */
function Said({ test, result, drawn = false }: { test: WeekTest; result: TestResult; drawn?: boolean }) {
  return (
    <View style={styles.said}>
      <AppText testID="seven-days-said">{verdictLine(test, result)}</AppText>
      {result.before.felt.length > 0 && result.during.felt.length > 0 ? (
        <View style={styles.words}>
          <AppText variant="small" weight="semibold">
            {copy.feelGood.dims[test.dim]}
          </AppText>
          <BeforeAfter result={result} dim={test.dim} drawn={drawn} />
          <AppText variant="small" tone="secondary">
            {`${t.chartNote} ${t.doneDays(result.done, result.during.of)}.`}
          </AppText>
        </View>
      ) : null}
      {result.also ? (
        <View testID="seven-days-also">
          <AppText variant="small" weight="semibold" tone="accent">
            {t.alsoTitle}
          </AppText>
          <AppText>{t.also(t.better[result.also])}</AppText>
        </View>
      ) : null}
      {result.month ? (
        <Note icon="sync-outline" testID="seven-days-month">
          {result.month === 'during' ? t.monthDuring : t.monthBefore}
        </Note>
      ) : null}
    </View>
  );
}

/** A flower opens when it looks like it helped. Every other answer is simply said. */
function Bloom() {
  const reduceMotion = useReduceMotion();
  const [open] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const anim = Animated.timing(open, { toValue: 1, duration: duration.labReveal, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [open, reduceMotion]);
  return (
    <View style={styles.bloom} testID="seven-days-bloom">
      <OpeningFlower open={open} side={size.flowerSmall} />
    </View>
  );
}

function Answer({ test, result, withBaby, onMore }: { test: WeekTest; result: TestResult; withBaby: boolean; onMore: () => void }) {
  const helped = result.verdict === 'helped';
  const doctor = test.dim === 'mood' && withBaby ? copy.why.doctor.moodBaby[0] : copy.why.doctor[test.dim][0];
  return (
    <Screen back={goBack} leaveID="seven-days-back" flower={!helped}>
      {helped ? <Bloom /> : null}
      <ScreenHeader kicker={t.changes[test.change].title} title={t.verdicts[result.verdict]} align={helped ? 'center' : 'left'} testID="seven-days-verdict" />
      <Card testID="seven-days-answer-card">
        <Said test={test} result={result} drawn />
      </Card>
      {result.still ? (
        <Section title={copy.feelGood.doctorTitle}>
          <Card testID="seven-days-doctor">
            <Note icon="medkit-outline" testID="seven-days-doctor-line">
              {doctor}
            </Note>
          </Card>
          <VisitLink testID="seven-days-visit" />
        </Section>
      ) : null}
      <View style={styles.words}>
        {canAddWeek(test, result.verdict) ? <SecondaryButton testID="seven-days-more" label={t.more} onPress={onMore} /> : null}
        <TextLink testID="seven-days-another" label={t.another} onPress={() => openWhy(test.dim)} />
      </View>
      <AppText variant="small" tone="secondary">
        {`${copy.why.note} ${copy.why.privateNote}`}
      </AppText>
    </Screen>
  );
}

/** Everything she has tested, newest first. Each opens what its days said, while the phone still has them. */
function Past({ tests, input, feel }: { tests: readonly WeekTest[]; input: TestInput; feel: FeelNow }) {
  const seen = tests.filter((x) => x.verdict !== null);
  // Experiments from the Food and feel lab, from before this page.
  if (seen.length === 0 && feel.past.length === 0) return null;
  return (
    <Section title={t.pastTitle}>
      <LinkGroup testID="seven-days-past">
        {seen.map((test) => {
          const result = testResult(test, input);
          const verdict = test.verdict ?? 'few';
          return (
            <FoldRow
              key={test.asked}
              testID={`seven-days-past-${test.asked}`}
              icon={CHANGE_ICON[test.change]}
              iconTone={verdict === 'helped' ? 'accent' : 'default'}
              title={t.changes[test.change].title}
              line={t.pastLine(t.verdicts[verdict], shortDate(test.asked))}
            >
              <Card>{result && result.verdict === verdict ? <Said test={test} result={result} /> : <AppText>{t.changes[test.change].line}</AppText>}</Card>
            </FoldRow>
          );
        })}
        {feel.past.map((run) => (
          <FoldRow
            key={`lab-${run.start}`}
            testID={`seven-days-lab-${run.start}`}
            icon="flask-outline"
            title={copy.feel.experiments[run.key].name}
            line={t.pastLine(copy.feel.verdicts[run.outcome?.verdict ?? 'thin'], shortDate(run.start))}
          >
            <Card>
              <AppText>{copy.feel.experiments[run.key].what}</AppText>
            </Card>
          </FoldRow>
        ))}
      </LinkGroup>
    </Section>
  );
}

export function SevenDaysScreen() {
  const params = useLocalSearchParams<{ feel?: string; clue?: string; change?: string }>();
  const why = useWhy();
  const { tests, loaded } = useWeekTests();
  const better = useBetterDays(why);
  const [shown, setShown] = useState<{ test: WeekTest; result: TestResult } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [from, setFrom] = useState<From | null>(() => {
    const dim = FEEL_GOOD_DIMS.find((d) => d === params.feel);
    return dim ? { dim, clue: CLUES.find((c) => c === params.clue) ?? null, change: CHANGE_KEYS.find((c) => c === params.change) ?? null } : null;
  });
  if (!why || !better) return <Redirect href="/" />;
  if (why.waiting || !loaded) return <HoldingScreen />;

  const { foods } = why;
  const { today, profile, data } = foods;
  const input = testInput(why);
  const expecting = isExpecting(profile, data.topics);
  const current = currentTest(tests);

  if (shown) {
    return (
      <Answer
        test={shown.test}
        result={shown.result}
        withBaby={expecting}
        onMore={() => {
          playHaptic('milestone');
          setShown(null);
          void addWeek(today).then(resyncReminders);
        }}
      />
    );
  }

  if (current) {
    const now = testNow(current, input);
    if (now.state === 'ready') {
      return (
        <Ready
          now={now}
          onSee={() => {
            const result = testResult(current, input);
            if (!result) return;
            playHaptic(result.verdict === 'helped' ? 'proteinWin' : 'milestone');
            setShown({ test: current, result });
            void seeTest(result.verdict);
          }}
        />
      );
    }
    return (
      <Going
        now={now}
        answered={foods.now.day !== null}
        today={today}
        past={<Past tests={tests} input={input} feel={better} />}
        onStopped={() => {
          setFrom(null);
          setNote(t.stopped);
          void stopTest().then(resyncReminders);
        }}
      />
    );
  }

  // A guess that a week can't settle has nothing to pick, so it starts from the feeling.
  const start = from && from.clue && changesFor(from.clue, from.dim).length === 0 ? { ...from, clue: null } : from;
  if (start) {
    return (
      <Start
        key={`${start.dim}-${start.clue ?? ''}-${start.change ?? ''}`}
        from={start}
        input={input}
        expecting={expecting}
        note={note}
        onStart={(change) => {
          playHaptic('milestone');
          setNote(null);
          void startTest({ change, dim: start.dim, clue: start.clue }, today);
          // Testing a guess is saying that it sounds right.
          if (start.clue) void saveVote({ date: today, dim: start.dim, clue: start.clue, yes: true });
        }}
      />
    );
  }

  return (
    <Screen back={goBack} leaveID="seven-days-back" footer={<PrimaryButton testID="seven-days-why" label={copy.why.open} onPress={() => openWhy()} />}>
      <ScreenHeader title={t.idleTitle} line={t.idleLine} testID="seven-days-title" />
      {note ? (
        <FadeIn>
          <AppText weight="semibold" tone="accent" testID="seven-days-note">
            {note}
          </AppText>
        </FadeIn>
      ) : null}
      <Past tests={tests} input={input} feel={better} />
      {better.patterns.length > 0 ? (
        <Section title={copy.feel.patternsTitle} line={copy.feel.patternsBody} testID="seven-days-patterns">
          {better.patterns.map((p) => {
            const change = CHANGE_OF_PATTERN[p.key];
            return <PatternCard key={p.key} pattern={p} onTest={change ? () => setFrom({ dim: p.dim, clue: null, change }) : null} />;
          })}
        </Section>
      ) : null}
      <How />
    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  words: { gap: spacing.sm },
  options: { gap: spacing.sm },
  point: { flexDirection: 'row', gap: spacing.sm },
  number: { minWidth: size.iconSm },
  going: { gap: spacing.md, paddingTop: spacing.xs },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xl },
  bloom: { alignItems: 'center' },
  said: { gap: spacing.lg },
}));
