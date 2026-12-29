// One workout on a list: its name, how long and how hard, the first moves, and
// the way into the player.

import { View } from 'react-native';

import type { StageGroup } from '@core/stageMoves.ts';
import type { WorkoutIdea } from '@core/workoutIdeas.ts';

import { AppText } from '@/components/AppText.tsx';
import { copy } from '@/copy/en-US.ts';
import { CookItButton } from '@/screens/cook/CookItButton.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';
import { startWorkout } from '@/workouts/workoutSession.ts';

const PREVIEW_MOVES = 4;

export function WorkoutCard({ idea, madeForYou, stops }: { idea: WorkoutIdea; madeForYou: boolean; /** Whose warning signs the player keeps at hand. */ stops?: StageGroup }) {
  const shown = idea.moves.slice(0, PREVIEW_MOVES);
  const rounds = copy.workoutIdeas.rounds(idea.rounds);
  return (
    <View style={[styles.card, madeForYou && styles.cardMade]} testID={`workout-idea-${idea.key}`}>
      <AppText variant="bodyLarge" weight="semibold">
        {idea.name}
      </AppText>
      {idea.hook ? <AppText tone="secondary">{idea.hook}</AppText> : null}
      <View style={styles.chips}>
        <Chip text={copy.workoutIdeas.minutes(idea.minutes)} />
        <Chip text={copy.workoutIdeas.intensities[idea.intensity]} />
        {rounds ? <Chip text={rounds} /> : null}
      </View>
      <View style={styles.moves}>
        {shown.map((m, i) => (
          <View key={`${i}-${m.name}`} style={styles.move}>
            <View style={styles.dot} />
            <AppText variant="small" weight="semibold" style={styles.flex}>
              {m.name}
            </AppText>
            <AppText variant="small" tone="secondary">
              {m.detail}
            </AppText>
          </View>
        ))}
        {idea.moves.length > PREVIEW_MOVES ? (
          <AppText variant="caption" tone="secondary">
            {copy.workoutIdeas.andMore(idea.moves.length - PREVIEW_MOVES)}
          </AppText>
        ) : null}
      </View>
      <CookItButton
        testID={`workout-idea-${idea.key}-start`}
        label={copy.workoutIdeas.start}
        detail={copy.workoutIdeas.moves(idea.moves.length * idea.rounds)}
        onPress={() => startWorkout(idea, madeForYou, stops)}
      />
    </View>
  );
}

function Chip({ text }: { text: string }) {
  return (
    <View style={styles.chip}>
      <AppText variant="caption" weight="semibold">
        {text}
      </AppText>
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  card: {
    gap: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  cardMade: { borderColor: color.accent },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { borderRadius: radius.pill, backgroundColor: color.surfaceRaised, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  moves: { gap: spacing.xs },
  move: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: spacing.xs, height: spacing.xs, borderRadius: radius.pill, backgroundColor: color.accent },
}));
