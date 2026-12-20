// "By continuing you agree to the Terms of use and Privacy policy." (Stage 42),
// under setup's reveal and on sign-in. Each name opens its screen.

import { router } from 'expo-router';

import { AppText } from '@/components/AppText.tsx';
import { copy } from '@/copy/en-US.ts';

const l = copy.legal;

export function LegalAgree() {
  return (
    <AppText variant="caption" tone="secondary" align="center" testID="legal-agree">
      {`${l.agree} `}
      <AppText variant="caption" weight="semibold" tone="accent" accessibilityRole="link" onPress={() => router.push('/terms')} testID="legal-agree-terms">
        {l.seeTerms}
      </AppText>
      {` ${l.and} `}
      <AppText variant="caption" weight="semibold" tone="accent" accessibilityRole="link" onPress={() => router.push('/privacy')} testID="legal-agree-privacy">
        {l.seePrivacy}
      </AppText>
      .
    </AppText>
  );
}
