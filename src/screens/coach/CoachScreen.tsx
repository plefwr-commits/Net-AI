// Ask Coach (Stage 32), route /coach: a chat with a coach that knows your day.
//   The coach (a breathing avatar, "Here for you"), today's protein and streak,
//   then the chat: answers type in word by word, with chips that go where they
//   point (cook this dish in Chef mode, Craving Flip, log food, a Power Up...).
//   Questions to tap sit above the box. Today's chat stays on this phone; a new
//   day starts fresh. Reduce Motion: answers appear whole and nothing breathes.

import { LinearGradient } from 'expo-linear-gradient';
import { type Href, router } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { toAppDay } from '@core/days.ts';
import type { RecipePrefs } from '@core/recipes.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { askCoach, type CoachAction, type CoachMessage, coachSuggestions, loadCoach, recipeByKey, useCoach } from '@/coach/coachChat.ts';
import { myCoachContext } from '@/coach/myCoachContext.ts';
import { startChef } from '@/cook/chefSession.ts';
import { copy } from '@/copy/en-US.ts';
import { waterStore } from '@/health/water.ts';
import { refreshHome, useHomeData } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useTaste } from '@/learn/taste.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { useStore } from '@/state/store.ts';
import { color, duration, fontSize, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const MINUTE_MS = 60_000;

const ACTION_ICON: Record<CoachAction['kind'], IconName> = {
  cook: 'restaurant',
  log: 'add-circle',
  ideas: 'bulb',
  flip: 'swap-horizontal',
  workout: 'flash',
  checkin: 'sunny',
  shopping: 'cart',
  progress: 'trending-up',
  health: 'water',
  personal: 'person',
};

const ACTION_ROUTE: Record<Exclude<CoachAction['kind'], 'cook'>, Href> = {
  log: '/log',
  ideas: '/ideas',
  flip: '/swap',
  workout: '/workout',
  checkin: '/checkin',
  shopping: '/shopping',
  progress: '/progress',
  health: '/health',
  personal: '/settings/personal',
};

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

function runAction(action: CoachAction) {
  playHaptic('select');
  track('coach_action_tapped', { kind: action.kind });
  if (action.kind !== 'cook') {
    router.push(ACTION_ROUTE[action.kind]);
    return;
  }
  const recipe = recipeByKey(action.recipeKey);
  if (!recipe) return;
  startChef({
    recipe: { name: recipe.name, proteinG: recipe.proteinG, calories: recipe.calories, minutes: recipe.minutes, ingredients: recipe.ingredients, steps: recipe.steps },
    onMade: () => {
      logMeal({ foodName: recipe.name, portion: copy.cook.portion, servings: 1, caloriesPerServing: recipe.calories, proteinGPerServing: recipe.proteinG, isEstimate: true, source: 'idea' });
      track('meal_idea_logged', { meal: recipe.meal, from: 'coach' });
    },
  });
}

/** The coach: a glowing disc with sparkles that breathes (still with Reduce Motion). */
export function CoachAvatar({ small = false }: { small?: boolean }) {
  const reduceMotion = useReduceMotion();
  const [breath] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion || small) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: duration.coachBreath / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration: duration.coachBreath / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breath, reduceMotion, small]);
  const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, size.coachBreath] });
  const dim = small ? size.coachAvatarSmall : size.coachAvatar;
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <LinearGradient colors={gradient.swap} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.avatar, { width: dim, height: dim }]}>
        <Icon name="sparkles" tint={color.onPrimary} small={small} />
      </LinearGradient>
    </Animated.View>
  );
}

function TypingDots() {
  const reduceMotion = useReduceMotion();
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(Animated.timing(t, { toValue: 3, duration: duration.coachHop * 3, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [t, reduceMotion]);
  return (
    <View style={styles.coachRow} accessible accessibilityLabel={copy.coachChat.typing} testID="coach-typing">
      <CoachAvatar small />
      <View style={[styles.bubble, styles.coachBubble, styles.dots]}>
        {[0, 1, 2].map((i) => {
          const translateY = t.interpolate({ inputRange: [i, i + 0.5, i + 1, 3], outputRange: [0, -size.coachHop, 0, 0], extrapolate: 'clamp' });
          return <Animated.View key={i} style={[styles.dot, { transform: [{ translateY }] }]} />;
        })}
      </View>
    </View>
  );
}

/** An answer, typed in word by word when it's new. */
function CoachBubble({ message, animate }: { message: CoachMessage; animate: boolean }) {
  const words = message.text.split(' ');
  const [shown, setShown] = useState(animate ? 0 : words.length);
  useEffect(() => {
    if (shown >= words.length) return;
    const id = setTimeout(() => setShown((n) => n + 1), duration.coachWord);
    return () => clearTimeout(id);
  }, [shown, words.length]);
  const done = shown >= words.length;
  return (
    <View style={styles.coachRow}>
      <CoachAvatar small />
      <View style={styles.coachCol}>
        <View style={[styles.bubble, styles.coachBubble]} accessible accessibilityLabel={message.text}>
          <AppText testID={`coach-msg-${message.id}`}>{done ? message.text : words.slice(0, shown).join(' ')}</AppText>
        </View>
        {done && message.actions.length > 0 ? (
          <FadeIn style={styles.actions}>
            {message.actions.map((a) => {
              const recipe = a.kind === 'cook' ? recipeByKey(a.recipeKey) : null;
              const label = a.kind === 'cook' ? copy.coachChat.actions.cook(recipe?.name ?? '') : copy.coachChat.actions[a.kind];
              return (
                <Pressable
                  key={`${a.kind}-${a.recipeKey ?? ''}`}
                  testID={`coach-action-${a.kind}`}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  onPress={() => runAction(a)}
                  style={({ pressed }) => [styles.actionChip, a.kind === 'cook' && styles.actionCook, { opacity: pressed ? opacity.pressed : opacity.full }]}
                >
                  <Icon name={ACTION_ICON[a.kind]} tint={a.kind === 'cook' ? color.onPrimary : color.swap} small />
                  <AppText variant="small" weight="extrabold" tone={a.kind === 'cook' ? 'onPrimary' : 'swap'} numberOfLines={1}>
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </FadeIn>
        ) : null}
      </View>
    </View>
  );
}

export function CoachScreen() {
  const profile = useProfile();
  const data = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const learning = useTaste();
  const water = useStore(waterStore);
  const coach = useCoach();
  const reduceMotion = useReduceMotion();
  const [draft, setDraft] = useState('');
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Answers that arrive while the screen is open type in; older ones are just there.
  const [seenAtOpen] = useState(() => new Set(coach.messages.map((m) => m.id)));

  const appTime = toAppDay(nowMs, timeZone);
  const today = appTime.date;
  const userId = currentUserId();

  useEffect(() => {
    track('coach_opened');
    if (!data.server) void refreshHome();
    // Once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    void loadCoach(today);
  }, [today, userId]);

  if (!profile) return <Screen glow="swap">{null}</Screen>;

  const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const ctx = myCoachContext({
    today,
    appMinutes: appTime.minutes,
    merged,
    state,
    timeZone,
    showCalories: profile.calorieView !== 'protein_only',
    waterGlasses: water.date === today ? water.glasses : 0,
  });
  const prefs: RecipePrefs = { diet: profile.diet, avoid: profile.avoid, focus: profile.focus, practices: profile.practices, likes: learning.on ? learning.taste.proteins.map((p) => p.key) : [] };
  const extras = { name: profile.displayName, gentle: profile.pregnantOrBreastfeeding === true, prefs };
  const ready = coach.userId === userId && coach.date === today;
  const suggestions = coach.suggestions.length > 0 ? coach.suggestions : coachSuggestions(ctx);

  function send(text: string) {
    if (!text.trim() || coach.typing) return;
    playHaptic('tick');
    setDraft('');
    void askCoach(text, ctx, extras);
  }

  return (
    <Screen
      glow="swap"
      scroll={false}
      footer={
        <>
          {!coach.typing ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestions} keyboardShouldPersistTaps="handled" testID="coach-suggestions">
              {suggestions.map((q) => (
                <Pressable
                  key={q}
                  testID={`coach-suggest-${q}`}
                  accessibilityRole="button"
                  onPress={() => send(q)}
                  style={({ pressed }) => [styles.suggestion, { opacity: pressed ? opacity.pressed : opacity.full }]}
                >
                  <AppText variant="small" weight="bold">
                    {q}
                  </AppText>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          <View style={styles.inputRow}>
            <TextInput
              testID="coach-input"
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={() => send(draft)}
              placeholder={copy.coachChat.placeholder}
              placeholderTextColor={color.textMuted}
              selectionColor={color.accent}
              cursorColor={color.accent}
              maxLength={400}
              returnKeyType="send"
              accessibilityLabel={copy.coachChat.inputLabel}
              style={styles.input}
            />
            <Pressable
              testID="coach-send"
              accessibilityRole="button"
              accessibilityLabel={copy.coachChat.send}
              accessibilityState={{ disabled: !draft.trim() || coach.typing }}
              aria-disabled={!draft.trim() || coach.typing}
              disabled={!draft.trim() || coach.typing}
              onPress={() => send(draft)}
              style={({ pressed }) => [styles.sendWrap, { opacity: !draft.trim() || coach.typing ? opacity.muted : pressed ? opacity.pressed : opacity.full }]}
            >
              <LinearGradient colors={gradient.swap} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.send}>
                <Icon name="arrow-up" tint={color.onPrimary} />
              </LinearGradient>
            </Pressable>
          </View>
          <TextLink label={copy.coachChat.back} onPress={goBack} testID="coach-back" />
        </>
      }
    >
      <View style={styles.header}>
        <View>
          <CoachAvatar />
          <View style={styles.online} />
        </View>
        <View style={styles.flex}>
          <AppText variant="headline" weight="extrabold" accessibilityRole="header">
            {copy.coachChat.title}
          </AppText>
          <AppText variant="small" weight="bold" tone="swap">
            {copy.coachChat.online}
          </AppText>
        </View>
      </View>
      <View style={styles.pills} testID="coach-today">
        <View style={[styles.pill, styles.pillProtein]}>
          <Icon name="barbell" tint={color.protein} small />
          <AppText variant="small" weight="extrabold" tone="protein">
            {copy.coachChat.proteinPill(ctx.proteinG, ctx.proteinTargetG)}
          </AppText>
        </View>
        {ctx.streak > 0 ? (
          <View style={[styles.pill, styles.pillStreak]}>
            <Icon name="flame" tint={color.gold} small />
            <AppText variant="small" weight="extrabold" tone="gold">
              {copy.coachChat.streakPill(ctx.streak)}
            </AppText>
          </View>
        ) : null}
      </View>

      <ScrollView
        ref={scroll}
        style={styles.flex}
        contentContainerStyle={styles.chat}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        // Follows the chat as answers type in and their chips appear.
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: !reduceMotion })}
        testID="coach-chat"
      >
        <CoachBubble message={{ id: 'hello', role: 'coach', text: `${copy.coachChat.reply.hello(profile.displayName)}`, actions: [], at: '' }} animate={false} />
        {ready
          ? coach.messages.map((m) =>
              m.role === 'user' ? (
                <View key={m.id} style={styles.userRow}>
                  <LinearGradient colors={gradient.energy} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.bubble, styles.userBubble]}>
                    <AppText tone="onPrimary" weight="semibold" testID={`coach-msg-${m.id}`}>
                      {m.text}
                    </AppText>
                  </LinearGradient>
                </View>
              ) : (
                <CoachBubble key={m.id} message={m} animate={!reduceMotion && !seenAtOpen.has(m.id)} />
              ),
            )
          : null}
        {coach.typing ? <TypingDots /> : null}
      </ScrollView>
    </Screen>
  );
}

/** Home's way in: the coach's face in the header. */
export function CoachButton() {
  return (
    <Pressable
      testID="coach-open"
      accessibilityRole="button"
      accessibilityLabel={copy.coachChat.open}
      hitSlop={size.hitSlop}
      onPress={() => {
        playHaptic('select');
        router.push('/coach');
      }}
      style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
    >
      <CoachAvatar small />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  online: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: size.coachOnline,
    height: size.coachOnline,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.background,
    backgroundColor: color.energy,
  },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: -spacing.md },
  pill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  pillProtein: { backgroundColor: color.proteinSoft },
  pillStreak: { backgroundColor: color.goldSoft },
  chat: { gap: spacing.md, paddingBottom: spacing.md },
  coachRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, maxWidth: '92%' },
  coachCol: { flexShrink: 1, gap: spacing.xs },
  userRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  bubble: { borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  coachBubble: { borderWidth: size.borderWidth, borderColor: color.border, backgroundColor: color.surface, borderBottomLeftRadius: radius.sm },
  userBubble: { maxWidth: '82%', borderBottomRightRadius: radius.sm, overflow: 'hidden' },
  dots: { flexDirection: 'row', gap: spacing.xs, paddingVertical: spacing.md },
  dot: { width: size.coachDot, height: size.coachDot, borderRadius: radius.pill, backgroundColor: color.swap },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.swap,
    backgroundColor: color.swapSoft,
    paddingHorizontal: spacing.md,
    flexShrink: 1,
  },
  actionCook: { borderColor: color.protein, backgroundColor: color.protein },
  suggestions: { gap: spacing.xs, paddingRight: spacing.md },
  suggestion: {
    justifyContent: 'center',
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    flex: 1,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.body,
    paddingHorizontal: spacing.md,
  },
  sendWrap: { borderRadius: radius.pill, overflow: 'hidden' },
  send: { width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center' },
});
