// A workout's icon: a figure doing it where there is one, an Ionicon otherwise.

import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { WorkoutActivity } from '@core/workouts.ts';

import { sheet } from '@/theme/sheet.ts';
import { color, radius, readable, size, tileFor } from '@/theme/tokens.ts';
import { ACTIVITY_ICON } from '@/workouts/activityIcons.ts';
import { ACTIVITY_GRID, ACTIVITY_SHAPE } from '@/workouts/activityShapes.ts';

import { Icon } from './Icon.tsx';

export function ActivityIcon({ activity, tint = color.text }: { activity: WorkoutActivity; tint?: string }) {
  const shape = ACTIVITY_SHAPE[activity];
  if (!shape) return <Icon name={ACTIVITY_ICON[activity]} tint={tint} />;
  return (
    <Svg width={size.iconMd} height={size.iconMd} viewBox={`0 0 ${ACTIVITY_GRID} ${ACTIVITY_GRID}`}>
      <Path d={shape} fill={readable(tint)} />
    </Svg>
  );
}

/** The same in the quiet tile a row starts with. */
export function ActivityTile({ activity, on = false }: { activity: WorkoutActivity; on?: boolean }) {
  return (
    <View style={[styles.tile, { backgroundColor: tileFor(activity) }, on ? styles.on : null]}>
      <ActivityIcon activity={activity} tint={on ? color.accent : color.text} />
    </View>
  );
}

const styles = sheet(() => ({
  tile: {
    width: size.iconTile,
    height: size.iconTile,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.hairline,
    borderColor: color.border,
  },
  on: { backgroundColor: color.surface, borderColor: color.borderGold },
}));
