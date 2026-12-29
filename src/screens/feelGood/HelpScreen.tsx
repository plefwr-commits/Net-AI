// Women part 1: a page of help for a new baby, perimenopause, feeling tired, or
// stress and sleep. A few plain tips, dishes to have on repeat, and when a doctor
// is the right person to ask. The perimenopause page also keeps track of hot
// flashes and what goes with them (screens/perimenopause). The baby page has the
// US maternal mental health hotline. Ideas and estimates, never medical advice.

import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { babyNow, stageNeeds } from '@core/baby.ts';
import { dayNumber } from '@core/days.ts';
import { pregnancyQuestionApplies } from '@core/eligibility.ts';
import { foodsForNeeds, HELP_TOPICS, type HelpTopic, helpTopicsFor, TOPIC_NEEDS } from '@core/feelGood.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { copy } from '@/copy/en-US.ts';
import { feelGoodOn, setHelpTopics } from '@/feelGood/feelGood.ts';
import { useFoodsNow } from '@/feelGood/useFoodsNow.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useMovesNow } from '@/move/movesNow.ts';
import { babyDoctor, babyTips } from '@/screens/baby/babyPage.ts';
import { foodCheckFits, SafeFoodRow } from '@/screens/baby/BabyCard.tsx';
import { EndedPage } from '@/screens/baby/EndedPage.tsx';
import { StageCard } from '@/screens/baby/StageCard.tsx';
import { MovesRow } from '@/screens/moves/MovesRow.tsx';
import { MealsRow } from '@/screens/plates/MealsRow.tsx';
import { ChangeTracker } from '@/screens/perimenopause/ChangeTracker.tsx';
import { VisitLink } from '@/screens/visit/VisitLink.tsx';
import { WhyRow } from '@/screens/why/WhyLink.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, spacing } from '@/theme/tokens.ts';
import { visitApplies } from '@/visit/visitPrefs.ts';

import { goBack } from './FoodsTodayScreen.tsx';
import { PickRows } from './parts.tsx';

/** The National Maternal Mental Health Hotline (HRSA), day and night in English and Spanish. */
export const MATERNAL_HOTLINE = 'tel:18338526262';
const DISHES = 3;

type Page = Exclude<HelpTopic, 'cycle'>;

export function HelpScreen() {
  const params = useLocalSearchParams<{ topic?: string }>();
  const foods = useFoodsNow();
  const { moves } = useMovesNow();
  const [justKept, setJustKept] = useState(false);
  const topic = HELP_TOPICS.find((t): t is Page => t !== 'cycle' && t === params.topic) ?? null;
  if (!foods) return <Redirect href="/" />;
  if (!topic) return <Redirect href="/settings/feel-good" />;
  if (foods.waiting) return <HoldingScreen />;

  const { profile, now, prefs, today, data, change, cycle, babyPlan } = foods;
  // Better help 3: the baby page follows where she is.
  const stage = topic === 'baby' ? babyNow(babyPlan, today) : null;
  if (stage?.kind === 'ended') return <EndedPage profile={profile} onBack={goBack} />;
  // Opened from Coach or a link, the page can be kept on the Health tab, which shows help while the check-in is on.
  const checkinOn = feelGoodOn(data.on, profile.sex);
  const canKeep = checkinOn && helpTopicsFor(profile).includes(topic);
  const kept = data.topics.includes(topic);
  const page = copy.feelGood.pages[topic];
  const baby = topic === 'baby' ? copy.feelGood.pages.baby : null;
  const tips = stage ? babyTips(stage) : page.tips;
  const doctor = stage ? babyDoctor(stage) : page.doctor;
  const dishes = foodsForNeeds({
    needs: stage ? stageNeeds(stage) : TOPIC_NEEDS[topic],
    topics: [topic],
    short: [],
    meal: now.meal,
    // The baby page is for pregnancy too, so its dishes are the careful ones until she says the baby is here.
    prefs: topic === 'baby' ? { ...prefs, expecting: stage?.kind !== 'born' } : prefs,
    dayNumber: dayNumber(today),
    count: DISHES,
    // Nothing spicy next to a page about hot flashes, unless her own days say it makes no difference.
    mild: topic === 'perimenopause' && (change?.mildPage ?? true),
  });
  const keep =
    canKeep && !kept ? (
      <SecondaryButton
        testID="help-keep"
        label={copy.feelGood.helpKeep}
        onPress={() => {
          playHaptic('stepDone');
          setJustKept(true);
          void setHelpTopics([...data.topics, topic]);
        }}
      />
    ) : null;
  const keptNote =
    canKeep && kept && justKept ? (
      <AppText variant="small" weight="semibold" tone="accent" align="center" accessibilityLiveRegion="polite" testID="help-kept">
        {copy.feelGood.helpKept}
      </AppText>
    ) : null;
  /** Keeping the perimenopause page is what starts its tracking, so the button sits at the top, with what it does. */
  const onTop = topic === 'perimenopause';
  /** Each page has the meals and the moves it is about. */
  const hers = now.hers && ((baby && now.hers.group !== 'change') || (onTop && now.hers.group === 'change')) ? now.hers : null;
  const herMoves = moves && ((baby && moves.group !== 'change' && moves.onToday) || (onTop && moves.group === 'change')) ? moves : null;

  return (
    <Screen back={goBack} leaveID="help-back">
      <ScreenHeader title={page.title} line={page.line} testID="help-title" />
      {baby && pregnancyQuestionApplies(profile.sex) ? <StageCard profile={profile} plan={babyPlan} today={today} /> : null}
      {baby && (foodCheckFits(stage) || hers || herMoves) ? (
        <LinkGroup>
          {hers ? <MealsRow testID="help-meals" hers={hers} /> : null}
          {foodCheckFits(stage) ? <SafeFoodRow testID="help-safe" /> : null}
          {herMoves ? <MovesRow testID="help-moves" moves={herMoves} /> : null}
        </LinkGroup>
      ) : null}
      {/* On a stressful day, the quickest help comes first. */}
      {topic === 'calm' ? (
        <LinkGroup testID="help-kind">
          <LinkRow testID="help-breathe" icon="flower-outline" title={copy.kind.breatheTitle} line={copy.kind.breaths.settle.detail} onPress={() => router.push('/breathe')} />
          <LinkRow testID="help-for-you" icon="heart-circle-outline" title={copy.kind.title} line={copy.kind.rowLine} onPress={() => router.push('/for-you')} />
          {checkinOn ? <WhyRow dim="calm" testID="help-why" /> : null}
        </LinkGroup>
      ) : null}
      {topic === 'energy' && checkinOn ? (
        <LinkGroup>
          <WhyRow dim="energy" testID="help-why" />
        </LinkGroup>
      ) : null}
      {onTop ? keptNote : null}
      {onTop && keep ? (
        <Card testID="help-offer">
          <AppText variant="bodyLarge" weight="semibold">
            {copy.perimenopause.offerTitle}
          </AppText>
          <AppText tone="secondary">{`${copy.perimenopause.offerLine} ${copy.feelGood.privateNote}`}</AppText>
          {keep}
        </Card>
      ) : null}
      {onTop && change ? <ChangeTracker today={today} change={change} feels={data.days} cycle={cycle} /> : null}
      {onTop && (hers || herMoves) ? (
        <LinkGroup>
          {hers ? <MealsRow testID="help-meals" hers={hers} /> : null}
          {herMoves ? <MovesRow testID="help-moves" moves={herMoves} /> : null}
        </LinkGroup>
      ) : null}
      {tips.length > 0 ? (
        <Card testID="help-tips">
          {stage ? (
            <AppText variant="bodyLarge" weight="semibold" accessibilityRole="header">
              {copy.baby.tipsTitle}
            </AppText>
          ) : null}
          {tips.map((tip) => (
            <View key={tip.title} style={styles.tip}>
              <AppText weight="semibold">{tip.title}</AppText>
              <AppText tone="secondary">{tip.body}</AppText>
            </View>
          ))}
        </Card>
      ) : null}
      {/* With a day of plates of her own, three more dishes would only be in the way. */}
      {dishes.length > 0 && !hers ? (
        <Section title={copy.feelGood.foodsForYou}>
          <PickRows picks={dishes} reasons={false} />
        </Section>
      ) : null}
      {baby ? (
        <Card testID="help-hotline" raised>
          <View style={styles.row}>
            <Icon name="heart" tint={color.accent} />
            <AppText variant="bodyLarge" weight="semibold" style={styles.flex}>
              {baby.hotlineTitle}
            </AppText>
          </View>
          <AppText>{baby.hotlineBody}</AppText>
          <SecondaryButton
            testID="help-hotline-call"
            label={baby.hotlineCall}
            onPress={() => {
              playHaptic('select');
              void Linking.openURL(MATERNAL_HOTLINE).catch(() => {});
            }}
          />
        </Card>
      ) : null}
      <Section title={copy.feelGood.doctorTitle}>
        <Card testID="help-doctor">
          {doctor.map((line) => (
            <View key={line} style={styles.point}>
              <Icon name="medkit-outline" tint={color.accent} small />
              <AppText style={styles.flex}>{line}</AppText>
            </View>
          ))}
        </Card>
        {visitApplies(profile.sex, data.on, cycle.on) ? <VisitLink testID="help-visit" /> : null}
      </Section>
      {onTop ? null : keep}
      {onTop ? null : keptNote}
      {canKeep && kept ? <TextLink testID="help-change" label={copy.feelGood.helpChange} onPress={() => router.push('/settings/feel-good')} /> : null}
      {topic === 'calm' ? <SecondaryButton testID="help-support" label={copy.feelGood.pages.calm.supportLink} onPress={() => router.push('/support')} /> : null}
      <AppText variant="small" tone="secondary">
        {copy.feelGood.estimates}
      </AppText>
    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  tip: { gap: spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  point: { flexDirection: 'row', gap: spacing.sm },
}));
