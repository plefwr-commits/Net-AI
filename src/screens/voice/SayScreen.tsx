// Talk to log (Stage 34): tap the orb and say everything you ate ("two eggs,
// toast and a latte"). Each food lights up as it's heard, the orb reads it, and
// the foods pop in as cards with their protein, an amount to nudge and an x.
// "Log all" logs every one at once. Nothing is logged before that tap.
//
// No mic (Expo Go, a browser without speech, or the mic turned off): the same
// thing typed, or said with the keyboard's own mic. Opened with ?day=&meal=
// from an earlier day, it adds to that day.

import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { MEAL_KINDS, type MealKind } from '@core/aiSchemas.ts';
import { isoWeekday, toAppDay } from '@core/days.ts';
import { canLogEarlierDay, earlierMealInstant } from '@core/earlierDay.ts';
import { splitSpokenFoods } from '@core/voiceMeal.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { useHomeData } from '@/home/homeData.ts';
import { todayState } from '@/home/today.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { logMeals } from '@/meals/mealActions.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { color, duration, fontSize, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { speechEngine } from '@/voice/speechEngine';
import type { SpeechProblem } from '@/voice/speechCore.ts';
import { readSpoken, VOICE_HINTS, type VoiceItem, voiceTotals } from '@/voice/voiceRead.ts';

import { VoiceItemCard } from './VoiceItemCard.tsx';
import { type OrbMode, VoiceOrb } from './VoiceOrb.tsx';

type Phase = 'ready' | 'listening' | 'reading' | 'review';
type Notice = 'noMic' | 'micOff' | 'noSpeech' | 'nothingFood' | 'problem';

interface Session {
  text: string;
  done: boolean;
  detach: () => void;
  timers: ReturnType<typeof setTimeout>[];
}

function goHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** "Try ..." lines that take turns under the orb (the first one only, with Reduce Motion). */
function TryLine() {
  const reduceMotion = useReduceMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % copy.voice.tryLines.length), duration.voiceTry);
    return () => clearInterval(timer);
  }, [reduceMotion]);
  return (
    <FadeIn key={index}>
      <AppText tone="muted" align="center" testID="voice-try">
        {copy.voice.tryLines[index]}
      </AppText>
    </FadeIn>
  );
}

/** Each food lights up as it's heard. */
function HeardFoods({ text }: { text: string }) {
  const foods = splitSpokenFoods(text);
  if (foods.length === 0) return null;
  return (
    <View style={styles.chips} testID="voice-heard-foods">
      {foods.map((f, i) => (
        <FadeIn key={i}>
          <View style={styles.chip}>
            <Icon name="checkmark-circle" tint={color.accent} small />
            <AppText variant="small" weight="semibold">
              {f.said}
            </AppText>
          </View>
        </FadeIn>
      ))}
    </View>
  );
}

/** Where today's protein lands: what's in already, what this adds, and the target's mark once it's passed. */
function Landing({ before, added, target }: { before: number; added: number; target: number }) {
  const after = before + added;
  const scale = Math.max(target, after);
  const pct = (n: number) => `${Math.min(100, (100 * n) / scale)}%` as const;
  const line = before >= target ? copy.voice.bonus(after, target) : after >= target ? copy.voice.hitsTarget(after, target) : copy.voice.getsYouTo(after, target);
  return (
    <>
      <View style={styles.bar} testID="voice-bar">
        <View style={[styles.barFill, styles.barBefore, { width: pct(before) }]} />
        <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.barFill, { left: pct(before), width: pct(added) }]} />
        {after > target ? <View style={[styles.barMark, { left: pct(target) }]} testID="voice-bar-target" /> : null}
      </View>
      <AppText weight="semibold" testID="voice-gets-you">
        {line}
      </AppText>
    </>
  );
}

const NOTICE_TEXT: Record<Notice, string> = {
  noMic: copy.voice.noMic,
  micOff: copy.voice.micOff,
  noSpeech: copy.voice.noSpeech,
  nothingFood: copy.voice.nothingFood,
  problem: copy.voice.problem,
};

export function SayScreen() {
  const params = useLocalSearchParams<{ day?: string; meal?: string }>();
  const timeZone = useTimeZone();
  const profile = useProfile();
  const data = useHomeData();
  const ops = useOutboxOps();
  const reduceMotion = useReduceMotion();
  const [today] = useState(() => toAppDay(Date.now(), timeZone).date);
  const earlierDay = canLogEarlierDay(params.day, today) ? params.day : null;
  const mealKind: MealKind = MEAL_KINDS.includes(params.meal as MealKind) ? (params.meal as MealKind) : 'lunch';

  const [hasMic] = useState(() => speechEngine.available());
  const [typing, setTyping] = useState(!hasMic);
  const [phase, setPhase] = useState<Phase>('ready');
  const [notice, setNotice] = useState<Notice | null>(hasMic ? null : 'noMic');
  const [heard, setHeard] = useState('');
  const [draft, setDraft] = useState('');
  const [items, setItemsState] = useState<VoiceItem[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [via, setVia] = useState<'ai' | 'list' | 'limit'>('ai');
  const [level] = useState(() => new Animated.Value(0));
  const itemsRef = useRef<VoiceItem[]>([]);
  const session = useRef<Session | null>(null);
  const alive = useRef(true);

  function setItems(next: VoiceItem[]) {
    itemsRef.current = next;
    setItemsState(next);
  }

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const s = session.current;
      if (s && !s.done) {
        s.done = true;
        s.timers.forEach(clearTimeout);
        s.detach();
        speechEngine.abort();
      }
    };
  }, []);

  function endSession(s: Session) {
    s.done = true;
    s.timers.forEach(clearTimeout);
    s.detach();
    if (session.current === s) session.current = null;
    level.setValue(0);
  }

  async function read(text: string) {
    setPhase('reading');
    setNotice(null);
    const result = await readSpoken(text);
    if (!alive.current) return;
    track('voice_parsed', { items: result.items.length, missed: result.missed.length, via: result.via });
    const next = [...itemsRef.current, ...result.items];
    setItems(next);
    setMissed((m) => [...m, ...result.missed]);
    if (result.items.length > 0 || result.missed.length > 0) setVia(result.via === 'ai' ? 'ai' : result.limit ? 'limit' : 'list');
    if (next.length === 0 && result.missed.length === 0) {
      setPhase('ready');
      setNotice('nothingFood');
      return;
    }
    playHaptic(result.items.length > 0 ? 'stepDone' : 'select');
    setPhase('review');
  }

  function finish(s: Session) {
    if (s.done) return;
    endSession(s);
    const text = s.text.trim();
    if (text) {
      void read(text);
      return;
    }
    setPhase(itemsRef.current.length > 0 ? 'review' : 'ready');
    setNotice('noSpeech');
  }

  function stopListening() {
    const s = session.current;
    if (!s || s.done) return;
    speechEngine.stop();
    // The engine says when it's done; if it never does, carry on with what was heard.
    s.timers.push(setTimeout(() => finish(s), duration.voiceStopWait));
  }

  function onProblem(s: Session, problem: SpeechProblem) {
    if (s.done) return;
    if ((problem === 'no-speech' || problem === 'other') && s.text.trim()) {
      finish(s);
      return;
    }
    endSession(s);
    speechEngine.abort();
    if (problem === 'denied' || problem === 'unavailable') {
      setTyping(true);
      setPhase(itemsRef.current.length > 0 ? 'review' : 'ready');
      setNotice(problem === 'denied' ? 'micOff' : 'noMic');
      return;
    }
    setPhase(itemsRef.current.length > 0 ? 'review' : 'ready');
    setNotice(problem === 'no-speech' ? 'noSpeech' : 'problem');
  }

  async function startListening() {
    if (session.current) return;
    setNotice(null);
    const allowed = await speechEngine.askPermission();
    if (!alive.current) return;
    if (!allowed) {
      setTyping(true);
      setNotice('micOff');
      return;
    }
    playHaptic('select');
    track('voice_started', { mode: 'mic', more: itemsRef.current.length > 0 });
    setHeard('');
    const s: Session = { text: '', done: false, detach: () => undefined, timers: [] };
    session.current = s;
    setPhase('listening');
    let silence: ReturnType<typeof setTimeout> | null = null;
    s.detach = speechEngine.listen(
      {
        onText: (text) => {
          if (s.done) return;
          s.text = text;
          setHeard(text);
          // A pause after some words means they're done.
          if (silence) clearTimeout(silence);
          if (text.trim()) {
            silence = setTimeout(stopListening, duration.voiceSilence);
            s.timers.push(silence);
          }
        },
        onLevel: (value) => {
          if (s.done || reduceMotion) return;
          Animated.timing(level, { toValue: value, duration: duration.voiceLevel, useNativeDriver: true }).start();
        },
        onEnd: () => finish(s),
        onProblem: (problem) => onProblem(s, problem),
      },
      VOICE_HINTS,
    );
    if (!s.done) s.timers.push(setTimeout(stopListening, duration.voiceMaxListen));
  }

  function readTyped() {
    const text = draft.trim();
    if (!text) return;
    track('voice_started', { mode: 'typed', more: itemsRef.current.length > 0 });
    setHeard(text);
    setDraft('');
    void read(text);
  }

  function startOver() {
    setItems([]);
    setMissed([]);
    setHeard('');
    setNotice(null);
    setPhase('ready');
  }

  function logAll() {
    const list = itemsRef.current;
    if (list.length === 0) return;
    const earlier = earlierDay ? { day: earlierDay, atMs: earlierMealInstant(earlierDay, mealKind, timeZone) } : undefined;
    const logged = logMeals(
      list.map((i) => ({
        foodName: i.name,
        portion: i.portion,
        servings: i.servings,
        caloriesPerServing: i.caloriesPerServing,
        proteinGPerServing: i.proteinGPerServing,
        isEstimate: i.isEstimate,
        source: i.source,
      })),
      earlier,
    );
    if (logged.length === 0) return;
    track('voice_logged', { items: logged.length });
    goHome();
  }

  const orbMode: OrbMode = phase === 'listening' ? 'listening' : phase === 'reading' ? 'reading' : 'idle';
  const showOrb = phase === 'listening' || phase === 'reading' || (phase === 'ready' && !typing);
  const showCalories = profile?.calorieView !== 'protein_only';
  const totals = voiceTotals(items);
  const state = profile && !earlierDay ? todayState(profile, data.server, ops, timeZone) : null;
  const before = state ? Math.round(state.today.proteinG) : null;
  const target = state ? Math.round(state.targets.proteinG) : null;

  const typeBox = (
    <View style={styles.typeBox}>
      <TextInput
        testID="voice-input"
        value={draft}
        onChangeText={setDraft}
        placeholder={copy.voice.typePlaceholder}
        placeholderTextColor={color.textMuted}
        selectionColor={color.accent}
        cursorColor={color.accent}
        multiline
        accessibilityLabel={copy.voice.typeLabel}
        style={styles.input}
      />
      <AppText variant="caption" tone="muted">
        {copy.voice.typeHint}
      </AppText>
    </View>
  );

  const footer =
    phase === 'review' ? (
      <>
        <PrimaryButton testID="voice-log-all" label={copy.voice.logAll(items.length)} onPress={logAll} disabled={items.length === 0} />
        <TextLink testID="voice-start-over" label={copy.voice.startOver} onPress={startOver} />
      </>
    ) : phase === 'ready' && typing ? (
      <>
        <PrimaryButton testID="voice-read" label={copy.voice.readIt} onPress={readTyped} disabled={draft.trim() === ''} />
        <TextLink label={copy.log.back} onPress={goHome} />
      </>
    ) : (
      <TextLink label={copy.log.back} onPress={goHome} />
    );

  return (
    <Screen glow={phase === 'review' ? 'protein' : 'energy'} footer={footer}>
      <View style={styles.header}>
        <AppText variant="headline" weight="extrabold" accessibilityRole="header" testID="voice-title">
          {phase === 'review' ? copy.voice.found(items.length) : copy.voice.heroTitle}
        </AppText>
        {earlierDay ? (
          <AppText weight="semibold" tone="accent" testID="voice-earlier">
            {copy.log.addingTo(copy.weekdays[isoWeekday(earlierDay) - 1], copy.ideas.meals[mealKind].toLowerCase())}
          </AppText>
        ) : null}
      </View>

      {showOrb ? (
        <View style={styles.stage}>
          <VoiceOrb
            mode={orbMode}
            level={level}
            disabled={phase === 'reading'}
            label={phase === 'listening' ? copy.voice.stopLabel : copy.voice.micLabel}
            onPress={() => (phase === 'listening' ? stopListening() : void startListening())}
          />
          <AppText variant="title" weight="bold" align="center" testID="voice-status">
            {phase === 'listening' ? copy.voice.listening : phase === 'reading' ? copy.voice.reading : copy.voice.tapToTalk}
          </AppText>
          {phase === 'ready' ? <TryLine /> : null}
          {phase === 'listening' && !heard ? (
            <AppText tone="muted" align="center">
              {copy.voice.tapWhenDone}
            </AppText>
          ) : null}
          {heard && phase !== 'ready' ? (
            <AppText variant="bodyLarge" weight="medium" align="center" numberOfLines={4} testID="voice-heard">
              {heard}
            </AppText>
          ) : null}
          {phase !== 'ready' ? <HeardFoods text={heard} /> : null}
        </View>
      ) : null}

      {notice ? (
        <View style={styles.notice} testID={`voice-notice-${notice}`}>
          <AppText tone="muted" align="center">
            {NOTICE_TEXT[notice]}
          </AppText>
          {notice === 'micOff' ? <TextLink label={copy.voice.openSettings} onPress={() => void Linking.openSettings()} /> : null}
        </View>
      ) : null}

      {phase === 'ready' && typing ? typeBox : null}
      {phase === 'ready' && hasMic ? (
        <TextLink
          testID="voice-switch"
          label={typing ? copy.voice.useMic : copy.voice.typeInstead}
          onPress={() => {
            setNotice(null);
            setTyping(!typing);
          }}
        />
      ) : null}

      {phase === 'review' ? (
        <View style={styles.review}>
          <View style={styles.total} testID="voice-total">
            <View style={styles.totalRow}>
              <RollingNumber value={totals.proteinG} from={0} format={copy.voice.proteinPlus} variant="display" weight="extrabold" tone="protein" testID="voice-total-protein" />
              <AppText variant="bodyLarge" weight="semibold" tone="protein">
                {copy.voice.proteinWord}
              </AppText>
            </View>
            {before !== null && target !== null && target > 0 ? <Landing before={before} added={totals.proteinG} target={target} /> : null}
            {showCalories && totals.calories > 0 ? (
              <AppText variant="small" tone="muted">
                {copy.voice.calories(totals.calories)}
              </AppText>
            ) : null}
          </View>

          {items.map((item, i) => (
            <VoiceItemCard
              key={item.key}
              item={item}
              index={i}
              showCalories={showCalories}
              onServings={(servings) => setItems(itemsRef.current.map((x) => (x.key === item.key ? { ...x, servings } : x)))}
              onRemove={() => {
                playHaptic('select');
                setItems(itemsRef.current.filter((x) => x.key !== item.key));
              }}
            />
          ))}

          {missed.length > 0 ? (
            <View style={styles.missed} testID="voice-missed">
              <AppText variant="small" weight="semibold" tone="muted">
                {copy.voice.missedTitle}
              </AppText>
              {missed.map((said, i) => (
                <View key={`${i}-${said}`} style={styles.missedRow}>
                  <AppText variant="small" numberOfLines={1} style={styles.missedText}>
                    {said}
                  </AppText>
                  <TextLink inline label={copy.voice.searchIt} onPress={() => router.push({ pathname: '/log', params: { mode: 'search', q: said } })} />
                </View>
              ))}
            </View>
          ) : null}

          {via !== 'ai' ? (
            <AppText variant="caption" tone="muted" testID="voice-via">
              {via === 'limit' ? copy.voice.fromListLimit : copy.voice.fromList}
            </AppText>
          ) : null}

          {typing ? (
            <View style={styles.more}>
              {typeBox}
              <Pressable
                testID="voice-add-more"
                accessibilityRole="button"
                disabled={draft.trim() === ''}
                onPress={readTyped}
                style={({ pressed }) => [styles.morePill, { opacity: draft.trim() === '' ? opacity.muted : pressed ? opacity.pressed : opacity.full }]}
              >
                <Icon name="add" tint={color.accent} small />
                <AppText weight="bold" tone="accent">
                  {copy.voice.addMore}
                </AppText>
              </Pressable>
            </View>
          ) : (
            <Pressable
              testID="voice-say-more"
              accessibilityRole="button"
              onPress={() => void startListening()}
              style={({ pressed }) => [styles.morePill, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              <Icon name="mic" tint={color.accent} small />
              <AppText weight="bold" tone="accent">
                {copy.voice.sayMore}
              </AppText>
            </Pressable>
          )}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  stage: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  notice: { alignItems: 'center', gap: spacing.xs },
  typeBox: { gap: spacing.xs },
  input: {
    minHeight: size.buttonHeight * 2,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.bodyLarge,
    padding: spacing.md,
    textAlignVertical: 'top',
  },
  review: { gap: spacing.md },
  total: { gap: spacing.sm },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  bar: { height: size.voiceBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  barFill: { position: 'absolute', top: 0, bottom: 0 },
  barBefore: { left: 0, backgroundColor: color.proteinSoft },
  barMark: { position: 'absolute', top: 0, bottom: 0, width: size.coachGaugeMark, backgroundColor: color.text },
  missed: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, borderWidth: size.borderWidth, borderColor: color.border },
  missedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  missedText: { flex: 1 },
  more: { gap: spacing.sm },
  morePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.accentSoft,
  },
});
