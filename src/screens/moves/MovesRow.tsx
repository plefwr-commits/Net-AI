// The way to today's moves, with what they are: on Today, on the pages of help
// and where a workout is logged.

import { router } from 'expo-router';

import { workoutName } from '@core/stageMoves.ts';

import { LinkRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';
import type { MovesNow } from '@/move/movesNow.ts';

export function MovesRow({ moves, testID }: { moves: MovesNow; testID: string }) {
  const t = copy.move;
  const line = moves.call ? t.rowCall : moves.done ? t.rowDone : moves.rest ? t.rowRest : t.rowLine(moves.minutes, workoutName(moves.aim, moves.place));
  return <LinkRow testID={testID} icon="body-outline" title={t.rowTitle} line={line} onPress={() => router.push('/workout-ideas')} />;
}
