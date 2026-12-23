// Says plainly when the dishes are the app's own and not Claude's, and why,
// with the way to more when there is one (sign up as a guest, Plus on free).

import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { copy } from '@/copy/en-US.ts';
import type { House } from '@/ideas/house.ts';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';
import { sheet } from '@/theme/sheet.ts';
import { spacing } from '@/theme/tokens.ts';

export function HouseNote({ house, from }: { house: House; from: 'ideas' | 'what-fits' }) {
  const guest = house.limit === 'guest_lifetime';
  return (
    <View style={styles.note} testID={`${from}-house`}>
      <AppText variant="small" tone="secondary" testID={`${from}-house-line`}>
        {guest ? copy.ideas.houseGuest : house.limit ? copy.ideas.houseLimit : copy.ideas.house}
      </AppText>
      {guest ? <TextLink inline testID={`${from}-sign-up`} label={copy.signIn.signUpLink} onPress={() => router.push('/sign-in')} /> : null}
      <PlusLimitLink inline scope={house.limit} from={from} />
    </View>
  );
}

const styles = sheet(() => ({
  note: { gap: spacing.xs, alignItems: 'flex-start' },
}));
