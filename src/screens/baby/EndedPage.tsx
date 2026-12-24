// Better help 3: the baby page after a pregnancy ended. No weeks, no dates, no
// tips. A kind word, when to call, and someone to talk to.

import { router } from 'expo-router';
import { View } from 'react-native';

import type { BabyPlan } from '@core/baby.ts';

import { setBabyPlan } from '@/baby/baby.ts';
import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LinkRow } from '@/components/LinkRow.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import type { Profile } from '@/profile/profile.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, spacing } from '@/theme/tokens.ts';

import { PlanMismatch } from './StageCard.tsx';

const ENDED: BabyPlan = { kind: 'ended' };

export function EndedPage({ profile, onBack }: { profile: Profile; onBack: () => void }) {
  const t = copy.baby;
  return (
    <Screen back={onBack} leaveID="help-back">
      <ScreenHeader title={t.endedTitle} line={t.endedLine} testID="help-title" />
      <Card testID="baby-ended-care" raised>
        <View style={styles.row}>
          <Icon name="medkit-outline" tint={color.accent} small />
          <AppText style={styles.flex}>{t.endedDoctor}</AppText>
        </View>
        <SecondaryButton testID="baby-ended-support" label={t.endedSupport} onPress={() => router.push('/support')} />
      </Card>
      <LinkRow testID="baby-ended-for-you" icon="heart-circle-outline" title={copy.kind.title} line={copy.kind.rowLine} onPress={() => router.push('/for-you')} />
      <PlanMismatch profile={profile} plan={ENDED} />
      <TextLink
        tone="muted"
        testID="baby-again"
        label={t.endedAgain}
        onPress={() => {
          playHaptic('select');
          void setBabyPlan(null);
        }}
      />
    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
}));
