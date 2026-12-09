// Stage 46: the GLP-1 companion. A blue-to-mint hero; how the medicine is
// taken (a weekly shot on a set day, or a daily pill); today's big quartered
// shield with why each part matters; the last seven days of shields; the tummy
// check with food tips; "small plate, big protein" dishes for right now, cooked
// along in Chef mode; and strength sessions this week. Net AI never gives dose,
// timing or medicine advice, and none of this leaves the phone.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { addDays, isoWeekday, toAppDay } from '@core/days.ts';
import { GLP1_FORMS, type Glp1Form, SHIELD_PARTS, smallPlates, tummyWeek } from '@core/glp1.ts';
import { slotName } from '@core/mealSlots.ts';
import type { Recipe } from '@core/recipes.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { Shield, SHIELD_COLOR, SHIELD_ICON } from '@/components/Shield.tsx';
import { useCalm } from '@/calm/calm.ts';
import { startChef } from '@/cook/chefSession.ts';
import { copy } from '@/copy/en-US.ts';
import { setGlp1 } from '@/glp1/glp1.ts';
import { useGlp1Now } from '@/glp1/glp1Now.ts';
import { useShieldUp } from '@/glp1/shieldUp.ts';
import { useHomeData } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useTaste } from '@/learn/taste.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { addGlass, PartChips, TummyCheck, WeekChip } from './Glp1Parts.tsx';

const MINUTE_MS = 60_000;
const t = copy.glp1;

const shortDay = (weekday: number) => copy.weekdays[weekday - 1].slice(0, 3);

function back() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

function cook(recipe: Recipe) {
  playHaptic('stepDone');
  startChef({
    recipe: { name: recipe.name, proteinG: recipe.proteinG, calories: recipe.calories, minutes: recipe.minutes, ingredients: recipe.ingredients, steps: recipe.steps },
    onMade: () => {
      logMeal({
        foodName: recipe.name,
        portion: copy.cook.portion,
        servings: 1,
        caloriesPerServing: recipe.calories,
        proteinGPerServing: recipe.proteinG,
        isEstimate: true,
        source: 'idea',
        ingredients: recipe.ingredients,
      });
      // The same event as Home's cook card: nothing says where it came from.
      track('meal_idea_logged', { meal: recipe.meal, from: 'cook_this' });
    },
  });
}

export function Glp1Screen() {
  const profile = useProfile();
  const data = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const calm = useCalm();
  const learning = useTaste();
  const today = toAppDay(nowMs, timeZone).date;
  const appMinutes = toAppDay(nowMs, timeZone).minutes;
  const home = profile ? homeNow(profile, data.server, ops, timeZone, nowMs) : null;
  const { glp1, now } = useGlp1Now({
    profile: profile ?? { weightKg: 0, pregnantOrBreastfeeding: false, unitPreference: 'metric' },
    meals: home ? home.merged.meals.values() : [],
    workouts: home ? home.merged.workouts.values() : [],
    timeZone,
    today,
    proteinTargetG: home?.state.targets.proteinG ?? 0,
    maintainCalories: home?.state.targets.maintainCalories ?? 0,
  });
  const [turnedOn, setTurnedOn] = useState(false);
  const ready = !!profile && glp1.on && glp1.form !== null;
  const justUp = useShieldUp(today, ready && now.shield.full);

  if (!profile || !home) return <Redirect href="/" />;

  const numbersOff = calm.numbersOff;
  const { shield } = now;
  const done = shield.done.length;
  const meal = slotName(appMinutes);
  const plates = smallPlates(meal, {
    diet: profile.diet,
    avoid: profile.avoid,
    focus: profile.focus,
    practices: profile.practices,
    likes: learning.on ? learning.taste.proteins.map((p) => p.key) : [],
  });
  const week = tummyWeek(glp1.tummy, addDays(today, -6), today);
  const most = week.kinds[0] ?? null;
  const shieldsUp = now.week.filter((d) => d.up).length;

  function chooseForm(form: Glp1Form) {
    playHaptic('select');
    if (!glp1.on) {
      playSound('open');
      setTurnedOn(true);
    }
    void setGlp1({ on: true, form, shotDay: form === 'weekly' ? (glp1.shotDay ?? isoWeekday(today)) : null });
  }

  function chooseDay(day: number) {
    playHaptic('select');
    void setGlp1({ shotDay: day });
  }

  function turnOff() {
    playHaptic('select');
    void setGlp1({ on: false });
    back();
  }

  return (
    <Screen glow="energy" footer={<TextLink testID="glp1-back" label={t.back} onPress={back} />}>
      {justUp ? <Confetti /> : null}
      <LinearGradient colors={gradient.glp1} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.flex}>
            <AppText variant="caption" weight="extrabold" tone="onPrimary">
              {t.title.toUpperCase()}
            </AppText>
            <AppText variant="headline" weight="extrabold" tone="onPrimary" accessibilityRole="header" testID="glp1-title">
              {t.heroTitle}
            </AppText>
          </View>
          <View style={styles.heroBadge}>
            <Icon name="shield-checkmark" tint={color.shieldWater} big />
          </View>
        </View>
        <AppText tone="onPrimary">{t.heroBody}</AppText>
      </LinearGradient>

      <Card testID="glp1-how">
        <AppText variant="bodyLarge" weight="extrabold">
          {t.howTitle}
        </AppText>
        <Segmented
          testID="glp1-form"
          options={GLP1_FORMS.map((f) => ({ value: f, label: t.forms[f], icon: f === 'weekly' ? 'calendar' : 'sunny' }))}
          value={glp1.form}
          onChange={chooseForm}
        />
        {glp1.form === 'weekly' ? (
          <View style={styles.gap}>
            <AppText variant="small" weight="extrabold">
              {t.shotDayTitle}
            </AppText>
            <View style={styles.days} accessibilityRole="radiogroup">
              {copy.weekdays.map((name, i) => {
                const day = i + 1;
                const on = glp1.shotDay === day;
                return (
                  <Pressable
                    key={name}
                    testID={`glp1-shot-${day}`}
                    accessibilityRole="radio"
                    accessibilityLabel={name}
                    accessibilityState={{ selected: on }}
                    onPress={() => chooseDay(day)}
                    style={({ pressed }) => [styles.day, on ? styles.dayOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
                  >
                    <AppText variant="caption" weight="extrabold" tone={on ? 'onPrimary' : 'default'}>
                      {shortDay(day)}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
            <AppText variant="small" tone="muted">
              {t.shotDayHint}
            </AppText>
            {now.nextShot ? (
              <AppText variant="small" weight="extrabold" tone={now.note === 'shot' ? 'gold' : 'accent'} testID="glp1-next-shot">
                {now.note === 'shot' ? t.shotToday : t.nextShot(copy.weekdays[isoWeekday(now.nextShot) - 1])}
              </AppText>
            ) : null}
          </View>
        ) : null}
        {glp1.form === null || !glp1.on ? (
          <AppText variant="small" tone="muted" testID="glp1-set-up">
            {t.setUpFirst}
          </AppText>
        ) : null}
        {turnedOn && glp1.on ? (
          <FadeIn>
            <AppText variant="small" weight="extrabold" tone="accent" testID="glp1-turned-on">
              {t.turnedOn}
            </AppText>
          </FadeIn>
        ) : null}
      </Card>

      {ready ? (
        <>
          <Card testID="glp1-today" accent={shield.full ? color.shieldUp : color.shieldWater}>
            <AppText variant="caption" weight="extrabold" tone="muted">
              {t.shieldTitle.toUpperCase()}
            </AppText>
            <View style={styles.shieldWrap}>
              <Shield parts={shield.parts} full={shield.full} width={size.shieldBig} icons fromEmpty testID="glp1-big-shield" accessibilityLabel={t.shieldLabel(done)} />
            </View>
            <AppText variant="headline" weight="extrabold" align="center" tone={shield.full ? 'gold' : 'default'} testID="glp1-big-count">
              {t.shieldCount(done)}
            </AppText>
            {justUp ? (
              <FadeIn>
                <AppText weight="extrabold" tone="gold" align="center" testID="glp1-big-up">
                  {t.shieldUp}
                </AppText>
              </FadeIn>
            ) : null}
            <WeekChip now={now} />
            {now.note ? (
              <AppText variant="small" weight="semibold" testID="glp1-note">
                {t.notes[now.note]}
              </AppText>
            ) : null}
            <PartChips now={now} today={today} numbersOff={numbersOff} />
            {SHIELD_PARTS.map((part) => (
              <View key={part} style={styles.why}>
                <View style={[styles.whyIcon, { backgroundColor: SHIELD_COLOR[part] }]}>
                  <Icon name={SHIELD_ICON[part]} tint={color.onPrimary} small />
                </View>
                <View style={styles.flex}>
                  <AppText variant="small" weight="extrabold">
                    {t.parts[part]}
                  </AppText>
                  <AppText variant="small" tone="muted">
                    {t.partWhy[part]}
                  </AppText>
                </View>
              </View>
            ))}
            {now.glasses < now.waterTarget ? <TextLink inline testID="glp1-add-water" label={t.addWater} onPress={() => addGlass(today, now)} /> : null}
          </Card>

          <SectionLabel>{t.weekTitle}</SectionLabel>
          <Card testID="glp1-week">
            <View style={styles.weekRow}>
              {now.week.map((d) => {
                const weekday = isoWeekday(d.date);
                return (
                  <View key={d.date} style={styles.weekCell} accessible accessibilityLabel={t.weekDay(copy.weekdays[weekday - 1], d.up)} testID={`glp1-week-${d.date}`}>
                    <View style={[styles.weekDot, d.up ? styles.weekDotUp : null, d.today ? styles.weekDotToday : null]}>
                      <Icon name={d.up ? 'shield-checkmark' : 'shield-outline'} tint={d.up ? color.onPrimary : color.textMuted} small />
                    </View>
                    <AppText variant="caption" weight={d.today ? 'extrabold' : 'semibold'} tone={d.today ? 'default' : 'muted'}>
                      {shortDay(weekday).slice(0, 1)}
                    </AppText>
                  </View>
                );
              })}
            </View>
            <AppText weight="extrabold" tone={shieldsUp > 0 ? 'gold' : 'default'} testID="glp1-week-count">
              {t.weekShields(shieldsUp)}
            </AppText>
          </Card>

          <SectionLabel>{t.tummyTitle}</SectionLabel>
          <Card testID="glp1-tummy-card">
            <TummyCheck today={today} now={now} compact={false} />
            {week.checked > 0 ? (
              <View style={styles.gap}>
                <AppText variant="small" weight="semibold" testID="glp1-tummy-week">
                  {t.tummyWeek(week.good, week.checked)}
                </AppText>
                {most ? (
                  <AppText variant="small" tone="muted" testID="glp1-tummy-most">
                    {t.tummyMost(t.tummyKinds[most.kind].toLowerCase(), most.days)}
                  </AppText>
                ) : null}
              </View>
            ) : null}
          </Card>

          {plates.length > 0 ? (
            <>
              <SectionLabel>{t.platesTitle}</SectionLabel>
              <AppText variant="small" tone="muted">
                {t.platesBody}
              </AppText>
              {plates.map((r) => (
                <Card key={r.key} testID={`glp1-plate-${r.key}`} accent={color.shieldProtein}>
                  <View style={styles.plateTop}>
                    <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.plateIcon}>
                      <Icon name="restaurant" tint={color.onPrimary} />
                    </LinearGradient>
                    <View style={styles.flex}>
                      <AppText weight="extrabold">{r.name}</AppText>
                      <AppText variant="small" tone="muted">
                        {r.hook}
                      </AppText>
                    </View>
                  </View>
                  <AppText variant="small" weight="extrabold" tone="protein">
                    {t.plateLine(r.proteinG, r.minutes)}
                  </AppText>
                  <TextLink inline testID={`glp1-cook-${r.key}`} label={t.plateCook(r.name)} onPress={() => cook(r)} />
                </Card>
              ))}
            </>
          ) : null}

          <SectionLabel>{t.strengthTitle}</SectionLabel>
          <Card testID="glp1-strength" accent={now.strength >= now.strengthTarget ? color.shieldUp : undefined}>
            <AppText variant="small" tone="muted">
              {t.strengthBody}
            </AppText>
            <View style={styles.strengthRow}>
              {Array.from({ length: now.strengthTarget }, (_, i) => (
                <View key={i} style={[styles.strengthDot, i < now.strength ? styles.strengthDotOn : null]}>
                  <Icon name="barbell" tint={i < now.strength ? color.onPrimary : color.textMuted} small />
                </View>
              ))}
              <AppText weight="extrabold" testID="glp1-strength-count" style={styles.flex}>
                {now.strength >= now.strengthTarget ? t.strengthDone : t.strengthCount(now.strength, now.strengthTarget)}
              </AppText>
            </View>
            {now.strength < now.strengthTarget ? (
              <TextLink
                inline
                testID="glp1-log-strength"
                label={t.strengthLog}
                onPress={() => {
                  playSound('open');
                  router.push('/workout');
                }}
              />
            ) : null}
          </Card>
        </>
      ) : null}

      <View style={styles.note}>
        <Icon name="medkit" tint={color.shieldWater} small />
        <AppText variant="small" tone="muted" style={styles.flex} testID="glp1-note-dose">
          {t.note}
        </AppText>
      </View>
      {glp1.on ? <TextLink tone="muted" testID="glp1-turn-off" label={t.turnOff} onPress={turnOff} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: spacing.sm },
  hero: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.xl },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroBadge: {
    width: size.labBeaker,
    height: size.labBeaker,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.onPrimary,
  },
  days: { flexDirection: 'row', gap: spacing.xxs },
  day: {
    flex: 1,
    minHeight: size.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  dayOn: { backgroundColor: color.shieldWater, borderColor: color.shieldWater },
  shieldWrap: { alignItems: 'center', paddingVertical: spacing.sm },
  why: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  whyIcon: { width: size.glp1Chip, height: size.glp1Chip, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  weekCell: { alignItems: 'center', gap: spacing.xxs },
  weekDot: {
    width: size.glp1WeekDot,
    height: size.glp1WeekDot,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceRaised,
  },
  weekDotUp: { backgroundColor: color.shieldUp },
  weekDotToday: { borderWidth: size.borderWidth, borderColor: color.accent },
  plateTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  plateIcon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  strengthDot: {
    width: size.glp1WeekDot,
    height: size.glp1WeekDot,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceRaised,
  },
  strengthDotOn: { backgroundColor: color.shieldProtein },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: color.surface },
});
