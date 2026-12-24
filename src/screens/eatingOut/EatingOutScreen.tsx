// Eating out (Stage 36). "Where are you eating?": snap the menu, type the place,
// order again at one of your spots, or tap the kind of food. Then your power
// order: the orders there with the most protein, best first, each with
// power-ups that add more. The top one starts in your order, so logging is one
// tap; the bar shows where it gets today. Logging goes back to Home, which
// celebrates the whole order at once. It's also one of the pages of "What should
// I eat?", with that page's title and tabs on top until a place is picked.

import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { type CuisineKey, type EatingPrefs, orderTotals, type OrderLine } from '@core/eatingOut.ts';

import { track } from '@/analytics/index.ts';
import { bootStore } from '@/boot/boot.ts';
import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { ProteinLanding } from '@/components/ProteinLanding.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { TextField } from '@/components/TextField.tsx';
import { copy } from '@/copy/en-US.ts';
import { carefulFood, useFeelGood } from '@/feelGood/feelGood.ts';
import { logOrder, logSpotAgain, type OutRead, type PlaceRead, readCuisine, readMenu, readPlace } from '@/eatingOut/eatingOutRead.ts';
import { loadSpots, type Spot, useSpots } from '@/eatingOut/spots.ts';
import { refreshHome, useHomeData } from '@/home/homeData.ts';
import { todayState } from '@/home/today.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { preparePhoto } from '@/log/api.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { dropPhoto } from '@/photos/mealPhotos.ts';
import { useProfile } from '@/profile/profile.ts';
import { SayHero } from '@/screens/voice/SayHero.tsx';
import { useStore } from '@/state/store.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { CuisineGrid, MenuCamera, ReadingPlate, SpotCard } from './OutParts.tsx';
import { PickCard } from './PickCard.tsx';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';
import type { AiLimitScope } from '@core/aiLimits.ts';

type Phase =
  | { kind: 'pick'; notice: string | null }
  | { kind: 'camera' }
  | { kind: 'reading'; menu: boolean }
  | { kind: 'results'; read: OutRead }
  | { kind: 'unknown'; place: string; limit: boolean; scope: AiLimitScope | null };

/** What's in the order: each added pick's key, with the power-ups on it. */
type Order = Record<string, string[]>;

const VIA_ICON: Record<OutRead['via'], IconName> = { ai: 'sparkles', menu: 'camera', guide: 'restaurant' };

function goHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** `head`: the title and tabs of the page it's on, in place of its own. */
export function EatingOutScreen({ head }: { head?: ReactNode } = {}) {
  const params = useLocalSearchParams<{ from?: string; place?: string }>();
  const profile = useProfile();
  // Stage 45: numbers off hides calories here too.
  const numbersOff = useNumbersOff();
  const data = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const spots = useSpots();
  const boot = useStore(bootStore);
  // Opened with a place (from the coach): it's being read from the start.
  const [phase, setPhase] = useState<Phase>(() => (params.place?.trim() ? { kind: 'reading', menu: false } : { kind: 'pick', notice: null }));
  const [draft, setDraft] = useState(() => params.place ?? '');
  const [order, setOrder] = useState<Order>({});
  const alive = useRef(true);

  const { topics } = useFeelGood();
  // Better help 3: while pregnant, only orders that are safe then.
  const careful = profile !== null && carefulFood(profile, topics);
  const prefs: EatingPrefs = { diet: profile?.diet ?? 'any', avoid: profile?.avoid ?? [], practices: profile?.practices ?? [], ...(careful ? { expecting: true } : {}) };

  function showResults(read: OutRead) {
    setOrder(read.picks.length > 0 ? { [read.picks[0].key]: [] } : {});
    setPhase({ kind: 'results', read });
    playHaptic(read.picks.length > 0 ? 'stepDone' : 'select');
  }

  function placeRead(typed: string, result: PlaceRead) {
    if (!alive.current) return;
    if (result.status === 'ok') showResults(result.read);
    else setPhase({ kind: 'unknown', place: typed, limit: result.limit !== null, scope: result.limit });
  }

  function findPlace(place: string) {
    const typed = place.trim();
    if (!typed) return;
    setPhase({ kind: 'reading', menu: false });
    void readPlace(typed, prefs).then((r) => placeRead(typed, r));
  }

  function pickCuisine(cuisine: CuisineKey, place?: string) {
    const read = readCuisine(cuisine, prefs);
    showResults(place ? { ...read, place } : read);
  }

  async function menuShot(picture: { uri: string; width: number; height: number }) {
    setPhase({ kind: 'reading', menu: true });
    let notice: string = copy.eatingOut.menuFailed;
    try {
      const prepared = await preparePhoto(picture.uri, picture.width, picture.height);
      // A menu isn't a meal: neither copy of it is kept.
      dropPhoto({ uri: picture.uri });
      dropPhoto({ uri: prepared.uri });
      const result = await readMenu(prepared.base64, careful);
      if (!alive.current) return;
      if (result.status === 'ok') {
        showResults(result.read);
        return;
      }
      notice = result.status === 'not_menu' ? copy.eatingOut.notMenu : result.status === 'limit' ? copy.eatingOut.menuLimit : copy.eatingOut.menuFailed;
    } catch {
      // the photo couldn't be prepared: say so below
    }
    if (alive.current) setPhase({ kind: 'pick', notice });
  }

  function openSpot(spot: Spot) {
    playHaptic('select');
    if (spot.cuisine && spot.place === copy.eatingOut.cuisines[spot.cuisine]) pickCuisine(spot.cuisine);
    else findPlace(spot.place);
  }

  function orderAgain(spot: Spot) {
    playHaptic('log');
    logSpotAgain(spot);
    goHome();
  }

  useEffect(() => {
    alive.current = true;
    track('eating_out_opened', { from: params.from === 'coach' ? 'coach' : params.from === 'log' ? 'log' : 'quick' });
    void loadSpots();
    if (!data.server) void refreshHome();
    const opened = params.place?.trim();
    if (opened) void readPlace(opened, prefs).then((r) => placeRead(opened, r));
    return () => {
      alive.current = false;
    };
    // Once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Signed out (a link opened on its own): back to the start.
  if (!profile) return boot.ready ? <Redirect href="/" /> : <Screen>{null}</Screen>;

  // Where the order lands today, once today's meals are in.
  const state = data.server ? todayState(profile, data.server, ops, timeZone) : null;
  const before = state ? Math.round(state.today.proteinG) : null;
  const target = state ? Math.round(state.targets.proteinG) : null;
  const showCalories = profile.calorieView !== 'protein_only' && !numbersOff;

  // ---------- Results ----------
  if (phase.kind === 'results') {
    const { read } = phase;
    const lines: OrderLine[] = read.picks.filter((p) => order[p.key]).map((p) => ({ pick: p, powerUps: order[p.key] }));
    const totals = orderTotals(lines);
    const toggle = (key: string) => {
      setOrder((o) => {
        if (o[key]) {
          const { [key]: _, ...rest } = o;
          return rest;
        }
        return { ...o, [key]: [] };
      });
      playHaptic(order[key] ? 'select' : 'stepDone');
    };
    const powerUp = (pickKey: string, upKey: string) => {
      setOrder((o) => {
        const ups = o[pickKey] ?? [];
        return { ...o, [pickKey]: ups.includes(upKey) ? ups.filter((k) => k !== upKey) : [...ups, upKey] };
      });
      playHaptic('select');
    };
    const notice = read.limit ? copy.eatingOut.limitGuide : read.picks.length === 0 ? (read.via === 'menu' ? copy.eatingOut.noMenuPicks : copy.eatingOut.noPicks) : read.picks.length < 3 && read.via === 'guide' ? copy.eatingOut.fewPicks : null;
    const footer = (
      <View style={styles.footer}>
        <AppText weight="semibold" align="center" tone={lines.length > 0 ? 'protein' : 'muted'} testID="out-order">
          {lines.length > 0 ? copy.eatingOut.orderLine(lines.length, totals.proteinG) : copy.eatingOut.orderEmpty}
        </AppText>
        {before !== null && target !== null && target > 0 && lines.length > 0 ? <ProteinLanding testID="out" before={before} added={totals.proteinG} target={target} /> : null}
        <PrimaryButton
          testID="out-log"
          label={copy.eatingOut.logOrder}
          disabled={lines.length === 0}
          onPress={() => {
            playHaptic('log');
            logOrder(read, lines);
            goHome();
          }}
        />
      </View>
    );
    return (
      <Screen key="results" back={() => setPhase({ kind: 'pick', notice: null })} footer={footer}>
        <FadeIn style={styles.head}>
          <ScreenHeader title={read.place} kicker={copy.eatingOut.resultKicker} testID="out-place" />
          <View style={styles.via} testID="out-via">
            <Icon name={VIA_ICON[read.via]} tint={color.swap} small />
            <AppText variant="small" weight="semibold" tone="swap">
              {copy.eatingOut.via[read.via]}
            </AppText>
          </View>
          {notice ? (
            <AppText variant="small" tone="secondary" testID="out-notice">
              {notice}
            </AppText>
          ) : null}
          {careful ? (
            <AppText variant="small" weight="semibold" testID="out-careful">
              {copy.eatingOut.careful}
            </AppText>
          ) : null}
          <PlusLimitLink inline scope={read.limit} from="eating-out" />
        </FadeIn>
        {read.picks.map((p, i) => (
          <FadeIn key={p.key} delayMs={i * 70}>
            <PickCard
              pick={p}
              index={i}
              added={order[p.key] !== undefined}
              powerUps={order[p.key] ?? []}
              showCalories={showCalories}
              onToggle={() => toggle(p.key)}
              onPowerUp={(k) => powerUp(p.key, k)}
            />
          </FadeIn>
        ))}
        <View style={styles.links}>
          {read.via !== 'menu' ? <TextLink label={copy.eatingOut.snapInstead} onPress={() => setPhase({ kind: 'camera' })} testID="out-snap-instead" /> : null}
          <TextLink label={copy.eatingOut.startOver} onPress={() => setPhase({ kind: 'pick', notice: null })} testID="out-start-over" />
        </View>
      </Screen>
    );
  }

  // ---------- Reading, camera, the unknown place ----------
  if (phase.kind === 'reading') {
    return (
      <Screen key="reading" center close={goHome}>
        <ReadingPlate menu={phase.menu} />
      </Screen>
    );
  }
  if (phase.kind === 'camera') {
    return (
      <Screen key="camera" back={() => setPhase({ kind: 'pick', notice: null })} leaveID="out-camera-back">
        <AppText variant="title" weight="bold" accessibilityRole="header">
          {copy.eatingOut.snapTitle}
        </AppText>
        <MenuCamera onShot={(p) => void menuShot(p)} />
      </Screen>
    );
  }
  if (phase.kind === 'unknown') {
    return (
      <Screen key="unknown" back={() => setPhase({ kind: 'pick', notice: null })} leaveID="out-start-over">
        <View style={styles.head} testID="out-unknown">
          <AppText variant="title" weight="bold" accessibilityRole="header">
            {copy.eatingOut.unknownTitle}
          </AppText>
          <AppText tone="secondary">{phase.limit ? copy.eatingOut.menuLimit : copy.eatingOut.unknownLine}</AppText>
          <PlusLimitLink inline scope={phase.scope} from="eating-out" />
        </View>
        <CuisineGrid loved={profile?.kitchens ?? []} onPick={(c) => pickCuisine(c, phase.place)} />
        <TextLink label={copy.eatingOut.snapInstead} onPress={() => setPhase({ kind: 'camera' })} testID="out-snap-instead" />
      </Screen>
    );
  }

  // ---------- Where are you eating? ----------
  return (
    <Screen key="pick" back={head ? goHome : undefined} close={goHome} leaveID="out-back">
      {head ?? <ScreenHeader title={copy.eatingOut.title} kicker={copy.eatingOut.kicker} />}
      {phase.notice ? (
        <AppText tone="secondary" testID="out-notice">
          {phase.notice}
        </AppText>
      ) : null}
      <SayHero
        testID="out-snap"
        title={copy.eatingOut.snapTitle}
        hint={copy.eatingOut.snapHint}
        icon="camera"
        onPress={() => setPhase({ kind: 'camera' })}
      />
      <View style={styles.typeRow}>
        <TextField
          round
          testID="out-input"
          value={draft}
          onChangeText={setDraft}
          placeholder={copy.eatingOut.typePlaceholder}
          accessibilityLabel={copy.eatingOut.typeLabel}
          returnKeyType="search"
          maxLength={60}
          onSubmitEditing={() => findPlace(draft)}
        />
        <Pressable
          testID="out-go"
          accessibilityRole="button"
          accessibilityLabel={copy.eatingOut.go}
          disabled={draft.trim() === ''}
          onPress={() => findPlace(draft)}
          style={[styles.go, draft.trim() === '' && styles.goOff]}
        >
          <Icon name="arrow-forward" tint={color.onPrimary} />
        </Pressable>
      </View>
      {spots.length > 0 ? (
        <View style={styles.section}>
          <AppText variant="small" weight="semibold" tone="secondary">
            {copy.eatingOut.spotsTitle}
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.spots}>
            {spots.map((s, i) => (
              <SpotCard key={s.key} spot={s} index={i} onAgain={() => orderAgain(s)} onOpen={() => openSpot(s)} />
            ))}
          </ScrollView>
        </View>
      ) : null}
      <View style={styles.section}>
        <AppText variant="small" weight="semibold" tone="secondary">
          {copy.eatingOut.orPick}
        </AppText>
        <CuisineGrid loved={profile?.kitchens ?? []} onPick={(c) => pickCuisine(c)} />
      </View>
    </Screen>
  );
}

const styles = sheet(() => ({
  head: { gap: spacing.xs },
  via: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  section: { gap: spacing.sm },
  spots: { gap: spacing.md },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  go: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: size.borderWidth, borderColor: color.borderGold, backgroundColor: color.chosen },
  goOff: { backgroundColor: color.proteinSoft },
  footer: { gap: spacing.sm },
  links: { alignItems: 'center', gap: spacing.xs },
}));
