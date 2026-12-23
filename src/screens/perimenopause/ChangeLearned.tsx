// Better help 2: what goes with her hot flashes. Before two weeks of days it
// says how far along they are. After that, caffeine, alcohol and spicy food each
// get a plain answer, with their days with and without as two bars. No link is
// an answer too: nobody should give something up for nothing.

import { View } from 'react-native';

import { type Comparison, LEARN_DAYS, type Learned, type Trigger, type Verdict } from '@core/perimenopause.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import type { IconName } from '@/components/Icon.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { average } from './ChangePicture.tsx';

const t = copy.perimenopause;

const TRIGGER_ICON: Record<Trigger, IconName> = { caffeine: 'cafe-outline', alcohol: 'wine-outline', spicy: 'flame-outline' };
/** What she'd want to know first. */
const ORDER: readonly Verdict[] = ['goes', 'none', 'unclear', 'most', 'few'];

function verdictLine({ trigger, verdict }: Comparison): string {
  return verdict === 'goes' || verdict === 'none' ? t.verdicts[verdict][trigger] : t.verdicts[verdict];
}

function Bar({ name, value, top, strong, testID }: { name: string; value: number; top: number; strong: boolean; testID: string }) {
  return (
    <View style={styles.bar} testID={testID} accessible accessibilityLabel={`${name}: ${t.aDay(average(value))}`}>
      <AppText variant="caption" weight="semibold" tone="secondary" style={styles.barName}>
        {name}
      </AppText>
      <View style={styles.barRoom}>
        <View style={[styles.barFill, strong ? styles.barWith : styles.barWithout, { flex: Math.max(value / top, 0.01) }]} />
        <AppText variant="caption" weight="semibold">
          {t.aDay(average(value))}
        </AppText>
        <View style={{ flex: Math.max(1 - value / top, 0) }} />
      </View>
    </View>
  );
}

export function ChangeLearned({ learned }: { learned: Learned }) {
  if (!learned.comparisons) {
    const share = Math.min(learned.days / LEARN_DAYS, 1);
    return (
      <Card testID="change-learning">
        {learned.quiet ? null : (
          <View style={styles.progress}>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${share * 100}%` }]} />
            </View>
            <AppText variant="small" weight="semibold" testID="change-learning-days">
              {t.learning(learned.days, LEARN_DAYS)}
            </AppText>
          </View>
        )}
        <AppText tone="secondary">{learned.quiet ? t.quiet : t.learningLine}</AppText>
      </Card>
    );
  }
  const comparisons = [...learned.comparisons].sort((a, b) => ORDER.indexOf(a.verdict) - ORDER.indexOf(b.verdict));
  const top = Math.max(...comparisons.flatMap((c) => [c.withIt, c.without]), 1);
  return (
    <Card testID="change-learned">
      {comparisons.map((c) => (
        <View key={c.trigger} style={styles.one} testID={`change-learned-${c.trigger}`}>
          <View style={styles.head}>
            <IconTile name={TRIGGER_ICON[c.trigger]} />
            <View style={styles.flex}>
              <AppText weight="semibold">{t.triggers[c.trigger]}</AppText>
              <AppText variant="small" tone={c.verdict === 'goes' ? 'default' : 'secondary'} testID={`change-verdict-${c.trigger}`}>
                {verdictLine(c)}
              </AppText>
            </View>
          </View>
          {c.verdict === 'most' || c.verdict === 'few' ? null : (
            <View style={styles.bars}>
              <Bar testID={`change-with-${c.trigger}`} name={t.withIt} value={c.withIt} top={top} strong />
              <Bar testID={`change-without-${c.trigger}`} name={t.without} value={c.without} top={top} strong={false} />
            </View>
          )}
        </View>
      ))}
      <AppText variant="small" tone="secondary">
        {t.chance}
      </AppText>
    </Card>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  track: { flex: 1, height: size.changeBar, borderRadius: radius.pill, backgroundColor: color.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.accent },
  one: { gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  bars: { gap: spacing.xs, paddingLeft: size.iconTile + spacing.md },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barName: { width: size.changeBarName },
  barRoom: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  barFill: { height: size.changeBar, borderTopRightRadius: size.changeCorner, borderBottomRightRadius: size.changeCorner },
  barWith: { backgroundColor: color.accent },
  barWithout: { backgroundColor: color.accentSoft },
}));
