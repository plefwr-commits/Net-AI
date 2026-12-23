// Stage 46: pieces shared by the GLP-1 card on Home and the companion screen:
// the shield's four part chips (water adds a glass with a tap), the tummy
// check, and the chip that says where you are in your week.

import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { SHIELD_MEALS, SHIELD_PARTS, type ShieldPart, TUMMY_KINDS, type TummyKind } from '@core/glp1.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { SHIELD_COLOR, SHIELD_ICON } from '@/components/Shield.tsx';
import { copy } from '@/copy/en-US.ts';
import { checkTummy } from '@/glp1/glp1.ts';
import type { Glp1Now } from '@/glp1/glp1Now.ts';
import { setGlasses } from '@/health/water.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const t = copy.glp1;

/** The little count under a part's name (none with numbers off, except water's glasses and the meals). */
function partDetail(part: ShieldPart, now: Glp1Now, numbersOff: boolean): string | null {
  switch (part) {
    case 'protein':
      return numbersOff ? null : t.partGrams(now.proteinG, now.proteinTargetG);
    case 'water':
      return t.partCount(now.glasses, now.waterTarget);
    case 'fiber':
      return numbersOff ? null : t.partGrams(now.fiberG, now.fiberTargetG);
    case 'meals':
      return t.partCount(Math.min(now.meals, SHIELD_MEALS), SHIELD_MEALS);
  }
}

/** Adds a glass of water to today. */
export function addGlass(today: LocalDate, now: Glp1Now): void {
  const next = now.glasses + 1;
  playHaptic(next === now.waterTarget ? 'milestone' : 'select');
  if (next === now.waterTarget) playSound('quest');
  void setGlasses(today, next, now.waterTarget);
}

export function PartChips({ now, today, numbersOff }: { now: Glp1Now; today: LocalDate; numbersOff: boolean }) {
  return (
    <View style={styles.parts}>
      {SHIELD_PARTS.map((part) => {
        const done = now.shield.parts[part] >= 1;
        const detail = partDetail(part, now, numbersOff);
        const tint = SHIELD_COLOR[part];
        const body = (
          <>
            <Icon name={done ? SHIELD_ICON[part] : (`${SHIELD_ICON[part]}-outline` as IconName)} tint={done ? color.onPrimary : tint} small />
            <AppText variant="caption" weight="semibold" tone={done ? 'onPrimary' : 'default'} numberOfLines={1}>
              {t.parts[part]}
            </AppText>
            {detail ? (
              <AppText variant="caption" weight="semibold" tone={done ? 'onPrimary' : 'muted'} numberOfLines={1}>
                {detail}
              </AppText>
            ) : null}
          </>
        );
        const style = [styles.part, { borderColor: tint }, done ? { backgroundColor: tint } : null];
        if (part === 'water') {
          return (
            <Pressable
              key={part}
              testID={`glp1-part-${part}`}
              accessibilityRole="button"
              accessibilityLabel={`${t.partLabel(t.parts[part], done)}. ${t.glasses(now.glasses, now.waterTarget)}`}
              accessibilityHint={t.addWater}
              onPress={() => addGlass(today, now)}
              style={({ pressed }) => [...style, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              {body}
              <View style={[styles.plus, { backgroundColor: done ? color.surface : tint }]}>
                <Icon name="add" tint={color.onPrimary} small />
              </View>
            </Pressable>
          );
        }
        return (
          <View key={part} testID={`glp1-part-${part}`} style={style} accessible accessibilityLabel={t.partLabel(t.parts[part], done)}>
            {body}
          </View>
        );
      })}
    </View>
  );
}

/** Shot day, or how many days after it; a daily pill shows nothing here. */
export function WeekChip({ now }: { now: Glp1Now }) {
  if (now.note === 'shot') {
    return (
      <View style={[styles.weekChip, styles.weekChipShot]} testID="glp1-shot-day">
        <Icon name="calendar" tint={color.onPrimary} small />
        <AppText variant="caption" weight="semibold" tone="onPrimary">
          {t.shotDayChip}
        </AppText>
      </View>
    );
  }
  if (now.daysSince !== null && now.daysSince > 0) {
    return (
      <View style={styles.weekChip} testID="glp1-day-after">
        <Icon name="calendar-outline" tint={color.shieldWater} small />
        <AppText variant="caption" weight="semibold">
          {t.dayAfter(now.daysSince)}
        </AppText>
      </View>
    );
  }
  return null;
}

/**
 * The tummy check: "All good" or any of six feelings, saved with each tap.
 * Compact (Home): once checked it folds to one line with a tip, and "Change" opens it again.
 */
export function TummyCheck({ today, now, compact }: { today: LocalDate; now: Glp1Now; compact: boolean }) {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState<TummyKind | null>(null);
  const kinds = now.tummy?.kinds ?? [];
  const checked = now.tummy !== null;
  const good = checked && kinds.length === 0;
  const tipKind = last && kinds.includes(last) ? last : (kinds[0] ?? null);

  function pick(kind: TummyKind | 'good') {
    playHaptic('select');
    if (kind === 'good') {
      playSound('quest');
      setLast(null);
      void checkTummy(today, []);
      if (compact) setOpen(false);
      return;
    }
    const next = kinds.includes(kind) ? kinds.filter((k) => k !== kind) : [...kinds, kind];
    setLast(next.includes(kind) ? kind : null);
    void checkTummy(today, next);
  }

  const result = checked ? (
    <FadeIn key={`${good}-${tipKind}`}>
      <View style={styles.tip} testID="glp1-tummy-tip">
        <Icon name={good ? 'happy' : 'bulb'} tint={good ? color.accent : color.gold} small />
        <AppText variant="small" weight="semibold" style={styles.flex}>
          {good ? t.tummyGood : tipKind ? t.tips[tipKind] : t.tummySaved}
        </AppText>
      </View>
    </FadeIn>
  ) : null;

  if (compact && checked && !open) {
    return (
      <View style={styles.tummy} testID="glp1-tummy">
        <View style={styles.tummyHead}>
          <AppText variant="small" weight="semibold" style={styles.flex} testID="glp1-tummy-done">
            {t.tummyDone(good ? t.allGood : kinds.map((k) => t.tummyKinds[k]).join(', '))}
          </AppText>
          <TextLink inline testID="glp1-tummy-change" label={t.change} onPress={() => setOpen(true)} />
        </View>
        {result}
      </View>
    );
  }

  return (
    <View style={styles.tummy} testID="glp1-tummy">
      <AppText variant="small" weight="semibold">
        {t.tummyAsk}
      </AppText>
      <View style={styles.chips} accessibilityRole="none">
        <Pressable
          testID="glp1-tummy-good"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: good }}
          onPress={() => pick('good')}
          style={({ pressed }) => [styles.chip, styles.chipGood, good ? styles.chipGoodOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name={good ? 'happy' : 'happy-outline'} tint={good ? color.onPrimary : color.accent} small />
          <AppText variant="caption" weight="semibold" tone={good ? 'onPrimary' : 'default'}>
            {t.allGood}
          </AppText>
        </Pressable>
        {TUMMY_KINDS.map((kind) => {
          const on = kinds.includes(kind);
          return (
            <Pressable
              key={kind}
              testID={`glp1-tummy-${kind}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => pick(kind)}
              style={({ pressed }) => [styles.chip, on ? styles.chipOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              <AppText variant="caption" weight="semibold" tone={on ? 'onPrimary' : 'default'}>
                {t.tummyKinds[kind]}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {result}
      {!compact && kinds.length > 0 ? (
        <AppText variant="small" tone="secondary" testID="glp1-tummy-care">
          {t.tummyCare}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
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
  weekChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.shieldWater,
  },
  weekChipShot: { backgroundColor: color.shieldUp, borderColor: color.shieldUp },
  tummy: { gap: spacing.sm },
  tummyHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    minHeight: size.glp1Chip,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  chipOn: { backgroundColor: color.shieldWater, borderColor: color.shieldWater },
  chipGood: { borderColor: color.accent },
  chipGoodOn: { backgroundColor: color.chosen, borderColor: color.chosen },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: color.surfaceRaised },
}));
