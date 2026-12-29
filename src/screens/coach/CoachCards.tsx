// The coach's moves (Stage 33), as things to tap: the move tiles under the
// coach's opener and the cards each move answers with. Every card does
// something on the spot: cook, reroll, spin, answer, add to the list, log.
// Reduce Motion: bars, reels and stops appear finished.

import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, View } from 'react-native';

import { boostByKey, type CoachMove, COACH_MOVES, fridgeItemsFor, type Insight, type PathStop, PLATE_AIM_G, plateTier, quizAnswer, quizFood, quizTier } from '@core/coachMoves.ts';
import { HOUSE_DISHES, type RecipePrefs, recipesFor } from '@core/recipes.ts';

import { AppText } from '@/components/AppText.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { PlateView } from '@/components/Material.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { type CoachCard, quizCombo, quizScore, recipeByKey } from '@/coach/coachChat.ts';
import type { StopDish } from '@/coach/nextStop.ts';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { colorMap, perLook } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const c = copy.coachChat;

export const MOVE_ICON: Record<CoachMove, IconName> = {
  plan: 'map',
  fridge: 'basket',
  surprise: 'dice',
  quiz: 'game-controller',
  noticed: 'telescope',
  plate: 'ribbon',
};

export const MOVE_GRADIENT: Record<CoachMove, readonly [string, string]> = colorMap(() => ({
  plan: gradient.movePlan,
  fridge: gradient.moveFridge,
  surprise: gradient.moveSurprise,
  quiz: gradient.moveQuiz,
  noticed: gradient.moveNoticed,
  plate: gradient.movePlate,
}));

const INSIGHT_ICON: Record<Insight['kind'], IconName> = {
  early: 'hourglass',
  mvp: 'trophy',
  bestDay: 'calendar',
  firstMeal: 'sunny',
  firstMealAvg: 'sunny',
  timing: 'time',
  workout: 'barbell',
  consistency: 'flame',
};

const pressedStyle = ({ pressed }: { pressed: boolean }) => ({ opacity: pressed ? opacity.pressed : opacity.full });

function moveHint(move: CoachMove, targetG: number, quizBest: number): string {
  const h = c.moveHints;
  return move === 'plan' ? h.plan(targetG) : move === 'quiz' ? h.quiz(quizBest) : h[move];
}

/** The six moves, big and bright, under the coach's opener. */
export function MovesGrid({ onMove, targetG, quizBest }: { onMove: (m: CoachMove) => void; targetG: number; quizBest: number }) {
  return (
    <View style={styles.grid} testID="coach-moves">
      {COACH_MOVES.map((m, i) => (
        <FadeIn key={m} delayMs={i * duration.coachStagger} style={styles.tileWrap}>
          <Pressable testID={`coach-move-${m}`} accessibilityRole="button" accessibilityLabel={`${c.moves[m].title}. ${moveHint(m, targetG, quizBest)}`} onPress={() => onMove(m)} style={pressedStyle}>
            <View style={styles.tile}>
              <IconTile name={MOVE_ICON[m]} tone="accent" />
              <View>
                <AppText weight="semibold">
                  {c.moves[m].title}
                </AppText>
                <AppText variant="caption" tone="secondary" numberOfLines={1}>
                  {moveHint(m, targetG, quizBest)}
                </AppText>
              </View>
            </View>
          </Pressable>
        </FadeIn>
      ))}
    </View>
  );
}

/** The moves again, small, in the row above the box. */
export function MoveChips({ onMove, disabled }: { onMove: (m: CoachMove) => void; disabled: boolean }) {
  return (
    <>
      {COACH_MOVES.map((m) => (
        <Pressable key={m} testID={`coach-chip-${m}`} accessibilityRole="button" disabled={disabled} onPress={() => onMove(m)} style={pressedStyle}>
          <View style={styles.moveChip}>
            <Icon name={MOVE_ICON[m]} tint={color.accent} small />
            <AppText variant="small" weight="semibold">
              {c.moves[m].title}
            </AppText>
          </View>
        </Pressable>
      ))}
    </>
  );
}

function CardShell({ children, testID, accent = color.border }: { children: ReactNode; testID: string; accent?: string }) {
  return (
    <View style={[styles.card, { borderColor: accent }]} testID={testID}>
      {children}
    </View>
  );
}

function Chip({ label, icon, onPress, testID, filled = false, disabled = false }: { label: string; icon: IconName; onPress: () => void; testID: string; filled?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        playHaptic('select');
        onPress();
      }}
      // A filled chip that's done (logged, listed) stays bright: it's a win, not a dead button.
      style={({ pressed }) => [styles.chip, filled && styles.chipFilled, { opacity: disabled && !filled ? opacity.muted : pressed ? opacity.pressed : opacity.full }]}
    >
      <Icon name={icon} tint={filled ? color.onPrimary : color.swap} small />
      <AppText variant="small" weight="semibold" tone={filled ? 'onPrimary' : 'swap'} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** A bar that fills to a share (animated unless Reduce Motion). */
function Fill({ share, colors, testID }: { share: number; colors: readonly [string, string]; testID?: string }) {
  const reduceMotion = useReduceMotion();
  const [t] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const a = Animated.timing(t, { toValue: 1, duration: duration.coachFill, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [t, reduceMotion]);
  const pct = `${Math.round(Math.min(Math.max(share, 0), 1) * 100)}%`;
  const width = t.interpolate({ inputRange: [0, 1], outputRange: ['0%', pct] });
  return (
    <Animated.View style={[styles.fill, { width }]} testID={testID}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.flex} />
    </Animated.View>
  );
}

// ---------- Plan my day ----------

/** Plan my day's "Nudge me at each stop" (phones only: the web has no reminders). */
export interface PathNudge {
  on: boolean;
  /** What happened after a tap: on, the phone said no, or it couldn't be saved. */
  result: 'on' | 'blocked' | 'failed' | null;
  onTurnOn: () => void;
  onOpenSettings: () => void;
}

export function PathCard({
  card,
  dishFor,
  onReroll,
  onCook,
  onOpen,
  nudge,
}: {
  card: Extract<CoachCard, { kind: 'path' }>;
  dishFor: (stop: PathStop) => StopDish | null;
  onReroll: () => void;
  onCook: (stop: PathStop) => void;
  onOpen: (stop: PathStop) => void;
  nudge: PathNudge | null;
}) {
  const p = card.path;
  if (p.stops.length === 0) {
    return p.fromG >= p.targetG ? (
      <CardShell testID="coach-path" accent={color.energy}>
        <View style={styles.row}>
          <Icon name="trophy" tint={color.gold} />
          <AppText weight="semibold">{c.path.lands(p.fromG)}</AppText>
        </View>
        <View style={styles.track}>
          <Fill share={1} colors={gradient.protein} />
        </View>
      </CardShell>
    ) : null;
  }
  return (
    <CardShell testID="coach-path" accent={color.energy}>
      <View style={styles.rowBetween}>
        <AppText weight="semibold">{c.path.title(p.targetG)}</AppText>
        <View style={styles.pillEnergy}>
          <AppText variant="small" weight="semibold" tone="onPrimary" testID="path-lands">
            {c.path.lands(p.landsAtG)}
          </AppText>
        </View>
      </View>
      <View style={styles.track}>
        <Fill share={p.landsAtG / Math.max(p.targetG, 1)} colors={gradient.protein} />
        <View style={[styles.fillNow, { width: `${Math.round(Math.min(p.fromG / Math.max(p.targetG, 1), 1) * 100)}%` }]} />
      </View>
      <View>
        {p.stops.map((s, i) => {
          const dish = dishFor(s);
          if (!dish) return null;
          const last = i === p.stops.length - 1;
          return (
            <FadeIn key={`${card.reroll}-${s.slot}`} delayMs={i * duration.coachStagger} style={styles.stop}>
              <View style={styles.stopRail}>
                <View style={[styles.stopDot, s.now && styles.stopDotNow]} />
                {!last ? <View style={styles.stopLine} /> : null}
              </View>
              <Pressable
                testID={`path-stop-${i}`}
                accessibilityRole="button"
                accessibilityLabel={c.path.openStop(c.path.slots[s.slot], dish.name)}
                onPress={() => onOpen(s)}
                style={({ pressed }) => [styles.stopBody, { opacity: pressed ? opacity.pressed : opacity.full }]}
              >
                <AppText variant="caption" weight="semibold" tone={s.now ? 'energy' : 'muted'}>
                  {s.now ? copy.stop.now(c.path.slots[s.slot]) : copy.stop.later(c.path.slots[s.slot], c.path.times[s.slot])}
                </AppText>
                <AppText weight="semibold" numberOfLines={2}>
                  {dish.name}
                </AppText>
                {dish.planned ? (
                  <View style={styles.plannedTag} testID={`path-planned-${i}`}>
                    <Icon name="calendar" tint={color.swap} small />
                    <AppText variant="small" weight="semibold" tone="swap">
                      {c.path.planned}
                    </AppText>
                  </View>
                ) : null}
              </Pressable>
              <View style={styles.stopEnd}>
                <AppText variant="small" weight="semibold" tone="protein">
                  {c.path.plus(s.proteinG)}
                </AppText>
                <Pressable testID={`path-cook-${i}`} accessibilityRole="button" accessibilityLabel={c.path.cookStop(dish.name)} hitSlop={size.hitSlop} onPress={() => onCook(s)} style={pressedStyle}>
                  <View style={styles.cookPill}>
                    <Icon name="flame" tint={color.onPrimary} small />
                    <AppText variant="small" weight="semibold" tone="onPrimary">
                      {c.path.cook}
                    </AppText>
                  </View>
                </Pressable>
              </View>
            </FadeIn>
          );
        })}
      </View>
      <View style={styles.wrap}>
        <Chip label={c.path.reroll} icon="shuffle" onPress={onReroll} testID="path-reroll" />
        {nudge ? (
          nudge.on ? (
            <View style={styles.nudgeOn} testID="path-nudges-on">
              <Icon name="notifications" tint={color.energy} small />
              <AppText variant="small" weight="semibold" tone="energy">
                {copy.stop.nudgesOn}
              </AppText>
            </View>
          ) : (
            <Chip label={copy.stop.nudgeMe} icon="notifications" onPress={nudge.onTurnOn} testID="path-nudge-me" />
          )
        ) : null}
      </View>
      {nudge?.result === 'on' ? (
        <FadeIn>
          <AppText variant="small" tone="secondary" testID="path-nudge-result">
            {copy.stop.nudgesOnToast}
          </AppText>
        </FadeIn>
      ) : nudge?.result === 'blocked' ? (
        <View style={styles.row}>
          <AppText variant="small" tone="secondary" testID="path-nudge-result">
            {copy.stop.nudgesBlocked}
          </AppText>
          <Pressable accessibilityRole="link" onPress={nudge.onOpenSettings} hitSlop={size.hitSlop} testID="path-nudge-settings" style={pressedStyle}>
            <AppText variant="small" weight="semibold" tone="energy">
              {copy.settings.openPhoneSettings}
            </AppText>
          </Pressable>
        </View>
      ) : nudge?.result === 'failed' ? (
        <AppText variant="small" tone="secondary" testID="path-nudge-result">
          {copy.stop.nudgesFailed}
        </AppText>
      ) : null}
    </CardShell>
  );
}

// ---------- Fridge raid ----------

export function FridgeCard({ card, prefs, onToggle, onBuild }: { card: Extract<CoachCard, { kind: 'fridge' }>; prefs: RecipePrefs; onToggle: (key: string) => void; onBuild: () => void }) {
  const items = fridgeItemsFor(prefs.diet, prefs.avoid).filter((i) => !card.done || card.selected.includes(i.key));
  return (
    <CardShell testID="coach-fridge" accent={color.protein}>
      <View style={styles.wrap}>
        {items.map((i) => {
          const on = card.selected.includes(i.key);
          return (
            <Pressable
              key={i.key}
              testID={`fridge-item-${i.key}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: card.done }}
              disabled={card.done}
              onPress={() => {
                playHaptic('tick');
                onToggle(i.key);
              }}
              style={({ pressed }) => [styles.food, on && styles.foodOn, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              {on ? <Icon name="checkmark" tint={color.onPrimary} small /> : null}
              <AppText variant="small" weight="semibold" tone={on ? 'onPrimary' : 'default'}>
                {c.fridge.items[i.key] ?? i.key}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {!card.done ? (
        <Pressable
          testID="fridge-build"
          accessibilityRole="button"
          accessibilityState={{ disabled: card.selected.length === 0 }}
          disabled={card.selected.length === 0}
          onPress={onBuild}
          style={({ pressed }) => ({ opacity: card.selected.length === 0 ? opacity.muted : pressed ? opacity.pressed : opacity.full })}
        >
          <PlateView colors={gradient.moveFridge} style={styles.wideButton}>
            <Icon name="flash" tint={color.onPrimary} small />
            <AppText weight="semibold" tone="onPrimary">
              {c.fridge.build(card.selected.length)}
            </AppText>
          </PlateView>
        </Pressable>
      ) : null}
    </CardShell>
  );
}

// ---------- A dish (fridge raid, surprise, or one the AI made up) ----------

/** Every dish that fits how they eat (the reel never flicks past one they don't eat). */
function reelNames(prefs: RecipePrefs): string[] {
  return HOUSE_DISHES.filter((r) => recipesFor(r.meal, prefs).some((x) => x.key === r.key)).map((r) => r.name);
}

/** The surprise wheel: dish names flick past, slowing, then it lands. */
function Reel({ finalName, names, spin, onLand }: { finalName: string; names: readonly string[]; spin: number; onLand: () => void }) {
  const [shown, setShown] = useState(names[spin % names.length] ?? finalName);
  useEffect(() => {
    let elapsed = 0;
    let i = spin * 7;
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      // Slows as it goes: each flick a little longer than the last.
      const step = duration.coachReelTick + Math.round((elapsed / duration.coachReel) * duration.coachReelTick * 2);
      elapsed += step;
      if (elapsed >= duration.coachReel) {
        setShown(finalName);
        playHaptic('proteinWin');
        onLand();
        return;
      }
      i += 1;
      setShown(names[i % names.length] ?? finalName);
      playHaptic('tick');
      id = setTimeout(tick, step);
    };
    id = setTimeout(tick, duration.coachReelTick);
    return () => clearTimeout(id);
    // Spins again only when asked to.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spin, finalName]);
  return (
    <AppText variant="title" weight="bold" tone="onPrimary" numberOfLines={2} testID="dish-name">
      {shown}
    </AppText>
  );
}

export function DishCard({
  card,
  prefs,
  animate,
  onCook,
  onNext,
  onList,
}: {
  card: Extract<CoachCard, { kind: 'dish' }>;
  prefs: RecipePrefs;
  animate: boolean;
  onCook: () => void;
  onNext: () => void;
  onList: () => void;
}) {
  const option = card.options[card.index];
  const r = recipeByKey(option?.recipeKey);
  const dish = card.recipe ?? (r ? { name: r.name, proteinG: r.proteinG, minutes: r.minutes, ingredients: [...r.ingredients], steps: [...r.steps], calories: r.calories } : null);
  // A surprise spins when it's new, and again with each "Spin again" (never with Reduce Motion).
  const reduceMotion = useReduceMotion();
  const [mountSpin] = useState(card.spin);
  const spinning = !reduceMotion && card.from === 'surprise' && (animate || card.spin !== mountSpin);
  const [landedSpin, setLandedSpin] = useState<number | null>(null);
  const landed = !spinning || landedSpin === card.spin;
  if (!dish) return null;
  return (
    <CardShell testID="coach-dish" accent={color.protein}>
      <PlateView colors={card.from === 'surprise' ? gradient.moveSurprise : gradient.moveFridge} style={styles.dishHead}>
        {spinning && !landed ? (
          <Reel finalName={dish.name} names={reelNames(prefs)} spin={card.spin} onLand={() => setLandedSpin(card.spin)} />
        ) : (
          <AppText variant="title" weight="bold" tone="onPrimary" numberOfLines={2} testID="dish-name">
            {dish.name}
          </AppText>
        )}
        {landed ? (
          <FadeIn style={styles.row}>
            <View style={styles.pillDark}>
              <AppText variant="small" weight="semibold" tone="onPrimary">
                {c.dish.protein(dish.proteinG)}
              </AppText>
            </View>
            <View style={styles.pillDark}>
              <AppText variant="small" weight="semibold" tone="onPrimary">
                {c.dish.minutes(dish.minutes)}
              </AppText>
            </View>
          </FadeIn>
        ) : null}
        {spinning && landed ? <Confetti key={card.spin} /> : null}
      </PlateView>
      {landed && r && card.from !== 'ai' ? (
        <AppText variant="small" tone="secondary">
          {r.hook}
        </AppText>
      ) : null}
      {landed && card.from === 'ai' ? (
        <AppText variant="small" tone="secondary" numberOfLines={3}>
          {dish.ingredients.join(', ')}
        </AppText>
      ) : null}
      {landed && card.from === 'fridge' && option ? (
        <View style={styles.lists}>
          <View style={styles.listCol}>
            <AppText variant="caption" weight="semibold" tone="energy">
              {c.fridge.have}
            </AppText>
            {option.have.map((line) => (
              <View key={line} style={styles.listRow}>
                <Icon name="checkmark-circle" tint={color.energy} small />
                <AppText variant="small" style={styles.flex}>
                  {line}
                </AppText>
              </View>
            ))}
          </View>
          {option.need.length > 0 ? (
            <View style={styles.listCol}>
              <AppText variant="caption" weight="semibold" tone="gold">
                {c.fridge.need}
              </AppText>
              {option.need.map((line) => (
                <View key={line} style={styles.listRow}>
                  <Icon name="cart" tint={color.gold} small />
                  <AppText variant="small" style={styles.flex}>
                    {line}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      {landed ? (
        <View style={styles.wrap}>
          <Chip label={c.dish.cook} icon="flame" onPress={onCook} testID="dish-cook" filled />
          {card.from === 'surprise' ? <Chip label={c.surprise.again} icon="dice" onPress={onNext} testID="dish-next" /> : null}
          {card.from === 'fridge' && card.options.length > 1 ? <Chip label={c.fridge.another} icon="shuffle" onPress={onNext} testID="dish-next" /> : null}
          {card.from === 'fridge' && option && option.need.length > 0 ? (
            <Chip label={card.listed ? c.fridge.listed : c.fridge.addNeeds(option.need.length)} icon={card.listed ? 'checkmark' : 'cart'} onPress={onList} testID="dish-list" disabled={card.listed} filled={card.listed} />
          ) : null}
        </View>
      ) : null}
    </CardShell>
  );
}

// ---------- Protein quiz ----------

export function QuizCard({ card, onPick, onAgain }: { card: Extract<CoachCard, { kind: 'quiz' }>; onPick: (pick: 0 | 1) => void; onAgain: () => void }) {
  const [viewing, setViewing] = useState(() => (card.picks.length >= card.rounds.length ? card.rounds.length : card.picks.length));
  const total = card.rounds.length;
  const score = quizScore({ rounds: card.rounds.slice(0, Math.min(viewing + 1, total)), picks: card.picks.slice(0, Math.min(viewing + 1, total)) });

  if (viewing >= total) {
    const final = quizScore(card);
    const tier = quizTier(final, total);
    const newBest = final > card.bestBefore;
    return (
      <CardShell testID="coach-quiz" accent={color.swap}>
        <PlateView colors={gradient.moveQuiz} style={styles.quizDone}>
          <Icon name="trophy" tint={color.onPrimary} big />
          <AppText variant="display" weight="bold" tone="onPrimary" testID="quiz-final">
            {c.quiz.final(final, total)}
          </AppText>
          <AppText weight="semibold" tone="onPrimary" align="center">
            {c.quiz.tiers[tier]}
          </AppText>
          <View style={styles.pillDark}>
            <AppText variant="small" weight="semibold" tone="onPrimary" testID="quiz-best">
              {newBest ? c.quiz.newBest : c.quiz.best(card.bestBefore)}
            </AppText>
          </View>
          {newBest || tier === 'perfect' ? <Confetti /> : null}
        </PlateView>
        <View style={styles.row}>
          <Chip label={c.quiz.again} icon="refresh" onPress={onAgain} testID="quiz-again" filled />
        </View>
      </CardShell>
    );
  }

  const round = card.rounds[viewing];
  const picked = card.picks[viewing];
  const revealed = picked !== undefined;
  const answer = quizAnswer(round);
  const foods = [quizFood(round.a), quizFood(round.b)];
  const combo = revealed ? quizCombo({ rounds: card.rounds.slice(0, viewing + 1), picks: card.picks.slice(0, viewing + 1) }) : 0;
  const winner = foods[answer];
  const loser = foods[answer === 0 ? 1 : 0];
  return (
    <CardShell testID="coach-quiz" accent={color.swap}>
      <View style={styles.rowBetween}>
        <AppText variant="caption" weight="semibold" tone="swap" testID="quiz-round">
          {c.quiz.round(viewing + 1, total)}
        </AppText>
        <AppText variant="caption" weight="semibold" tone="secondary" testID="quiz-score">
          {c.quiz.score(score)}
        </AppText>
      </View>
      <View style={styles.quizRow}>
        {foods.map((f, i) => {
          if (!f) return null;
          const isWinner = revealed && i === answer;
          const isPick = revealed && i === picked;
          const body = (
            <>
              <AppText weight="semibold" align="center" tone={isWinner ? 'onPrimary' : 'default'}>
                {f.name}
              </AppText>
              {revealed ? (
                <AppText variant="headline" weight="bold" align="center" tone={isWinner ? 'onPrimary' : 'muted'} testID={`quiz-grams-${i}`}>
                  {c.quiz.grams(f.proteinG)}
                </AppText>
              ) : null}
              {isPick ? <Icon name={isWinner ? 'checkmark-circle' : 'close-circle'} tint={isWinner ? color.onPrimary : color.textMuted} /> : null}
            </>
          );
          return (
            <Pressable
              key={f.key}
              testID={i === 0 ? 'quiz-a' : 'quiz-b'}
              accessibilityRole="button"
              accessibilityLabel={f.name}
              disabled={revealed}
              onPress={() => {
                playHaptic(i === answer ? 'proteinWin' : 'select');
                onPick(i as 0 | 1);
              }}
              style={({ pressed }) => [styles.quizOption, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              {isWinner ? (
                <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.quizInner}>
                  {body}
                </LinearGradient>
              ) : (
                <View style={[styles.quizInner, styles.quizPlain]}>{body}</View>
              )}
            </Pressable>
          );
        })}
      </View>
      {revealed && winner && loser ? (
        <FadeIn style={styles.quizResult}>
          <AppText weight="semibold" tone={picked === answer ? 'energy' : 'gold'} testID="quiz-verdict">
            {`${picked === answer ? c.quiz.right : c.quiz.wrong}${combo >= 2 ? `  ${c.quiz.combo(combo)}` : ''}`}
          </AppText>
          <AppText variant="small" tone="secondary">
            {c.quiz.wins(winner.name, winner.proteinG - loser.proteinG)}
          </AppText>
          <Chip label={viewing + 1 >= total ? c.quiz.results : c.quiz.next} icon="arrow-forward" onPress={() => setViewing((v) => v + 1)} testID="quiz-next" filled />
        </FadeIn>
      ) : (
        <AppText variant="caption" tone="secondary">
          {c.quiz.note}
        </AppText>
      )}
    </CardShell>
  );
}

// ---------- What I noticed ----------

function insightText(i: Insight): { title: string; big: string; detail: string } | null {
  const n = c.noticed;
  switch (i.kind) {
    case 'mvp':
      return { title: n.mvp.title, big: i.food, detail: n.mvp.detail(i.grams, i.times) };
    case 'bestDay':
      return { title: n.bestDay.title, big: n.weekdays[i.weekday - 1] ?? '', detail: n.bestDay.detail(i.avgG) };
    case 'firstMeal':
      return { title: n.firstMeal.title, big: n.firstMeal.big(i.strongHit, i.strongDays), detail: n.firstMeal.detail(i.strongHit, i.strongDays, i.weakHit, i.weakDays) };
    case 'firstMealAvg':
      return { title: n.firstMealAvg.title, big: n.firstMealAvg.big(i.avgG), detail: n.firstMealAvg.detail(i.avgG) };
    case 'timing':
      return { title: n.timing.title, big: n.timing.big(i.latePct), detail: n.timing.detail(i.latePct) };
    case 'workout':
      return { title: n.workout.title, big: n.workout.big(i.workoutAvgG), detail: n.workout.detail(i.workoutAvgG, i.restAvgG) };
    case 'consistency':
      return { title: n.consistency.title, big: n.consistency.big(i.days), detail: n.consistency.detail(i.days, i.hits) };
    default:
      return null;
  }
}

const INSIGHT_COLORS = perLook(() => [gradient.moveNoticed, gradient.moveFridge, gradient.movePlan, gradient.moveQuiz, gradient.moveSurprise, gradient.movePlate] as const);

export function NoticedCard({ insights }: { insights: Insight[] }) {
  const cards = insights.flatMap((i) => {
    const t = insightText(i);
    return t ? [{ i, t }] : [];
  });
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.insights} testID="coach-noticed">
      {cards.map(({ i, t }, n) => (
        <FadeIn key={`${i.kind}-${n}`} delayMs={n * duration.coachStagger}>
          <PlateView colors={INSIGHT_COLORS()[n % INSIGHT_COLORS().length]} cut={n} style={styles.insight}>
            <View style={styles.row}>
              <View style={styles.tileIcon}>
                <Icon name={INSIGHT_ICON[i.kind]} tint={color.onPrimary} small />
              </View>
              <AppText variant="small" weight="semibold" tone="onPrimary">
                {t.title}
              </AppText>
            </View>
            <AppText variant={t.big.length > 12 ? 'title' : 'headline'} weight="semibold" tone="onPrimary" numberOfLines={3} testID={`insight-${i.kind}`}>
              {t.big}
            </AppText>
            <AppText variant="small" weight="semibold" tone="onPrimary">
              {t.detail}
            </AppText>
          </PlateView>
        </FadeIn>
      ))}
    </ScrollView>
  );
}

// ---------- Rate my plate ----------

const TIER_GRADIENT = colorMap(() => ({ power: gradient.movePlan, solid: gradient.moveFridge, boost: gradient.moveNoticed } as const));
/** The gauge runs to 40g, with the 30g mark on it. */
const GAUGE_G = 40;

export function PlateCard({ card, onAdd }: { card: Extract<CoachCard, { kind: 'plate' }>; onAdd: (key: string) => void }) {
  // Each boost logged lifts the plate, and the badge levels up with it.
  const addedG = card.added.reduce((n, k) => n + (boostByKey(k)?.proteinG ?? 0), 0);
  const totalG = card.proteinG + addedG;
  const tier = plateTier(totalG);
  const toAim = Math.max(PLATE_AIM_G - totalG, 0);
  return (
    <CardShell testID="coach-plate" accent={color.energy}>
      <LinearGradient colors={TIER_GRADIENT[tier]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.tierBadge}>
        <Icon name={tier === 'power' ? 'trophy' : tier === 'solid' ? 'thumbs-up' : 'trending-up'} tint={color.onPrimary} small />
        <AppText weight="semibold" tone="onPrimary" testID="plate-tier">
          {c.plate.tiers[tier]}
        </AppText>
      </LinearGradient>
      <View>
        <View style={styles.gauge}>
          <Fill share={Math.min(totalG, GAUGE_G) / GAUGE_G} colors={gradient.protein} testID="plate-fill" />
          <View style={[styles.gaugeMark, { left: `${Math.round((PLATE_AIM_G / GAUGE_G) * 100)}%` }]} />
        </View>
        <View style={styles.rowBetween}>
          <AppText variant="caption" weight="semibold" tone="secondary">
            {c.plate.scale(totalG)}
          </AppText>
          <AppText variant="caption" weight="semibold" tone="energy">
            {c.plate.scale(PLATE_AIM_G)}
          </AppText>
        </View>
      </View>
      <AppText variant="small" weight="semibold">
        {tier === 'power' ? c.plate.lines.power : tier === 'solid' ? c.plate.lines.solid(toAim) : c.plate.lines.boost(toAim)}
      </AppText>
      {card.boosts.length > 0 ? (
        <>
          <AppText variant="caption" weight="semibold" tone="secondary">
            {c.plate.boostsTitle}
          </AppText>
          <View style={styles.wrap}>
            {card.boosts.map((k) => {
              const b = boostByKey(k);
              if (!b) return null;
              const done = card.added.includes(k);
              return <Chip key={k} label={done ? c.plate.added(b.proteinG) : c.plate.add(b.name, b.proteinG)} icon={done ? 'checkmark' : 'add-circle'} onPress={() => onAdd(k)} testID={`plate-boost-${k}`} disabled={done} filled={done} />;
            })}
          </View>
        </>
      ) : null}
    </CardShell>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tileWrap: { flexBasis: '40%', maxWidth: '49%', flexGrow: 1 },
  tile: { flexGrow: 1, minHeight: size.coachTile, borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.border, backgroundColor: color.surface, padding: spacing.md, justifyContent: 'space-between', gap: spacing.sm },
  tileIcon: {
    width: size.coachTileIcon,
    height: size.coachTileIcon,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
  },
  card: { gap: spacing.md, borderRadius: radius.lg, borderWidth: size.borderWidth, backgroundColor: color.surface, padding: spacing.md, overflow: 'hidden' },
  chip: {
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
  chipFilled: { borderColor: color.borderGold, backgroundColor: color.chosen },
  track: { height: size.coachGauge, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: radius.pill, overflow: 'hidden' },
  fillNow: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: radius.pill, backgroundColor: color.protein },
  pillEnergy: { borderRadius: radius.pill, backgroundColor: color.chosen, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  pillDark: { borderRadius: radius.pill, backgroundColor: color.onPrimarySoft, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, alignSelf: 'flex-start' },
  stop: { flexDirection: 'row', gap: spacing.sm },
  stopRail: { alignItems: 'center', width: size.coachPathDot },
  stopDot: { width: size.coachPathDot, height: size.coachPathDot, borderRadius: radius.pill, borderWidth: size.borderWidth, borderColor: color.energy, marginTop: spacing.xs },
  stopDotNow: { backgroundColor: color.gold },
  stopLine: { flex: 1, width: size.coachPathLine, backgroundColor: color.border, marginVertical: spacing.xxs },
  stopBody: { flex: 1, paddingBottom: spacing.md, gap: spacing.xxs },
  stopEnd: { alignItems: 'flex-end', gap: spacing.xs },
  plannedTag: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  nudgeOn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.energy,
    paddingHorizontal: spacing.md,
  },
  cookPill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, minHeight: size.touchMin, borderRadius: radius.pill, borderWidth: size.borderWidth, borderColor: color.borderGold, backgroundColor: color.surface, paddingHorizontal: spacing.md },
  food: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
    paddingHorizontal: spacing.md,
  },
  foodOn: { borderColor: color.borderGold, backgroundColor: color.chosen },
  wideButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: size.touchMin, borderRadius: radius.pill, paddingHorizontal: spacing.lg },
  dishHead: { borderRadius: radius.md, padding: spacing.md, gap: spacing.sm, overflow: 'hidden' },
  lists: { gap: spacing.md },
  listCol: { gap: spacing.xs },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  quizRow: { flexDirection: 'row', gap: spacing.sm },
  quizOption: { flex: 1 },
  quizInner: { minHeight: size.coachQuizOption, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  quizPlain: { borderWidth: size.borderWidth, borderColor: color.border, backgroundColor: color.surfaceRaised },
  quizResult: { gap: spacing.xs, alignItems: 'flex-start' },
  quizDone: { borderRadius: radius.md, padding: spacing.lg, alignItems: 'center', gap: spacing.sm, overflow: 'hidden' },
  insights: { gap: spacing.sm, paddingRight: spacing.md },
  insight: { width: size.coachInsight, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm, minHeight: size.coachTile },
  tierBadge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  gauge: { height: size.coachGauge, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'visible', marginBottom: spacing.xs },
  gaugeMark: { position: 'absolute', top: -spacing.xs, bottom: -spacing.xs, width: size.coachGaugeMark, borderRadius: radius.pill, backgroundColor: color.text },
}));
