// Stage 57, routes /redeem and /invite/CODE: opening a friend's month.
// The friend's golden ticket, sealed, with the code in its tiles (typed in on
// /redeem, the tiles filling as you go). "Open my month" tears it in two: the
// stub falls away, gold rays burst out from behind a PLUS medal, confetti
// flies, and the month is yours. A code that doesn't work rocks the ticket and
// says why. Not signed up yet? The code waits on the phone and opens at the
// end of setup. With Reduce Motion it simply opens.

import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, TextInput, View } from 'react-native';

import { USER_AI_ACTIONS_PER_DAY } from '@core/aiLimits.ts';
import { giftedUntil, INVITE_REDEEM_DAYS, isInviteCode, normalizeInviteCode, type RedeemError, spacedCode } from '@core/invites.ts';

import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { clearPendingInvite, redeemInvite, setPendingInvite, useInvites } from '@/invites/invites.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { startFresh } from '@/lib/navigation.ts';
import { shortDate } from '@/plus/plus.ts';
import { PlusBadge } from '@/screens/plus/PlusScreen.tsx';
import { color, duration, fontFamily, fontSize, gradient, letterSpacing, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { GoldenTicket } from './GoldenTicket.tsx';

const iv = copy.invites;
const RAYS = 12;
const MINUTE_MS = 60_000;
/** Room for a pasted code with a space or a dash in it. */
const TYPED_MAX = 8;

function errorText(error: RedeemError): string {
  return error === 'too_late' ? iv.errors.too_late(INVITE_REDEEM_DAYS) : iv.errors[error];
}

/** Gold rays turning behind a PLUS medal that pops out of the torn ticket. */
function OpenedBurst() {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) {
      pop.setValue(1);
      return;
    }
    const burst = Animated.spring(pop, { toValue: 1, friction: 4, tension: 70, useNativeDriver: true });
    const spin = Animated.loop(Animated.timing(turn, { toValue: 1, duration: duration.ticketRaysTurn, easing: Easing.linear, useNativeDriver: true }));
    burst.start();
    spin.start();
    return () => {
      burst.stop();
      spin.stop();
    };
  }, [reduceMotion, pop, turn]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const raysScale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <View style={styles.burst} accessible accessibilityLabel={iv.stageLabel} testID="redeem-burst">
      <Animated.View pointerEvents="none" style={[styles.rays, { opacity: pop, transform: [{ rotate }, { scale: raysScale }] }]}>
        {Array.from({ length: RAYS }, (_, i) => (
          <View key={i} style={[styles.ray, { transform: [{ rotate: `${(i * 180) / RAYS}deg` }] }]} />
        ))}
      </Animated.View>
      <Animated.View style={[styles.medalGlow, { opacity: pop, transform: [{ scale }] }]}>
        <LinearGradient colors={gradient.inviteTicket} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.medal}>
          <View style={styles.medalIcon}>
            <Icon name="sparkles" tint={color.onPrimary} big />
          </View>
        </LinearGradient>
        <View style={styles.badge}>
          <PlusBadge testID="redeem-plus-badge" />
        </View>
      </Animated.View>
    </View>
  );
}

export function RedeemScreen({ linkCode }: { linkCode: string | null }) {
  const params = useLocalSearchParams<{ from?: string }>();
  const from = typeof params.from === 'string' && params.from.length > 0 ? params.from : linkCode ? 'link' : 'invite';
  const session = useSession();
  const invites = useInvites();
  const reduceMotion = useReduceMotion();
  const nowMs = useNow(MINUTE_MS);
  const fromLink = linkCode !== null && isInviteCode(normalizeInviteCode(linkCode));
  const [typed, setTyped] = useState(() => normalizeInviteCode(linkCode ?? ''));
  const [error, setError] = useState<RedeemError | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'opening' | 'tearing' | 'opened'>('ready');
  const [typedSaved, setSaved] = useState(false);
  const [torn] = useState(() => new Animated.Value(0));

  const code = normalizeInviteCode(typed);
  const valid = isInviteCode(code);
  const noAccount = session.status === 'none';
  const snapshot = invites.snapshot;
  const already = phase === 'ready' && snapshot !== null && snapshot.invitedAt !== null;
  const tooLate = phase === 'ready' && snapshot !== null && snapshot.invitedAt === null && !snapshot.canRedeem;
  // Waiting on the phone for the end of setup: a link opened before setup, or a code typed in then.
  const saved = noAccount && (typedSaved || fromLink);

  // A link opened before setup: keep its code for the end of setup.
  useEffect(() => {
    if (noAccount && fromLink && linkCode) void setPendingInvite(linkCode);
  }, [noAccount, fromLink, linkCode]);

  // Already opened one: nothing waits any more.
  useEffect(() => {
    if (already) void clearPendingInvite();
  }, [already]);

  function leave() {
    if (from === 'setup') startFresh('/home');
    else if (router.canGoBack()) router.back();
    else router.replace('/home');
  }

  async function open() {
    if (!valid || invites.busy !== null || phase !== 'ready') return;
    setError(null);
    if (noAccount) {
      await setPendingInvite(code);
      playHaptic('select');
      setSaved(true);
      return;
    }
    setPhase('opening');
    const result = await redeemInvite(code, from);
    if (result.kind === 'error') {
      setPhase('ready');
      setError(result.error);
      setShakeKey((k) => k + 1);
      playHaptic('tick');
      return;
    }
    playHaptic('milestone');
    if (reduceMotion) {
      setPhase('opened');
      return;
    }
    setPhase('tearing');
    Animated.timing(torn, { toValue: 1, duration: duration.ticketTear, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      playHaptic('proteinWin');
      setPhase('opened');
    });
  }

  // ---------------------------------------------------------- opened
  if (phase === 'opened' || already) {
    const until = snapshot ? giftedUntil(snapshot.gifts, nowMs) : null;
    return (
      <Screen glow="protein" center footer={<PrimaryButton testID="redeem-go" label={iv.openedGo} onPress={leave} />}>
        {already ? null : <Confetti />}
        <OpenedBurst />
        <FadeIn delayMs={already || reduceMotion ? 0 : duration.ticketBurst}>
          <View style={styles.words}>
            <AppText variant="small" weight="extrabold" tone="gold" align="center" style={styles.caps}>
              {iv.redeemEyebrow}
            </AppText>
            <AppText variant="headline" weight="extrabold" align="center" accessibilityRole="header" accessibilityLiveRegion="polite" testID="redeem-opened-title">
              {already ? iv.alreadyTitle : iv.openedTitle}
            </AppText>
            <AppText variant="bodyLarge" tone="muted" align="center" testID="redeem-opened-body">
              {already ? iv.alreadyBody : until !== null ? iv.openedBody(shortDate(until)) : iv.redeemBody(USER_AI_ACTIONS_PER_DAY)}
            </AppText>
          </View>
        </FadeIn>
      </Screen>
    );
  }

  // ---------------------------------------------------------- sealed
  const loading = !noAccount && (session.status === 'loading' || snapshot === null);
  let button;
  if (saved) {
    button = <PrimaryButton testID="redeem-get-started" label={iv.getStarted} onPress={() => startFresh('/')} />;
  } else if (tooLate) {
    button = <PrimaryButton testID="redeem-go" label={iv.openedGo} onPress={leave} />;
  } else {
    button = (
      <PrimaryButton
        testID="redeem-open"
        label={iv.redeemOpen}
        disabled={!valid || loading || phase !== 'ready'}
        busy={phase === 'opening' || phase === 'tearing'}
        busyLabel={iv.redeemBusy}
        leading={<Icon name="ticket" tint={color.onPrimary} />}
        onPress={() => void open()}
      />
    );
  }
  const showInput = !fromLink && !saved && !tooLate;

  return (
    <Screen
      glow="protein"
      footer={
        <>
          {button}
          {saved ? null : <TextLink testID="redeem-not-now" tone="muted" label={iv.notNow} onPress={leave} />}
        </>
      }
    >
      <FadeIn>
        <View style={styles.words}>
          <AppText variant="small" weight="extrabold" tone="gold" align="center" style={styles.caps}>
            {iv.redeemEyebrow}
          </AppText>
          <AppText variant="headline" weight="extrabold" align="center" accessibilityRole="header" testID="redeem-title">
            {fromLink ? iv.redeemTitle : iv.enterTitle}
          </AppText>
          <AppText tone="muted" align="center">
            {fromLink ? iv.redeemBody(USER_AI_ACTIONS_PER_DAY) : iv.enterBody(INVITE_REDEEM_DAYS)}
          </AppText>
        </View>
      </FadeIn>

      <FadeIn delayMs={duration.stagger}>
        <View style={styles.ticketRoom}>
          <GoldenTicket
            code={code.length > 0 ? code : null}
            stub={iv.redeemStub}
            accessibilityLabel={valid ? iv.ticketLabel(spacedCode(code)) : iv.redeemTitle}
            onPressCode={valid && !saved ? () => void open() : undefined}
            codeHint={iv.redeemOpen}
            shakeKey={shakeKey}
            torn={torn}
            testID="redeem-ticket"
          />
        </View>
      </FadeIn>

      {showInput ? (
        <View style={styles.field}>
          <AppText variant="small" weight="semibold">
            {iv.enterLabel}
          </AppText>
          <TextInput
            testID="redeem-input"
            value={typed}
            onChangeText={(v) => {
              const next = normalizeInviteCode(v);
              setTyped(next);
              setError(null);
              if (isInviteCode(next) && !isInviteCode(typed)) playHaptic('select');
            }}
            placeholder={iv.enterPlaceholder}
            placeholderTextColor={color.textMuted}
            selectionColor={color.ticket}
            cursorColor={color.ticket}
            maxLength={TYPED_MAX}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="go"
            onSubmitEditing={() => void open()}
            accessibilityLabel={iv.enterLabel}
            style={styles.input}
          />
        </View>
      ) : null}

      {error ? (
        <AppText weight="semibold" tone="protein" align="center" accessibilityLiveRegion="polite" testID={`redeem-error-${error}`}>
          {errorText(error)}
        </AppText>
      ) : null}
      {tooLate ? (
        <AppText weight="semibold" tone="protein" align="center" testID="redeem-error-too_late">
          {iv.errors.too_late(INVITE_REDEEM_DAYS)}
        </AppText>
      ) : null}
      {saved ? (
        <AppText weight="semibold" tone="gold" align="center" accessibilityLiveRegion="polite" testID="redeem-setup-first">
          {iv.setupFirst}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  words: { gap: spacing.sm },
  caps: { textTransform: 'uppercase', letterSpacing: letterSpacing.label },
  ticketRoom: { paddingVertical: spacing.sm },
  field: { gap: spacing.sm },
  input: {
    minHeight: size.buttonHeight,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.ticketSoft,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.title,
    fontFamily: fontFamily.extrabold,
    letterSpacing: spacing.sm,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  burst: { height: size.ticketRays, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', width: '100%' },
  rays: { position: 'absolute', width: size.ticketRays, height: size.ticketRays, alignItems: 'center', justifyContent: 'center' },
  ray: { position: 'absolute', width: size.ticketRayWidth, height: size.ticketRays, borderRadius: radius.pill, backgroundColor: color.ticketRay },
  medalGlow: { alignItems: 'center' },
  medal: {
    width: size.unlockVault,
    height: size.unlockVault,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.unlockRim,
    borderColor: color.ticket,
    shadowColor: color.ticket,
    shadowOpacity: opacity.full,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: 0 },
  },
  medalIcon: { transform: [{ scale: size.burstScale }] },
  badge: { marginTop: -spacing.md },
});
