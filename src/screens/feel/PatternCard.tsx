// A habit someone's better days share, from their own checks and logs: how the days
// with it felt, next to the others. On the Food and feel lab and on the 7-day page.

import { View } from 'react-native';

import { FEEL_MAX, type FeelPattern } from '@core/feel.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { FEEL_COLOR } from './FeelCard.tsx';

export function PatternCard({ pattern, onTest }: { pattern: FeelPattern; onTest: (() => void) | null }) {
  const dim = copy.feel.dimWords[pattern.dim];
  return (
    <Card testID={`lab-pattern-${pattern.key}`}>
      <View style={styles.resultHead}>
        <View style={[styles.dimDot, { backgroundColor: FEEL_COLOR[pattern.dim] }]} />
        <AppText weight="semibold" style={styles.flex}>
          {copy.feel.patternNames[pattern.key]}
        </AppText>
        <AppText weight="semibold" tone="accent">
          {`${copy.feel.dims[pattern.dim]} ${copy.feel.changeBy(pattern.diff)}`}
        </AppText>
      </View>
      <AppText>{copy.feel.patternLine(copy.feel.patternOn[pattern.key], dim, pattern.withAvg, pattern.withoutAvg)}</AppText>
      <View style={styles.barRow}>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { backgroundColor: FEEL_COLOR[pattern.dim], width: `${Math.round((pattern.withAvg / FEEL_MAX) * 100)}%` }]} />
        </View>
        <AppText variant="caption" weight="semibold" style={styles.barValue}>
          {String(pattern.withAvg)}
        </AppText>
      </View>
      <View style={styles.barRow}>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, styles.barBefore, { width: `${Math.round((pattern.withoutAvg / FEEL_MAX) * 100)}%` }]} />
        </View>
        <AppText variant="caption" weight="semibold" style={styles.barValue}>
          {String(pattern.withoutAvg)}
        </AppText>
      </View>
      <AppText variant="caption" tone="secondary">
        {copy.feel.patternDays(pattern.withDays, pattern.withoutDays)}
      </AppText>
      {onTest ? <TextLink inline testID={`lab-pattern-${pattern.key}-test`} label={copy.feel.testIt} onPress={onTest} /> : null}
    </Card>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dimDot: { width: size.gardenDot, height: size.gardenDot, borderRadius: radius.pill },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barTrack: { flex: 1, height: size.labBar, borderRadius: radius.pill, backgroundColor: color.labGlass, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill },
  barBefore: { backgroundColor: color.labGlassEdge },
  barValue: { width: size.touchMin, textAlign: 'right' },
}));
