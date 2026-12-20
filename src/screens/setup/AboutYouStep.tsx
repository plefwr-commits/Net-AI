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
import { KitchensField } from './KitchensField.tsx';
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
  kitchens: 'earth',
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

/** "Your plan: 40% built": a glowing bar that grows with every answer (Stage 24). */
function BuiltBar({ pct }: { pct: number }) {
  const reduceMotion = useReduceMotion();
  const [fill] = useState(() => new Animated.Value(pct));
  useEffect(() => {
    if (reduceMotion) {
      fill.setValue(pct);
      return;
    }
    const anim = Animated.spring(fill, { toValue: pct, friction: 7, tension: 60, useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [pct, fill, reduceMotion]);
  return (
    <View style={styles.built} testID="setup-built">
      <View style={styles.builtTrack}>
        <Animated.View style={[styles.builtFill, { width: fill.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]}>
          <LinearGradient colors={gradient.energy} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.flex} />
        </Animated.View>
      </View>
      <AppText variant="caption" weight="semibold" tone="accent" testID="setup-built-text">
        {copy.setup.built(Math.round(pct))}
      </AppText>
    </View>
  );
}

/** The line under each question that answers back, springing in each time it changes. */
function Reaction({ text }: { text: string }) {
  const reduceMotion = useReduceMotion();
  const [rise] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    rise.setValue(0);
    const anim = Animated.spring(rise, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [text, rise, reduceMotion]);
  return (
    <Animated.View
      style={[
        styles.reaction,
        { opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [spacing.md, 0] }) }, { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] },
      ]}
    >
      <Icon name="chatbubble-ellipses" tint={color.accent} small />
      <AppText weight="semibold" tone="accent" style={styles.flex} testID="setup-reaction">
        {text}
      </AppText>
    </Animated.View>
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
  const named = cleanName(draft.name);
  const eatingPicked = !(draft.diet === 'any' && draft.avoid.length === 0 && draft.practices.length === 0);
  const filled =
    card === 'name' ? named !== null : card === 'focus' ? draft.focus !== null : card === 'eating' ? eatingPicked : card === 'kitchens' ? draft.kitchens.length > 0 : answered;
  const reaction =
    card === 'name'
      ? named
        ? copy.setup.reactions.name(named)
        : copy.setup.reactions.nameEmpty
      : card === 'you'
        ? answered
          ? copy.setup.reactions.you
          : copy.setup.reactions.youEmpty
        : card === 'focus'
          ? draft.focus
            ? copy.setup.reactions.focus[draft.focus]
            : copy.setup.reactions.focusEmpty
          : card === 'eating'
            ? eatingPicked
              ? copy.setup.reactions.eating
              : copy.setup.reactions.eatingEmpty
            : card === 'kitchens'
              ? draft.kitchens.length > 0
                ? copy.setup.reactions.kitchens
                : copy.setup.reactions.kitchensEmpty
              : answered
              ? copy.setup.reactions[card]
              : null;
  // Built: each card done counts, and the one on screen counts half once answered.
  const builtPct = Math.min(100, ((at + (filled ? 0.5 : 0)) / cards.length) * 100);
  // The optional cards read "Skip for now" until something is picked.
  const skippable =
    (card === 'name' && cleanName(draft.name) === null) ||
    (card === 'focus' && draft.focus === null) ||
    (card === 'eating' && draft.diet === 'any' && draft.avoid.length === 0 && draft.practices.length === 0) ||
    (card === 'kitchens' && draft.kitchens.length === 0);
  const lift = pop.interpolate({ inputRange: [0, 1], outputRange: [0, -size.floatRise] });
  const fade = pop.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [opacity.none, opacity.full, opacity.full, opacity.none] });

  return (
    <Screen
      footer={
        <>
          {failed ? (
            <AppText variant="small" tone="secondary" align="center">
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
        <BuiltBar pct={builtPct} />
        {cheer ? (
          <Animated.View pointerEvents="none" style={[styles.cheer, reduceMotion ? null : { opacity: fade, transform: [{ translateY: lift }] }]}>
            <AppText variant="title" weight="bold" tone="accent" testID="step-cheer">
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
          <BouncyIcon icon={CARD_ICON[card]} answered={filled} />
          <AppText variant="headline" weight="bold" accessibilityRole="header">
            {copy.setup.cards[card].title}
          </AppText>
          <AppText tone="secondary">{copy.setup.cards[card].detail}</AppText>
        </View>
        {reaction ? <Reaction text={reaction} /> : null}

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
            practices={draft.practices}
            onPractices={(practices) => onChange((prev) => ({ ...prev, practices }))}
            onDiet={(diet) => onChange((prev) => ({ ...prev, diet }))}
            onAvoid={(avoid) => onChange((prev) => ({ ...prev, avoid }))}
          />
        ) : null}
        {card === 'kitchens' ? <KitchensField kitchens={draft.kitchens} onChange={(kitchens) => onChange((prev) => ({ ...prev, kitchens }))} /> : null}
      </Animated.View>
    </Screen>
  );
}

/** The card's icon, which bounces when the question is answered. */
function BouncyIcon({ icon, answered }: { icon: IconName; answered: boolean }) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!answered || reduceMotion) return;
    scale.setValue(0.8);
    const anim = Animated.spring(scale, { toValue: 1, friction: 3, tension: 160, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [answered, scale, reduceMotion]);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <LinearGradient colors={answered ? gradient.primary : gradient.energy} style={styles.icon}>
        <Icon name={answered ? 'checkmark' : icon} tint={color.onPrimary} big />
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { alignItems: 'center', gap: spacing.sm },
  built: { alignSelf: 'stretch', gap: spacing.xxs, alignItems: 'center' },
  builtTrack: { alignSelf: 'stretch', height: size.chefBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  builtFill: { height: '100%', borderRadius: radius.pill, overflow: 'hidden' },
  reaction: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.lg, backgroundColor: color.accentSoft, padding: spacing.md },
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
