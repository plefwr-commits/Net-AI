import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { bootStore } from '@/boot/boot.ts';
import { useStore } from '@/state/store.ts';
import { sheet } from '@/theme/sheet.ts';
import { color } from '@/theme/tokens.ts';

export default function Index() {
  const boot = useStore(bootStore);
  if (!boot.ready) return <View style={styles.blank} />;
  return <Redirect href={boot.hasProfile ? '/home' : '/welcome'} />;
}

const styles = sheet(() => ({
  blank: { flex: 1, backgroundColor: color.background },
}));
