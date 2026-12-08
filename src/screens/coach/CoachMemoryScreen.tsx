// What I remember (Stage 39), route /coach-memory: everything the coach keeps
// about someone, grouped (foods they love, what to leave out, their routine,
// what they're working toward, what worked, notes), each with where it came
// from and an X to forget it. Teach me something adds one in their own words,
// with starters to tap. "Let the coach remember" turns it all off, and Forget
// all asks for a second tap. Kept on this phone only.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { MEMORY_KINDS, MEMORY_TEXT_MAX, memoryFromTeach, type MemoryItem, type MemoryKind } from '@core/coachMemory.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { forgetAllMemory, forgetMemory, loadCoachMemory, remember, setMemoryOn, useCoachMemory } from '@/coach/coachMemory.ts';
import { copy } from '@/copy/en-US.ts';
import { currentUserId } from '@/auth/session.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, duration, fontSize, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const m = copy.coachMemory;

const KIND_LOOK: Record<MemoryKind, { icon: IconName; colors: readonly [string, string] }> = {
  love: { icon: 'heart', colors: gradient.protein },
  nope: { icon: 'ban', colors: gradient.moveQuiz },
  routine: { icon: 'time', colors: gradient.swap },
  aim: { icon: 'rocket', colors: gradient.energy },
  win: { icon: 'trophy', colors: gradient.moveSurprise },
  note: { icon: 'bookmark', colors: gradient.moveNoticed },
};

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/coach');
}

function Fact({ item, fresh, onForget }: { item: MemoryItem; fresh: boolean; onForget: () => void }) {
  return (
    <FadeIn style={[styles.fact, fresh && styles.factFresh]}>
      <View style={styles.flex}>
        <AppText weight="bold" testID={`memory-text-${item.id}`}>
          {item.text}
        </AppText>
        <AppText variant="caption" weight="semibold" tone="muted">
          {m.sources[item.source]}
        </AppText>
      </View>
      <Pressable
        testID={`memory-forget-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={m.forget(item.text)}
        hitSlop={size.hitSlop}
        onPress={onForget}
        style={({ pressed }) => [styles.forget, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name="close" tint={color.textMuted} small />
      </Pressable>
    </FadeIn>
  );
}

export function CoachMemoryScreen() {
  const memory = useCoachMemory();
  const userId = currentUserId();
  const [draft, setDraft] = useState('');
  const [result, setResult] = useState<'added' | 'cant' | 'forgot' | null>(null);
  const [fresh, setFresh] = useState<readonly string[]>([]);
  const [sure, setSure] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    void loadCoachMemory();
  }, [userId]);
  useEffect(() => {
    track('coach_memory_opened', { count: memory.items.length, on: memory.on });
    // Once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // "Tap again" gives up after a moment.
  useEffect(() => {
    if (!sure) return;
    const id = setTimeout(() => setSure(false), duration.memoryConfirm);
    return () => clearTimeout(id);
  }, [sure]);

  const items = memory.items;
  const groups = MEMORY_KINDS.map((kind) => ({ kind, list: items.filter((i) => i.kind === kind) })).filter((g) => g.list.length > 0);

  function teach() {
    const text = draft.trim();
    if (!text) return;
    const facts = memoryFromTeach(text);
    const kept = facts.length > 0 ? remember(facts, 'you') : [];
    if (kept.length === 0) {
      playHaptic('tick');
      setResult('cant');
      return;
    }
    playHaptic('milestone');
    setDraft('');
    setFresh(kept.map((k) => k.id));
    setResult('added');
  }

  function starter(text: string) {
    playHaptic('select');
    setDraft(text);
    setResult(null);
    input.current?.focus();
  }

  function forgetOne(item: MemoryItem) {
    playHaptic('select');
    forgetMemory([item.id]);
    setResult(null);
  }

  function forgetAll() {
    if (!sure) {
      playHaptic('tick');
      setSure(true);
      return;
    }
    playHaptic('select');
    forgetAllMemory();
    setSure(false);
    setFresh([]);
    setResult('forgot');
  }

  return (
    <Screen glow="protein" footer={<TextLink label={m.back} onPress={goBack} testID="memory-back" />}>
      <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={styles.heroIcon}>
          <Icon name="bookmark" tint={color.onPrimary} big />
        </View>
        <View style={styles.flex}>
          <AppText variant="headline" weight="extrabold" tone="onPrimary" accessibilityRole="header">
            {m.title}
          </AppText>
          <AppText variant="small" weight="semibold" tone="onPrimary">
            {m.subtitle}
          </AppText>
          <RollingNumber variant="bodyLarge" weight="extrabold" tone="onPrimary" value={memory.on ? items.length : 0} format={(n) => m.count(n)} testID="memory-count" />
        </View>
      </LinearGradient>

      {memory.on ? (
        <View style={styles.teach} testID="memory-teach">
          <AppText weight="extrabold">{m.teachTitle}</AppText>
          <View style={styles.starters}>
            {m.starters.map((s) => (
              <Pressable
                key={s.label}
                testID={`memory-starter-${s.label}`}
                accessibilityRole="button"
                onPress={() => starter(s.text)}
                style={({ pressed }) => [styles.starter, { opacity: pressed ? opacity.pressed : opacity.full }]}
              >
                <AppText variant="small" weight="extrabold" tone="gold">
                  {s.label}
                </AppText>
              </Pressable>
            ))}
          </View>
          <TextInput
            ref={input}
            testID="memory-input"
            value={draft}
            onChangeText={(t) => {
              setDraft(t);
              if (result) setResult(null);
            }}
            onSubmitEditing={teach}
            placeholder={m.teachPlaceholder}
            placeholderTextColor={color.textMuted}
            selectionColor={color.gold}
            cursorColor={color.gold}
            maxLength={MEMORY_TEXT_MAX}
            returnKeyType="done"
            accessibilityLabel={m.teachLabel}
            style={styles.input}
          />
          <PrimaryButton label={m.add} onPress={teach} disabled={!draft.trim()} testID="memory-add" leading={<Icon name="bookmark" tint={color.onPrimary} small />} />
          {result === 'added' ? (
            <FadeIn style={styles.row}>
              <Icon name="checkmark-circle" tint={color.energy} small />
              <AppText variant="small" weight="extrabold" tone="energy" testID="memory-added">
                {m.added}
              </AppText>
            </FadeIn>
          ) : result === 'cant' ? (
            <FadeIn>
              <AppText variant="small" weight="semibold" tone="muted" testID="memory-cant">
                {m.cantKeep}
              </AppText>
            </FadeIn>
          ) : null}
        </View>
      ) : (
        <AppText tone="muted" testID="memory-off">
          {m.switchOff}
        </AppText>
      )}

      {groups.length === 0 ? (
        <View style={styles.empty} testID="memory-empty">
          <Icon name="chatbubbles" tint={color.gold} big />
          <AppText weight="semibold" style={styles.flex}>
            {result === 'forgot' ? m.forgotAll : m.empty}
          </AppText>
        </View>
      ) : (
        groups.map((g, gi) => (
          <FadeIn key={g.kind} delayMs={gi * duration.coachStagger} style={styles.group}>
            <View style={styles.row} testID={`memory-group-${g.kind}`}>
              <LinearGradient colors={KIND_LOOK[g.kind].colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.kindIcon}>
                <Icon name={KIND_LOOK[g.kind].icon} tint={color.onPrimary} small />
              </LinearGradient>
              <AppText weight="extrabold" style={styles.flex}>
                {m.groups[g.kind]}
              </AppText>
              <AppText variant="small" weight="extrabold" tone="muted">
                {String(g.list.length)}
              </AppText>
            </View>
            {g.list.map((item) => (
              <Fact key={item.id} item={item} fresh={fresh.includes(item.id)} onForget={() => forgetOne(item)} />
            ))}
          </FadeIn>
        ))
      )}

      <Toggle
        testID="memory-switch"
        label={m.switchTitle}
        detail={memory.on ? m.switchOn : m.switchOff}
        value={memory.on}
        onChange={(on) => {
          playHaptic('select');
          setMemoryOn(on);
        }}
      />
      {items.length > 0 ? <TextLink label={sure ? m.forgetAllSure(items.length) : m.forgetAll(items.length)} onPress={forgetAll} testID="memory-forget-all" tone="muted" /> : null}
      <View style={styles.row}>
        <Icon name="lock-closed" tint={color.textMuted} small />
        <AppText variant="small" tone="muted" style={styles.flex}>
          {m.privacy}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.xl, padding: spacing.lg },
  heroIcon: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teach: { gap: spacing.sm, borderRadius: radius.lg, borderWidth: size.borderWidth, borderColor: color.gold, backgroundColor: color.surface, padding: spacing.md },
  starters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  starter: {
    justifyContent: 'center',
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.goldSoft,
    paddingHorizontal: spacing.md,
  },
  input: {
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
    color: color.text,
    fontSize: fontSize.body,
    paddingHorizontal: spacing.md,
  },
  empty: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.lg, borderWidth: size.borderWidth, borderColor: color.border, padding: spacing.md },
  group: { gap: spacing.xs },
  kindIcon: { width: size.coachTileIcon, height: size.coachTileIcon, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touchMin,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingLeft: spacing.md,
    paddingVertical: spacing.xs,
  },
  factFresh: { borderColor: color.gold, backgroundColor: color.goldSoft },
  forget: { width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center' },
});
