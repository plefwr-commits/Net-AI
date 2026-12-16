// Stage 50, route /plus: Net AI Plus, the subscription whose price drops
// every month someone stays.
//
// Not on Plus: the hero, the price ticking down month by month on the
// staircase ("Watch it drop"), free next to Plus, what Plus gives, and the one
// amber button: the free trial, or Plus at the price they've earned (paid
// months still count when someone comes back). The store's terms sit right
// under it. From the end of Setup the way out says "Continue free".
// On Plus: which month they're in, the staircase with their step and the next
// one, what they've saved, and when a price drop is unlocked, the one amber
// button claims it (it starts at the next renewal), with confetti.
// Before the stores are set up (or on the web link) it's a preview: the same
// staircase and perks, and the button plays the price drop.
// Stage 57: a month from a friend's invite shows under the hero (running, or
// waiting to start); while one is running the button just says Done. Not on
// Plus at all, a golden link goes to Invite friends.

import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

import { FREE_AI_ACTIONS_PER_DAY, USER_AI_ACTIONS_PER_DAY } from '@core/aiLimits.ts';
import { giftedUntil } from '@core/invites.ts';
import { PLUS_TOP_STEP, type PlusStep } from '@core/plus.ts';

import { track } from '@/analytics/index.ts';
import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useInvites } from '@/invites/invites.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { startFresh } from '@/lib/navigation.ts';
import { playSound } from '@/lib/sounds.ts';
import { buyPlus, claimPriceDrop, clearPlusOutcome, loadPlus, managePlus, money, type PlusView, restorePlus, shortDate, usePlus } from '@/plus/plus.ts';
import { PlusGiftPanel } from '@/screens/invites/PlusGiftPanel.tsx';
import { color, duration, gradient, radius, size, spacing } from '@/theme/tokens.ts';

import { PriceStairs } from './PriceStairs.tsx';

const p = copy.plus;

function leave(from: string) {
  if (from === 'setup') startFresh('/home');
  else if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** The "PLUS" pill. */
export function PlusBadge({ testID }: { testID?: string }) {
  return (
    <LinearGradient colors={gradient.plusBadge} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.badge} testID={testID}>
      <Icon name="sparkles" tint={color.onPrimary} small />
      <AppText variant="caption" weight="extrabold" tone="onPrimary">
        {p.badge}
      </AppText>
    </LinearGradient>
  );
}

/** A price that counts down as the step changes (at once with Reduce Motion). */
function BigPrice({ view, step, testID }: { view: PlusView; step: PlusStep; testID: string }) {
  const usd = view.offered ? view.currency === 'USD' : true;
  if (!usd) {
    return (
      <AppText variant="display" weight="extrabold" tone="onPrimary" testID={testID}>
        {view.labels[step]}
      </AppText>
    );
  }
  return (
    <RollingNumber
      value={Math.round(view.prices[step] * 100)}
      durationMs={duration.plusWalkStep}
      format={(cents) => money(cents / 100, 'USD')}
      variant="display"
      weight="extrabold"
      tone="onPrimary"
      testID={testID}
    />
  );
}

function stepLine(view: PlusView, step: PlusStep): string {
  const less = money(Math.max(0, view.prices[1] - view.prices[step]), view.currency);
  if (step === 1) return p.stepFirst(view.labels[1]);
  if (step === PLUS_TOP_STEP) return p.stepFloor(step, view.labels[step], less);
  return p.stepMiddle(step, view.labels[step], less);
}

/** Free next to Plus: the AI a day, as two bars. */
function Compare() {
  const reduceMotion = useReduceMotion();
  const [fill] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) {
      fill.setValue(1);
      return;
    }
    const anim = Animated.timing(fill, { toValue: 1, duration: duration.valueBarFill, delay: duration.plusStairRise, useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [fill, reduceMotion]);
  const freeShare = FREE_AI_ACTIONS_PER_DAY / USER_AI_ACTIONS_PER_DAY;
  const rows = [
    { key: 'free', name: p.compareFree, n: FREE_AI_ACTIONS_PER_DAY, share: freeShare, colors: gradient.card },
    { key: 'plus', name: p.comparePlus, n: USER_AI_ACTIONS_PER_DAY, share: 1, colors: gradient.plusBadge },
  ] as const;
  return (
    <View style={styles.compare} testID="plus-compare">
      {rows.map((row) => (
        <View key={row.key} style={styles.compareRow}>
          <AppText variant="small" weight="extrabold" tone={row.key === 'plus' ? 'swap' : 'muted'} style={styles.compareName}>
            {row.name}
          </AppText>
          <View style={styles.compareTrack}>
            <Animated.View style={[styles.compareFill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${Math.round(row.share * 100)}%`] }) }]}>
              <LinearGradient colors={row.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            </Animated.View>
          </View>
          <AppText variant="small" weight="extrabold" tone={row.key === 'plus' ? 'default' : 'muted'} testID={`plus-compare-${row.key}`}>
            {p.comparePerDay(row.n)}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function Perks() {
  const perks: { icon: IconName; title: string; line: string }[] = [
    { icon: 'sparkles', title: p.perkAiTitle(USER_AI_ACTIONS_PER_DAY), line: p.perkAiLine(FREE_AI_ACTIONS_PER_DAY) },
    { icon: 'trending-down', title: p.perkDropTitle, line: p.perkDropLine },
    { icon: 'heart', title: p.perkFreeTitle, line: p.perkFreeLine },
  ];
  return (
    <View style={styles.perks} testID="plus-perks">
      <AppText variant="small" weight="extrabold" tone="muted">
        {p.perksTitle}
      </AppText>
      {perks.map((perk, i) => (
        <FadeIn key={perk.title} delayMs={i * duration.quickStagger}>
          <View style={styles.perk}>
            <LinearGradient colors={gradient.plusBadge} style={styles.perkIcon}>
              <Icon name={perk.icon} tint={color.onPrimary} small />
            </LinearGradient>
            <View style={styles.flex}>
              <AppText weight="extrabold">{perk.title}</AppText>
              <AppText variant="small" tone="muted">
                {perk.line}
              </AppText>
            </View>
          </View>
        </FadeIn>
      ))}
    </View>
  );
}

function Stat({ label, value, testID }: { label: string; value: string; testID: string }) {
  return (
    <View style={styles.stat}>
      <AppText variant="title" weight="extrabold" tone="swap" numberOfLines={1} adjustsFontSizeToFit testID={testID}>
        {value}
      </AppText>
      <AppText variant="caption" weight="semibold" tone="muted" align="center">
        {label}
      </AppText>
    </View>
  );
}

/** The price drop to claim: the old price struck through, the new one glowing. */
function DropPanel({ view, step }: { view: PlusView; step: PlusStep }) {
  const from = view.labels[view.nextStep ?? 1];
  const to = view.labels[step];
  return (
    <FadeIn>
      <LinearGradient colors={gradient.plusDrop} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.drop} testID="plus-drop">
        <View style={styles.dropKicker}>
          <Icon name="trending-down" tint={color.onPrimary} small />
          <AppText variant="small" weight="extrabold" tone="onPrimary">
            {p.dropKicker}
          </AppText>
        </View>
        <View style={styles.dropPrices}>
          <View>
            <AppText variant="title" weight="bold" tone="onPrimary" testID="plus-drop-from">
              {from}
            </AppText>
            <View style={styles.strike} />
          </View>
          <Icon name="arrow-forward" tint={color.onPrimary} />
          <AppText variant="headline" weight="extrabold" tone="onPrimary" testID="plus-drop-to">
            {to}
          </AppText>
        </View>
        <AppText weight="semibold" tone="onPrimary">
          {step === PLUS_TOP_STEP ? p.dropFloorLine(to) : p.dropLine(from, to)}
        </AppText>
        <AppText variant="caption" tone="onPrimary">
          {p.claimHow}
        </AppText>
      </LinearGradient>
    </FadeIn>
  );
}

function OutcomeNote({ view }: { view: PlusView }) {
  const o = view.outcome;
  if (!o) return null;
  if (o.kind === 'bought') {
    return (
      <View style={styles.celebrate} testID="plus-welcome">
        <Confetti />
        <PlusBadge />
        <AppText variant="title" weight="extrabold" tone="gold" align="center">
          {p.welcomeTitle}
        </AppText>
        <AppText tone="muted" align="center">
          {o.trial && view.record.expiresAtMs ? p.welcomeTrial(shortDate(view.record.expiresAtMs)) : p.welcomeLine(view.labels[2])}
        </AppText>
      </View>
    );
  }
  if (o.kind === 'claimed') {
    return (
      <View style={styles.celebrate} testID="plus-claimed">
        <Confetti />
        <Icon name="trending-down" tint={color.plusClaimed} big />
        <AppText variant="title" weight="extrabold" tone="energy" align="center">
          {p.claimedTitle}
        </AppText>
        <AppText tone="muted" align="center">
          {view.record.expiresAtMs ? p.claimedLine(view.labels[o.step], shortDate(view.record.expiresAtMs)) : p.dropTitle(view.labels[o.step])}
        </AppText>
      </View>
    );
  }
  const text = o.kind === 'restored' ? (o.found ? p.restored : p.nothingToRestore) : o.kind === 'pending' ? p.pending : p.failed;
  return (
    <AppText tone={o.kind === 'restored' && o.found ? 'energy' : 'muted'} weight="semibold" testID={`plus-outcome-${o.kind}`}>
      {text}
    </AppText>
  );
}

function Links({ view }: { view: PlusView }) {
  return (
    <View style={styles.links}>
      {view.offered ? <TextLink inline testID="plus-restore" label={p.restore} disabled={view.busy !== null} onPress={() => void restorePlus()} /> : null}
      <TextLink inline tone="muted" testID="plus-terms" label={p.termsLink} onPress={() => router.push('/terms')} />
      <TextLink inline tone="muted" testID="plus-privacy" label={p.privacyLink} onPress={() => router.push('/privacy')} />
    </View>
  );
}

export function PlusScreen() {
  const params = useLocalSearchParams<{ from?: string }>();
  const from = typeof params.from === 'string' && params.from.length > 0 ? params.from : 'settings';
  const session = useSession();
  const nowMs = useNow(60_000);
  const view = usePlus(nowMs);
  const invites = useInvites();
  const reduceMotion = useReduceMotion();
  const [picked, setPicked] = useState<PlusStep | null>(null);
  const [demo, setDemo] = useState<PlusStep | null>(null);

  useEffect(() => {
    track('plus_viewed', { from });
    return () => clearPlusOutcome();
  }, [from]);

  // "Watch it drop": the token walks down a step at a time, the price ticking with it.
  useEffect(() => {
    if (demo === null || demo >= PLUS_TOP_STEP) return;
    const timer = setTimeout(
      () => {
        const next = Math.min(PLUS_TOP_STEP, demo + 1) as PlusStep;
        playHaptic(next === PLUS_TOP_STEP ? 'milestone' : 'tick');
        if (next === PLUS_TOP_STEP) playSound('level');
        setDemo(next);
      },
      reduceMotion ? 0 : duration.plusWalkStep,
    );
    return () => clearTimeout(timer);
  }, [demo, reduceMotion]);

  useEffect(() => {
    const o = view.outcome;
    if (o?.kind === 'bought' || o?.kind === 'claimed') {
      playHaptic('proteinWin');
      playSound('badge');
    }
  }, [view.outcome]);

  function watchDrop() {
    playHaptic('select');
    setPicked(null);
    setDemo(reduceMotion ? PLUS_TOP_STEP : 1);
  }

  function decline() {
    track('plus_declined', { from });
    leave(from);
  }

  const onPlus = view.active;
  const gifted = !onPlus && invites.snapshot !== null && giftedUntil(invites.snapshot.gifts, nowMs) !== null;
  const shownStep: PlusStep = demo ?? picked ?? (onPlus ? (view.step ?? 1) : view.startAt);
  const floor = view.labels[PLUS_TOP_STEP];
  const done = view.outcome?.kind === 'bought' && from === 'setup';

  // ---------------------------------------------------------- the footer
  let button = null;
  let terms: string | null = null;
  if (done) {
    button = <PrimaryButton testID="plus-start-logging" label={copy.setup.startLogging} onPress={() => startFresh('/home')} />;
  } else if (gifted) {
    button = <PrimaryButton testID="plus-done" label={p.done} onPress={() => leave(from)} />;
  } else if (!view.offered) {
    button = <PrimaryButton testID="plus-watch" label={p.previewButton} leading={<Icon name="trending-down" tint={color.onPrimary} />} onPress={watchDrop} />;
  } else if (view.unavailable) {
    button = <PrimaryButton testID="plus-retry" label={copy.common.tryAgain} onPress={() => void loadPlus(true)} />;
  } else if (onPlus) {
    button =
      view.claimable !== null ? (
        <PrimaryButton
          testID="plus-claim"
          label={p.claim(view.labels[view.claimable])}
          busy={view.busy === 'claim'}
          busyLabel={p.busy}
          leading={<Icon name="trending-down" tint={color.onPrimary} />}
          onPress={() => void claimPriceDrop()}
        />
      ) : (
        <PrimaryButton testID="plus-done" label={p.done} onPress={() => leave(from)} />
      );
  } else {
    const trial = view.trialDays;
    const label = trial ? p.startTrial(trial) : view.months > 0 ? p.comeBack(view.labels[view.startAt]) : p.start(view.labels[view.startAt]);
    terms = trial ? p.termsTrial(trial, view.labels[view.startAt], floor) : p.terms(view.labels[view.startAt], floor);
    button = (
      <PrimaryButton
        testID="plus-buy"
        label={view.loading ? p.loading : label}
        disabled={view.loading}
        busy={view.busy === 'buy'}
        busyLabel={p.busy}
        leading={<Icon name="sparkles" tint={color.onPrimary} />}
        onPress={() => void buyPlus(from)}
      />
    );
  }
  const exitLabel = from === 'setup' ? p.continueFree : p.notNow;

  return (
    <Screen
      glow="swap"
      footer={
        <>
          {button}
          {terms ? (
            <AppText variant="caption" tone="muted" align="center" testID="plus-terms-line">
              {`${terms} ${p.billedBy}`}
            </AppText>
          ) : null}
          {done || onPlus || gifted ? null : <TextLink testID="plus-not-now" label={exitLabel} onPress={decline} />}
        </>
      }
    >
      <FadeIn>
        <LinearGradient colors={gradient.plus} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero} testID="plus-hero">
          <View style={styles.heroTop}>
            <PlusBadge testID="plus-badge" />
            <AppText variant="small" weight="extrabold" tone="onPrimary">
              {onPlus ? p.statusKicker : p.kicker}
            </AppText>
          </View>
          {onPlus ? (
            <>
              <AppText variant="headline" weight="extrabold" tone="onPrimary" accessibilityRole="header" testID="plus-month">
                {view.trial ? p.statusTrial : p.statusMonth(Math.max(1, view.months))}
              </AppText>
              <AppText weight="semibold" tone="onPrimary" testID="plus-renews">
                {view.record.expiresAtMs === null
                  ? p.aiToday(USER_AI_ACTIONS_PER_DAY)
                  : !view.record.willRenew
                    ? p.ends(shortDate(view.record.expiresAtMs))
                    : view.trial
                      ? p.trialEnds(shortDate(view.record.expiresAtMs))
                      : p.renews(shortDate(view.record.expiresAtMs), view.labels[view.nextStep ?? view.step ?? 1])}
              </AppText>
            </>
          ) : (
            <>
              <AppText variant="headline" weight="extrabold" tone="onPrimary" accessibilityRole="header">
                {p.title}
              </AppText>
              <AppText weight="semibold" tone="onPrimary" testID="plus-subtitle">
                {view.months > 0 && view.offered ? p.welcomeBack(view.labels[view.startAt]) : p.subtitle}
              </AppText>
            </>
          )}
          <View style={styles.priceRow}>
            <BigPrice view={view} step={shownStep} testID="plus-big-price" />
            <View>
              <AppText variant="small" weight="extrabold" tone="onPrimary">
                {p.month(shownStep) + (shownStep === PLUS_TOP_STEP ? '+' : '')}
              </AppText>
              <AppText variant="caption" tone="onPrimary">
                {shownStep === PLUS_TOP_STEP ? p.lockedIn : p.perMonthShort}
              </AppText>
            </View>
          </View>
        </LinearGradient>
      </FadeIn>

      <OutcomeNote view={view} />

      <PlusGiftPanel snapshot={invites.snapshot} nowMs={nowMs} paid={onPlus} busy={invites.busy !== null} />

      {onPlus && view.claimable !== null && view.outcome?.kind !== 'claimed' ? <DropPanel view={view} step={view.claimable} /> : null}

      {onPlus && !view.record.willRenew ? (
        <AppText tone="muted" testID="plus-ends-line">
          {p.endsLine(view.labels[view.startAt])}
        </AppText>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <AppText variant="small" weight="extrabold" tone="muted" style={styles.flex}>
            {p.stairsTitle}
          </AppText>
          {view.offered && !onPlus ? <TextLink inline testID="plus-watch-drop" label={p.watchDrop} onPress={watchDrop} /> : null}
        </View>
        <PriceStairs
          labels={view.labels}
          you={demo ?? (onPlus ? view.step : view.startAt)}
          mark={demo !== null ? null : onPlus ? (view.nextStep !== view.step ? view.nextStep : view.claimable) : null}
          markTag={onPlus && view.nextStep !== view.step ? p.claimedTag : p.nextUp}
          selected={picked}
          onSelect={(step) => {
            playHaptic('tick');
            setDemo(null);
            setPicked(step);
          }}
        />
        <AppText variant="small" tone="muted" testID="plus-step-line">
          {picked !== null || demo !== null ? stepLine(view, shownStep) : p.stairsHint}
        </AppText>
      </View>

      {onPlus ? (
        <View style={styles.stats}>
          {view.saved !== null ? <Stat label={p.savedSoFar} value={money(view.saved, view.currency)} testID="plus-saved" /> : null}
          <Stat label={p.monthsPaid} value={String(view.months)} testID="plus-months" />
          <Stat label={p.lowestIn} value={p.lowestInValue(Math.max(0, PLUS_TOP_STEP - (view.nextStep ?? view.step ?? 1)))} testID="plus-lowest" />
        </View>
      ) : (
        <>
          <Compare />
          <Perks />
        </>
      )}

      {!view.offered ? (
        <View style={styles.note} testID="plus-preview">
          <Icon name="time" tint={color.plus} small />
          <View style={styles.flex}>
            <AppText weight="extrabold">{p.previewTitle}</AppText>
            <AppText variant="small" tone="muted">
              {Platform.OS === 'web' ? p.webLine : p.previewLine}
            </AppText>
          </View>
        </View>
      ) : null}

      {view.unavailable ? (
        <AppText tone="muted" testID="plus-unavailable">
          {p.unavailable}
        </AppText>
      ) : null}

      {view.offered && session.isGuest && !onPlus ? (
        <View style={styles.note} testID="plus-account-hint">
          <Icon name="person-circle" tint={color.plus} small />
          <View style={styles.flex}>
            <AppText variant="small" tone="muted">
              {p.accountHint}
            </AppText>
            <TextLink inline testID="plus-account" label={p.accountLink} onPress={() => router.push('/sign-in')} />
          </View>
        </View>
      ) : null}

      {onPlus ? (
        <View style={styles.links}>
          <TextLink inline testID="plus-manage" label={p.manage} onPress={() => void managePlus()} />
        </View>
      ) : null}
      <Links view={view} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xxs },
  hero: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: radius.pill, alignSelf: 'flex-start' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  section: { gap: spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  compare: { gap: spacing.sm, backgroundColor: color.surface, borderRadius: radius.lg, padding: spacing.lg },
  compareRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  compareName: { width: size.touchMin },
  compareTrack: { flex: 1, height: size.plusCompareBar, borderRadius: radius.pill, backgroundColor: color.plusStairTrack, overflow: 'hidden' },
  compareFill: { height: '100%', borderRadius: radius.pill, overflow: 'hidden' },
  perks: { gap: spacing.md },
  perk: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  perkIcon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, alignItems: 'center', gap: spacing.xxs, backgroundColor: color.surface, borderRadius: radius.lg, paddingVertical: spacing.md, paddingHorizontal: spacing.sm },
  drop: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm, overflow: 'hidden' },
  dropKicker: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dropPrices: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  strike: { position: 'absolute', left: spacing.none, right: spacing.none, top: '50%', height: size.plusStrike, backgroundColor: color.onPrimary },
  celebrate: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, backgroundColor: color.plusFaint, borderRadius: radius.lg, padding: spacing.lg },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg, justifyContent: 'center' },
});
