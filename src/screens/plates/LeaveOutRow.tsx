// "Leave out for now": what she can't face, a tap each. The whole app leaves it
// out until she takes it off again.

import { View } from 'react-native';

import type { RecipePrefs } from '@core/recipes.ts';
import { leaveOutsFor } from '@core/stageMeals.ts';
import { type MoveStage, stageGroup } from '@core/stageMoves.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { FoldRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { saveNotNow } from '@/meal/herMeals.ts';
import { SignChip } from '@/screens/cycle/CycleParts.tsx';
import { sheet } from '@/theme/sheet.ts';
import { spacing } from '@/theme/tokens.ts';

export function LeaveOutRow({ stage, prefs }: { stage: MoveStage; prefs: RecipePrefs }) {
  const t = copy.plates;
  const out = prefs.notNow ?? [];
  return (
    <FoldRow testID="plates-out" icon="remove-circle-outline" title={t.outTitle} line={out.length > 0 ? t.outOn(out.length) : t.outLine[stageGroup(stage) === 'expecting' ? 'expecting' : 'other']} lineTone={out.length > 0 ? 'accent' : 'secondary'}>
      <Card testID="plates-out-card">
        <AppText variant="small">{t.outAsk}</AppText>
        <View style={styles.chips}>
          {leaveOutsFor(stage, prefs).map((l) => (
            <SignChip
              key={l}
              testID={`plates-out-${l}`}
              label={t.out[l]}
              on={out.includes(l)}
              onPress={() => {
                playHaptic('select');
                void saveNotNow(out.includes(l) ? out.filter((x) => x !== l) : [...out, l]);
              }}
            />
          ))}
        </View>
      </Card>
    </FoldRow>
  );
}

const styles = sheet(() => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
}));
