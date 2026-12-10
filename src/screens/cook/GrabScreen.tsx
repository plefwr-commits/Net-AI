// Recipe from a link (Stage 38). "Drop a link, get the recipe": paste a TikTok,
// Instagram, YouTube or recipe-site link (the badge for its site lights up), or
// the caption itself, or share straight from that app. While it's read, an orb
// spins and the steps tick off. Then the recipe: its picture, the creator's
// credit, the protein in a serving counting up, power-up chips that add more
// (the number bumps and the ingredients change), where a serving gets today,
// and Cook it, Save to Cookbook, shopping list or Log a serving.

import * as Clipboard from 'expo-clipboard';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import type { AiLimitScope } from '@core/aiLimits.ts';
import { cleanPasted, findLink, hostLabel, isOpenableLink, LINK_TEXT_MAX, type LinkRecipe, type LinkSite, parseLink, proteinPacked, siteOf } from '@core/recipeLink.ts';

import { track } from '@/analytics/index.ts';
import { bootStore } from '@/boot/boot.ts';
import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FoodImage } from '@/components/FoodImage.tsx';
import { Icon } from '@/components/Icon.tsx';
import { ProteinLanding } from '@/components/ProteinLanding.tsx';
import { Screen } from '@/components/Screen.tsx';
import { useCookbook } from '@/cook/cookbook.ts';
import { takeSharedText } from '@/cook/incomingShare';
import { cookGrabbed, grabRecipe, type GrabResult, logGrabbed, powered, saveGrabbed, shopGrabbed } from '@/cook/recipeLink.ts';
import { copy } from '@/copy/en-US.ts';
import { refreshHome, useHomeData } from '@/home/homeData.ts';
import { todayState } from '@/home/today.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { useStore } from '@/state/store.ts';
import { color, duration, fontSize, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { CookItButton } from './CookItButton.tsx';
import { GrabbingOrb, IngredientRows, PowerChips, ProteinHero, SiteBadges, SourceRow } from './GrabParts.tsx';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';

type Problem = 'unreadable' | 'not_food' | 'limit' | 'failed';

type Phase =
  | { kind: 'paste'; mode: 'link' | 'text'; notice: string | null }
  | { kind: 'reading'; done: boolean }
  | { kind: 'recipe'; recipe: LinkRecipe; limit: AiLimitScope | null }
  | { kind: 'problem'; problem: Problem; site: LinkSite | null; scope: AiLimitScope | null; url: string | null };

/** What was sent, to try again or to add the caption to a link that wouldn't open. */
type Sent = { url: string | null; text: string | null };

/** Words around a shared link this long are its caption, and go with it. */
const CAPTION_MIN = 40;
const STEPS_SHOWN = 3;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/cookbook');
}

/** "TikTok", or the site's own name ("allrecipes.com"). */
function siteName(site: LinkSite, url: string | null): string {
  if (site !== 'web') return copy.grab.siteNames[site];
  const host = url ? parseLink(url)?.host : null;
  return host ? hostLabel(host) : copy.grab.siteNames.web;
}

/** What to send for something shared or pasted: its link, and its words when they're more than the link. */
function toSend(text: string): Sent | null {
  const link = findLink(text);
  const url = link && isOpenableLink(link) ? link : null;
  const words = cleanPasted(text);
  const caption = words && (!url || words.replace(/\bhttps?:\/\/\S+/gi, '').trim().length >= CAPTION_MIN) ? words : null;
  return url || caption ? { url, text: caption } : null;
}

/** A share is read once (and cleared); asked again for the same share, the same words. */
let lastShare: { at: string; text: string | null } | null = null;

function sharedText(at: string): string | null {
  if (lastShare?.at !== at) lastShare = { at, text: takeSharedText() };
  return lastShare.text;
}

/** Paste: the system's own button on iPhone (no "Allow Paste?" question), ours elsewhere. */
function PasteButton({ onText }: { onText: (text: string) => void }) {
  if (Platform.OS === 'ios' && Clipboard.isPasteButtonAvailable) {
    return (
      <Clipboard.ClipboardPasteButton
        testID="grab-paste"
        acceptedContentTypes={['plain-text']}
        backgroundColor={color.protein}
        foregroundColor={color.onPrimary}
        cornerStyle="capsule"
        displayMode="iconAndLabel"
        onPress={(data) => {
          if (data.type === 'text') onText(data.text);
        }}
        style={styles.nativePaste}
      />
    );
  }
  return (
    <Pressable
      testID="grab-paste"
      accessibilityRole="button"
      accessibilityLabel={copy.grab.paste}
      onPress={() => {
        void Clipboard.getStringAsync()
          .then((text) => {
            if (text) onText(text);
          })
          .catch(() => {});
      }}
      style={({ pressed }) => [styles.paste, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <Icon name="clipboard" tint={color.onPrimary} small />
      <AppText variant="small" weight="extrabold" tone="onPrimary">
        {copy.grab.paste}
      </AppText>
    </Pressable>
  );
}

/** The heart that bursts when the recipe is saved. Still with Reduce Motion. */
function SavedBurst() {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const run = Animated.sequence([
      Animated.timing(pop, { toValue: size.grabHeartBurst, duration: duration.grabHeart / 2, useNativeDriver: true }),
      Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]);
    run.start();
    return () => run.stop();
  }, [pop, reduceMotion]);
  return (
    <Animated.View style={{ transform: [{ scale: pop }] }}>
      <Icon name="heart" tint={color.protein} big />
    </Animated.View>
  );
}

export function GrabScreen() {
  const params = useLocalSearchParams<{ from?: string; url?: string; at?: string }>();
  const profile = useProfile();
  // Stage 45: numbers off hides calories here too.
  const numbersOff = useNumbersOff();
  const data = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const boot = useStore(bootStore);
  const cookbook = useCookbook();
  const [phase, setPhase] = useState<Phase>(() =>
    params.from === 'share' || (params.url && isOpenableLink(params.url)) ? { kind: 'reading', done: false } : { kind: 'paste', mode: 'link', notice: null },
  );
  const [draft, setDraft] = useState('');
  const [textDraft, setTextDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [on, setOn] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [shopped, setShopped] = useState<number | null>(null);
  const sent = useRef<Sent>({ url: null, text: null });
  // A link that wouldn't open: its caption, pasted next, goes with it.
  const lockedUrl = useRef<string | null>(null);
  const alive = useRef(true);

  function show(result: GrabResult) {
    if (!alive.current) return;
    if (result.status !== 'ok') {
      playHaptic('select');
      setPhase({
        kind: 'problem',
        problem: result.status,
        site: result.status === 'unreadable' ? result.site : null,
        scope: result.status === 'limit' ? result.scope : null,
        url: sent.current.url,
      });
      return;
    }
    playHaptic('proteinWin');
    setPhase({ kind: 'reading', done: true });
    setTimeout(() => {
      if (!alive.current) return;
      setOn([]);
      setSaved(false);
      setShopped(null);
      setPhase({ kind: 'recipe', recipe: result.recipe, limit: result.limit });
    }, duration.grabGotIt);
  }

  function start(input: Sent) {
    if (!input.url && !input.text) return;
    sent.current = input;
    playHaptic('stepDone');
    setPhase({ kind: 'reading', done: false });
    void grabRecipe(input).then(show);
  }

  // Opened from a share, the coach's button, or anywhere else. Not before
  // there's a profile (a share can open the app before it has loaded one).
  const hasProfile = profile !== null;
  useEffect(() => {
    alive.current = true;
    if (!hasProfile) {
      return () => {
        alive.current = false;
      };
    }
    const from = params.from === 'share' || params.from === 'coach' || params.from === 'cookbook' ? params.from : 'other';
    track('recipe_link_opened', { from });
    if (!data.server) void refreshHome();
    const shared = params.from === 'share' ? sharedText(params.at ?? '') : null;
    const input = params.from === 'share' ? (shared ? toSend(shared) : null) : params.url && isOpenableLink(params.url) ? { url: params.url, text: null } : null;
    void Promise.resolve().then(() => {
      if (!alive.current) return;
      if (input) start(input);
      else if (params.from === 'share') setPhase({ kind: 'paste', mode: 'link', notice: copy.grab.sharedNothing });
    });
    if (Platform.OS === 'ios') {
      void Clipboard.hasUrlAsync()
        .then((has) => alive.current && setCopied(has === true))
        .catch(() => {});
    }
    return () => {
      alive.current = false;
    };
    // Once per visit (a new share is a new visit: its time changes).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.at, hasProfile]);

  if (!profile) return boot.ready ? <Redirect href="/" /> : <Screen glow="protein">{null}</Screen>;

  // ---------- Reading ----------
  if (phase.kind === 'reading') {
    return (
      <Screen key="reading" glow="protein" center>
        <GrabbingOrb done={phase.done} />
      </Screen>
    );
  }

  // ---------- When it doesn't work ----------
  if (phase.kind === 'problem') {
    const { problem } = phase;
    const title =
      problem === 'unreadable' ? copy.grab.unreadableTitle : problem === 'not_food' ? copy.grab.notFoodTitle : problem === 'limit' ? copy.grab.limitTitle : copy.grab.failedTitle;
    const line =
      problem === 'unreadable'
        ? copy.grab.unreadable(siteName(phase.site ?? 'web', phase.url))
        : problem === 'not_food'
          ? copy.grab.notFood
          : problem === 'limit'
            ? phase.scope === 'guest_lifetime'
              ? copy.grab.guestLimit
              : copy.grab.limit
            : copy.grab.failed;
    const action =
      problem === 'unreadable' ? (
        <PrimaryButton
          testID="grab-paste-caption"
          label={copy.grab.textTitle}
          leading={<Icon name="document-text" tint={color.onPrimary} />}
          onPress={() => {
            lockedUrl.current = phase.url;
            setPhase({ kind: 'paste', mode: 'text', notice: null });
          }}
        />
      ) : problem === 'failed' ? (
        <PrimaryButton testID="grab-retry" label={copy.grab.tryAgain} onPress={() => start(sent.current)} />
      ) : (
        <PrimaryButton testID="grab-another" label={copy.grab.another} onPress={() => setPhase({ kind: 'paste', mode: 'link', notice: null })} />
      );
    return (
      <Screen
        key="problem"
        glow="swap"
        footer={
          <>
            {action}
            <TextLink label={copy.grab.back} onPress={goBack} testID="grab-back" />
          </>
        }
      >
        <FadeIn style={styles.head}>
          <Icon name={problem === 'unreadable' ? 'lock-closed' : problem === 'not_food' ? 'restaurant' : 'cloud-offline'} tint={color.swap} big />
          <AppText variant="title" weight="extrabold" accessibilityRole="header" testID="grab-problem">
            {title}
          </AppText>
          <AppText tone="muted" testID="grab-problem-line">
            {line}
          </AppText>
          {problem === 'limit' ? <PlusLimitLink scope={phase.scope} from="grab" /> : null}
        </FadeIn>
      </Screen>
    );
  }

  // ---------- The recipe ----------
  if (phase.kind === 'recipe') {
    const { recipe } = phase;
    const r = powered(recipe, on);
    const added = r.proteinG - recipe.proteinG;
    const state = data.server ? todayState(profile, data.server, ops, timeZone) : null;
    const target = state ? Math.round(state.targets.proteinG) : 0;
    const showCalories = profile.calorieView !== 'protein_only' && !numbersOff;
    const grabbed = cookbook.filter((e) => e.recipe.source).length;
    const note = phase.limit && recipe.via === 'page' ? copy.grab.limitPage : recipe.via === 'page' ? copy.grab.fromPage : recipe.found === 'dish' ? copy.grab.builtFromDish : null;
    const toggle = (key: string) => setOn((now) => (now.includes(key) ? now.filter((k) => k !== key) : [...now, key]));
    const footer = (
      <View style={styles.footer}>
        {saved ? (
          <View style={styles.savedRow} testID="grab-saved">
            <SavedBurst />
            <View style={styles.flex}>
              <AppText weight="extrabold" tone="protein">
                {copy.grab.saved}
              </AppText>
              <AppText variant="small" tone="muted">
                {copy.grab.savedLine(Math.max(1, grabbed))}
              </AppText>
            </View>
          </View>
        ) : null}
        {saved ? (
          <PrimaryButton testID="grab-open-cookbook" label={copy.grab.openCookbook} leading={<Icon name="book" tint={color.onPrimary} />} onPress={() => router.push('/cookbook')} />
        ) : (
          <PrimaryButton
            testID="grab-save"
            label={copy.grab.save}
            leading={<Icon name="heart" tint={color.onPrimary} />}
            onPress={() => {
              playHaptic('proteinWin');
              saveGrabbed(recipe, on);
              setSaved(true);
            }}
          />
        )}
      </View>
    );
    return (
      <Screen key="recipe" glow="protein" footer={footer}>
        <FadeIn style={styles.head}>
          <AppText variant="caption" weight="extrabold" tone="protein">
            {copy.grab.resultKicker}
          </AppText>
          <FoodImage name={recipe.name} height={size.foodImageCard} testID="grab-picture" />
          <AppText variant="headline" weight="extrabold" accessibilityRole="header" testID="grab-name">
            {recipe.name}
          </AppText>
          {recipe.source ? <SourceRow source={recipe.source} testID="grab-source" /> : null}
          {recipe.hook ? (
            <AppText weight="semibold" testID="grab-hook">
              {recipe.hook}
            </AppText>
          ) : null}
          <View style={styles.chips}>
            <View style={styles.chip}>
              <AppText variant="caption" weight="bold">
                {copy.grab.serves(recipe.servings)}
              </AppText>
            </View>
            {recipe.minutes ? (
              <View style={styles.chip}>
                <AppText variant="caption" weight="bold">
                  {copy.grab.minutes(recipe.minutes)}
                </AppText>
              </View>
            ) : null}
            {showCalories ? (
              <View style={styles.chip} testID="grab-calories">
                <AppText variant="caption" weight="bold" tone="muted">
                  {copy.grab.calories(r.calories)}
                </AppText>
              </View>
            ) : null}
          </View>
          {note ? (
            <AppText variant="small" tone="muted" testID="grab-note">
              {note}
            </AppText>
          ) : null}
          {recipe.via === 'page' ? <PlusLimitLink inline scope={phase.limit} from="grab" testID="plus-limit-grab-page" /> : null}
        </FadeIn>
        <FadeIn delayMs={80}>
          <ProteinHero proteinG={r.proteinG} from={0} packed={proteinPacked(r.proteinG, r.calories)} added={added} />
        </FadeIn>
        {target > 0 && state ? (
          <FadeIn delayMs={120}>
            <ProteinLanding testID="grab" before={Math.round(state.today.proteinG)} added={r.proteinG} target={target} />
          </FadeIn>
        ) : null}
        {recipe.headsUp ? (
          <View style={styles.headsUp} testID="grab-heads-up">
            <Icon name="alert-circle" tint={color.gold} />
            <View style={styles.flex}>
              <AppText variant="small" weight="extrabold" tone="gold">
                {copy.grab.headsUp}
              </AppText>
              <AppText variant="small">{recipe.headsUp}</AppText>
            </View>
          </View>
        ) : null}
        {recipe.powerUps.length > 0 ? (
          <FadeIn delayMs={160} style={styles.section}>
            <AppText variant="bodyLarge" weight="extrabold">
              {copy.grab.powerTitle}
            </AppText>
            <AppText variant="small" tone="muted">
              {copy.grab.powerHint}
            </AppText>
            <PowerChips ups={recipe.powerUps} on={on} onToggle={toggle} />
          </FadeIn>
        ) : null}
        <View style={styles.section}>
          <AppText variant="bodyLarge" weight="extrabold">
            {copy.grab.ingredients}
          </AppText>
          <IngredientRows lines={r.lines} />
        </View>
        <View style={styles.section}>
          <AppText variant="bodyLarge" weight="extrabold">
            {copy.grab.steps}
          </AppText>
          {r.steps.slice(0, STEPS_SHOWN).map((step, i) => (
            <View key={`${i}-${step}`} style={styles.step}>
              <View style={styles.stepNumber}>
                <AppText variant="caption" weight="extrabold" tone="protein">
                  {String(i + 1)}
                </AppText>
              </View>
              <AppText variant="small" style={styles.flex}>
                {step}
              </AppText>
            </View>
          ))}
          {r.steps.length > STEPS_SHOWN ? (
            <AppText variant="small" weight="bold" tone="muted" testID="grab-more-steps">
              {copy.grab.moreSteps(r.steps.length - STEPS_SHOWN)}
            </AppText>
          ) : null}
        </View>
        <CookItButton testID="grab-cook" label={copy.grab.cookIt} detail={copy.grab.stepsCount(r.steps.length)} onPress={() => cookGrabbed(recipe, on)} />
        <View style={styles.links}>
          {shopped === null ? (
            <TextLink
              testID="grab-shop"
              label={copy.grab.shop}
              onPress={async () => {
                playHaptic('stepDone');
                const n = await shopGrabbed(recipe, on);
                if (alive.current) setShopped(n);
              }}
            />
          ) : (
            <View style={styles.shopped}>
              <AppText variant="small" weight="extrabold" tone="protein" testID="grab-shopped">
                {copy.shopping.added(shopped)}
              </AppText>
              <TextLink inline label={copy.shopping.openList} onPress={() => router.push('/shopping')} />
            </View>
          )}
          <TextLink
            testID="grab-log"
            label={copy.grab.logServing}
            onPress={() => {
              playHaptic('log');
              logGrabbed(recipe, on);
              router.replace('/home');
            }}
          />
          <TextLink testID="grab-again" label={copy.grab.another} onPress={() => setPhase({ kind: 'paste', mode: 'link', notice: null })} />
        </View>
      </Screen>
    );
  }

  // ---------- Drop a link ----------
  const textMode = phase.mode === 'text';
  const link = findLink(draft);
  const url = link && isOpenableLink(link) ? link : null;
  const site = url ? siteOf(parseLink(url)?.host ?? '') : null;
  const caption = cleanPasted(textDraft);
  const ready = textMode ? caption !== null : url !== null;
  const send = () => {
    if (!ready) return;
    if (textMode) {
      const inText = findLink(caption ?? '');
      start({ url: lockedUrl.current ?? (inText && isOpenableLink(inText) ? inText : null), text: caption });
    } else start(toSend(draft) ?? { url, text: null });
  };
  const pasted = (text: string) => {
    playHaptic('select');
    if (textMode) {
      setTextDraft(text.slice(0, LINK_TEXT_MAX));
      return;
    }
    setDraft(text.trim().slice(0, LINK_TEXT_MAX));
    setCopied(false);
  };

  return (
    <Screen
      key={textMode ? 'text' : 'paste'}
      glow="protein"
      footer={
        <>
          <PrimaryButton testID="grab-go" label={copy.grab.go} disabled={!ready} leading={<Icon name="sparkles" tint={color.onPrimary} />} onPress={send} />
          <TextLink label={copy.grab.back} onPress={goBack} testID="grab-back" />
        </>
      }
    >
      <View style={styles.head}>
        <AppText variant="caption" weight="extrabold" tone="protein">
          {copy.grab.kicker}
        </AppText>
        <AppText variant="headline" weight="extrabold" accessibilityRole="header">
          {textMode ? copy.grab.textTitle : copy.grab.title}
        </AppText>
        <AppText tone="muted">{textMode ? copy.grab.textHint : copy.grab.subtitle}</AppText>
      </View>
      {phase.notice ? (
        <AppText tone="muted" testID="grab-notice">
          {phase.notice}
        </AppText>
      ) : null}
      {textMode ? (
        <>
          <TextInput
            testID="grab-text"
            value={textDraft}
            onChangeText={setTextDraft}
            placeholder={copy.grab.textPlaceholder}
            placeholderTextColor={color.textMuted}
            selectionColor={color.accent}
            cursorColor={color.accent}
            accessibilityLabel={copy.grab.textLabel}
            multiline
            maxLength={LINK_TEXT_MAX}
            textAlignVertical="top"
            style={[styles.input, styles.textInput]}
          />
          <View style={styles.pasteRow}>
            <PasteButton onText={pasted} />
          </View>
          <TextLink
            testID="grab-link-instead"
            label={copy.grab.linkInstead}
            onPress={() => {
              lockedUrl.current = null;
              setPhase({ kind: 'paste', mode: 'link', notice: null });
            }}
          />
        </>
      ) : (
        <>
          <SiteBadges lit={site} />
          <View style={styles.typeRow}>
            <TextInput
              testID="grab-input"
              value={draft}
              onChangeText={setDraft}
              placeholder={copy.grab.placeholder}
              placeholderTextColor={color.textMuted}
              selectionColor={color.accent}
              cursorColor={color.accent}
              accessibilityLabel={copy.grab.inputLabel}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="go"
              onSubmitEditing={send}
              style={[styles.input, styles.flex]}
            />
            <PasteButton onText={pasted} />
          </View>
          {url && site ? (
            <View style={styles.detected} testID="grab-detected">
              <Icon name="checkmark-circle" tint={color.protein} small />
              <AppText variant="small" weight="extrabold" tone="protein">
                {copy.grab.detected(siteName(site, url))}
              </AppText>
            </View>
          ) : draft.trim() !== '' ? (
            <AppText variant="small" tone="muted" testID="grab-not-link">
              {copy.grab.notLink}
            </AppText>
          ) : copied ? (
            <AppText variant="small" weight="bold" tone="gold" testID="grab-copied">
              {copy.grab.copiedHint}
            </AppText>
          ) : null}
          <TextLink testID="grab-text-instead" label={copy.grab.textInstead} onPress={() => setPhase({ kind: 'paste', mode: 'text', notice: null })} />
          {Platform.OS !== 'web' ? (
            <View style={styles.tip}>
              <Icon name="share-outline" tint={color.swap} small />
              <AppText variant="small" tone="muted" style={styles.flex}>
                {copy.grab.shareTip}
              </AppText>
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { gap: spacing.xs },
  section: { gap: spacing.sm },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pasteRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  input: {
    minHeight: size.touchMin,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
    color: color.text,
    fontSize: fontSize.body,
  },
  textInput: { minHeight: size.grabInputMin, borderRadius: radius.lg, paddingVertical: spacing.md },
  paste: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    minHeight: size.touchMin,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: color.protein,
  },
  nativePaste: { height: size.touchMin, minWidth: size.grabPasteWidth },
  detected: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  tip: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { borderRadius: radius.pill, backgroundColor: color.surfaceRaised, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  headsUp: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: color.goldSoft,
  },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  stepNumber: {
    width: size.iconMd,
    height: size.iconMd,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.proteinSoft,
  },
  links: { alignItems: 'center', gap: spacing.xs },
  shopped: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, minHeight: size.touchMin },
  footer: { gap: spacing.sm },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
