// Stage 56, route /freezes: streak freezes. The flame sits in a ring of frost
// with the three crystals under it: held ones solid, the next one filling a
// day at a time (it fills from empty as the sheet opens). Then how many days
// to the next one, how often freezes have saved the streak, and how they work.
// The one amber button logs a meal when today has none yet.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { towardNext } from '@core/freezes.ts';
import { FREEZE_EVERY, FREEZE_MAX } from '@core/streak.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FreezeCrystals } from '@/components/FreezeCrystal.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { FlameIcon, flameTier } from '@/components/StreakFlame.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { copy } from '@/copy/en-US.ts';
import { useHomeData, useWaitingForHome } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { quickAddStore } from '@/navigation/quickAdd.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const fz = copy.freezes;
const MINUTE_MS = 60_000;
const FROM = ['home', 'progress', 'saved'] as const;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function FreezesScreen() {
  const profile = useProfile();
  const data = useHomeData();
  const waiting = useWaitingForHome();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const params = useLocalSearchParams<{ from?: string }>();
  const from = FROM.find((f) => f === params.from) ?? 'home';

  useEffect(() => {
    track('freezes_opened', { from });
  }, [from]);

  if (!profile) return <Redirect href="/" />;
  if (waiting) return <HoldingScreen />;
  const { state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const streak = state.streak;
  const toward = towardNext(streak, FREEZE_EVERY);
  const saves = streak.freezesUsedOn.length;
  const how: { key: string; icon: IconName; text: string }[] = [
    { key: 'use', icon: 'snow', text: fz.howUse },
    { key: 'earn', icon: 'flame', text: fz.howEarn(FREEZE_EVERY) },
    { key: 'keep', icon: 'diamond', text: fz.howKeep(FREEZE_MAX) },
    { key: 'two', icon: 'information-circle', text: fz.howTwo },
  ];

  return (
    <Screen
      footer={
        <>
          {streak.loggedToday ? null : (
            <PrimaryButton
              testID="freezes-log"
              label={fz.logButton}
              leading={<Icon name="add" tint={color.onPrimary} />}
              onPress={() => {
                goBack();
                quickAddStore.set(true);
              }}
            />
          )}
          <TextLink testID="freezes-close" label={fz.close} onPress={goBack} />
        </>
      }
    >
      <FadeIn>
        <View style={styles.hero} testID="freezes-hero">
          <LinearGradient colors={[color.freezeFaint, color.surface]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
          <AppText variant="small" weight="semibold" tone="freeze" align="center">
            {fz.eyebrow}
          </AppText>
          <AppText variant="headline" weight="bold" align="center" accessibilityRole="header">
            {fz.title}
          </AppText>
          <View style={styles.stage}>
            <View style={styles.frost} />
            <View style={styles.flame}>
              <FlameIcon lit={streak.current > 0} big tier={flameTier(streak.current)} />
            </View>
          </View>
          <AppText variant="small" weight="semibold" tone={streak.current > 0 ? 'protein' : 'muted'} align="center" testID="freezes-streak">
            {copy.streak.days(streak.current)}
          </AppText>
          <FreezeCrystals
            held={streak.freezes}
            max={FREEZE_MAX}
            toward={toward}
            every={FREEZE_EVERY}
            width={size.freezeGem}
            fromEmpty
            accessibilityLabel={fz.crystalsLabel(streak.freezes, FREEZE_MAX)}
            testID="freezes-crystals"
          />
          <AppText variant="title" weight="bold" align="center" testID="freezes-held">
            {fz.held(streak.freezes, FREEZE_MAX)}
          </AppText>
          <AppText variant="small" weight="semibold" tone="secondary" align="center" testID="freezes-next">
            {streak.toNextFreeze === null ? fz.full(FREEZE_MAX) : fz.next(streak.toNextFreeze)}
          </AppText>
        </View>
      </FadeIn>

      {streak.toNextFreeze === null ? null : (
        <FadeIn delayMs={duration.stagger}>
          <View style={styles.meter} accessible accessibilityLabel={fz.meterLabel(toward, FREEZE_EVERY)} testID="freezes-meter">
            {Array.from({ length: FREEZE_EVERY }, (_, i) => (
              <View key={i} style={[styles.day, i < toward ? styles.dayDone : null]} testID={`freezes-day-${i < toward ? 'done' : 'todo'}`}>
                {i < toward ? <Icon name="flame" tint={color.onPrimary} small /> : null}
              </View>
            ))}
            <View style={styles.dayGoal}>
              <Icon name="diamond" tint={color.freeze} small />
            </View>
          </View>
        </FadeIn>
      )}

      {saves > 0 ? (
        <FadeIn delayMs={duration.stagger * 2}>
          <View style={styles.saved} testID="freezes-saved">
            <Icon name="shield-checkmark" tint={color.freeze} small />
            <AppText variant="small" weight="semibold" style={styles.flex}>
              {fz.savedCount(saves)}
            </AppText>
          </View>
        </FadeIn>
      ) : null}

      <FadeIn delayMs={duration.stagger * 3}>
        <View style={styles.how} testID="freezes-how">
          <AppText variant="small" weight="semibold" tone="secondary">
            {fz.howTitle}
          </AppText>
          {how.map((h) => (
            <View key={h.key} style={styles.howRow}>
              <View style={styles.howIcon}>
                <Icon name={h.icon} tint={color.freeze} small />
              </View>
              <AppText variant="small" style={styles.flex}>
                {h.text}
              </AppText>
            </View>
          ))}
        </View>
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: size.borderWidth,
    borderColor: color.freezeSoft,
    padding: spacing.xl,
  },
  stage: { width: size.freezeStage, height: size.freezeStage, alignItems: 'center', justifyContent: 'center' },
  flame: { transform: [{ scale: size.relightFlameScale }] },
  frost: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.pill,
    borderWidth: size.unlockRim,
    borderColor: color.freezeSoft,
    backgroundColor: color.freezeFaint,
    shadowColor: color.freeze,
    shadowOpacity: opacity.full,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: 0 },
  },
  meter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    padding: spacing.lg,
  },
  day: {
    width: size.freezeDay,
    height: size.freezeDay,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.borderWidth,
    borderColor: color.freezeEmpty,
    backgroundColor: color.freezeFaint,
  },
  dayDone: { backgroundColor: color.freezeDeep, borderColor: color.freeze },
  dayGoal: {
    width: size.freezeDay,
    height: size.freezeDay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saved: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: color.freezeFaint,
    padding: spacing.md,
  },
  how: { gap: spacing.md, borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.border, backgroundColor: color.surface, padding: spacing.lg },
  howRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  howIcon: {
    width: size.freezeDay,
    height: size.freezeDay,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.freezeFaint,
  },
  flex: { flex: 1 },
});
