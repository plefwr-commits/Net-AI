// A link that goes nowhere (an old one, or one missing a letter) opens this: an
// empty plate, what happened in a sentence, and one button home.

import { router } from 'expo-router';
import { View } from 'react-native';

import { PrimaryButton } from '@/components/Buttons.tsx';
import { FoodArt } from '@/components/FoodArt.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { size, spacing } from '@/theme/tokens.ts';

export function NotFoundScreen() {
  return (
    <Screen center scroll={false} footer={<PrimaryButton testID="not-found-home" label={copy.notFound.home} onPress={() => router.replace('/')} />}>
      <View style={styles.wrap} testID="not-found">
        <FoodArt name="plate" width={size.flipArt} />
        <ScreenHeader align="center" title={copy.notFound.title} line={copy.notFound.line} />
      </View>
    </Screen>
  );
}

const styles = sheet(() => ({
  wrap: { alignItems: 'center', gap: spacing.lg },
}));
