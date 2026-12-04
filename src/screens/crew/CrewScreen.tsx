// Friend crews (Stage 30), route /crew.
//   Not in a crew: "Better together", what a crew shares (and never shares),
//   then start one (a name) or join one (a 6-letter code), with your name.
//   In a crew: the crew's name and invite code, this week's crew challenge
//   (protein days together, each member's share in their color), today's
//   crewmates (protein ring, showed up or not yet, streak, level, season tier)
//   with three cheers to send each, the cheers sent to you, and leaving.
// Never calories, weight or meals. One amber button: start, join or invite.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, Share, StyleSheet, TextInput, View } from 'react-native';

import {
  CHEER_KINDS,
  type CheerKind,
  cheerSent,
  cleanCrewText,
  CREW_DISPLAY_NAME_MAX,
  CREW_MAX,
  CREW_NAME_MAX,
  crewChallenge,
  type CrewMember,
  type CrewSnapshot,
  isCrewCode,
  memberStreak,
  memberToday,
  normalizeCode,
  showedUpToday,
} from '@core/crews.ts';
import { toAppDay } from '@core/days.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { ProteinRing } from '@/components/ProteinRing.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { copy } from '@/copy/en-US.ts';
import { createCrew, type CrewError, joinCrew, leaveCrew, pushCrewStatus, refreshCrew, sendCheer, useCrew } from '@/crews/crews.ts';
import { myCrewStatus } from '@/crews/myStatus.ts';
import { refreshHome, useHomeData } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { color, duration, fontFamily, fontSize, gradient, radius, size, spacing } from '@/theme/tokens.ts';

const MINUTE_MS = 60_000;

/** Each member's color, by the order they joined (no purple, red or grey). */
export const CREW_GRADIENTS: readonly (readonly [string, string])[] = [gradient.energy, gradient.protein, gradient.swap, gradient.flameHot, gradient.flame, gradient.primary];
export const CHEER_ICON: Record<CheerKind, IconName> = { high_five: 'hand-left', fire: 'flame', flex: 'barbell' };

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function CrewScreen() {
  const profile = useProfile();
  const data = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const crew = useCrew();
  const [refreshing, setRefreshing] = useState(false);

  const today = toAppDay(nowMs, timeZone).date;
  const status = profile ? (() => {
    const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
    return myCrewStatus(today, merged, state, timeZone);
  })() : null;
  const statusKey = JSON.stringify(status);

  useEffect(() => {
    track('crew_viewed');
    void refreshCrew();
    // Opened straight from a link: get my day too, so the crew sees it.
    if (!data.server) void refreshHome();
    // Once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // My day goes to the crew as soon as I'm in one, and whenever it changes.
  useEffect(() => {
    if (status && crew.inCrew && data.server) void pushCrewStatus(status);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusKey, crew.inCrew, data.server]);

  if (!profile) return <Redirect href="/" />;

  async function onRefresh() {
    setRefreshing(true);
    await refreshCrew();
    setRefreshing(false);
  }

  if (crew.snapshot) return <CrewView snapshot={crew.snapshot} today={today} refreshing={refreshing} onRefresh={onRefresh} />;
  if (crew.status === 'idle' || (crew.status === 'loading' && crew.inCrew)) {
    return (
      <Screen center footer={<TextLink label={copy.crews.back} onPress={leave} />}>
        <AppText tone="muted" align="center" testID="crew-loading">
          {copy.crews.loading}
        </AppText>
      </Screen>
    );
  }
  if (crew.status === 'error' && crew.inCrew) {
    return (
      <Screen center onRefresh={onRefresh} refreshing={refreshing} footer={<TextLink label={copy.crews.back} onPress={leave} />}>
        <AppText tone="muted" align="center" testID="crew-error">
          {copy.crews.loadFailed}
        </AppText>
      </Screen>
    );
  }
  return <StartOrJoin defaultName={profile.displayName ?? ''} />;
}

function Field({ label, value, onChange, placeholder, testID, maxLength, code = false }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; testID: string; maxLength: number; code?: boolean }) {
  return (
    <View style={styles.field}>
      <AppText variant="small" weight="semibold">
        {label}
      </AppText>
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={color.textMuted}
        selectionColor={color.accent}
        cursorColor={color.accent}
        maxLength={maxLength}
        autoCapitalize={code ? 'characters' : 'words'}
        autoCorrect={false}
        returnKeyType="done"
        accessibilityLabel={label}
        style={[styles.input, code ? styles.codeInput : null]}
      />
    </View>
  );
}

function StartOrJoin({ defaultName }: { defaultName: string }) {
  const [mode, setMode] = useState<'start' | 'join'>('start');
  const [crewName, setCrewName] = useState('');
  const [me, setMe] = useState(defaultName);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CrewError | null>(null);

  const name = cleanCrewText(me, CREW_DISPLAY_NAME_MAX);
  const ready = name.length > 0 && (mode === 'start' ? cleanCrewText(crewName, CREW_NAME_MAX).length > 0 : isCrewCode(code));

  async function go() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    const failed = mode === 'start' ? await createCrew(cleanCrewText(crewName, CREW_NAME_MAX), name) : await joinCrew(code, name);
    setBusy(false);
    if (failed) {
      setError(failed);
      playHaptic('tick');
      return;
    }
    playHaptic('milestone');
    playSound('quests');
  }

  return (
    <Screen
      glow="energy"
      footer={
        <>
          <PrimaryButton
            testID="crew-go"
            label={mode === 'start' ? copy.crews.startButton : copy.crews.joinButton}
            busy={busy}
            busyLabel={copy.crews.busy}
            disabled={!ready}
            onPress={() => void go()}
          />
          <TextLink label={copy.crews.back} onPress={leave} />
        </>
      }
    >
      <FadeIn>
        <LinearGradient colors={gradient.swap} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.avatarStack} importantForAccessibility="no-hide-descendants">
            {CREW_GRADIENTS.slice(0, 4).map((g, i) => (
              <LinearGradient key={i} colors={g} style={[styles.stackDot, i > 0 ? styles.stackOverlap : null]}>
                <Icon name={(['person', 'flame', 'barbell', 'heart'] as const)[i]} tint={color.onPrimary} small />
              </LinearGradient>
            ))}
          </View>
          <AppText variant="headline" weight="extrabold" tone="onPrimary" accessibilityRole="header">
            {copy.crews.hero}
          </AppText>
          <AppText weight="bold" tone="onPrimary">
            {copy.crews.heroLine}
          </AppText>
          {copy.crews.perks.map((perk, i) => (
            <View key={perk} style={styles.row}>
              <Icon name={(['people', 'hand-left', 'trophy'] as const)[i]} tint={color.onPrimary} small />
              <AppText variant="small" weight="bold" tone="onPrimary" style={styles.flex}>
                {perk}
              </AppText>
            </View>
          ))}
        </LinearGradient>
      </FadeIn>
      <View style={styles.row}>
        <Icon name="lock-closed" tint={color.accent} small />
        <AppText variant="caption" tone="muted" style={styles.flex}>
          {copy.crews.privacy}
        </AppText>
      </View>
      <Segmented
        testID="crew-mode"
        options={[
          { value: 'start', label: copy.crews.modes.start, icon: 'add-circle' },
          { value: 'join', label: copy.crews.modes.join, icon: 'key' },
        ]}
        value={mode}
        onChange={(v) => {
          setMode(v);
          setError(null);
        }}
      />
      {mode === 'start' ? (
        <Field label={copy.crews.nameLabel} value={crewName} onChange={setCrewName} placeholder={copy.crews.namePlaceholder} testID="crew-name" maxLength={CREW_NAME_MAX} />
      ) : (
        <Field label={copy.crews.codeLabel} value={code} onChange={(v) => setCode(normalizeCode(v))} placeholder={copy.crews.codePlaceholder} testID="crew-code" maxLength={12} code />
      )}
      <Field label={copy.crews.youLabel} value={me} onChange={setMe} placeholder={copy.crews.youPlaceholder} testID="crew-me" maxLength={CREW_DISPLAY_NAME_MAX} />
      {error ? (
        <AppText variant="small" weight="bold" tone="gold" testID="crew-error-line">
          {copy.crews.errors[error]}
        </AppText>
      ) : null}
    </Screen>
  );
}

function CrewView({ snapshot, today, refreshing, onRefresh }: { snapshot: CrewSnapshot; today: LocalDate; refreshing: boolean; onRefresh: () => void }) {
  const [confirmLeave, setConfirmLeave] = useState(false);
  const members = snapshot.members;
  const challenge = crewChallenge(members, today);
  const nameOf = (userId: string) => members.find((m) => m.userId === userId)?.displayName || copy.crews.friend;
  const cheersForMe = snapshot.cheers.filter((c) => c.toUser === snapshot.me).slice(0, 8);
  const room = members.length < CREW_MAX;

  function invite() {
    playHaptic('select');
    track('crew_invite_shared');
    void Share.share({ message: copy.crews.inviteMessage(snapshot.crew.name, snapshot.crew.code) }).catch(() => {});
  }

  return (
    <Screen
      glow="energy"
      onRefresh={onRefresh}
      refreshing={refreshing}
      footer={
        <>
          {room ? <PrimaryButton testID="crew-invite" label={copy.crews.inviteButton} leading={<Icon name="person-add" tint={color.onPrimary} />} onPress={invite} /> : null}
          <TextLink label={copy.crews.back} onPress={leave} testID="crew-back" />
        </>
      }
    >
      <FadeIn>
        <LinearGradient colors={gradient.swap} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero} testID="crew-hero">
          <View style={styles.row}>
            <View style={styles.flex}>
              <AppText variant="caption" weight="extrabold" tone="onPrimary">
                {copy.crews.title}
              </AppText>
              <AppText variant="headline" weight="extrabold" tone="onPrimary" accessibilityRole="header" testID="crew-name-title">
                {snapshot.crew.name}
              </AppText>
            </View>
          </View>
          <View style={styles.avatarRow}>
            {members.map((m, i) => (
              <Avatar key={m.userId} member={m} logged={memberToday(m, today).logged} overlap={i > 0} />
            ))}
          </View>
          <AppText variant="small" weight="bold" tone="onPrimary" testID="crew-showed-up">
            {`${copy.crews.membersCount(members.length)}. ${copy.crews.showedUp(showedUpToday(members, today), members.length)}`}
          </AppText>
          <View style={styles.codeBox} accessible accessibilityLabel={`${copy.crews.inviteTitle}: ${snapshot.crew.code.split('').join(' ')}`} testID="crew-code-box">
            <AppText variant="caption" weight="extrabold" tone="onPrimary">
              {copy.crews.inviteTitle}
            </AppText>
            <View style={styles.codeLetters}>
              {snapshot.crew.code.split('').map((ch, i) => (
                <View key={i} style={styles.codeLetter}>
                  <AppText variant="title" weight="extrabold" tone="onPrimary">
                    {ch}
                  </AppText>
                </View>
              ))}
            </View>
            <AppText variant="caption" weight="bold" tone="onPrimary">
              {room ? copy.crews.inviteHint : copy.crews.full}
            </AppText>
          </View>
        </LinearGradient>
      </FadeIn>

      <FadeIn delayMs={duration.fast}>
        <Card style={styles.card} testID="crew-challenge">
          {challenge.complete ? <Confetti /> : null}
          <View style={styles.row}>
            <LinearGradient colors={gradient.protein} style={styles.dot}>
              <Icon name={challenge.complete ? 'trophy' : 'barbell'} tint={color.onPrimary} small />
            </LinearGradient>
            <View style={styles.flex}>
              <AppText variant="caption" weight="extrabold" tone="muted">
                {copy.crews.challengeTitle}
              </AppText>
              <AppText weight="extrabold">{copy.crews.challengeLine(challenge.target)}</AppText>
            </View>
          </View>
          <View style={styles.segments} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: challenge.target, now: Math.min(challenge.done, challenge.target) }}>
            {challenge.byMember.map((b, i) =>
              b.days > 0 ? (
                <LinearGradient
                  key={b.userId}
                  colors={CREW_GRADIENTS[members[i]?.color ?? 0]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.segment, { flex: Math.min(b.days, challenge.target) }]}
                />
              ) : null,
            )}
            {challenge.done < challenge.target ? <View style={[styles.segment, styles.segmentEmpty, { flex: challenge.target - challenge.done }]} /> : null}
          </View>
          <AppText variant="small" weight="bold" tone={challenge.complete ? 'gold' : 'protein'} testID="crew-challenge-line">
            {challenge.complete ? copy.crews.challengeDone : copy.crews.challengeProgress(challenge.done, challenge.target)}
          </AppText>
        </Card>
      </FadeIn>

      <View style={styles.section}>
        <SectionLabel>{copy.crews.todayTitle}</SectionLabel>
        {members.map((m, i) => (
          <FadeIn key={m.userId} delayMs={duration.fast + i * duration.stagger}>
            <MemberCard member={m} me={m.userId === snapshot.me} today={today} snapshot={snapshot} />
          </FadeIn>
        ))}
      </View>

      <View style={styles.section}>
        <SectionLabel>{copy.crews.cheersTitle}</SectionLabel>
        <Card style={styles.card} testID="crew-cheers">
          {cheersForMe.length === 0 ? (
            <AppText variant="small" tone="muted">
              {copy.crews.noCheers}
            </AppText>
          ) : (
            cheersForMe.map((c, i) => (
              <View key={`${c.fromUser}-${c.kind}-${c.day}-${i}`} style={styles.row}>
                <LinearGradient colors={CREW_GRADIENTS[members.find((m) => m.userId === c.fromUser)?.color ?? 0]} style={styles.dotSmall}>
                  <Icon name={CHEER_ICON[c.kind]} tint={color.onPrimary} small />
                </LinearGradient>
                <AppText variant="small" weight="bold" style={styles.flex}>
                  {copy.crews.cheerFrom[c.kind](nameOf(c.fromUser))}
                </AppText>
              </View>
            ))
          )}
        </Card>
      </View>

      <TextLink
        testID="crew-leave"
        label={confirmLeave ? copy.crews.leaveConfirm : copy.crews.leave}
        tone="muted"
        onPress={() => {
          if (!confirmLeave) {
            setConfirmLeave(true);
            playHaptic('tick');
            return;
          }
          void leaveCrew();
        }}
      />
    </Screen>
  );
}

export function Avatar({ member, logged, overlap = false, small = false }: { member: CrewMember; logged: boolean; overlap?: boolean; small?: boolean }) {
  const initial = (member.displayName.trim()[0] ?? '?').toUpperCase();
  return (
    <View style={[small ? styles.avatarSmallWrap : styles.avatarWrap, overlap ? (small ? styles.avatarSmallOverlap : styles.avatarOverlap) : null]}>
      <LinearGradient colors={CREW_GRADIENTS[member.color] ?? gradient.energy} style={small ? styles.avatarSmall : styles.avatar}>
        <AppText variant={small ? 'small' : 'bodyLarge'} weight="extrabold" tone="onPrimary">
          {initial}
        </AppText>
      </LinearGradient>
      {logged ? (
        <View style={styles.check}>
          <Icon name="checkmark" tint={color.onPrimary} small />
        </View>
      ) : null}
    </View>
  );
}

function MemberCard({ member, me, today, snapshot }: { member: CrewMember; me: boolean; today: LocalDate; snapshot: CrewSnapshot }) {
  const day = memberToday(member, today);
  const streak = memberStreak(member, today);
  const s = member.status;
  return (
    <Card style={[styles.card, me ? styles.meCard : null]} testID={`crew-member-${member.userId}`}>
      <View style={styles.row}>
        <ProteinRing fill={day.proteinPct / 100} diameter={size.crewRing} stroke={size.crewRingStroke} fromEmpty>
          <Avatar member={member} logged={false} small />
        </ProteinRing>
        <View style={styles.flex}>
          <AppText weight="extrabold" numberOfLines={1}>
            {me ? `${member.displayName} (${copy.crews.you})` : member.displayName}
          </AppText>
          <AppText variant="small" weight="bold" tone={day.proteinHit ? 'gold' : day.logged ? 'energy' : 'muted'} testID={`crew-day-${member.userId}`}>
            {day.proteinHit ? copy.crews.proteinHit : day.logged ? `${copy.crews.logged}, ${copy.crews.proteinPct(day.proteinPct)}` : copy.crews.notYet}
          </AppText>
          <View style={styles.chips}>
            {streak > 0 ? <Chip icon="flame" text={copy.crews.streak(streak)} tint={color.flameTip} /> : null}
            {s ? <Chip icon="star" text={copy.crews.level(s.level)} tint={color.accent} /> : null}
            {s && s.seasonTier > 0 ? <Chip icon="ribbon" text={copy.crews.tier(s.seasonTier)} tint={color.gold} /> : null}
          </View>
        </View>
      </View>
      {me ? null : (
        <View style={styles.cheerRow}>
          {CHEER_KINDS.map((kind) => (
            <CheerButton key={kind} kind={kind} name={member.displayName} sent={cheerSent(snapshot, member.userId, kind, today)} onSend={() => void sendCheer(member.userId, kind, today)} testID={`cheer-${member.userId}-${kind}`} />
          ))}
        </View>
      )}
    </Card>
  );
}

function Chip({ icon, text, tint }: { icon: IconName; text: string; tint: string }) {
  return (
    <View style={styles.chip}>
      <Icon name={icon} tint={tint} small />
      <AppText variant="caption" weight="bold">
        {text}
      </AppText>
    </View>
  );
}

function CheerButton({ kind, name, sent, onSend, testID }: { kind: CheerKind; name: string; sent: boolean; onSend: () => void; testID: string }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(1));
  const label = copy.crews.cheerKinds[kind];
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={sent ? copy.crews.cheerSent(label, name) : copy.crews.sendCheer(label, name)}
      accessibilityState={{ disabled: sent }}
      disabled={sent}
      onPress={() => {
        playHaptic('stepDone');
        playSound('quest');
        if (!reduceMotion) {
          pop.setValue(size.crewPop);
          Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: true }).start();
        }
        onSend();
      }}
      style={styles.cheer}
    >
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        {sent ? (
          <LinearGradient colors={gradient.protein} style={styles.cheerDot}>
            <Icon name={CHEER_ICON[kind]} tint={color.onPrimary} />
          </LinearGradient>
        ) : (
          <View style={[styles.cheerDot, styles.cheerIdle]}>
            <Icon name={`${CHEER_ICON[kind]}-outline` as IconName} tint={color.accent} />
          </View>
        )}
      </Animated.View>
      <AppText variant="caption" weight="bold" tone={sent ? 'gold' : 'muted'}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Home's crew card: who showed up today and the crew challenge, or an invitation to start one. */
export function CrewHomeCard({ snapshot, today }: { snapshot: CrewSnapshot | null; today: LocalDate }) {
  const open = () => {
    playHaptic('select');
    router.push('/crew');
  };
  if (!snapshot) {
    return (
      <Pressable testID="crew-home-invite" accessibilityRole="button" onPress={open}>
        <Card style={styles.homeInvite}>
          <LinearGradient colors={gradient.swap} style={styles.dot}>
            <Icon name="people" tint={color.onPrimary} small />
          </LinearGradient>
          <View style={styles.flex}>
            <AppText weight="extrabold">{copy.crews.homeInvite}</AppText>
            <AppText variant="small" tone="muted">
              {copy.crews.homeInviteLine}
            </AppText>
          </View>
          <Icon name="chevron-forward" tint={color.accent} />
        </Card>
      </Pressable>
    );
  }
  const challenge = crewChallenge(snapshot.members, today);
  return (
    <Pressable testID="crew-home" accessibilityRole="button" onPress={open}>
      <LinearGradient colors={gradient.swap} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.homeCard}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <AppText weight="extrabold" tone="onPrimary" numberOfLines={1}>
              {snapshot.crew.name}
            </AppText>
            <AppText variant="small" weight="bold" tone="onPrimary">
              {copy.crews.homeLine(showedUpToday(snapshot.members, today), snapshot.members.length)}
            </AppText>
          </View>
          <Icon name="chevron-forward" tint={color.onPrimary} />
        </View>
        <View style={styles.avatarRow}>
          {snapshot.members.map((m, i) => (
            <Avatar key={m.userId} member={m} logged={memberToday(m, today).logged} overlap={i > 0} small />
          ))}
        </View>
        <View style={styles.homeBar}>
          <View style={[styles.homeBarFill, { flex: Math.min(challenge.done, challenge.target) }]} />
          <View style={{ flex: Math.max(challenge.target - challenge.done, 0) }} />
        </View>
        <AppText variant="caption" weight="extrabold" tone="onPrimary">
          {challenge.complete ? copy.crews.challengeDone : copy.crews.challengeProgress(challenge.done, challenge.target)}
        </AppText>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  section: { gap: spacing.sm },
  card: { gap: spacing.sm },
  meCard: { borderColor: color.accent },
  field: { gap: spacing.xs },
  input: {
    minHeight: size.buttonHeight,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.bodyLarge,
    fontFamily: fontFamily.extrabold,
    paddingHorizontal: spacing.lg,
  },
  codeInput: { fontSize: fontSize.title, letterSpacing: spacing.sm, textAlign: 'center' },
  avatarStack: { flexDirection: 'row' },
  stackDot: {
    width: size.crewAvatar,
    height: size.crewAvatar,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.borderWidth * 2,
    borderColor: color.onPrimarySoft,
  },
  stackOverlap: { marginLeft: -spacing.md },
  avatarRow: { flexDirection: 'row', alignItems: 'center' },
  avatarWrap: { width: size.crewAvatar, height: size.crewAvatar },
  avatarSmallWrap: { width: size.crewAvatarSmall, height: size.crewAvatarSmall },
  avatarOverlap: { marginLeft: -spacing.sm },
  avatarSmallOverlap: { marginLeft: -spacing.xs },
  avatar: {
    width: size.crewAvatar,
    height: size.crewAvatar,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.borderWidth * 2,
    borderColor: color.background,
  },
  avatarSmall: { width: size.crewAvatarSmall, height: size.crewAvatarSmall, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  check: {
    position: 'absolute',
    right: -spacing.xxs,
    bottom: -spacing.xxs,
    width: size.iconMd,
    height: size.iconMd,
    borderRadius: radius.pill,
    backgroundColor: color.gold,
    borderWidth: size.borderWidth,
    borderColor: color.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeBox: { borderRadius: radius.lg, backgroundColor: color.onPrimarySoft, padding: spacing.md, gap: spacing.xs, alignItems: 'center' },
  codeLetters: { flexDirection: 'row', gap: spacing.xs },
  codeLetter: {
    width: size.crewCodeLetter,
    height: size.crewCodeLetter,
    borderRadius: radius.md,
    backgroundColor: color.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: size.seasonDot, height: size.seasonDot, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dotSmall: { width: size.crewAvatarSmall, height: size.crewAvatarSmall, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segments: { flexDirection: 'row', height: size.seasonBar, borderRadius: radius.pill, overflow: 'hidden', gap: spacing.xxs },
  segment: { height: '100%' },
  segmentEmpty: { backgroundColor: color.ringTrack },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xxs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  cheerRow: { flexDirection: 'row', justifyContent: 'space-around' },
  cheer: { alignItems: 'center', gap: spacing.xxs, minWidth: size.touchMin },
  cheerDot: { width: size.crewCheer, height: size.crewCheer, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  cheerIdle: { borderWidth: size.borderWidth, borderColor: color.border, backgroundColor: color.surfaceRaised },
  homeCard: { borderRadius: radius.xl, padding: spacing.md, gap: spacing.sm },
  homeInvite: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  homeBar: { flexDirection: 'row', height: size.wrappedBar * 2, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: color.onPrimarySoft },
  homeBarFill: { backgroundColor: color.onPrimary, borderRadius: radius.pill },
});
