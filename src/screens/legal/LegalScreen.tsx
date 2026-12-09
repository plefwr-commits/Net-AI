// Privacy policy and terms of use (Stage 42), routes /privacy and /terms.
// The same words as the public pages on the web link (copy/legalCopy.ts):
// a glowing hero, the short version as four tiles that arrive one by one,
// then the details as cards that open with a tap. A bar at the top fills as
// you read, and reaching the end earns a "You're all caught up" check.
// With Reduce Motion on, nothing breathes, slides or pops.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Linking, type NativeScrollEvent, type NativeSyntheticEvent, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { config } from '@/config.ts';
import { copy } from '@/copy/en-US.ts';
import type { LegalSection } from '@/copy/legalCopy.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export type LegalKind = 'privacy' | 'terms';

const l = copy.legal;
type Colors = readonly [string, string];

const HERO: Record<LegalKind, { icon: IconName; colors: Colors; glow: 'energy' | 'protein' }> = {
  privacy: { icon: 'lock-closed', colors: gradient.swap, glow: 'energy' },
  terms: { icon: 'document-text', colors: gradient.protein, glow: 'protein' },
};

const PROMISE: Record<string, { icon: IconName; colors: Colors }> = {
  sold: { icon: 'shield-checkmark', colors: gradient.energy },
  photos: { icon: 'camera', colors: gradient.protein },
  health: { icon: 'footsteps', colors: gradient.swap },
  wipe: { icon: 'trash', colors: gradient.moveSurprise },
  estimates: { icon: 'medkit', colors: gradient.protein },
  adults: { icon: 'person', colors: gradient.swap },
  kind: { icon: 'hand-left', colors: gradient.energy },
  yours: { icon: 'key', colors: gradient.moveSurprise },
};

const SECTION: Record<string, IconName> = {
  tell: 'person-circle',
  log: 'restaurant',
  ai: 'sparkles',
  phone: 'phone-portrait',
  crew: 'people',
  usage: 'stats-chart',
  helpers: 'server',
  controls: 'options',
  adults: 'person',
  health: 'heart',
  account: 'key',
  fair: 'speedometer',
  links: 'open',
  changes: 'refresh',
};

/** How close to the end counts as read (the last bit is the footer). */
const READ_ENOUGH = 0.98;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/settings');
}

function Breathing({ children }: { children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduceMotion) return;
    const half = duration.legalBreath / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: size.legalBreathScale, duration: half, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: half, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, scale]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}

function Section({ section, open, onToggle }: { section: LegalSection; open: boolean; onToggle: () => void }) {
  const reduceMotion = useReduceMotion();
  const [turn] = useState(() => new Animated.Value(open ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) {
      turn.setValue(open ? 1 : 0);
      return;
    }
    const animation = Animated.timing(turn, { toValue: open ? 1 : 0, duration: duration.fast, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [open, reduceMotion, turn]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });

  return (
    <View style={[styles.card, open && styles.cardOpen]} testID={`legal-section-${section.key}`}>
      <Pressable
        testID={`legal-toggle-${section.key}`}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={open ? l.collapse(section.title) : l.expand(section.title)}
        onPress={onToggle}
        style={({ pressed }) => [styles.cardHead, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <View style={[styles.sectionIcon, open && styles.sectionIconOpen]}>
          <Icon name={SECTION[section.key] ?? 'ellipse'} tint={open ? color.onPrimary : color.accent} />
        </View>
        <View style={styles.flex}>
          <AppText weight="extrabold">{section.title}</AppText>
          <AppText variant="caption" weight="semibold" tone="muted">
            {l.pointCount(section.points.length)}
          </AppText>
        </View>
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Icon name="chevron-down" tint={color.textMuted} small />
        </Animated.View>
      </Pressable>
      {open ? (
        <FadeIn style={styles.points}>
          {section.points.map((point) => (
            <View key={point} style={styles.point}>
              <View style={styles.dot} />
              <AppText variant="small" style={styles.flex}>
                {point}
              </AppText>
            </View>
          ))}
        </FadeIn>
      ) : null}
    </View>
  );
}

function CaughtUp() {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(reduceMotion ? 1 : size.legalPopFrom));
  useEffect(() => {
    playHaptic('stepDone');
    if (reduceMotion) return;
    const pop = Animated.spring(scale, { toValue: 1, useNativeDriver: true });
    pop.start();
    return () => pop.stop();
  }, [reduceMotion, scale]);
  return (
    <Animated.View style={[styles.caughtUp, { transform: [{ scale }] }]} testID="legal-caught-up">
      <Icon name="checkmark-circle" tint={color.accent} />
      <AppText weight="extrabold" tone="accent">
        {l.caughtUp}
      </AppText>
    </Animated.View>
  );
}

export function LegalScreen({ kind }: { kind: LegalKind }) {
  const doc = l[kind];
  const hero = HERO[kind];
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [caughtUp, setCaughtUp] = useState(false);
  const [read] = useState(() => new Animated.Value(0));
  const reached = useRef(false);

  const allOpen = open.size === doc.sections.length;
  const toggle = (key: string) => {
    playHaptic('select');
    setOpen((now) => {
      const next = new Set(now);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const toggleAll = () => {
    playHaptic('select');
    setOpen(allOpen ? new Set() : new Set(doc.sections.map((s) => s.key)));
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const room = contentSize.height - layoutMeasurement.height;
    const progress = room <= 0 ? 1 : Math.min(1, Math.max(0, contentOffset.y / room));
    read.setValue(progress);
    if (progress >= READ_ENOUGH && !reached.current) {
      reached.current = true;
      setCaughtUp(true);
    }
  };

  const webUrl = kind === 'privacy' ? config.privacyPolicyUrl : config.termsUrl;
  const other = kind === 'privacy' ? { label: l.seeTerms, href: '/terms' as const } : { label: l.seePrivacy, href: '/privacy' as const };
  const width = read.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Screen
      glow={hero.glow}
      onScroll={onScroll}
      header={
        <View style={styles.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Animated.View style={[styles.fill, { width }]}>
            <LinearGradient colors={hero.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        </View>
      }
      footer={<TextLink label={l.back} onPress={goBack} testID="legal-back" />}
    >
      <LinearGradient colors={hero.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Breathing>
          <View style={styles.heroIcon}>
            <Icon name={hero.icon} tint={color.onPrimary} big />
          </View>
        </Breathing>
        <View style={styles.flex}>
          <AppText variant="caption" weight="extrabold" tone="onPrimary">
            {doc.kicker}
          </AppText>
          <AppText variant="headline" weight="extrabold" tone="onPrimary" accessibilityRole="header" testID="legal-title">
            {doc.title}
          </AppText>
          <AppText variant="caption" weight="semibold" tone="onPrimary">
            {l.updated}
          </AppText>
        </View>
      </LinearGradient>

      <AppText variant="bodyLarge">{doc.intro}</AppText>

      <View style={styles.group}>
        <SectionLabel>{l.shortVersion}</SectionLabel>
        <View style={styles.grid}>
          {doc.promises.map((promise, i) => {
            const look = PROMISE[promise.key] ?? { icon: 'checkmark' as const, colors: gradient.energy };
            return (
              <FadeIn key={promise.key} delayMs={i * duration.legalStagger} style={styles.tile}>
                <View testID={`legal-promise-${promise.key}`} style={styles.tileInner}>
                  <LinearGradient colors={look.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tileIcon}>
                    <Icon name={look.icon} tint={color.onPrimary} />
                  </LinearGradient>
                  <AppText weight="extrabold">{promise.title}</AppText>
                  <AppText variant="small" tone="muted">
                    {promise.body}
                  </AppText>
                </View>
              </FadeIn>
            );
          })}
        </View>
      </View>

      <View style={styles.group}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <SectionLabel>{l.details}</SectionLabel>
          </View>
          <TextLink inline testID="legal-toggle-all" label={allOpen ? l.hideAll : l.showAll} onPress={toggleAll} />
        </View>
        {doc.sections.map((section) => (
          <Section key={section.key} section={section} open={open.has(section.key)} onToggle={() => toggle(section.key)} />
        ))}
      </View>

      <View style={styles.group}>
        {config.contactEmail ? (
          <Pressable
            testID="legal-contact"
            accessibilityRole="link"
            onPress={() => void Linking.openURL(`mailto:${config.contactEmail}`)}
            style={({ pressed }) => [styles.contact, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <Icon name="mail" tint={color.accent} />
            <AppText variant="small" weight="semibold" style={styles.flex}>
              {l.contact(config.contactEmail)}
            </AppText>
          </Pressable>
        ) : null}
        <View style={styles.links}>
          <TextLink inline testID="legal-other" label={other.label} onPress={() => router.push(other.href)} />
          <TextLink inline testID="legal-web" label={l.readOnWeb} onPress={() => void WebBrowser.openBrowserAsync(webUrl)} />
        </View>
        {caughtUp ? <CaughtUp /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  group: { gap: spacing.sm },
  track: { height: size.legalBar, borderRadius: radius.pill, backgroundColor: color.orbTrack, overflow: 'hidden' },
  fill: { height: size.legalBar, borderRadius: radius.pill, overflow: 'hidden' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.xl, padding: spacing.lg },
  heroIcon: {
    width: size.legalHeroIcon,
    height: size.legalHeroIcon,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { flexGrow: 1, flexBasis: '45%' },
  tileInner: {
    flex: 1,
    gap: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  tileIcon: { width: size.coachTileIcon, height: size.coachTileIcon, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, borderWidth: size.borderWidth, borderColor: color.border, backgroundColor: color.surface, overflow: 'hidden' },
  cardOpen: { borderColor: color.accent },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touchMin, padding: spacing.md },
  sectionIcon: {
    width: size.coachTileIcon,
    height: size.coachTileIcon,
    borderRadius: radius.pill,
    backgroundColor: color.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionIconOpen: { backgroundColor: color.accent },
  points: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  dot: { width: size.legalDot, height: size.legalDot, borderRadius: radius.pill, backgroundColor: color.accent, marginTop: spacing.sm },
  contact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touchMin,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    padding: spacing.md,
  },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs },
  caughtUp: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.accentSoft,
    paddingHorizontal: spacing.lg,
    minHeight: size.touchMin,
  },
});
