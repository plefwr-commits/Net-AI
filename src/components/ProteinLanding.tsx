// Where some protein gets today (Talk to log, Stage 34; the next stop, Stage 35):
// a bar with what's logged, the new part glowing on top, a mark at the target
// once it's passed, and one line: "Gets you to 98g of 112g", "Protein target
// hit!" or "Bonus protein!". The bar only ever fills.

import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, radius, size } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

export function ProteinLanding({ before, added, target, testID }: { before: number; added: number; target: number; testID: string }) {
  const after = before + added;
  const scale = Math.max(target, after, 1);
  const pct = (n: number) => `${Math.min(100, (100 * n) / scale)}%` as const;
  const line = before >= target ? copy.voice.bonus(after, target) : after >= target ? copy.voice.hitsTarget(after, target) : copy.voice.getsYouTo(after, target);
  return (
    <>
      <View style={styles.bar} testID={`${testID}-bar`}>
        <View style={[styles.fill, styles.before, { width: pct(before) }]} />
        <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { left: pct(before), width: pct(added) }]} />
        {after > target ? <View style={[styles.mark, { left: pct(target) }]} testID={`${testID}-bar-target`} /> : null}
      </View>
      <AppText weight="semibold" testID={`${testID}-gets-you`}>
        {line}
      </AppText>
    </>
  );
}

const styles = sheet(() => ({
  bar: { height: size.voiceBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0 },
  before: { left: 0, backgroundColor: color.proteinSoft },
  mark: { position: 'absolute', top: 0, bottom: 0, width: size.coachGaugeMark, backgroundColor: color.text },
}));
