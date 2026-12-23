// Setup step 3: the reveal. The orb fills while the number counts up to the
// max (or target, for Gain), then the protein target and one line on why, with
// the estimates line underneath.
// Stage 50: once Plus can be bought on this phone, "Start logging" goes by the
// Plus offer first (the free trial), and "Continue free" goes on to Home.
// Stage 54: the reveal is day 1 of the first week.
// Stage 57: a friend's code waiting from a link (or typed in at the start)
// opens its golden ticket first, so the month is theirs before the Plus offer.

import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { helpTopicsFor } from '@core/feelGood.ts';
import { computeTargets } from '@core/nutrition.ts';

import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { EnergyRings } from '@/components/EnergyRings.tsx';
import { Icon } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { useCycle } from '@/cycle/cycle.ts';
import { chosenTopics, useFeelGood } from '@/feelGood/feelGood.ts';
import { startFirstWeek } from '@/firstWeek/firstWeek.ts';
import { pendingInvite } from '@/invites/invites.ts';
import { startFresh } from '@/lib/navigation.ts';
import { appNow } from '@/lib/time.ts';
import { plusOnNow } from '@/plus/plus.ts';
import { purchases } from '@/plus/purchases';
import { useProfile } from '@/profile/profile.ts';
import { TOPIC_ICON } from '@/screens/feelGood/parts.tsx';
import { LegalAgree } from '@/screens/legal/LegalAgree.tsx';
import { useFollowProfile } from '@/profile/followProfile.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, radius, size, spacing } from '@/theme/tokens.ts';

import { resetDraft } from './draftStore.ts';

export function RevealStep() {
  useFollowProfile();
  const profile = useProfile();
  const session = useSession();
  const feelGood = useFeelGood();
  const cycle = useCycle();
  const hasProfile = profile !== null;
  useEffect(() => {
    if (hasProfile) void startFirstWeek();
  }, [hasProfile]);
  if (!profile) return <Redirect href="/setup/goal" />;

  const targets = computeTargets(profile, appNow().date);
  const why = targets.floorApplied
    ? copy.setup.revealWhyFloor
    : targets.mode === 'target'
      ? copy.setup.revealWhyGain
      : copy.setup.revealWhy;
  const help = chosenTopics(feelGood.topics, helpTopicsFor(profile), cycle.on);
  const afterFill = duration.revealDelay + duration.revealFill;

  return (
    <Screen
      footer={
        <>
          <LegalAgree />
          <PrimaryButton
            testID="start-logging"
            label={copy.setup.startLogging}
            onPress={() =>
              void (async () => {
                resetDraft();
                const friendCode = await pendingInvite();
                if (friendCode) startFresh({ pathname: '/invite/[code]', params: { code: friendCode, from: 'setup' } });
                else if (purchases.offered() && !plusOnNow()) startFresh({ pathname: '/plus', params: { from: 'setup' } });
                else startFresh('/home');
              })()
            }
          />
          {session.isGuest ? (
            <TextLink
              testID="try-photo-scan"
              label={copy.setup.tryPhotoScan}
              onPress={() => {
                resetDraft();
                startFresh({ pathname: '/log', params: { mode: 'photo' } });
              }}
            />
          ) : null}
        </>
      }
    >
      <AppText variant="small" weight="semibold" tone="accent" align="center">
        {copy.setup.built(100)}
      </AppText>
      <View style={styles.orb}>
        <Confetti delayMs={duration.revealDelay + duration.ringSweep} />
        <EnergyRings energy={1} protein={1} fromEmpty diameter={size.rings} delayMs={duration.revealDelay}>
          <AppText variant="small" tone="secondary" align="center">
            {targets.mode === 'max' ? copy.calories.maxLabel : copy.calories.targetLabel}
          </AppText>
          <RollingNumber
            testID="reveal-calories"
            value={targets.calories}
            from={0}
            delayMs={duration.revealDelay}
            durationMs={duration.revealFill}
            variant="display"
            weight="bold"
            align="center"
          />
          <AppText variant="small" tone="secondary" align="center">
            {copy.setup.revealCaloriesUnit}
          </AppText>
        </EnergyRings>
      </View>
      <FadeIn delayMs={afterFill}>
        <View style={styles.details}>
          <AppText variant="title" weight="bold" tone="protein" align="center" testID="reveal-protein">
            {copy.setup.revealProtein(targets.proteinG)}
          </AppText>
          <AppText tone="secondary" align="center">
            {why}
          </AppText>
        </View>
      </FadeIn>
      {/* Women part 6: what they asked for help with is part of what was just made for them. */}
      {help.length > 0 ? (
        <FadeIn delayMs={afterFill + duration.stagger}>
          <View style={styles.help} testID="reveal-help">
            <AppText variant="small" tone="secondary" align="center">
              {copy.setup.revealHelp}
            </AppText>
            <View style={styles.chips}>
              {help.map((topic) => (
                <View key={topic} style={styles.chip}>
                  <Icon name={TOPIC_ICON[topic]} tint={color.accent} small />
                  <AppText variant="small" weight="semibold">
                    {copy.feelGood.topics[topic].label}
                  </AppText>
                </View>
              ))}
            </View>
          </View>
        </FadeIn>
      ) : null}
      <FadeIn delayMs={afterFill + duration.stagger}>
        <AppText variant="caption" tone="secondary" align="center">
          {copy.setup.estimatesLine}
        </AppText>
      </FadeIn>
    </Screen>
  );
}

const styles = sheet(() => ({
  orb: { alignItems: 'center' },
  details: { gap: spacing.sm },
  help: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
}));
