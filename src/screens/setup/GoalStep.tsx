// Setup step 1: what the user wants to do. The word "goal" is never shown.
// Stage 57: a golden pill under the choices for a code from a friend.

import { router } from 'expo-router';
import { View } from 'react-native';

import type { Goal } from '@core/types.ts';

import { PrimaryButton } from '@/components/Buttons.tsx';
import type { IconName } from '@/components/Icon.tsx';
import { OptionCard } from '@/components/OptionCard.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { copy } from '@/copy/en-US.ts';
import { FriendCodePill } from '@/screens/invites/FriendCodePill.tsx';
import { sheet } from '@/theme/sheet.ts';
import { spacing } from '@/theme/tokens.ts';

import { BuiltBar, GOAL_SHARE } from './BuiltBar.tsx';
import { updateDraft, useSetupDraft } from './draftStore.ts';

const GOALS: Goal[] = ['lose', 'maintain', 'gain'];
const GOAL_ICON: Record<Goal, IconName> = { lose: 'trending-down', maintain: 'pause', gain: 'trending-up' };

export function GoalStep() {
  const draft = useSetupDraft();
  return (
    <Screen
      back={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
      bar={<BuiltBar pct={draft.goal === null ? 0 : GOAL_SHARE} />}
      footer={
        <PrimaryButton
          testID="goal-continue"
          label={copy.setup.continue}
          disabled={draft.goal === null}
          onPress={() => router.push('/setup/about-you')}
        />
      }
    >
      <ScreenHeader title={copy.setup.goalTitle} line={copy.setup.goalSubtitle} />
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

const styles = sheet(() => ({
  options: { gap: spacing.md },
}));
