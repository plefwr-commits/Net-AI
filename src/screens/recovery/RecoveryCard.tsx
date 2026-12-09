// Stage 48 on Home: a recovery day's card. It shows up after a short or rough
// night, or a hard workout today or yesterday, and says why with a chip or two.
// Hunger runs higher on days like this, and the card says so plainly: it's
// normal, not a slip. The recharge battery fills three cells (a protein-packed
// meal, fiber with a meal, half the day's water; tap water to add a glass), and
// a full battery pops, chimes and throws confetti once a day. Two steady-energy
// dishes to cook, and one tip.

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Recipe } from '@core/recipes.ts';
import { RECHARGE_PARTS, type RechargePart, type RecoveryDay } from '@core/recovery.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Battery, RECHARGE_COLOR, RECHARGE_ICON } from '@/components/Battery.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { setGlasses } from '@/health/water.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useCelebrateOnce } from '@/recovery/celebrate.ts';
import type { RecoveryNow } from '@/recovery/recoveryNow.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const t = copy.recovery;

/** Hours to the nearest half (5.5, not 5.4333). */
const halfHours = (hours: number) => Math.round(hours * 2) / 2;

function ReasonChips({ day }: { day: RecoveryDay }) {
  const chips: { key: string; icon: IconName; text: string }[] = [];
  if (day.reasons.includes('short_night') && day.sleepHours !== null) chips.push({ key: 'sleep', icon: 'moon', text: t.sleepChip(halfHours(day.sleepHours)) });
  if (day.reasons.includes('rough_night')) chips.push({ key: 'rough', icon: 'cloudy-night', text: t.roughChip });
  if (day.reasons.includes('hard_workout') && day.workout) {
    const w = day.workout;
    chips.push({
      key: 'workout',
      icon: 'barbell',
      text: t.workoutChip(w.minutes, t.activityNouns[w.activity] ?? t.activityNouns.other, w.when === 'today' ? t.whenToday : t.whenYesterday),
    });
  }
  return (
    <View style={styles.chips}>
      {chips.map((c) => (
        <View key={c.key} style={styles.chip} testID={`recovery-chip-${c.key}`}>
          <Icon name={c.icon} tint={color.recharge} small />
          <AppText variant="caption" weight="extrabold">
            {c.text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function addGlass(today: LocalDate, now: RecoveryNow): void {
  const next = now.glasses + 1;
  const half = Math.ceil(now.waterTarget / 2);
  playHaptic(next === half ? 'milestone' : 'select');
  if (next === half) playSound('quest');
  void setGlasses(today, next, now.waterTarget);
}

function PartChips({ now, today }: { now: RecoveryNow; today: LocalDate }) {
  return (
    <View style={styles.parts}>
      {RECHARGE_PARTS.map((part: RechargePart) => {
        const done = now.recharge.done.includes(part);
        const tint = RECHARGE_COLOR[part];
        const icon = done ? RECHARGE_ICON[part] : (`${RECHARGE_ICON[part]}-outline` as IconName);
        const style = [styles.part, { borderColor: tint }, done ? { backgroundColor: tint } : null];
        const body = (
          <>
            <Icon name={icon} tint={done ? color.onPrimary : tint} small />
            <AppText variant="caption" weight="extrabold" tone={done ? 'onPrimary' : 'default'} align="center" numberOfLines={2}>
              {t.parts[part]}
            </AppText>
          </>
        );
        if (part === 'water') {
          return (
            <Pressable
              key={part}
              testID={`recovery-part-${part}`}
              accessibilityRole="button"
              accessibilityLabel={t.partLabel(t.parts[part], done)}
              accessibilityHint={t.addWater}
              onPress={() => addGlass(today, now)}
              style={({ pressed }) => [...style, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              {body}
              <View style={[styles.plus, { backgroundColor: done ? color.onPrimary : tint }]}>
                <Icon name="add" tint={done ? tint : color.onPrimary} small />
              </View>
            </Pressable>
          );
        }
        return (
          <View key={part} testID={`recovery-part-${part}`} style={style} accessible accessibilityLabel={t.partLabel(t.parts[part], done)}>
            {body}
          </View>
        );
      })}
    </View>
  );
}

export function RecoveryCard({
  today,
  now,
  dishes,
  numbersOff,
  onCook,
}: {
  today: LocalDate;
  now: RecoveryNow & { recovery: RecoveryDay };
  dishes: readonly Recipe[];
  numbersOff: boolean;
  onCook: (recipe: Recipe) => void;
}) {
  const { recovery, recharge } = now;
  const lead = recovery.reasons[0];
  const fromWorkout = lead === 'hard_workout';
  const justRecharged = useCelebrateOnce('recharge', today, recharge.full);
  const done = recharge.done.length;

  return (
    <Card testID="recovery-card" accent={recharge.full ? color.rechargeFull : color.recharge}>
      {justRecharged ? <Confetti /> : null}
      <View style={styles.top}>
        <LinearGradient colors={recharge.full ? gradient.recharged : gradient.recovery} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.badge}>
          <Icon name={recharge.full ? 'flash' : fromWorkout ? 'barbell' : 'moon'} tint={color.onPrimary} />
        </LinearGradient>
        <View style={styles.flex}>
          <AppText variant="caption" weight="extrabold" tone="muted">
            {t.kicker.toUpperCase()}
          </AppText>
          <AppText variant="bodyLarge" weight="extrabold" testID="recovery-title">
            {t.titles[lead]}
          </AppText>
        </View>
      </View>
      <ReasonChips day={recovery} />
      <AppText variant="small" tone="muted" testID="recovery-normal">
        {recovery.reasons.includes('hard_workout') && recovery.reasons.length === 1 ? t.normalWorkout : t.normalSleep}
      </AppText>

      <View style={styles.rechargeHead}>
        <AppText weight="extrabold">{t.rechargeTitle}</AppText>
        <AppText weight="extrabold" tone={recharge.full ? 'gold' : 'default'} testID="recovery-count">
          {t.rechargeCount(done)}
        </AppText>
      </View>
      <Battery done={recharge.done} full={recharge.full} fromEmpty testID="recovery-battery" accessibilityLabel={t.batteryLabel(done)} />
      {recharge.full ? (
        <FadeIn>
          <AppText weight="extrabold" tone="gold" testID="recovery-recharged">
            {justRecharged ? t.recharged : t.rechargedShort}
          </AppText>
        </FadeIn>
      ) : null}
      <PartChips now={now} today={today} />

      {dishes.length > 0 ? (
        <View style={styles.dishes}>
          <AppText variant="small" weight="extrabold" tone="muted">
            {t.dishesTitle}
          </AppText>
          {dishes.map((r) => (
            <View key={r.key} style={styles.dish} testID={`recovery-dish-${r.key}`}>
              <LinearGradient colors={gradient.recovery} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.dishIcon}>
                <Icon name="restaurant" tint={color.onPrimary} small />
              </LinearGradient>
              <View style={styles.flex}>
                <AppText weight="extrabold">{r.name}</AppText>
                <AppText variant="small" weight="semibold" tone={numbersOff ? 'muted' : 'protein'}>
                  {numbersOff ? t.dishLineCalm(r.minutes) : t.dishLine(r.proteinG, r.minutes)}
                </AppText>
                <TextLink inline testID={`recovery-cook-${r.key}`} label={t.dishCook(r.name)} onPress={() => onCook(r)} />
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.tip}>
        <Icon name={fromWorkout ? 'fitness' : 'bed'} tint={color.recharge} small />
        <AppText variant="small" weight="semibold" style={styles.flex} testID="recovery-tip">
          {fromWorkout ? t.tipWorkout : t.tipSleep}
        </AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xxs },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  badge: { width: size.muscleBadge, height: size.muscleBadge, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.recharge,
    backgroundColor: color.surfaceRaised,
  },
  rechargeHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  parts: { flexDirection: 'row', gap: spacing.xs },
  part: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xxs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xxs,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    backgroundColor: color.surfaceRaised,
  },
  plus: {
    position: 'absolute',
    top: -spacing.xs,
    right: -spacing.xs,
    width: size.iconMd,
    height: size.iconMd,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dishes: { gap: spacing.sm },
  dish: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  dishIcon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: color.surfaceRaised },
});
