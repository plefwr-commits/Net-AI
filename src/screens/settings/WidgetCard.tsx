// Stage 37: Settings' home screen widget section. A live preview of the widget
// as it looks right now (the same faces the phone gets), and how to add it.
// Phones only: the web has no home screen widget.

import { LinearGradient } from 'expo-linear-gradient';
import { Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { ProteinRing } from '@/components/ProteinRing.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { currentUserId } from '@/auth/session.ts';
import { useCoach } from '@/coach/coachChat.ts';
import { planStore } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { useHomeData } from '@/home/homeData.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useTaste } from '@/learn/taste.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { useStore } from '@/state/store.ts';
import { color, gradient, radius, size, spacing } from '@/theme/tokens.ts';
import { widgetDayFrom } from '@/widget/widgetDay.ts';
import { widgetFaces } from '@/widget/widgetFaces.ts';
import type { WidgetFace } from '@/widget/widgetShape.ts';

const MINUTE = 60_000;

/** The small widget, drawn the way the phone draws it. */
function SmallTile({ face }: { face: WidgetFace }) {
  return (
    <View style={styles.tile} testID="widget-preview">
      <LinearGradient colors={face.hit ? [color.surfaceHigh, color.background] : [color.surfaceRaised, color.background]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.tileTop}>
        <AppText variant="caption" weight="semibold" tone="secondary">
          {copy.widget.title}
        </AppText>
        <View style={styles.flame} testID="widget-preview-streak">
          <Icon name="flame" small tint={face.lit ? color.protein : color.flameUnlit} />
          <AppText variant="caption" weight="semibold" tone={face.lit ? 'gold' : 'muted'}>
            {face.streak}
          </AppText>
        </View>
      </View>
      <View style={styles.ringRow}>
        <View style={[styles.glow, face.hit && styles.glowHit]} />
        <ProteinRing fill={face.fill} diameter={size.widgetRingSmall} stroke={size.widgetPreviewStroke} fromEmpty testID="widget-preview-ring">
          <AppText variant="body" weight="semibold" tone={face.hit ? 'gold' : 'default'} align="center" testID="widget-preview-big">
            {face.big}
          </AppText>
          <AppText variant="caption" tone="secondary" align="center" numberOfLines={1}>
            {face.of}
          </AppText>
        </ProteinRing>
      </View>
      <AppText variant="caption" weight="semibold" tone={face.hit ? 'gold' : 'default'} numberOfLines={2} testID="widget-preview-line">
        {face.line}
      </AppText>
    </View>
  );
}

/** The Lock Screen ring and line (iPhone). */
function LockScreen({ face }: { face: WidgetFace }) {
  return (
    <View style={styles.lock} testID="widget-preview-lock">
      <ProteinRing fill={face.fill} diameter={size.widgetLockRing} stroke={size.widgetLockStroke}>
        <AppText variant="caption" weight="semibold" align="center" numberOfLines={1}>
          {face.big}
        </AppText>
      </ProteinRing>
      <AppText variant="caption" weight="semibold" tone="secondary" align="center">
        {face.inline}
      </AppText>
    </View>
  );
}

/** Numbered how-to steps (also on Settings > Siri and Apple Watch). */
export function Steps({ steps }: { steps: readonly string[] }) {
  return (
    <View style={styles.steps}>
      {steps.map((step, i) => (
        <View key={step} style={styles.step}>
          <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.stepDot}>
            <AppText variant="caption" weight="semibold" tone="onPrimary">
              {String(i + 1)}
            </AppText>
          </LinearGradient>
          <AppText variant="small" style={styles.stepText}>
            {step}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export function WidgetCard() {
  const profile = useProfile();
  const data = useHomeData();
  const ops = useOutboxOps();
  const coach = useCoach();
  const plan = useStore(planStore);
  const learning = useTaste();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE);
  if (Platform.OS === 'web' || !profile || !data.server) return null;

  const w = copy.widget.settings;
  const android = Platform.OS === 'android';
  const face = widgetFaces(
    widgetDayFrom({
      profile,
      server: data.server,
      ops,
      userId: currentUserId(),
      coach,
      plan,
      likes: learning.on ? learning.taste.proteins.map((p) => p.key) : [],
      nowMs,
      timeZone,
    }),
  )[0];

  return (
    <View style={styles.section} testID="widget-section">
      <SectionLabel>{w.title}</SectionLabel>
      <Card>
        <View style={styles.inner}>
          <AppText variant="small" tone="secondary">
            {w.body}
          </AppText>
          <View style={styles.previews}>
            <SmallTile face={face} />
            {android ? null : <LockScreen face={face} />}
          </View>
          <AppText variant="small" weight="semibold">
            {w.howTo}
          </AppText>
          <Steps steps={android ? w.androidSteps : w.iosSteps} />
          {android ? null : (
            <AppText variant="caption" tone="secondary">
              {w.iosLock}
            </AppText>
          )}
          <AppText variant="caption" tone="secondary" testID="widget-tap">
            {android ? w.androidTap : w.iosTap}
          </AppText>
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  inner: { gap: spacing.md },
  previews: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  tile: {
    width: size.widgetPreview,
    height: size.widgetPreview,
    borderRadius: radius.lg,
    overflow: 'hidden',
    padding: spacing.md,
    justifyContent: 'space-between',
    borderWidth: size.borderWidth,
    borderColor: color.border,
  },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flame: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  ringRow: { alignItems: 'center', justifyContent: 'center' },
  glow: {
    position: 'absolute',
    width: size.widgetRingSmall,
    height: size.widgetRingSmall,
    borderRadius: radius.pill,
    backgroundColor: color.proteinSoft,
    transform: [{ scale: size.widgetGlow }],
  },
  glowHit: { backgroundColor: color.goldSoft },
  lock: { flex: 1, alignItems: 'center', gap: spacing.sm },
  steps: { gap: spacing.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepDot: { width: size.iconMd, height: size.iconMd, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  stepText: { flex: 1 },
});
