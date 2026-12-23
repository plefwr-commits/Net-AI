// Women part 1, in Settings: whether the daily check-in shows on Today, and what
// they'd like extra help with. Saved as they tap, on this phone only.

import { Redirect, router } from 'expo-router';

import { helpTopicsFor } from '@core/feelGood.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { copy } from '@/copy/en-US.ts';
import { useCycle } from '@/cycle/cycle.ts';
import { changeHelpTopics, chosenTopics, feelGoodOn, setFeelGoodOn, useFeelGood } from '@/feelGood/feelGood.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useProfile } from '@/profile/profile.ts';
import { TopicsField } from '@/screens/feelGood/parts.tsx';

export function FeelGoodSettingsScreen() {
  const profile = useProfile();
  const data = useFeelGood();
  const cycle = useCycle();
  if (!profile) return <Redirect href="/" />;
  const options = helpTopicsFor(profile);
  return (
    <Screen back={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}>
      <ScreenHeader title={copy.feelGood.settingsTitle} line={copy.feelGood.settingsLine} />
      <Card>
        <Toggle
          testID="feel-good-toggle"
          label={copy.feelGood.toggle}
          detail={copy.feelGood.toggleDetail}
          value={feelGoodOn(data.on, profile.sex)}
          onChange={(on) => {
            playHaptic('select');
            void setFeelGoodOn(on);
          }}
        />
      </Card>
      <Section title={copy.feelGood.helpChoose}>
        <TopicsField options={options} value={chosenTopics(data.topics, options, cycle.on)} onChange={(topics) => void changeHelpTopics(topics, options)} />
      </Section>
      <AppText variant="small" tone="secondary" testID="feel-good-private">
        {copy.feelGood.privateNote}
      </AppText>
    </Screen>
  );
}
