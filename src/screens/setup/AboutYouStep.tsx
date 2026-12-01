// Setup step 2, one question per card (Stage 10): a first name (Stage 11), who
// it's for, birthday wheels, a height ruler, a weight ruler, daily life, then
// what matters most and how they eat (Stage 11, both optional). A row of step orbs fills as
// each is answered, with a little "Nice." pop, a haptic and a sound. The age
// check still runs on Continue, before any user record exists.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { cleanName } from '@core/personal.ts';

import { track } from '@/analytics/index.ts';
import { ensureGuest } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { appNow } from '@/lib/time.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { ActivityField, SexField } from './BodyFields.tsx';
import { BirthField, HeightField, UnitsField, WeightField } from './BodyPickers.tsx';
import { EatingField, FocusField, NameField } from './PersonalFields.tsx';
import { setupDraftStore, useSetupDraft } from './draftStore.ts';
import { type AboutCard, aboutCards, canContinue, cardAnswered, completeAboutYou } from './setupFlow.ts';

const CARD_ICON: Record<AboutCard, IconName> = {
  name: 'hand-left',
  you: 'happy',
  birth: 'gift',
  height: 'body',
  weight: 'barbell',
  activity: 'walk',
  focus: 'compass',
  eating: 'leaf',
};

function StepOrbs({ count, current }: { count: number; current: number }) {
  return (
    <View style={styles.orbs} accessible accessibilityLabel={copy.setup.stepDots(current + 1, count)}>
      {Array.from({ length: count }, (_, i) =>
        i < current ? (
          <LinearGradient key={i} colors={gradient.energy} style={styles.orb} testID={`step-orb-done-${i}`}>
            <Icon name="checkmark" tint={color.onPrimary} />
          </LinearGradient>
        ) : (
          <View key={i} style={[styles.orb, i === current ? styles.orbNow : styles.orbLater]} />
        ),
      )}
    </View>
  );
}

export function AboutYouStep() {
  const draft = useSetupDraft();
  const reduceMotion = useReduceMotion();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const [cheer, setCheer] = useState<{ text: string; n: number } | null>(null);
  const [slide] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(0));
  const today = appNow().date;
  const onChange = (update: Parameters<typeof setupDraftStore.set>[0]) => setupDraftStore.set(update);

  const cards = aboutCards(draft);
  const at = Math.min(index, cards.length - 1);
  const card = cards[at];
  const last = at === cards.length - 1;

  // Each new card slides in; each answer pops a word over the orbs.
  useEffect(() => {
    if (reduceMotion) return;
    slide.setValue(1);
    const move = Animated.timing(slide, { toValue: 0, duration: duration.stepIn, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [at, slide, reduceMotion]);
  useEffect(() => {
    if (!cheer || reduceMotion) return;
    pop.setValue(0);
    const run = Animated.timing(pop, { toValue: 1, duration: duration.float, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [cheer, pop, reduceMotion]);

  function next() {
    playHaptic('stepDone');
    playSound('quest');
    const name = cleanName(draft.name);
    const text = card === 'name' && name ? copy.setup.nameCheer(name) : copy.setup.cardDone[at % copy.setup.cardDone.length];
    setCheer({ text, n: (cheer?.n ?? 0) + 1 });
    setIndex(at + 1);
  }

  async function onContinue() {
    setBusy(true);
    setFailed(false);
    const result = await completeAboutYou(setupDraftStore.get(), {
      today,
      ensureGuest: async () => ({ userId: (await ensureGuest()).userId }),
      saveProfile,
      cacheProfile,
      track,
    });
    setBusy(false);
    if (result.status === 'blocked_age') router.replace('/setup/not-available');
    else if (result.status === 'done') router.replace('/setup/reveal');
    else if (result.status === 'failed') setFailed(true);
  }

  const answered = cardAnswered(card, draft, today);
  // The optional cards read "Skip for now" until something is picked.
  const skippable =
    (card === 'name' && cleanName(draft.name) === null) || (card === 'focus' && draft.focus === null) || (card === 'eating' && draft.diet === 'any' && draft.avoid.length === 0);
  const lift = pop.interpolate({ inputRange: [0, 1], outputRange: [0, -size.floatRise] });
  const fade = pop.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [opacity.none, opacity.full, opacity.full, opacity.none] });

  return (
    <Screen
      footer={
        <>
          {failed ? (
            <AppText variant="small" tone="muted" align="center">
              {copy.setup.connectError}
            </AppText>
          ) : null}
          {last ? (
            <PrimaryButton
              testID="about-continue"
              label={copy.setup.continue}
              busyLabel={copy.setup.saving}
              busy={busy}
              disabled={!canContinue(draft, today)}
              onPress={onContinue}
            />
          ) : (
            <PrimaryButton
              testID="about-next"
              label={skippable ? copy.personal.skip : copy.setup.next}
              disabled={!answered}
              onPress={next}
              leading={<Icon name="arrow-forward" tint={color.onPrimary} />}
            />
          )}
          <TextLink label={copy.setup.back} onPress={() => (at > 0 ? setIndex(at - 1) : router.back())} />
        </>
      }
    >
      <View style={styles.top}>
        <StepOrbs count={cards.length} current={at} />
        {cheer ? (
          <Animated.View pointerEvents="none" style={[styles.cheer, reduceMotion ? null : { opacity: fade, transform: [{ translateY: lift }] }]}>
            <AppText variant="title" weight="extrabold" tone="accent" testID="step-cheer">
              {cheer.text}
            </AppText>
          </Animated.View>
        ) : null}
      </View>

      <Animated.View
        key={card}
        testID={`about-card-${card}`}
        style={[
          styles.card,
          { opacity: slide.interpolate({ inputRange: [0, 1], outputRange: [opacity.full, opacity.none] }) },
          { transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, size.floatRise] }) }] },
        ]}
      >
        <View style={styles.header}>
          <LinearGradient colors={gradient.energy} style={styles.icon}>
            <Icon name={CARD_ICON[card]} tint={color.onPrimary} big />
          </LinearGradient>
          <AppText variant="headline" weight="extrabold" accessibilityRole="header">
            {copy.setup.cards[card].title}
          </AppText>
          <AppText tone="muted">{copy.setup.cards[card].detail}</AppText>
        </View>

        {card === 'name' ? <NameField value={draft.name} onChange={(name) => onChange((prev) => ({ ...prev, name }))} /> : null}
        {card === 'you' ? <SexField draft={draft} onChange={onChange} /> : null}
        {card === 'birth' ? <BirthField draft={draft} today={today} onChange={onChange} /> : null}
        {card === 'height' ? (
          <View style={styles.group}>
            <UnitsField draft={draft} onChange={onChange} />
            <HeightField draft={draft} onChange={onChange} />
          </View>
        ) : null}
        {card === 'weight' ? (
          <View style={styles.group}>
            <UnitsField draft={draft} onChange={onChange} />
            <WeightField draft={draft} onChange={onChange} />
          </View>
        ) : null}
        {card === 'activity' ? <ActivityField draft={draft} onChange={onChange} showHint={false} /> : null}
        {card === 'focus' ? <FocusField value={draft.focus} onChange={(focus) => onChange((prev) => ({ ...prev, focus }))} /> : null}
        {card === 'eating' ? (
          <EatingField
            diet={draft.diet}
            avoid={draft.avoid}
            onDiet={(diet) => onChange((prev) => ({ ...prev, diet }))}
            onAvoid={(avoid) => onChange((prev) => ({ ...prev, avoid }))}
          />
        ) : null}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center' },
  orbs: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  orb: { width: size.stepOrb, height: size.stepOrb, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  orbNow: { borderWidth: size.borderWidth * 2, borderColor: color.accent, backgroundColor: color.accentSoft },
  orbLater: { borderWidth: size.borderWidth, borderColor: color.border, backgroundColor: color.surface },
  cheer: { position: 'absolute', top: size.stepOrb },
  card: { gap: spacing.md },
  header: { gap: spacing.sm, alignItems: 'flex-start' },
  icon: { width: size.stepIcon, height: size.stepIcon, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  group: { gap: spacing.md },
});
