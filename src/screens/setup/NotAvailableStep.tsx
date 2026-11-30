// Shown to anyone under 18. Nothing was created or saved for them.

import { router } from 'expo-router';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';

export function NotAvailableStep() {
  return (
    <Screen center footer={<TextLink label={copy.setup.back} onPress={() => router.replace('/setup/about-you')} />}>
      <AppText variant="title" weight="semibold" align="center" testID="age-blocked">
        {copy.setup.ageBlocked}
      </AppText>
    </Screen>
  );
}
