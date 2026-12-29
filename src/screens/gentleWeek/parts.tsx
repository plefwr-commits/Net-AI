// What a day of her week looks like in one glance: a round mark with the day's
// moves, gold when it's a strong one, and what it's called.

import { View } from 'react-native';

import { type Aim, workoutName } from '@core/stageMoves.ts';

import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import type { MovesNow } from '@/move/movesNow.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size } from '@/theme/tokens.ts';

const AIM_ICON: Record<Aim, IconName> = {
  strong: 'barbell-outline',
  core: 'flower-outline',
  steady: 'walk-outline',
  ease: 'leaf-outline',
  balance: 'footsteps-outline',
};

/** "Strong all over", or that it's for rest. */
export function dayName(day: MovesNow): string {
  if (day.done) return copy.gentleWeek.done;
  if (day.call) return copy.gentleWeek.callDay;
  return day.rest ? copy.gentleWeek.restDay : workoutName(day.aim, day.place);
}

export function DayMark({ day, small = false }: { day: MovesNow; small?: boolean }) {
  const strong = !day.rest && !day.done && day.aim === 'strong';
  const icon: IconName = day.done ? 'checkmark' : day.rest ? 'moon-outline' : AIM_ICON[day.aim];
  return (
    <View style={[styles.mark, small ? styles.small : null, strong || day.done ? styles.strong : day.rest ? styles.rest : null]}>
      <Icon name={icon} small={small} tint={strong || day.done ? color.onPrimary : day.rest ? color.textMuted : color.accent} />
    </View>
  );
}

const styles = sheet(() => ({
  mark: {
    width: size.weekMark,
    height: size.weekMark,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.hairline,
    borderColor: color.borderGold,
    backgroundColor: color.surface,
  },
  small: { width: size.weekMarkSmall, height: size.weekMarkSmall },
  strong: { backgroundColor: color.chosen, borderColor: color.borderGold },
  rest: { borderColor: color.border, backgroundColor: color.surfaceRaised },
}));
