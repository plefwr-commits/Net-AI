// Why do I feel like this? What felt low today, up to three things she noted that
// may be behind it (with her own days next to them, once they say something), one
// small thing to do about it, and when it's one for a doctor. Each clue comes on a
// card to turn over (ClueCard), and she has the last word on it: "Not this time"
// puts one away and brings the next.
//
// Made on the phone from what it already has. Nothing is sent, and opening it or
// answering it is never counted.

import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { CALL_SIGNS } from '@core/baby.ts';
import { weekStart } from '@core/days.ts';
import { feelSlot } from '@core/feel.ts';
import { FEEL_GOOD_DIMS, type FeelGoodDim, type FeelLevel, helpTopicsFor, roughPatch } from '@core/feelGood.ts';
import { bouquetOf, hardDay, kindDay } from '@core/kindness.ts';
import type { LocalDate } from '@core/types.ts';
import { changesFor, currentTest, lastTestOf, testNow } from '@core/weekTest.ts';
import { type ClueKey, feelsOff, OWN_DAYS, type SmallThing, type Why, whyFor } from '@core/why.ts';

import { PEONY } from '@/art/flowers.ts';
import { useCheckins } from '@/checkin/dayCheckin.ts';
import { AppText } from '@/components/AppText.tsx';
import { Bouquet } from '@/components/Bouquet.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { PetalBurst } from '@/components/PetalBurst.tsx';
import { PopIn } from '@/components/PopIn.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { copy } from '@/copy/en-US.ts';
import { bodyToday } from '@/feelGood/body.ts';
import { useTried } from '@/firstWeek/firstWeek.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { doKindThing, type KindData, undoKindThing } from '@/kind/kind.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { CallLine } from '@/screens/baby/CallLine.tsx';
import { FeelGoodQuestions } from '@/screens/feelGood/FeelGoodCard.tsx';
import { goBack } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { RoughPatchCard } from '@/screens/feelGood/RoughPatchCard.tsx';
import { doneLine } from '@/screens/kind/parts.tsx';
import { VisitLink } from '@/screens/visit/VisitLink.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { visitApplies } from '@/visit/visitPrefs.ts';
import { testInput, useBetterDays } from '@/why/testInput.ts';
import { useWhy } from '@/why/useWhy.ts';
import { useWeekTests } from '@/why/weekTests.ts';
import { clueID, saveVote, useTurned } from '@/why/why.ts';

import { ClueCard } from './ClueCard.tsx';
import { openTest, TestLine } from './TestParts.tsx';

const t = copy.why;

const DIMS: readonly FeelGoodDim[] = ['energy', 'mood', 'calm', 'gut', 'sleep'];

/** What feels off: one at a time, starting with what was lowest today. */
function OffChips({ value, onPick }: { value: FeelGoodDim | null; onPick: (dim: FeelGoodDim) => void }) {
  return (
    <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t.offTitle}>
      {DIMS.map((dim) => {
        const on = value === dim;
        return (
          <Pressable
            key={dim}
            testID={`why-off-${dim}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            onPress={() => {
              playHaptic('select');
              onPick(dim);
            }}
            style={({ pressed }) => [styles.chip, on ? styles.chipOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <AppText variant="small" weight="semibold">
              {t.off[dim]}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const eatFor = (clue: ClueKey | null): 'any' | 'iron' | 'fiber' => (clue === 'iron' || clue === 'heavy' ? 'iron' : clue === 'fiber' ? 'fiber' : 'any');

/** One thing to do about it, with one button. A gesture adds a flower to the week's bouquet, like the ones on Time for you. */
function SmallCard({ small, lead, today, kind, soft }: { small: SmallThing; lead: ClueKey | null; today: LocalDate; kind: KindData; soft: boolean }) {
  // Done just now, so the bouquet arrives with a few petals. On a hard day it only fades in.
  const [justDid, setJustDid] = useState(false);
  if (small.kind === 'gesture' && kindDay(kind.days, today).kind === small.key) {
    return (
      <Card testID="why-small-done">
        <View style={styles.done}>
          {justDid ? (
            <View>
              {soft ? null : <PetalBurst art={PEONY} />}
              <PopIn soft={soft}>
                <Bouquet blooms={bouquetOf(kind.days, weekStart(today)).blooms} side={size.bouquetSmall} />
              </PopIn>
            </View>
          ) : (
            <Bouquet blooms={bouquetOf(kind.days, weekStart(today)).blooms} side={size.bouquetSmall} />
          )}
          <View style={styles.words}>
            <AppText variant="bodyLarge" weight="semibold">
              {copy.kind.doneTitle}
            </AppText>
            <AppText tone="secondary">{doneLine(today)}</AppText>
            <TextLink
              inline
              testID="why-undo"
              label={copy.kind.undo}
              onPress={() => {
                setJustDid(false);
                void undoKindThing(today);
              }}
            />
          </View>
        </View>
      </Card>
    );
  }
  const { title, line } = small.kind === 'gesture' ? copy.kind.things[small.key] : small.kind === 'breathe' ? { title: copy.kind.breaths.quick.title, line: copy.kind.breaths.quick.detail } : t.eat[eatFor(lead)];
  return (
    <Card testID={`why-small-${small.kind}`}>
      <FadeIn key={title} style={styles.words}>
        <AppText variant="bodyLarge" weight="semibold" testID="why-small-title">
          {title}
        </AppText>
        <AppText tone="secondary">{line}</AppText>
      </FadeIn>
      {small.kind === 'gesture' ? (
        <PrimaryButton
          testID="why-did"
          label={copy.kind.did}
          onPress={() => {
            playHaptic('milestone');
            setJustDid(true);
            void doKindThing(today, small.key);
          }}
        />
      ) : small.kind === 'breathe' ? (
        <PrimaryButton testID="why-breathe" label={copy.kind.start} onPress={() => router.push({ pathname: '/breathe', params: { kind: 'quick' } })} />
      ) : (
        <PrimaryButton testID="why-foods" label={copy.feelGood.seeFoods} onPress={() => router.push('/foods-today')} />
      )}
    </Card>
  );
}

/** Nothing she noted fits, or she put all of it away. */
function NothingCard({ dim, putAway }: { dim: FeelGoodDim; putAway: boolean }) {
  return (
    <Card testID="why-none">
      <AppText variant="bodyLarge" weight="semibold">
        {putAway ? t.noneLeftTitle : t.noneTitle}
      </AppText>
      <AppText tone="secondary">{putAway ? t.noneLeftLine : t.noneLines[dim]}</AppText>
    </Card>
  );
}

export function WhyScreen() {
  useTried('why');
  const params = useLocalSearchParams<{ feel?: string }>();
  const now = useWhy();
  const turned = useTurned();
  const reduceMotion = useReduceMotion();
  const checkins = useCheckins();
  const { tests, loaded } = useWeekTests();
  const better = useBetterDays(now);
  const [picked, setPicked] = useState<FeelGoodDim | null>(() => FEEL_GOOD_DIMS.find((d) => d === params.feel) ?? null);
  if (!now) return <Redirect href="/" />;
  if (now.waiting || !loaded) return <HoldingScreen />;

  const { foods, input, votes, kind, anyThing } = now;
  const { profile, data, today, minutes, cycle, cycleNow, change, baby } = foods;
  const { day } = foods.now;

  if (!day) {
    return (
      <Screen back={goBack} leaveID="why-back">
        <ScreenHeader title={t.title} line={t.lineAsk} testID="why-title" />
        <Card testID="why-ask">
          <FeelGoodQuestions flower={false} today={today} slot={feelSlot(minutes)} sleep={(checkins[today]?.quality as FeelLevel | undefined) ?? null} body={bodyToday(cycle, cycleNow, change, baby, today)} />
        </Card>
      </Screen>
    );
  }

  const off = feelsOff(day);
  const dim = picked ?? off[0] ?? null;
  const why: Why | null = dim ? whyFor(dim, input, votes, anyThing) : null;
  const lead = why ? ((why.clues.find((c) => c.yes) ?? why.clues[0])?.key ?? null) : null;
  const withBaby = profile.pregnantOrBreastfeeding || baby.now !== null;
  // Following a cycle is what most often adds a clue, for someone who doesn't yet.
  const offerCycle = !cycle.on && !withBaby && helpTopicsFor(profile).includes('cycle') && !data.topics.includes('perimenopause');
  const heavyHeart = dim === 'mood' || dim === 'calm';
  // Several heavy days in a row: people to talk to come first, whatever she picked.
  const rough = roughPatch(data.days, today);
  // On a day like that nothing on this page waits for a tap.
  const soft = rough || hardDay(day);
  // What the page says about all of them waits until they're all face up.
  const allUp = reduceMotion || (why !== null && dim !== null && why.clues.every((c) => c.yes || turned.has(clueID(today, dim, c.key))));
  // Right away when one was put away: nothing is turning over then.
  const afterTurn = why && why.putAway > 0 ? 0 : duration.clueTurn;
  const testing = currentTest(tests);
  // One test at a time, and on several heavy days in a row none is offered: people to talk to come first.
  const canTest = testing === null && !(rough && heavyHeart);
  const testFor = (clue: ClueKey) => (dim && testing?.clue === clue && testing.dim === dim ? 'now' : canTest && dim && changesFor(clue, dim).length > 0 ? 'can' : null);
  const nothingToTest = canTest && why !== null && !why.clues.some((c) => testFor(c.key) !== null);
  const doctor = dim === 'mood' ? (withBaby ? t.doctor.moodBaby : input.cycle ? t.doctor.mood : t.doctor.mood.slice(0, 1)) : dim ? t.doctor[dim] : [];

  return (
    <Screen back={goBack} leaveID="why-back">
      <ScreenHeader title={t.title} line={dim ? t.line : t.lineGood} testID="why-title" />
      {baby.signs.some((s) => CALL_SIGNS.includes(s)) ? <CallLine /> : null}
      <Section title={t.offTitle}>
        <OffChips value={dim} onPick={setPicked} />
      </Section>
      {rough ? <RoughPatchCard testID="why" /> : null}
      {testing ? (
        <Card testID="why-test-going">
          <TestLine now={testNow(testing, testInput(now))} today={today} first />
        </Card>
      ) : null}

      {why && dim ? (
        <>
          <Section title={t.cluesTitle} testID="why-clues">
            {why.clues.length > 0 ? why.clues.map((clue, i) => <ClueCard key={`${dim}-${clue.key}`} place={i} soft={soft} clue={clue} dim={dim} today={today} test={testFor(clue.key)} last={lastTestOf(tests, clue.key, dim)} />) : <NothingCard dim={dim} putAway={why.putAway > 0} />}
            {nothingToTest && allUp ? (
              <FadeIn delayMs={afterTurn}>
                <SecondaryButton testID="why-test-any" label={copy.weekTest.buttonAny} leading={<Icon name="flask-outline" tint={color.accent} small />} onPress={() => openTest({ feel: dim })} />
              </FadeIn>
            ) : null}
            {why.clues.length === 0 && offerCycle ? (
              <LinkGroup>
                <LinkRow testID="why-cycle" icon="sync-outline" title={t.cycleRow} line={t.cycleLine} onPress={() => router.push('/cycle')} />
              </LinkGroup>
            ) : null}
            {why.ruledOut.length > 0 && allUp ? (
              <FadeIn delayMs={afterTurn}>
                <Card testID="why-ruled-out">
                  <AppText weight="semibold">{t.ruledOutTitle}</AppText>
                  {why.ruledOut.map((key) => (
                    <View key={key}>
                      <AppText variant="small" weight="semibold">
                        {t.clues[key].title}
                      </AppText>
                      <AppText variant="small" tone="secondary">
                        {t.ruledOut}
                      </AppText>
                    </View>
                  ))}
                </Card>
              </FadeIn>
            ) : null}
            {why.putAway > 0 ? (
              <TextLink
                inline
                testID="why-bring-back"
                label={t.bringBack}
                onPress={() => {
                  playHaptic('select');
                  void (async () => {
                    for (const v of votes.filter((x) => x.date === today && x.dim === dim && !x.yes)) await saveVote({ date: today, dim, clue: v.clue, yes: null });
                  })();
                }}
              />
            ) : null}
            {data.days.length < OWN_DAYS ? (
              <AppText variant="small" tone="secondary" testID="why-learning">
                {t.learning(OWN_DAYS, data.days.length)}
              </AppText>
            ) : null}
          </Section>

          <Section title={t.smallTitle}>
            <SmallCard small={why.small} lead={lead} today={today} kind={kind} soft={soft} />
          </Section>

          <Section title={copy.feelGood.doctorTitle}>
            <Card testID="why-doctor">
              {doctor.map((line) => (
                <View key={line} style={styles.point}>
                  <Icon name="medkit-outline" tint={color.accent} small />
                  <AppText style={styles.flex}>{line}</AppText>
                </View>
              ))}
            </Card>
            {visitApplies(profile.sex, data.on, cycle.on) ? <VisitLink testID="why-visit" /> : null}
          </Section>
        </>
      ) : null}

      <LinkGroup>
        {withBaby ? <LinkRow testID="why-baby" icon="heart-outline" title={t.babyRow} line={t.babyLine} onPress={() => router.push({ pathname: '/help', params: { topic: 'baby' } })} /> : null}
        {heavyHeart && !rough ? <LinkRow testID="why-support" icon="heart-circle-outline" title={copy.kind.support} line={copy.kind.supportLine} onPress={() => router.push('/support')} /> : null}
        {/* The test that's going has its own card above, and with nothing to show yet there's no page to open. */}
        {!testing && better && (tests.length > 0 || better.past.length > 0 || better.patterns.length > 0) ? (
          <LinkRow testID="why-helps" icon="flask-outline" title={copy.weekTest.idleTitle} line={copy.weekTest.pastRow} onPress={() => openTest()} />
        ) : null}
        <LinkRow testID="why-coach" icon="chatbubble-ellipses-outline" title={t.coachTitle} line={copy.feelGood.coachLine} onPress={() => router.push({ pathname: '/coach', params: { ask: dim ?? 'good' } })} />
      </LinkGroup>
      <AppText variant="small" tone="secondary">
        {`${t.note} ${t.privateNote}`}
      </AppText>
    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  chipOn: { borderColor: color.borderGold, backgroundColor: color.chosen },
  words: { flex: 1, gap: spacing.xxs },
  done: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  point: { flexDirection: 'row', gap: spacing.sm },
}));
