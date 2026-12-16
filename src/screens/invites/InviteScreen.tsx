// Stage 57, route /invite: give a month, get a month. The golden ticket with
// your code (tap the code to copy it), then a month of Plus that's running or
// waiting to start, the six months you can earn as mini tickets, each friend
// with their 3 days filling in (never names, never food), how it works, and
// what friends can and can't see. The one amber button shares the code.
// A guest gets the ticket sealed and a way to make an account first.

import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  giftedUntil,
  INVITE_GIFT_DAYS,
  INVITE_GOING_DAYS,
  INVITE_MAX_REWARDS,
  INVITE_REDEEM_DAYS,
  type InviteFriend,
  type InviteSnapshot,
  rewardsEarned,
  spacedCode,
  waitingGifts,
} from '@core/invites.ts';

import { track } from '@/analytics/index.ts';
import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { useNow } from '@/hooks/useNow.ts';
import { copyInviteCode, loadInvites, shareInvite, startGift, useInvites } from '@/invites/invites.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { shortDate, usePlusBought } from '@/plus/plus.ts';
import { color, duration, gradient, letterSpacing, radius, size, spacing } from '@/theme/tokens.ts';

import { GoldenTicket } from './GoldenTicket.tsx';

const iv = copy.invites;
const MINUTE_MS = 60_000;
const FROM = ['settings', 'plus', 'home', 'link'] as const;
const COPIED_MS = 1800;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** Friends who got going, in the order they did: the first 6 earned a month. */
function earnedFor(friends: readonly InviteFriend[], earned: number): Set<InviteFriend> {
  const going = friends.filter((f) => f.gotGoingAt !== null).sort((a, b) => Date.parse(a.gotGoingAt ?? '') - Date.parse(b.gotGoingAt ?? ''));
  return new Set(going.slice(0, earned));
}

function MonthsEarned({ earned }: { earned: number }) {
  return (
    <Card style={styles.card} testID="invite-earned">
      <View style={styles.cardHead}>
        <AppText variant="small" weight="extrabold" tone="muted" style={styles.flex}>
          {iv.earnedTitle}
        </AppText>
        <AppText variant="small" weight="extrabold" tone="gold" testID="invite-earned-count">
          {iv.earnedCount(earned, INVITE_MAX_REWARDS)}
        </AppText>
      </View>
      <View style={styles.minis} accessible accessibilityLabel={iv.earnedLabel(earned, INVITE_MAX_REWARDS)}>
        {Array.from({ length: INVITE_MAX_REWARDS }, (_, i) => (
          <FadeIn key={i} delayMs={i * duration.quickStagger}>
            {i < earned ? (
              <LinearGradient colors={gradient.inviteTicket} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.mini} testID="invite-mini-earned">
                <Icon name="checkmark" tint={color.onPrimary} small />
              </LinearGradient>
            ) : (
              <View style={[styles.mini, styles.miniEmpty]} testID="invite-mini-empty">
                <Icon name="ticket-outline" tint={color.ticketEmpty} small />
              </View>
            )}
          </FadeIn>
        ))}
      </View>
      {earned >= INVITE_MAX_REWARDS ? (
        <AppText variant="small" weight="semibold" tone="gold" testID="invite-earned-full">
          {iv.earnedFull(INVITE_MAX_REWARDS)}
        </AppText>
      ) : null}
    </Card>
  );
}

function FriendRow({ friend, n, earnedOne }: { friend: InviteFriend; n: number; earnedOne: boolean }) {
  const going = friend.gotGoingAt !== null;
  return (
    <View style={[styles.friend, going ? styles.friendGoing : null]} accessible accessibilityLabel={iv.friendLabel(n, friend.days, INVITE_GOING_DAYS)} testID={`invite-friend-${n}`}>
      {going ? (
        <LinearGradient colors={gradient.inviteTicket} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
          <Icon name="trophy" tint={color.onPrimary} small />
        </LinearGradient>
      ) : (
        <View style={[styles.avatar, styles.avatarQuiet]}>
          <AppText variant="small" weight="extrabold">
            {String(n)}
          </AppText>
        </View>
      )}
      <View style={styles.flex}>
        <AppText weight="extrabold">{iv.friendName(n)}</AppText>
        {going ? (
          <AppText variant="small" weight="extrabold" tone="gold" testID={`invite-friend-${n}-going`}>
            {earnedOne ? iv.friendGoing : iv.friendGoingFull}
          </AppText>
        ) : (
          <AppText variant="small" tone="muted">
            {`${iv.friendJoined(shortDate(Date.parse(friend.joinedAt)))} · ${iv.friendDays(friend.days, INVITE_GOING_DAYS)}`}
          </AppText>
        )}
      </View>
      <View style={styles.dots}>
        {Array.from({ length: INVITE_GOING_DAYS }, (_, i) => (
          <View key={i} style={[styles.dot, i < friend.days ? styles.dotDone : null]} testID={`invite-friend-${n}-dot-${i < friend.days ? 'done' : 'todo'}`} />
        ))}
      </View>
    </View>
  );
}

function Friends({ snapshot }: { snapshot: InviteSnapshot }) {
  const earned = earnedFor(snapshot.friends, rewardsEarned(snapshot));
  return (
    <View style={styles.section} testID="invite-friends">
      <AppText variant="small" weight="extrabold" tone="muted">
        {iv.friendsTitle}
      </AppText>
      {snapshot.friends.length === 0 ? (
        <View style={styles.empty}>
          <Icon name="people" tint={color.ticket} />
          <AppText tone="muted" style={styles.flex} testID="invite-friends-none">
            {iv.friendsNone}
          </AppText>
        </View>
      ) : (
        snapshot.friends.map((f, i) => (
          <FadeIn key={`${f.joinedAt}-${i}`} delayMs={i * duration.quickStagger}>
            <FriendRow friend={f} n={i + 1} earnedOne={earned.has(f)} />
          </FadeIn>
        ))
      )}
    </View>
  );
}

/** A month running, or months waiting to start. */
function GiftNote({ snapshot, nowMs, busy }: { snapshot: InviteSnapshot; nowMs: number; busy: boolean }) {
  const [justStarted, setJustStarted] = useState(false);
  const waiting = waitingGifts(snapshot);
  const until = giftedUntil(snapshot.gifts, nowMs);
  const paid = usePlusBought(nowMs);
  if (waiting.length === 0 && until === null) return null;
  const first = waiting[0];
  return (
    <FadeIn>
      <View style={styles.gift} testID="invite-gift">
        {justStarted ? <Confetti /> : null}
        {until !== null ? (
          <View style={styles.giftLine}>
            <Icon name="sparkles" tint={color.ticket} small />
            <AppText weight="extrabold" tone="gold" testID="invite-running">
              {justStarted ? iv.started(shortDate(until)) : iv.running(shortDate(until))}
            </AppText>
          </View>
        ) : null}
        {first ? (
          <>
            <View style={styles.giftLine}>
              <Icon name="gift" tint={color.ticket} small />
              <AppText weight="extrabold" style={styles.flex} testID="invite-waiting">
                {iv.waiting(waiting.length)}
              </AppText>
            </View>
            <AppText variant="small" tone="muted">
              {paid ? iv.waitingPaid : iv.waitingBody(INVITE_GIFT_DAYS)}
            </AppText>
            {paid ? null : (
              <SecondaryButton
                testID="invite-start-gift"
                label={iv.startGift}
                disabled={busy}
                leading={<Icon name="play" tint={color.accent} small />}
                onPress={() =>
                  void startGift(first).then((ok) => {
                    if (!ok) return;
                    playHaptic('milestone');
                    setJustStarted(true);
                  })
                }
              />
            )}
          </>
        ) : null}
      </View>
    </FadeIn>
  );
}

function How() {
  const rows: { key: string; icon: IconName; text: string }[] = [
    { key: 'share', icon: 'share-social', text: iv.howShare },
    { key: 'gift', icon: 'gift', text: iv.howGift },
    { key: 'going', icon: 'calendar', text: iv.howGoing(INVITE_GOING_DAYS) },
    { key: 'max', icon: 'trophy', text: iv.howMax(INVITE_MAX_REWARDS) },
  ];
  return (
    <View style={styles.section} testID="invite-how">
      <AppText variant="small" weight="extrabold" tone="muted">
        {iv.howTitle}
      </AppText>
      {rows.map((row, i) => (
        <View key={row.key} style={styles.howRow}>
          <View style={styles.howNumber}>
            <AppText variant="caption" weight="extrabold" tone="onPrimary">
              {String(i + 1)}
            </AppText>
          </View>
          <Icon name={row.icon} tint={color.ticket} small />
          <AppText variant="small" style={styles.flex}>
            {row.text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export function InviteScreen() {
  const params = useLocalSearchParams<{ from?: string }>();
  const from = FROM.find((f) => f === params.from) ?? 'settings';
  const session = useSession();
  const invites = useInvites();
  const nowMs = useNow(MINUTE_MS);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    track('invite_opened', { from });
  }, [from]);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(t);
  }, [copied]);

  const snapshot = invites.snapshot;
  const code = snapshot?.code ?? null;
  const guest = session.isGuest;
  const failed = invites.status === 'error' && !snapshot;

  async function onCopy() {
    if (!code) return;
    if (await copyInviteCode(code)) {
      playHaptic('select');
      setCopied(true);
    }
  }

  let button;
  if (guest) {
    button = <PrimaryButton testID="invite-sign-up" label={iv.guestButton} onPress={() => router.push('/sign-in')} />;
  } else if (failed) {
    button = <PrimaryButton testID="invite-retry" label={iv.retry} onPress={() => void loadInvites(true)} />;
  } else {
    button = (
      <PrimaryButton
        testID="invite-share"
        label={iv.share}
        disabled={!code}
        leading={<Icon name="share-social" tint={color.onPrimary} />}
        onPress={() => {
          if (code) void shareInvite(code);
        }}
      />
    );
  }

  return (
    <Screen
      glow="protein"
      footer={
        <>
          {button}
          <View style={styles.links}>
            {code && !guest ? <TextLink inline testID="invite-copy" label={copied ? iv.copied : iv.copyCode} onPress={() => void onCopy()} /> : null}
            <TextLink inline tone="muted" testID="invite-close" label={iv.close} onPress={goBack} />
          </View>
        </>
      }
    >
      <FadeIn>
        <View style={styles.head}>
          <AppText variant="small" weight="extrabold" tone="gold" align="center" style={styles.caps}>
            {iv.eyebrow}
          </AppText>
          <AppText variant="headline" weight="extrabold" align="center" accessibilityRole="header">
            {iv.title}
          </AppText>
          <AppText tone="muted" align="center">
            {iv.subtitle(INVITE_GOING_DAYS)}
          </AppText>
        </View>
      </FadeIn>

      <FadeIn delayMs={duration.stagger}>
        <GoldenTicket
          code={guest ? null : code}
          stub={iv.ticketStub(INVITE_REDEEM_DAYS)}
          accessibilityLabel={code && !guest ? iv.ticketLabel(spacedCode(code)) : iv.ticketKicker}
          onPressCode={code && !guest ? () => void onCopy() : undefined}
          codeHint={iv.copyCode}
          testID="invite-ticket"
        />
      </FadeIn>

      {copied ? (
        <AppText variant="small" weight="extrabold" tone="gold" align="center" accessibilityLiveRegion="polite" testID="invite-copied">
          {iv.copied}
        </AppText>
      ) : null}

      {failed ? (
        <AppText tone="muted" align="center" testID="invite-offline">
          {iv.offline}
        </AppText>
      ) : null}

      {guest ? (
        <Card style={styles.card} testID="invite-guest">
          <Icon name="lock-closed" tint={color.ticket} />
          <AppText variant="title" weight="extrabold">
            {iv.guestTitle}
          </AppText>
          <AppText tone="muted">{iv.guestBody}</AppText>
        </Card>
      ) : null}

      {snapshot ? <GiftNote snapshot={snapshot} nowMs={nowMs} busy={invites.busy !== null} /> : null}

      {snapshot && !guest ? (
        <FadeIn delayMs={duration.stagger * 2}>
          <MonthsEarned earned={rewardsEarned(snapshot)} />
        </FadeIn>
      ) : null}

      {snapshot && !guest ? <Friends snapshot={snapshot} /> : null}

      <How />

      <View style={styles.privacy}>
        <Icon name="lock-closed" tint={color.textMuted} small />
        <AppText variant="small" tone="muted" style={styles.flex} testID="invite-privacy">
          {iv.privacy}
        </AppText>
      </View>

      {snapshot?.canRedeem ? (
        <TextLink testID="invite-have-code" label={iv.haveCode} onPress={() => router.push({ pathname: '/redeem', params: { from: 'invite' } })} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.sm },
  caps: { textTransform: 'uppercase', letterSpacing: letterSpacing.label },
  flex: { flex: 1 },
  card: { gap: spacing.md },
  cardHead: { flexDirection: 'row', alignItems: 'center' },
  minis: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  mini: {
    width: size.inviteMini,
    height: size.inviteMiniHeight,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  miniEmpty: { borderWidth: size.borderWidth, borderStyle: 'dashed', borderColor: color.ticketEmpty },
  section: { gap: spacing.sm },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderStyle: 'dashed',
    borderColor: color.ticketEmpty,
  },
  friend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: color.glass,
    borderWidth: size.borderWidth,
    borderColor: color.border,
  },
  friendGoing: { borderColor: color.ticketSoft, backgroundColor: color.ticketFaint },
  avatar: {
    width: size.inviteAvatar,
    height: size.inviteAvatar,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarQuiet: { backgroundColor: color.surfaceRaised },
  dots: { flexDirection: 'row', gap: spacing.xs },
  dot: { width: size.inviteDot, height: size.inviteDot, borderRadius: radius.pill, backgroundColor: color.ticketEmpty },
  dotDone: { backgroundColor: color.ticket },
  gift: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.ticketSoft,
    backgroundColor: color.ticketFaint,
  },
  giftLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  howRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  howNumber: {
    width: size.inviteDot * 2,
    height: size.inviteDot * 2,
    borderRadius: radius.pill,
    backgroundColor: color.ticket,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privacy: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  links: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
});
