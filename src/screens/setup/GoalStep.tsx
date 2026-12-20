// Setup step 1: what the user wants to do. The word "goal" is never shown.
// Stage 57: a golden pill under the choices for a code from a friend.

import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { Goal } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { useSession } from '@/auth/session.ts';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import type { IconName } from '@/components/Icon.tsx';
import { OptionCard } from '@/components/OptionCard.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { FriendCodePill } from '@/screens/invites/FriendCodePill.tsx';
import { spacing } from '@/theme/tokens.ts';

import { updateDraft, useSetupDraft } from './draftStore.ts';

const GOALS: Goal[] = ['lose', 'maintain', 'gain'];
const GOAL_ICON: Record<Goal, IconName> = { lose: 'trending-down', maintain: 'pause', gain: 'trending-up' };

export function GoalStep() {
  const draft = useSetupDraft();
  const session = useSession();
  return (
    <Screen
      footer={
        <>
          <PrimaryButton
            testID="goal-continue"
            label={copy.setup.continue}
            disabled={draft.goal === null}
            onPress={() => router.push('/setup/about-you')}
          />
          {session.status === 'ready' ? null : (
            <TextLink testID="have-account" label={copy.signIn.haveAccount} onPress={() => router.push('/sign-in')} />
          )}
        </>
      }
    >
      <View style={styles.header}>
        <AppText variant="caption" tone="secondary">
          {copy.setup.stepCount(1)}
        </AppText>
        <AppText variant="headline" weight="bold" accessibilityRole="header">
          {copy.setup.goalTitle}
        </AppText>
        <AppText tone="secondary">{copy.setup.goalSubtitle}</AppText>
      </View>
      <View style={styles.options} accessibilityRole="radiogroup">
        {GOALS.map((goal) => (
          <OptionCard
            key={goal}
            testID={`goal-${goal}`}
            title={copy.setup.goals[goal].label}
            detail={copy.setup.goals[goal].detail}
            selected={draft.goal === goal}
            icon={GOAL_ICON[goal]}
            onPress={() => updateDraft({ goal })}
          />
        ))}
      </View>
      <FriendCodePill />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  options: { gap: spacing.md },
});
