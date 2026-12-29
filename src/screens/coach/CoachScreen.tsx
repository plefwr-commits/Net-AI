// Ask Coach (Stage 32), route /coach: a chat with a coach that knows your day.
//   The coach (a breathing avatar, "Here for you"), today's protein and streak,
//   then the chat: answers type in word by word, with chips that go where they
//   point (cook this dish in Chef mode, Craving Flip, log food, a Power Up...).
//   Today's chat stays on this phone; a new day starts fresh. Reduce Motion:
//   answers appear whole and nothing breathes.
// Stage 33, the coach leads: it opens with a read of the day in its vibe (tap
//   the vibe to switch between Hype, Chill and Science) and six moves to tap,
//   each answering with a card that does something (CoachCards.tsx). The moves
//   sit above the box too, with questions worth asking.
// Stage 39, the coach remembers: a memory button with a count in the header
//   (What I remember), "Saved to memory" with Undo under an answer that kept
//   something, this week's experiment as a pill, and Sunday notes that show
//   up on their own when they're ready.

import { LinearGradient } from 'expo-linear-gradient';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, View } from 'react-native';

import { COACH_VIBES, type CoachVibe } from '@core/coachChat.ts';
import type { CoachMove, PathStop } from '@core/coachMoves.ts';
import { toAppDay } from '@core/days.ts';
import { dinnerApplies } from '@core/dinner.ts';
import { NEEDS } from '@core/feelGood.ts';
import { fiberTargetG } from '@core/plants.ts';
import type { LocalDate } from '@core/types.ts';
import type { PlannedDish } from '@core/weekPlan.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { followedBaby, useBaby } from '@/baby/baby.ts';
import { useTried } from '@/firstWeek/firstWeek.ts';
import { useHerMeals } from '@/meal/herMeals.ts';
import { visitApplies } from '@/visit/visitPrefs.ts';
import { openWhy } from '@/screens/why/WhyLink.tsx';
import { useCalm } from '@/calm/calm.ts';
import { coachGlp1, useGlp1 } from '@/glp1/glp1.ts';
import { coachCycle, useCycle } from '@/cycle/cycle.ts';
import { useHealth } from '@/health/health.ts';
import { useRecovery } from '@/recovery/recovery.ts';
import { coachMuscle, coachRecovery, recoveryNow } from '@/recovery/recoveryNow.ts';
import { PHASE_COLOR, PHASE_SOFT } from '@/components/PhaseRing.tsx';
import { useCheckins } from '@/checkin/dayCheckin.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { SoftEdges, useBeyond } from '@/components/SoftEdge.tsx';
import { TextField } from '@/components/TextField.tsx';
import {
  addPlateBoost,
  answerQuiz,
  askCoach,
  buildFridgeDish,
  cheerIfDone,
  type CoachAction,
  type CoachCard,
  type CoachExtras,
  type CoachMessage,
  coachRead,
  coachLimitScopeStore,
  coachSuggestions,
  type InlineRecipe,
  isMoveAction,
  listDishNeeds,
  loadCoach,
  nextDish,
  notesFor,
  recipeByKey,
  rerollPath,
  runMove,
  setCoachVibe,
  showNotes,
  startNotesExperiment,
  toggleFridgeItem,
  undoRemembered,
  useCoach,
} from '@/coach/coachChat.ts';
import { type CoachMemoryState, loadCoachMemory, memoryPicks, notesDue, rememberWin, useCoachMemory } from '@/coach/coachMemory.ts';
import { type CoachDay, myCoachDay } from '@/coach/myCoachContext.ts';
import { coachPrefs, cookStop, fixedStops, stopDish } from '@/coach/nextStop.ts';
import { loopOf } from '@/components/loopOf.ts';
import { startChef } from '@/cook/chefSession.ts';
import { usePlan } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { coachFeel, feelNow, useFeel } from '@/feel/feel.ts';
import { feelGoodOn, nightsOf, useFeelGood } from '@/feelGood/feelGood.ts';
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
import { useCoachNudgesOn } from '@/reminders/coachNudgePrefs.ts';
import { openPhoneSettings, turnOnCoachNudges } from '@/reminders/index.ts';
import { useStore } from '@/state/store.ts';
import { usePrices } from '@/value/prices.ts';
import { openTopic } from '@/screens/feelGood/openTopic.ts';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, gutter, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { DishCard, FridgeCard, MOVE_ICON, MoveChips, MovesGrid, NoticedCard, PathCard, type PathNudge, PlateCard, QuizCard } from './CoachCards.tsx';
import { EXPERIMENT_ICON, NotesCard } from './CoachNotes.tsx';

const MINUTE_MS = 60_000;

const ACTION_ICON: Record<Exclude<CoachAction['kind'], CoachMove>, IconName> = {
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
  out: 'restaurant',
  grab: 'link',
  value: 'pricetag',
  help: 'heart',
  safe: 'restaurant-outline',
  support: 'heart-circle-outline',
  visit: 'document-text-outline',
  why: 'search-outline',
  dinner: 'restaurant',
};

const ACTION_ROUTE: Record<Exclude<CoachAction['kind'], 'cook' | 'help' | 'why' | CoachMove>, Href> = {
  safe: '/safe-food',
  support: { pathname: '/support', params: { from: 'coach' } },
  visit: '/visit',
  dinner: { pathname: '/eat', params: { when: 'tonight' } },
  log: '/log',
  ideas: '/ideas',
  flip: '/swap',
  workout: '/workout',
  checkin: '/checkin',
  shopping: '/shopping',
  progress: '/progress',
  health: '/health',
  personal: '/settings/personal',
  out: '/out',
  grab: { pathname: '/grab', params: { from: 'coach' } },
  value: '/protein-value',
};

/** Each vibe has its own look. */
const VIBE_LOOK: Record<CoachVibe, { colors: readonly [string, string]; icon: IconName }> = colorMap(() => ({
  hype: { colors: gradient.flame, icon: 'flash' },
  chill: { colors: gradient.garden, icon: 'leaf' },
  science: { colors: gradient.swap, icon: 'flask' },
}));

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** Cooks a dish in Chef mode; finishing it logs it, and the coach remembers it worked. */
function cookDish(dish: InlineRecipe, meal: string, recipeKey: string | null = null) {
  startChef({
    recipe: { name: dish.name, proteinG: dish.proteinG, calories: dish.calories, minutes: dish.minutes, ingredients: dish.ingredients, steps: dish.steps },
    onMade: () => {
      logMeal({ foodName: dish.name, portion: copy.cook.portion, servings: 1, caloriesPerServing: dish.calories, proteinGPerServing: dish.proteinG, isEstimate: true, source: 'idea', ingredients: dish.ingredients });
      rememberWin(dish.name, dish.proteinG, recipeKey);
      track('meal_idea_logged', { meal, from: 'coach' });
    },
  });
}

function cookRecipe(key: string | undefined) {
  const r = recipeByKey(key);
  if (r) cookDish({ name: r.name, proteinG: r.proteinG, calories: r.calories, minutes: r.minutes, ingredients: [...r.ingredients], steps: [...r.steps] }, r.meal, r.key);
}

/** What every bubble needs to act on today. */
interface Kit {
  day: CoachDay;
  extras: CoachExtras;
  move: (m: CoachMove) => void;
  today: LocalDate;
  /** Plan your week's dishes, for planned stops on the path. */
  dishes: readonly PlannedDish[];
  /** "Nudge me at each stop" (null on the web, which has no reminders). */
  nudge: PathNudge | null;
  /** Stage 39: what the coach remembers, and the newest notes card (the only one with "I'm in"). */
  memory: CoachMemoryState;
  lastNotesId: string | null;
}

/** A stop on the path opens its own screen. */
function openStop(stop: PathStop) {
  playHaptic('select');
  router.push({ pathname: '/stop', params: { slot: stop.slot, from: 'coach' } });
}

function runAction(action: CoachAction, kit: Kit) {
  playHaptic('select');
  // What someone checks about a pregnancy, a doctor's visit, a rough day, a family dinner or a hard moment is theirs: it counts as a page of help, no more.
  track('coach_action_tapped', { kind: action.kind === 'safe' || action.kind === 'support' || action.kind === 'visit' || action.kind === 'why' || action.kind === 'dinner' ? 'help' : action.kind });
  if (isMoveAction(action.kind)) kit.move(action.kind);
  else if (action.kind === 'cook') cookRecipe(action.recipeKey);
  else if (action.kind === 'out') router.push({ pathname: '/out', params: action.place ? { from: 'coach', place: action.place } : { from: 'coach' } });
  else if (action.kind === 'help') openTopic(action.help ?? 'calm');
  else if (action.kind === 'why') openWhy(action.feel);
  else if (action.kind === 'grab' && action.url) router.push({ pathname: '/grab', params: { from: 'coach', url: action.url } });
  else router.push(ACTION_ROUTE[action.kind]);
}

function actionLabel(a: CoachAction): string {
  if (a.kind === 'cook') return copy.coachChat.actions.cook(recipeByKey(a.recipeKey)?.name ?? '');
  if (isMoveAction(a.kind)) return copy.coachChat.moves[a.kind].title;
  if (a.kind === 'out' && a.place) return copy.coachChat.actions.outAt(a.place);
  if (a.kind === 'grab' && a.url) return copy.coachChat.actions.grabThis;
  if (a.kind === 'help') return a.help === 'cycle' ? copy.cycle.title : copy.feelGood.topics[a.help ?? 'calm'].label;
  return copy.coachChat.actions[a.kind];
}

/** The coach: a glowing disc that breathes (still with Reduce Motion), in its vibe's colors. */
export function CoachAvatar({ small = false, vibe = null }: { small?: boolean; vibe?: CoachVibe | null }) {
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
  const look = vibe ? VIBE_LOOK[vibe] : { colors: gradient.flame, icon: 'sparkles' as IconName };
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <LinearGradient colors={look.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.avatar, { width: dim, height: dim }]}>
        <Icon name={look.icon} tint={color.onPrimary} small={small} />
      </LinearGradient>
    </Animated.View>
  );
}

function TypingDots({ vibe }: { vibe: CoachVibe }) {
  const reduceMotion = useReduceMotion();
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = loopOf(Animated.timing(t, { toValue: 3, duration: duration.coachHop * 3, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [t, reduceMotion]);
  return (
    <View style={styles.coachRow} accessible accessibilityLabel={copy.coachChat.typing} testID="coach-typing">
      <CoachAvatar small vibe={vibe} />
      <View style={[styles.bubble, styles.coachBubble, styles.dots]}>
        {[0, 1, 2].map((i) => {
          const translateY = t.interpolate({ inputRange: [i, i + 0.5, i + 1, 3], outputRange: [0, -size.coachHop, 0, 0], extrapolate: 'clamp' });
          return <Animated.View key={i} style={[styles.dot, { transform: [{ translateY }] }]} />;
        })}
      </View>
    </View>
  );
}

function CardFor({ message, card, kit, animate }: { message: CoachMessage; card: CoachCard; kit: Kit; animate: boolean }) {
  switch (card.kind) {
    case 'path':
      return (
        <PathCard
          card={card}
          dishFor={(stop) => stopDish(stop, kit.dishes)}
          onReroll={() => rerollPath(message.id, kit.day, kit.extras)}
          onCook={(stop) => {
            const dish = stopDish(stop, kit.dishes);
            if (dish) cookStop(dish, kit.today);
          }}
          onOpen={openStop}
          nudge={kit.nudge}
        />
      );
    case 'fridge':
      return <FridgeCard card={card} prefs={kit.extras.prefs} onToggle={(key) => toggleFridgeItem(message.id, key)} onBuild={() => void buildFridgeDish(message.id, kit.day, kit.extras)} />;
    case 'dish':
      return (
        <DishCard
          card={card}
          prefs={kit.extras.prefs}
          animate={animate}
          onCook={() => (card.recipe ? cookDish(card.recipe, 'ai') : cookRecipe(card.options[card.index]?.recipeKey))}
          onNext={() => nextDish(message.id, kit.extras)}
          onList={() => void listDishNeeds(message.id)}
        />
      );
    case 'quiz':
      return <QuizCard card={card} onPick={(pick) => answerQuiz(message.id, pick)} onAgain={() => kit.move('quiz')} />;
    case 'noticed':
      return <NoticedCard insights={card.insights} />;
    case 'plate':
      return <PlateCard card={card} onAdd={(key) => addPlateBoost(message.id, key)} />;
    case 'notes':
      return (
        <NotesCard
          card={card}
          notes={notesFor(card.frame, kit.day)}
          today={kit.today}
          started={card.started || kit.memory.experiments.some((e) => e.week === card.frame.nextWeek && e.key === card.next)}
          canStart={message.id === kit.lastNotesId}
          onStart={() => {
            playHaptic('milestone');
            startNotesExperiment(message.id);
          }}
        />
      );
  }
}

/** "Saved to memory" under an answer that kept something, with Undo. */
function RememberedChip({ message }: { message: CoachMessage }) {
  const m = copy.coachMemory;
  const facts = (message.remembered ?? []).map((r) => r.text).join(', ');
  return (
    <FadeIn style={styles.memoryRow}>
      <Pressable
        testID={`coach-remembered-${message.id}`}
        accessibilityRole="button"
        accessibilityLabel={message.forgotten ? m.undone : `${m.saved}: ${facts}`}
        onPress={() => {
          playHaptic('select');
          router.push('/coach-memory');
        }}
        style={({ pressed }) => [styles.memoryChip, message.forgotten && styles.memoryChipOff, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name={message.forgotten ? 'close-circle' : 'bookmark'} tint={message.forgotten ? color.textMuted : color.gold} small />
        <View style={styles.flexShrink}>
          <AppText variant="caption" weight="semibold" tone={message.forgotten ? 'muted' : 'gold'}>
            {message.forgotten ? m.undone : m.saved}
          </AppText>
          {!message.forgotten ? (
            <AppText variant="small" weight="semibold" numberOfLines={2}>
              {facts}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      {!message.forgotten ? (
        <TextLink
          label={m.undo}
          inline
          testID={`coach-undo-${message.id}`}
          onPress={() => {
            playHaptic('select');
            undoRemembered(message.id);
          }}
        />
      ) : null}
    </FadeIn>
  );
}

/** An answer, typed in word by word when it's new, then its card and chips. */
function CoachBubble({ message, animate, kit, vibe, children }: { message: CoachMessage; animate: boolean; kit: Kit; vibe: CoachVibe; children?: React.ReactNode }) {
  const words = message.text.split(' ');
  const [shown, setShown] = useState(animate ? 0 : words.length);
  useEffect(() => {
    if (shown >= words.length) return;
    const id = setTimeout(() => setShown((n) => n + 1), duration.coachWord);
    return () => clearTimeout(id);
  }, [shown, words.length]);
  const done = shown >= words.length;
  return (
    <View style={styles.coachBlock}>
      <View style={styles.coachRow}>
        <CoachAvatar small vibe={vibe} />
        <View style={styles.coachCol}>
          <View style={[styles.bubble, styles.coachBubble]} accessible accessibilityLabel={message.text}>
            <AppText testID={`coach-msg-${message.id}`}>{done ? message.text : words.slice(0, shown).join(' ')}</AppText>
          </View>
          {done && message.actions.length > 0 ? (
            <FadeIn style={styles.actions}>
              {message.actions.map((a) => {
                const label = actionLabel(a);
                const move = isMoveAction(a.kind);
                return (
                  <Pressable
                    key={`${a.kind}-${a.recipeKey ?? ''}`}
                    testID={`coach-action-${a.kind}`}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    onPress={() => runAction(a, kit)}
                    style={({ pressed }) => [styles.actionChip, a.kind === 'cook' && styles.actionCook, move && styles.actionMove, { opacity: pressed ? opacity.pressed : opacity.full }]}
                  >
                    <Icon name={isMoveAction(a.kind) ? MOVE_ICON[a.kind] : ACTION_ICON[a.kind]} tint={a.kind === 'cook' ? color.onPrimary : move ? color.energy : color.swap} small />
                    <AppText variant="small" weight="semibold" tone={a.kind === 'cook' ? 'onPrimary' : move ? 'energy' : 'swap'} numberOfLines={1}>
                      {label}
                    </AppText>
                  </Pressable>
                );
              })}
            </FadeIn>
          ) : null}
          {done && message.remembered && message.remembered.length > 0 ? <RememberedChip message={message} /> : null}
        </View>
      </View>
      {done && message.card ? (
        <FadeIn>
          <CardFor message={message} card={message.card} kit={kit} animate={animate} />
        </FadeIn>
      ) : null}
      {done ? children : null}
    </View>
  );
}

export function CoachScreen() {
  useTried('coach');
  const profile = useProfile();
  const data = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const learning = useTaste();
  const water = useStore(waterStore);
  const limitScope = useStore(coachLimitScopeStore);
  const coach = useCoach();
  const memory = useCoachMemory();
  const prices = usePrices();
  const reduceMotion = useReduceMotion();
  // Women part 1: Foods for today writes the question into the box. It's only sent if they send it.
  const params = useLocalSearchParams<{ ask?: string }>();
  const ask = NEEDS.find((n) => n === params.ask) ?? null;
  const [draft, setDraft] = useState(ask ? copy.feelGood.coachAsk[ask] : params.ask === 'dinner' ? copy.dinner.coachPlain : '');
  const nudgesOn = useCoachNudgesOn();
  const [nudgeResult, setNudgeResult] = useState<'on' | 'blocked' | 'failed' | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { beyond, watch } = useBeyond();
  // Answers that arrive while the screen is open type in; older ones are just there.
  const [seenAtOpen] = useState(() => new Set(coach.messages.map((m) => m.id)));

  const appTime = toAppDay(nowMs, timeZone);
  const today = appTime.date;
  const userId = currentUserId();
  const dishes = usePlan(today);

  useEffect(() => {
    track('coach_opened');
    if (!data.server) void refreshHome();
    // Once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    void loadCoach(today);
  }, [today, userId]);
  useEffect(() => {
    void loadCoachMemory();
  }, [userId]);

  const home = profile ? homeNow(profile, data.server, ops, timeZone, nowMs) : null;
  // Stage 44: the lab running now and the clearest pattern (worked out only when what it reads changes).
  const feelData = useFeel();
  const feelGood = useFeelGood();
  const { notNow } = useHerMeals();
  const { plan: babyPlan } = useBaby();
  const checkins = useCheckins();
  // Stage 45: numbers off and the safety net.
  const calm = useCalm();
  // Stage 46: the GLP-1 companion (only when it's on; never a dose).
  const glp1 = useGlp1();
  const glp1Day = glp1.on && glp1.form ? coachGlp1(glp1, today) : null;
  // Stage 47: cycle-aware mode (only when it's on, never while pregnant or breastfeeding; the phase and day, never the dates).
  const cycle = useCycle();
  const cycleDay = profile && !profile.pregnantOrBreastfeeding ? coachCycle(cycle, today) : null;
  // Stage 48: today's recovery day (why, never the hours or the workout) and the muscle streak.
  const healthState = useHealth();
  const recoveryKept = useRecovery();
  const recoveryToday =
    profile && home && home.state.targets.proteinG > 0
      ? recoveryNow({
          profile,
          meals: [...home.merged.meals.values()],
          workouts: [...home.merged.workouts.values()],
          days: home.merged.days,
          timeZone,
          today,
          proteinTargetG: home.state.targets.proteinG,
          checkin: checkins[today] ?? null,
          healthSleep: healthState.sleep,
          glasses: water.date === today ? water.glasses : 0,
          keptWeeks: recoveryKept.lockedWeeks,
          glp1On: glp1Day !== null,
        })
      : null;
  const feel = useMemo(() => {
    if (!profile) return null;
    const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
    const fiber = fiberTargetG(state.targets.maintainCalories, profile.pregnantOrBreastfeeding === true);
    if (state.targets.proteinG <= 0 || fiber <= 0) return null;
    return coachFeel(
      feelNow({
        checks: feelData.checks,
        runs: feelData.runs,
        meals: [...merged.meals.values()],
        workouts: [...merged.workouts.values()],
        checkins,
        nights: nightsOf(feelGood.days),
        timeZone,
        today,
        proteinTargetG: state.targets.proteinG,
        fiberTargetG: fiber,
      }),
    );
    // nowMs only matters through today.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, data.server, ops, timeZone, today, feelData, feelGood.days, checkins]);
  const maybeDay =
    profile && home
      ? myCoachDay({
          today,
          appMinutes: appTime.minutes,
          merged: home.merged,
          state: home.state,
          timeZone,
          showCalories: profile.calorieView !== 'protein_only',
          waterGlasses: water.date === today ? water.glasses : 0,
          vibe: coach.vibe,
          experiments: memory.experiments,
          memory: memory.on ? memory.items : [],
          feel,
          calm: { numbersOff: calm.numbersOff, care: home.state.care !== null },
          glp1: glp1Day,
          cycle: cycleDay,
          recovery: recoveryToday ? coachRecovery(recoveryToday) : null,
          muscle: recoveryToday ? coachMuscle(recoveryToday) : null,
        })
      : null;
  const ready = coach.userId === userId && coach.date === today;
  const memoryReady = memory.userId !== null && memory.userId === userId;
  // Stage 39: Sunday notes show up on their own once they're ready (once a week), and a finished experiment gets its cheer.
  const dueWeek = home && ready ? notesDue(memory, today, appTime.minutes, home.merged.days) : null;
  const dayRef = useRef(maybeDay);
  useEffect(() => {
    dayRef.current = maybeDay;
  });
  useEffect(() => {
    if (!dueWeek || coach.typing || !dayRef.current) return;
    void showNotes(dayRef.current, { auto: true });
  }, [dueWeek, coach.typing]);
  const experimentHit = maybeDay?.experiment?.hit === true;
  useEffect(() => {
    if (!experimentHit || !ready || !memoryReady || coach.typing || !dayRef.current) return;
    if (cheerIfDone(dayRef.current)) playHaptic('milestone');
  }, [experimentHit, ready, memoryReady, coach.typing]);

  if (!profile || !maybeDay) return <Screen>{null}</Screen>;

  const day = maybeDay;
  const ctx = day.ctx;
  const prefs = coachPrefs(profile, learning.on ? learning.taste.proteins.map((p) => p.key) : [], memoryPicks(memory), feelGood.topics, notNow);
  const stage = followedBaby(babyPlan, feelGood.topics, profile, today);
  const eatingFor = stage?.kind === 'born' ? (stage.feeding ? 'feeding' : null) : profile.pregnantOrBreastfeeding ? 'pregnant' : null;
  const extras: CoachExtras = { name: profile.displayName, gentle: profile.pregnantOrBreastfeeding === true, eatingFor, watchSigns: profile.pregnantOrBreastfeeding === true || stage !== null, visitPage: visitApplies(profile.sex, feelGood.on, cycle.on), whyPage: feelGoodOn(feelGood.on, profile.sex), dinnerPage: dinnerApplies(profile.sex, feelGoodOn(feelGood.on, profile.sex)), prefs, fixed: fixedStops(dishes, today), prices };
  const suggestions = coach.suggestions.length > 0 ? coach.suggestions : coachSuggestions(ctx);
  const move = (m: CoachMove) => {
    if (coach.typing) return;
    playHaptic('select');
    void runMove(m, day, extras);
  };
  const nudge: PathNudge | null =
    Platform.OS === 'web'
      ? null
      : {
          on: nudgeResult === 'on' || (nudgesOn && profile.reminderEnabled && nudgeResult !== 'blocked'),
          result: nudgeResult,
          onTurnOn: () => {
            playHaptic('milestone');
            void turnOnCoachNudges().then(setNudgeResult);
          },
          onOpenSettings: openPhoneSettings,
        };
  const lastNotesId = [...coach.messages].reverse().find((m) => m.card?.kind === 'notes')?.id ?? null;
  const kit: Kit = { day, extras, move, today, dishes, nudge, memory, lastNotesId };
  const memoryCount = memory.on ? memory.items.length : 0;
  const experiment = day.experiment;

  function send(text: string) {
    if (!text.trim() || coach.typing) return;
    playHaptic('tick');
    setDraft('');
    void askCoach(text, day, extras);
  }

  function nextVibe() {
    playHaptic('select');
    setCoachVibe(COACH_VIBES[(COACH_VIBES.indexOf(coach.vibe) + 1) % COACH_VIBES.length]);
  }

  return (
    <Screen
      scroll={false}
      close={goBack}
      leaveID="coach-back"
      bar={
        <View style={styles.header}>
          <View>
            <CoachAvatar vibe={coach.vibe} />
            <View style={styles.online} />
          </View>
          <View style={styles.flex}>
            <AppText variant="bodyLarge" weight="bold" accessibilityRole="header" numberOfLines={1}>
              {copy.coachChat.title}
            </AppText>
            <AppText variant="caption" tone="secondary" numberOfLines={1}>
              {copy.coachChat.online}
            </AppText>
          </View>
          <Pressable
            testID="coach-memory-open"
            accessibilityRole="button"
            accessibilityLabel={copy.coachMemory.open(memoryCount)}
            hitSlop={size.hitSlop}
            onPress={() => {
              playHaptic('select');
              router.push('/coach-memory');
            }}
            style={({ pressed }) => [styles.memoryButton, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <Icon name="bookmark-outline" tint={color.text} small />
            {memoryCount > 0 ? (
              <View style={styles.memoryBadge}>
                <AppText variant="caption" weight="semibold" tone="onPrimary" testID="coach-memory-count">
                  {String(memoryCount)}
                </AppText>
              </View>
            ) : null}
          </Pressable>
        </View>
      }
      footer={
        <>
          {coach.limited ? <PlusLimitLink inline scope={limitScope} from="coach" /> : null}
          {!coach.typing ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.suggestionRow} contentContainerStyle={styles.suggestions} keyboardShouldPersistTaps="handled" testID="coach-suggestions">
              {coach.messages.length > 0 ? <MoveChips onMove={move} disabled={coach.typing} /> : null}
              {suggestions.map((q) => (
                <Pressable
                  key={q}
                  testID={`coach-suggest-${q}`}
                  accessibilityRole="button"
                  onPress={() => send(q)}
                  style={({ pressed }) => [styles.suggestion, { opacity: pressed ? opacity.pressed : opacity.full }]}
                >
                  <AppText variant="small" weight="semibold">
                    {q}
                  </AppText>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          <View style={styles.inputRow}>
            <TextField
              round
              testID="coach-input"
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={() => send(draft)}
              placeholder={copy.coachChat.placeholder}
              maxLength={400}
              returnKeyType="send"
              accessibilityLabel={copy.coachChat.inputLabel}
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
              <LinearGradient colors={VIBE_LOOK[coach.vibe].colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.send}>
                <Icon name="arrow-up" tint={color.onPrimary} />
              </LinearGradient>
            </Pressable>
          </View>
        </>
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillRow} contentContainerStyle={styles.pills} keyboardShouldPersistTaps="handled" testID="coach-today">
        <Pressable
          testID="coach-vibe"
          accessibilityRole="button"
          accessibilityLabel={copy.coachChat.vibeLabel(copy.coachChat.vibes[coach.vibe])}
          hitSlop={size.hitSlop}
          onPress={nextVibe}
          style={({ pressed }) => [styles.pill, styles.vibe, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name={VIBE_LOOK[coach.vibe].icon} tint={color.accent} small />
          <AppText variant="small" weight="semibold">
            {copy.coachChat.vibes[coach.vibe]}
          </AppText>
          <Icon name="swap-horizontal" tint={color.textMuted} small />
        </Pressable>
        <View style={[styles.pill, styles.pillProtein]}>
          <Icon name={ctx.calm?.numbersOff ? 'leaf' : 'barbell'} tint={color.protein} small />
          <AppText variant="small" weight="semibold" tone="protein" testID="coach-protein-pill">
            {ctx.calm?.numbersOff ? copy.calm.numbersOffChip : copy.coachChat.proteinPill(ctx.proteinG, ctx.proteinTargetG)}
          </AppText>
        </View>
        {ctx.calm?.care ? (
          <Pressable
            testID="coach-support"
            accessibilityRole="button"
            accessibilityLabel={copy.calm.careSupport}
            hitSlop={size.hitSlop}
            onPress={() => router.push({ pathname: '/support', params: { from: 'coach' } })}
            style={({ pressed }) => [styles.pill, styles.pillProtein, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <Icon name="heart" tint={color.feelMood} small />
            <AppText variant="small" weight="semibold" tone="protein">
              {copy.calm.careSupport}
            </AppText>
          </Pressable>
        ) : null}
        {ctx.glp1 ? (
          <View style={[styles.pill, styles.pillGlp1]} testID="coach-glp1">
            <Icon name="shield-checkmark" tint={color.shieldWater} small />
            <AppText variant="small" weight="semibold">
              {copy.glp1.coachPill}
            </AppText>
          </View>
        ) : null}
        {ctx.cycle ? (
          <View style={[styles.pill, { backgroundColor: PHASE_SOFT[ctx.cycle.phase] }]} testID="coach-cycle">
            <Icon name="sync" tint={PHASE_COLOR[ctx.cycle.phase]} small />
            <AppText variant="small" weight="semibold">
              {copy.cycle.coachPill(ctx.cycle.day)}
            </AppText>
          </View>
        ) : null}
        {ctx.recovery ? (
          <View style={[styles.pill, styles.pillRecovery]} testID="coach-recovery">
            <Icon name="battery-charging" tint={color.recharge} small />
            <AppText variant="small" weight="semibold">
              {copy.recovery.coachPill}
            </AppText>
          </View>
        ) : null}
        {ctx.muscle && ctx.muscle.weeks > 0 ? (
          <View style={[styles.pill, styles.pillProtein]} testID="coach-muscle">
            <Icon name="barbell" tint={color.muscle} small />
            <AppText variant="small" weight="semibold" tone="protein">
              {copy.muscle.coachPill(ctx.muscle.weeks)}
            </AppText>
          </View>
        ) : null}
        {ctx.streak > 0 ? (
          <View style={[styles.pill, styles.pillStreak]}>
            <Icon name="flame" tint={color.gold} small />
            <AppText variant="small" weight="semibold" tone="gold">
              {copy.coachChat.streakPill(ctx.streak)}
            </AppText>
          </View>
        ) : null}
        {experiment ? (
          <View style={[styles.pill, experiment.hit ? styles.pillStreak : styles.pillExperiment]} testID="coach-experiment">
            <Icon name={experiment.hit ? 'trophy' : EXPERIMENT_ICON[experiment.key]} tint={experiment.hit ? color.gold : color.energy} small />
            <AppText variant="small" weight="semibold" tone={experiment.hit ? 'gold' : 'energy'}>
              {copy.coachMemory.pill(copy.coachMemory.experiments[experiment.key].title, experiment.done, experiment.target)}
            </AppText>
          </View>
        ) : null}
      </ScrollView>

      <SoftEdges beyond={beyond}>
        <ScrollView
          {...watch}
          ref={scroll}
          style={styles.flex}
          contentContainerStyle={styles.chat}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          // Follows the chat as answers type in and their cards appear (the opener stays at the top until there's a chat).
          onContentSizeChange={(width, height) => {
            watch.onContentSizeChange(width, height);
            if (coach.messages.length > 0) scroll.current?.scrollToEnd({ animated: !reduceMotion });
          }}
          testID="coach-chat"
        >
          <CoachBubble
            key={`read-${coach.vibe}`}
            message={{ id: 'read', role: 'coach', text: coachRead(day, coach.vibe, profile.displayName, memory.on ? memory.items : []), actions: [], at: '' }}
            animate={false}
            kit={kit}
            vibe={coach.vibe}
          >
            <View style={styles.movesBlock}>
              <AppText variant="caption" weight="semibold" tone="secondary">
                {copy.coachChat.movesTitle}
              </AppText>
              <MovesGrid onMove={move} targetG={ctx.proteinTargetG} quizBest={coach.quizBest} />
            </View>
          </CoachBubble>
          {ready
            ? coach.messages.map((m) =>
                m.role === 'user' ? (
                  <View key={m.id} style={styles.userRow}>
                    <View style={[styles.bubble, styles.userBubble]}>
                      <AppText tone="onPrimary" weight="semibold" testID={`coach-msg-${m.id}`}>
                        {m.text}
                      </AppText>
                    </View>
                  </View>
                ) : (
                  <CoachBubble key={m.id} message={m} animate={!reduceMotion && !seenAtOpen.has(m.id)} kit={kit} vibe={coach.vibe} />
                ),
              )
            : null}
          {coach.typing ? <TypingDots vibe={coach.vibe} /> : null}
        </ScrollView>
      </SoftEdges>
    </Screen>
  );
}

/** Home's way in: the coach's face in the header, with a gold dot when Sunday notes are ready (Stage 39). */
export function CoachButton({ notes = false }: { notes?: boolean }) {
  return (
    <Pressable
      testID="coach-open"
      accessibilityRole="button"
      accessibilityLabel={notes ? `${copy.coachChat.open}. ${copy.coachMemory.notesReady}` : copy.coachChat.open}
      hitSlop={size.hitSlop}
      onPress={() => {
        playHaptic('select');
        router.push('/coach');
      }}
      style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
    >
      <CoachAvatar small />
      {notes ? <View style={styles.notesDot} testID="coach-notes-dot" /> : null}
    </Pressable>
  );
}

const styles = sheet(() => ({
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
    backgroundColor: color.gold,
  },
  /** The one pill that does something when tapped, so it is the one with an edge. */
  vibe: { borderWidth: size.hairline, borderColor: color.borderGold, backgroundColor: color.surface },
  /** One line that slides, so the day's facts never push the chat down. */
  pillRow: { flexGrow: 0, flexShrink: 0, marginHorizontal: -gutter },
  pills: { gap: spacing.xs, paddingHorizontal: gutter },
  pill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  pillProtein: { backgroundColor: color.proteinSoft },
  pillStreak: { backgroundColor: color.goldSoft },
  pillExperiment: { backgroundColor: color.accentSoft },
  pillGlp1: { backgroundColor: color.shieldWaterSoft },
  pillRecovery: { backgroundColor: color.rechargeSoft },
  memoryButton: {
    width: size.barButton,
    height: size.barButton,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memoryBadge: {
    position: 'absolute',
    top: -spacing.xxs,
    right: -spacing.xxs,
    minWidth: size.coachMemoryBadge,
    height: size.coachMemoryBadge,
    borderRadius: radius.pill,
    backgroundColor: color.protein,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxs,
  },
  notesDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: size.coachNotesDot,
    height: size.coachNotesDot,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.background,
    backgroundColor: color.gold,
  },
  memoryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  memoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.goldSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    flexShrink: 1,
  },
  memoryChipOff: { borderColor: color.border, backgroundColor: color.surface },
  flexShrink: { flexShrink: 1 },
  chat: { gap: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  coachBlock: { gap: spacing.sm },
  coachRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, maxWidth: '92%' },
  coachCol: { flexShrink: 1, gap: spacing.xs },
  movesBlock: { gap: spacing.sm },
  userRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  bubble: { borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  coachBubble: { borderWidth: size.borderWidth, borderColor: color.border, backgroundColor: color.surface, borderBottomLeftRadius: radius.sm },
  userBubble: { maxWidth: '82%', borderBottomRightRadius: radius.sm, backgroundColor: color.chosen },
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
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
    flexShrink: 1,
  },
  actionCook: { borderColor: color.borderGold, backgroundColor: color.chosen },
  actionMove: { borderColor: color.border, backgroundColor: color.surface },
  /** The chips slide off the edge of the screen, not off a margin. */
  suggestionRow: { marginHorizontal: -gutter },
  suggestions: { gap: spacing.xs, paddingHorizontal: gutter },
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
  sendWrap: { borderRadius: radius.pill, overflow: 'hidden' },
  send: { width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center' },
}));
