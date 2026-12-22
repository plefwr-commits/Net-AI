// Stage 52: Settings > Siri and Apple Watch. The watch drawn live with today's
// ring, usuals and water (tap it to flip pages, the way the real one swipes),
// the phrases Siri knows, each one tapping open to what Siri would say right
// now, how to put the app on the watch and its face, and the app icon's press
// and hold menu as it looks today. iPhone gets all of it; Android gets the app
// icon part; the web only says where it lives.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { ProteinRing } from '@/components/ProteinRing.tsx';
import { Screen } from '@/components/Screen.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { useCalm } from '@/calm/calm.ts';
import { copy } from '@/copy/en-US.ts';
import { waterStore } from '@/health/water.ts';
import { homeDataStore, loadCachedHome, refreshHome, useHomeData } from '@/home/homeData.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { Steps } from '@/screens/settings/WidgetCard.tsx';
import { handledStore } from '@/siri/handled.ts';
import { currentSummary } from '@/siri/siriSummary.ts';
import { netWrist, NO_WATCH, quickItems, type WatchState, watchState } from '@/siri/siriSync.ts';
import type { TodaySummary } from '@/siri/todaySummary.ts';
import { useStore } from '@/state/store.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const MINUTE = 60_000;
const s = copy.siri.settings;

type PhraseKey = (typeof s.phrases)[number]['key'];

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/settings');
}

/** The watch's state, kept live while the page is open (iPhone with the native part only). */
function useWatchState(): WatchState {
  const [state, setState] = useState<WatchState>(() => watchState());
  useEffect(() => {
    const wrist = netWrist();
    if (!wrist) return;
    try {
      const sub = wrist.addListener('onWatchState', (next) => setState({ ...NO_WATCH, ...next }));
      return () => sub.remove();
    } catch {
      return;
    }
  }, []);
  return state;
}

/** What Siri would say after one more glass, the way native/SiriDay.swift picks it. */
function nextWaterLine(summary: TodaySummary): string {
  const lines = summary.say.water;
  if (lines.length === 0) return summary.water.words;
  return lines[Math.min(summary.water.glasses + 1, lines.length) - 1];
}

/** Siri's answer to a phrase, from today's summary. */
function siriSays(key: PhraseKey, summary: TodaySummary | null): string {
  if (key === 'say' || key === 'checkin') return s.opens;
  if (key === 'usual') {
    const top = summary?.usuals[0];
    return top ? s.usualSays(top.title) : s.usualNone;
  }
  if (!summary) return s.notYet;
  if (key === 'protein') return summary.say.today;
  if (key === 'next') return summary.say.next;
  return nextWaterLine(summary);
}

const PHRASE_ICON: Record<PhraseKey, IconName> = {
  protein: 'pie-chart',
  next: 'restaurant',
  usual: 'refresh',
  water: 'water',
  say: 'mic',
  checkin: 'sunny',
};

// ---------------------------------------------------------------------------
// The watch

const PAGES = ['today', 'usuals', 'water'] as const;
type Page = (typeof PAGES)[number];

function TodayFace({ summary }: { summary: TodaySummary }) {
  const hit = summary.ring.hit;
  return (
    <View style={styles.face} testID="watch-page-today">
      <View style={styles.faceTop}>
        <AppText variant="caption" weight="semibold" tone="onDarkSoft">
          {summary.words.title}
        </AppText>
        <View style={styles.flame}>
          <Icon name="flame" small onDark tint={summary.lit ? color.protein : color.onDarkSoft} />
          <AppText variant="caption" weight="semibold" tone={summary.lit ? 'onDarkGold' : 'onDarkSoft'}>
            {String(summary.streak)}
          </AppText>
        </View>
      </View>
      <View style={styles.ringWrap}>
        <View style={[styles.ringGlow, hit && styles.ringGlowHit]} />
        <ProteinRing fill={summary.ring.fill} diameter={size.watchRing} stroke={size.watchRingStroke} fromEmpty testID="watch-ring">
          <AppText variant="bodyLarge" weight="semibold" tone={hit ? 'onDarkGold' : 'onDark'} align="center" testID="watch-big">
            {summary.ring.big}
          </AppText>
          <AppText variant="caption" tone="onDarkSoft" align="center" numberOfLines={1}>
            {summary.ring.of}
          </AppText>
        </ProteinRing>
      </View>
      <AppText variant="caption" weight="semibold" tone={hit ? 'onDarkGold' : 'onDark'} align="center" numberOfLines={2} testID="watch-line">
        {summary.line}
      </AppText>
    </View>
  );
}

function UsualsFace({ summary }: { summary: TodaySummary }) {
  const usuals = summary.usuals.slice(0, 3);
  return (
    <View style={styles.face} testID="watch-page-usuals">
      <AppText variant="caption" weight="semibold" tone="onDarkGold">
        {summary.words.usualsTitle}
      </AppText>
      {usuals.length === 0 ? (
        <AppText variant="caption" tone="onDarkSoft" align="center">
          {summary.words.noUsuals}
        </AppText>
      ) : (
        usuals.map((usual) => (
          <View key={usual.id} style={styles.watchRow}>
            <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.watchPlus}>
              <Icon name="add" small tint={color.onPrimary} />
            </LinearGradient>
            <View style={styles.flex}>
              <AppText variant="caption" weight="semibold" tone="onDark" numberOfLines={1}>
                {usual.title}
              </AppText>
              <AppText variant="caption" tone="onDarkSoft" numberOfLines={1}>
                {usual.subtitle}
              </AppText>
            </View>
          </View>
        ))
      )}
    </View>
  );
}

function WaterFace({ summary }: { summary: TodaySummary }) {
  return (
    <View style={styles.face} testID="watch-page-water">
      <AppText variant="caption" weight="semibold" tone="onDarkGold">
        {summary.words.waterTitle}
      </AppText>
      <Icon name="water" big onDark tint={color.freeze} />
      <AppText variant="small" weight="semibold" tone="onDark" align="center">
        {summary.water.words}
      </AppText>
      <LinearGradient colors={gradient.glp1} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.glassPill}>
        <AppText variant="caption" weight="semibold" tone="onPrimary">
          {summary.words.addGlass}
        </AppText>
      </LinearGradient>
    </View>
  );
}

function WatchPreview({ summary }: { summary: TodaySummary | null }) {
  const [page, setPage] = useState<Page>('today');
  const next = () => {
    playHaptic('select');
    setPage((p) => PAGES[(PAGES.indexOf(p) + 1) % PAGES.length]);
  };
  return (
    <View style={styles.watchArea}>
      <Pressable testID="watch-preview" accessibilityRole="button" accessibilityLabel={s.watchTap} onPress={next} disabled={!summary}>
        <View style={[styles.band, styles.bandTop]} />
        <View style={styles.watchCase}>
          <View style={styles.watchScreen}>
            {summary ? (
              <FadeIn key={page} style={styles.fill}>
                {page === 'today' ? <TodayFace summary={summary} /> : page === 'usuals' ? <UsualsFace summary={summary} /> : <WaterFace summary={summary} />}
              </FadeIn>
            ) : (
              <View style={styles.face}>
                <Icon name="watch" big onDark tint={color.gold} />
                <AppText variant="caption" tone="onDarkSoft" align="center" testID="watch-not-yet">
                  {s.notYet}
                </AppText>
              </View>
            )}
          </View>
          <View style={styles.crown} />
        </View>
        <View style={[styles.band, styles.bandBottom]} />
      </Pressable>
      {summary ? (
        <View style={styles.dots}>
          {PAGES.map((p) => (
            <View key={p} style={[styles.dot, p === page && styles.dotOn]} />
          ))}
        </View>
      ) : null}
      {summary ? (
        <AppText variant="caption" tone="secondary" align="center">
          {s.watchTap}
        </AppText>
      ) : null}
    </View>
  );
}

function StateChip({ state }: { state: WatchState }) {
  const live = state.installed;
  return (
    <View style={styles.chips}>
      <View style={[styles.chip, live && styles.chipLive]} testID="watch-state">
        <View style={[styles.chipDot, live && styles.chipDotLive]} />
        <AppText variant="caption" weight="semibold" tone={live ? 'accent' : 'muted'}>
          {live ? s.watchLive : s.watchNotYet}
        </AppText>
      </View>
      {state.complication ? (
        <View style={[styles.chip, styles.chipLive]} testID="watch-face-chip">
          <Icon name="watch" small tint={color.gold} />
          <AppText variant="caption" weight="semibold" tone="gold">
            {s.onFace}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Siri

const BARS = [0, 1, 2, 3, 4];

/** Siri's voice, as bars that bounce while the line shows. Still with Reduce Motion on. */
function Wave() {
  const reduceMotion = useReduceMotion();
  const [values] = useState(() => BARS.map(() => new Animated.Value(reduceMotion ? size.siriWaveHigh : size.siriWaveLow)));
  useEffect(() => {
    if (reduceMotion) return;
    const loops = values.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * duration.siriWaveStagger),
          Animated.timing(v, { toValue: size.siriWaveHigh, duration: duration.normal, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: size.siriWaveLow, duration: duration.normal, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ]),
      ),
    );
    for (const loop of loops) loop.start();
    return () => {
      for (const loop of loops) loop.stop();
    };
  }, [reduceMotion, values]);
  return (
    <View style={styles.wave}>
      {values.map((v, i) => (
        <Animated.View key={BARS[i]} style={[styles.waveBar, { transform: [{ scaleY: v }] }]} />
      ))}
    </View>
  );
}

function PhraseCard({ item, says, open, onPress }: { item: (typeof s.phrases)[number]; says: string; open: boolean; onPress: () => void }) {
  return (
    <Pressable
      testID={`phrase-${item.key}`}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      style={({ pressed }) => [styles.phrase, open && styles.phraseOpen, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <View style={styles.phraseTop}>
        <LinearGradient colors={open ? gradient.swap : gradient.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.phraseIcon}>
          <Icon name={PHRASE_ICON[item.key]} small tint={open ? color.onPrimary : color.swap} />
        </LinearGradient>
        <View style={styles.flex}>
          <AppText weight="semibold">{s.quoted(item.phrase)}</AppText>
          <AppText variant="small" tone="secondary">
            {item.what}
          </AppText>
        </View>
        {open ? null : (
          <AppText variant="caption" weight="semibold" tone="swap">
            {s.tapHint}
          </AppText>
        )}
      </View>
      {open ? (
        <FadeIn style={styles.bubble}>
          <View style={styles.bubbleTop}>
            <Wave />
            <AppText variant="caption" weight="semibold" tone="swap">
              {s.siriSays}
            </AppText>
          </View>
          <AppText weight="semibold" testID={`says-${item.key}`}>
            {says}
          </AppText>
        </FadeIn>
      ) : null}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// The app icon

const QUICK_ICON: Record<string, IconName> = { usual: 'refresh', report: 'document-text', log: 'add-circle', say: 'mic', water: 'water' };

function QuickMenu({ summary }: { summary: TodaySummary | null }) {
  const items = quickItems(summary);
  return (
    <View style={styles.quickArea} testID="quick-preview">
      <View style={styles.quickMenu}>
        {items.map((item, i) => (
          <View key={item.id} style={[styles.quickRow, i > 0 && styles.quickDivider]} testID={`quick-${item.id}`}>
            <View style={styles.flex}>
              <AppText variant="small" weight="semibold" numberOfLines={1}>
                {item.title}
              </AppText>
              {item.subtitle ? (
                <AppText variant="caption" tone="secondary" numberOfLines={1}>
                  {item.subtitle}
                </AppText>
              ) : null}
            </View>
            <Icon name={QUICK_ICON[item.id] ?? 'flash'} small tint={item.id === 'usual' ? color.protein : color.accent} />
          </View>
        ))}
      </View>
      <LinearGradient colors={gradient.energy} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.appIcon}>
        <Icon name="nutrition" tint={color.onPrimary} />
      </LinearGradient>
    </View>
  );
}

// ---------------------------------------------------------------------------

export function SiriScreen() {
  const profile = useProfile();
  // The page redraws whenever today could look different, like Siri's copy does.
  useHomeData();
  useOutboxOps();
  useCalm();
  useStore(waterStore);
  useStore(handledStore);
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE);
  const watch = useWatchState();
  const [open, setOpen] = useState<PhraseKey | null>(null);

  useEffect(() => {
    track('siri_settings_opened', { platform: Platform.OS });
    // Opened straight from Settings, today may not be in yet.
    void (async () => {
      if (!homeDataStore.get().server) await loadCachedHome().catch(() => {});
      if (!homeDataStore.get().server) await refreshHome().catch(() => {});
    })();
  }, []);

  if (!profile) return <Redirect href="/" />;

  const summary = currentSummary(nowMs, timeZone);
  const ios = Platform.OS === 'ios';
  const web = Platform.OS === 'web';

  function toggle(key: PhraseKey) {
    playHaptic(open === key ? 'select' : 'log');
    setOpen((current) => (current === key ? null : key));
  }

  function openShortcuts() {
    playHaptic('select');
    Linking.openURL('shortcuts://').catch(() => {});
  }

  return (
    <Screen
      footer={
        <>
          {ios ? <PrimaryButton testID="open-shortcuts" label={s.openShortcuts} onPress={openShortcuts} /> : null}
          <TextLink label={copy.settings.back} onPress={goBack} />
        </>
      }
    >
      <View style={styles.header}>
        <AppText variant="headline" weight="bold" accessibilityRole="header">
          {s.title}
        </AppText>
        <AppText tone="secondary">{s.body}</AppText>
      </View>

      {web ? (
        <Card testID="siri-phone-only">
          <View style={styles.note}>
            <Icon name="phone-portrait" tint={color.accent} />
            <AppText variant="small" style={styles.flex}>
              {s.phoneOnly}
            </AppText>
          </View>
        </Card>
      ) : null}

      {!ios && !web ? (
        <Card testID="siri-android-note">
          <View style={styles.note}>
            <Icon name="phone-portrait" tint={color.accent} />
            <AppText variant="small" style={styles.flex}>
              {s.androidNote}
            </AppText>
          </View>
        </Card>
      ) : null}

      {summary?.numbersOff && !web ? (
        <Card testID="siri-numbers-off">
          <View style={styles.note}>
            <Icon name="eye-off" tint={color.accent} />
            <AppText variant="small" style={styles.flex}>
              {s.numbersOffNote}
            </AppText>
          </View>
        </Card>
      ) : null}

      {ios ? (
        <View style={styles.section} testID="siri-watch">
          <View style={styles.sectionTop}>
            <SectionLabel>{s.watchTitle}</SectionLabel>
            <StateChip state={watch} />
          </View>
          <Card>
            <View style={styles.inner}>
              <AppText variant="small" tone="secondary">
                {s.watchBody}
              </AppText>
              <AppText variant="caption" weight="semibold" tone="accent" align="center">
                {s.watchPreview}
              </AppText>
              <WatchPreview summary={summary} />
              <Steps steps={s.watchSteps} />
            </View>
          </Card>
        </View>
      ) : null}

      {ios ? (
        <View style={styles.section} testID="siri-phrases">
          <SectionLabel>{s.siriTitle}</SectionLabel>
          <AppText variant="small" tone="secondary">
            {s.siriBody}
          </AppText>
          {s.phrases.map((item) => (
            <PhraseCard key={item.key} item={item} says={siriSays(item.key, summary)} open={open === item.key} onPress={() => toggle(item.key)} />
          ))}
          <View style={styles.note}>
            <Icon name="layers" small tint={color.swap} />
            <AppText variant="caption" tone="secondary" style={styles.flex}>
              {s.shortcutsTip}
            </AppText>
          </View>
        </View>
      ) : null}

      {web ? null : (
        <View style={styles.section} testID="siri-quick">
          <SectionLabel>{s.quickTitle}</SectionLabel>
          <Card>
            <View style={styles.inner}>
              <AppText variant="small" tone="secondary">
                {s.quickBody}
              </AppText>
              <QuickMenu summary={summary} />
            </View>
          </Card>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fill: { flex: 1, alignSelf: 'stretch' },
  header: { gap: spacing.sm },
  section: { gap: spacing.md },
  sectionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap' },
  inner: { gap: spacing.md },
  note: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },

  chips: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
  },
  chipLive: { borderColor: color.accent },
  chipDot: { width: size.watchDot, height: size.watchDot, borderRadius: radius.pill, backgroundColor: color.flameUnlit },
  chipDotLive: { backgroundColor: color.accent },

  watchArea: { alignItems: 'center', gap: spacing.sm },
  band: { alignSelf: 'center', width: size.watchBandWidth, height: size.watchBandHeight, backgroundColor: color.surfaceRaised },
  bandTop: { borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  bandBottom: { borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md },
  watchCase: {
    width: size.watchCase,
    height: size.watchCaseTall,
    borderRadius: size.watchCaseRadius,
    padding: size.watchBezel,
    backgroundColor: color.surfaceHigh,
    borderWidth: size.borderWidth,
    borderColor: color.border,
  },
  watchScreen: {
    flex: 1,
    borderRadius: size.watchScreenRadius,
    backgroundColor: color.dark,
    overflow: 'hidden',
    padding: spacing.md,
  },
  crown: {
    position: 'absolute',
    right: -size.watchCrownWidth,
    top: size.watchCaseRadius,
    width: size.watchCrownWidth,
    height: size.watchCrownHeight,
    borderTopRightRadius: radius.sm,
    borderBottomRightRadius: radius.sm,
    backgroundColor: color.protein,
  },
  face: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  faceTop: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flame: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  ringWrap: { alignItems: 'center', justifyContent: 'center' },
  ringGlow: {
    position: 'absolute',
    width: size.watchRing,
    height: size.watchRing,
    borderRadius: radius.pill,
    backgroundColor: color.proteinSoft,
    transform: [{ scale: size.widgetGlow }],
  },
  ringGlowHit: { backgroundColor: color.goldSoft },
  watchRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: size.watchRow },
  watchPlus: { width: size.iconMd, height: size.iconMd, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  glassPill: { paddingHorizontal: spacing.lg, paddingVertical: spacing.xs, borderRadius: radius.pill },
  dots: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: size.watchDot, height: size.watchDot, borderRadius: radius.pill, backgroundColor: color.border },
  dotOn: { width: size.watchDotActive, backgroundColor: color.accent },

  phrase: {
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
    gap: spacing.md,
  },
  phraseOpen: { borderColor: color.swap },
  phraseTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  phraseIcon: { width: size.iconLg, height: size.iconLg, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  bubble: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, backgroundColor: color.backgroundDeep },
  bubbleTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  wave: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, height: size.siriWaveHeight },
  waveBar: { width: size.siriWaveBar, height: size.siriWaveHeight, borderRadius: radius.pill, backgroundColor: color.swap },

  quickArea: { alignItems: 'center', gap: spacing.md },
  quickMenu: {
    width: size.quickMenuWidth,
    maxWidth: '100%',
    borderRadius: radius.md,
    backgroundColor: color.surfaceHigh,
    overflow: 'hidden',
  },
  quickRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  quickDivider: { borderTopWidth: size.borderWidth, borderTopColor: color.border },
  appIcon: { width: size.cookIcon, height: size.cookIcon, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
});
