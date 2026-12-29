// Photo: snap it or choose one you took, resize to 1024 px, ask Claude (one AI action). The picture holds
// still while it's read, and lights up on the phone meanwhile; Claude always
// reads it as it was taken. Confident: the confirm step. Unsure or unclear: the top
// 3 guesses plus a search box, with the photo still there to look at. A guess is
// never logged without the user's tap, and the photo goes with whatever they pick.
// If it never got read, the same photo can be read again in one tap; a slow one
// can be left for the search. A dish they fixed before comes up the way they
// left it (log/scanFixes.ts).

import { router } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import type { PhotoGuess } from '@core/aiSchemas.ts';
import { type AiLimitScope, limitMessageKey } from '@core/aiLimits.ts';
import { findFix, type FoodFix, type PlateSize, sameDish, type ScanFix } from '@core/scanFixes.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PopIn } from '@/components/PopIn.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { preparePhoto, scanPhoto } from '@/log/api.ts';
import { chosenPortion, type ConfirmItem, FIRST_CHOICE, fromFix, fromPhotoGuess, fromSearchResult } from '@/log/foods.ts';
import { fixesForScan } from '@/log/scanFixes.ts';
import { freshenPhoto } from '@/photos/freshen.ts';
import { dropPhoto, type SnappedPhoto, useFreshLight } from '@/photos/mealPhotos.ts';
import type { Picture } from '@/photos/pickPhoto.ts';
import { SnapWindow } from '@/screens/photos/SnapWindow.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, spacing } from '@/theme/tokens.ts';

import { CameraGate } from './CameraGate.tsx';
import { PhotoStrip } from './PhotoStrip.tsx';
import { type SearchExtras, SearchPanel } from './SearchPanel.tsx';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';

type PhotoState =
  | { kind: 'camera' }
  | { kind: 'reading'; still: string }
  /** `kept` is what they fixed last time the scan made one of these guesses. */
  | { kind: 'unsure'; best: PhotoGuess; guesses: PhotoGuess[]; kept: { fix: FoodFix; read: PhotoGuess } | null; fixes: readonly ScanFix[] }
  /** It never got read (no signal, a busy server). The photo is still here, so it can be read again. */
  | { kind: 'failed'; image: string }
  /** It was read, and there's no meal in it to see. */
  | { kind: 'no_food' }
  /** The phone couldn't open it. */
  | { kind: 'broken' }
  /** They'd rather search than wait. */
  | { kind: 'searching' }
  | { kind: 'limit'; scope: AiLimitScope };

/** What the scan came back with, and how it opens on the confirm step. */
export interface ScanPick {
  /** The guess that gets remembered with what they log. */
  read: PhotoGuess;
  item: ConfirmItem;
  size: PlateSize;
  /** The fix it was opened with, or null. */
  fix: ScanFix | null;
}

/** One of the scan's guesses, at the size they set last time if they did. Picking another than the best says the best was wrong. */
function asRead(guess: PhotoGuess, best: PhotoGuess, fix: ScanFix | null): ScanPick {
  const item = fromPhotoGuess(guess, guess === best);
  return fix?.kind === 'size' ? { read: best, item, size: fix.size, fix } : { read: best, item, size: 1, fix: null };
}

const asFixed = (read: PhotoGuess, fix: FoodFix): ScanPick => ({ read, item: fromFix(fix), size: fix.size, fix });
const fixFor = (fixes: readonly ScanFix[], guess: PhotoGuess) => findFix(fixes, { name: guess.food_name, calories: guess.calories });

export interface PhotoPanelProps {
  onPick: (item: ConfirmItem) => void;
  onScan: (pick: ScanPick) => void;
  /** The best guess for the photo they're holding, or null once there isn't one. */
  onRead: (best: PhotoGuess | null) => void;
  /** The small picture that goes with the meal; null when they start over. */
  photo: SnappedPhoto | null;
  onPhoto: (photo: SnappedPhoto | null) => void;
  /** That picture with the restaurant finish, a moment later. */
  onFresh: (uri: string, fresh: string | null) => void;
  isGuest: boolean;
  search: SearchExtras;
  /** On the live camera: the switch to a menu. */
  top?: ReactNode;
}

export function PhotoPanel({ onPick, onScan, onRead, photo, onPhoto, onFresh, isGuest, search, top }: PhotoPanelProps) {
  const numbersOff = useNumbersOff();
  const freshLight = useFreshLight();
  const [state, setState] = useState<PhotoState>({ kind: 'camera' });

  // Bumped whenever they move on, so an answer that arrives late is dropped.
  const request = useRef(0);
  const [slow, setSlow] = useState(false);
  const reading = state.kind === 'reading';
  // The line on the photo changes as it goes, and stays put with Reduce Motion.
  const reduceMotion = useReduceMotion();
  const lines = reduceMotion ? [copy.log.reading] : [copy.log.reading, ...copy.log.readingSteps, ...(numbersOff ? [] : [copy.log.readingProtein])];
  const last = lines.length - 1;
  const [line, setLine] = useState(0);

  // Off to another way of logging: a late answer must not pull them back.
  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );

  // Most photos take a few seconds. Past that, say so and offer a way on.
  useEffect(() => {
    if (!reading) return;
    const timer = setTimeout(() => setSlow(true), duration.scanSlow);
    return () => clearTimeout(timer);
  }, [reading]);

  useEffect(() => {
    if (!reading) return;
    const timer = setInterval(() => setLine((n) => Math.min(n + 1, last)), duration.scanLine);
    return () => clearInterval(timer);
  }, [reading, last]);

  async function ask(image: string, alongside?: Promise<void>) {
    const mine = ++request.current;
    const [result, fixes] = await Promise.all([scanPhoto(image), fixesForScan(), alongside]);
    if (mine !== request.current) return;
    if (result.status === 'limit') setState({ kind: 'limit', scope: result.scope });
    else if (result.status === 'fallback') setState({ kind: 'failed', image });
    else if (result.guesses.length === 0) setState({ kind: 'no_food' });
    else {
      const guesses = result.guesses.slice(0, 3);
      onRead(guesses[0]);
      playHaptic('log');
      const found = guesses.map((read) => ({ read, fix: fixFor(fixes, read) }));
      if (result.confident) {
        const fix = found[0].fix;
        onScan(fix?.kind === 'food' ? asFixed(guesses[0], fix) : asRead(guesses[0], guesses[0], fix));
        return;
      }
      const kept = found.flatMap(({ read, fix }) => (fix?.kind === 'food' ? [{ read, fix }] : []))[0] ?? null;
      setState({ kind: 'unsure', best: guesses[0], guesses: guesses.filter((g) => !kept || !sameDish(g.food_name, kept.fix.name)), kept, fixes });
    }
  }

  async function read(picture: Picture) {
    setSlow(false);
    setLine(0);
    setState({ kind: 'reading', still: picture.uri });
    try {
      const prepared = await preparePhoto(picture.uri, picture.width, picture.height);
      onRead(null);
      onPhoto({ uri: prepared.uri });
      setState({ kind: 'reading', still: prepared.uri });
      const lighting = freshenPhoto(picture.uri, picture.width, picture.height).then((fresh) => {
        onFresh(prepared.uri, fresh);
        // The full-size picture has done its job (from the library, it's a copy).
        dropPhoto({ uri: picture.uri });
      });
      await ask(prepared.base64, lighting);
    } catch {
      setState({ kind: 'broken' });
    }
  }

  function readAgain(image: string) {
    setSlow(false);
    setLine(0);
    setState({ kind: 'reading', still: photo?.uri ?? '' });
    void ask(image);
  }

  function leaveOut() {
    onRead(null);
    onPhoto(null);
  }

  function startOver() {
    request.current += 1;
    leaveOut();
    setState({ kind: 'camera' });
  }

  if (state.kind === 'camera' || state.kind === 'reading') {
    return (
      <CameraGate onPicture={(picture) => void read(picture)} pictured={state.kind === 'reading'} top={top}>
        <SnapWindow
          testID="snap"
          label={copy.log.snap}
          still={state.kind === 'reading' && state.still ? state.still : null}
          fresh={freshLight ? photo?.fresh : null}
          reading={reading ? (slow ? copy.log.readingSlow : lines[Math.min(line, last)]) : undefined}
          onPicture={(picture) => void read(picture)}
          onFail={() => setState({ kind: 'broken' })}
        >
          {reading ? null : top}
        </SnapWindow>
        {reading && slow ? (
          <TextLink
            testID="scan-skip"
            label={copy.log.searchInstead}
            onPress={() => {
              request.current += 1;
              setState({ kind: 'searching' });
            }}
          />
        ) : null}
      </CameraGate>
    );
  }

  return (
    <View style={styles.wrap}>
      {photo ? <PhotoStrip photo={photo} onLeaveOut={leaveOut} onAgain={state.kind === 'no_food' || state.kind === 'broken' ? undefined : startOver} /> : null}
      {state.kind === 'unsure' ? (
        <>
          <AppText tone="secondary">{copy.log.pickClosest}</AppText>
          {state.kept ? (
            <PopIn>
              <KeptRow kept={state.kept.fix} numbersOff={numbersOff} onPress={() => state.kept && onScan(asFixed(state.kept.read, state.kept.fix))} />
            </PopIn>
          ) : null}
          {state.guesses.map((guess, i) => (
            <PopIn key={`${guess.food_name}-${i}`} delayMs={(i + (state.kept ? 1 : 0)) * duration.popStagger}>
              <Pressable
                testID={`guess-${i}`}
                accessibilityRole="button"
                onPress={() => onScan(asRead(guess, state.best, fixFor(state.fixes, guess)))}
                style={({ pressed }) => [styles.guess, { opacity: pressed ? opacity.pressed : opacity.full }]}
              >
                <AppText variant="body" weight="semibold">
                  {guess.food_name}
                </AppText>
                <AppText variant="small" tone="secondary">
                  {numbersOff ? guess.portion : `${guess.portion}, ${copy.home.mealNumbers(guess.calories, guess.protein_g)}`}
                </AppText>
              </Pressable>
            </PopIn>
          ))}
        </>
      ) : null}
      {state.kind === 'failed' ? (
        <Card testID="scan-failed">
          <AppText variant="bodyLarge" weight="semibold">
            {copy.log.photoFailed}
          </AppText>
          <AppText tone="secondary">{copy.log.photoFailedDetail}</AppText>
          <PrimaryButton testID="scan-again" label={copy.log.readAgain} onPress={() => readAgain(state.image)} />
        </Card>
      ) : null}
      {state.kind === 'no_food' || state.kind === 'broken' ? (
        <Card testID={state.kind === 'broken' ? 'scan-broken' : 'scan-no-food'}>
          <AppText variant="bodyLarge" weight="semibold">
            {state.kind === 'broken' ? copy.log.photoBroken : copy.log.photoNoFood}
          </AppText>
          <AppText tone="secondary">{state.kind === 'broken' ? copy.log.photoBrokenDetail : copy.log.photoNoFoodDetail}</AppText>
          <PrimaryButton testID="scan-another" label={copy.log.takeAnother} onPress={startOver} />
        </Card>
      ) : null}
      {state.kind === 'limit' ? (
        <View style={styles.limit}>
          <AppText testID="scan-limit">{copy.ai[limitMessageKey(state.scope)]}</AppText>
          {isGuest && state.scope === 'guest_lifetime' ? (
            <>
              <TextLink inline label={copy.log.signUp} onPress={() => router.push('/sign-in')} />
              <AppText variant="small" tone="secondary" testID="scan-limit-search">
                {copy.log.limitSearch}
              </AppText>
            </>
          ) : null}
          <PlusLimitLink scope={state.scope} from="scan" />
        </View>
      ) : null}
      <SearchPanel {...search} onPick={(food) => onPick(fromSearchResult(food))} />
    </View>
  );
}

/** What they fixed it to last time, first in the list. */
function KeptRow({ kept, numbersOff, onPress }: { kept: FoodFix; numbersOff: boolean; onPress: () => void }) {
  const portion = chosenPortion(fromFix(kept), { ...FIRST_CHOICE, size: kept.size });
  return (
    <Pressable testID="guess-kept" accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.guess, styles.kept, { opacity: pressed ? opacity.pressed : opacity.full }]}>
      <View style={styles.words}>
        <AppText variant="body" weight="semibold">
          {kept.name}
        </AppText>
        <AppText variant="small" tone="secondary">
          {numbersOff ? portion.label : `${portion.label}, ${copy.home.mealNumbers(portion.caloriesPerServing, portion.proteinGPerServing)}`}
        </AppText>
        <AppText variant="caption" weight="semibold" tone="accent">
          {copy.scan.fromLast}
        </AppText>
      </View>
      <Icon name="repeat" tint={color.accent} />
    </Pressable>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.md },
  kept: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1, gap: spacing.xxs },
  guess: { backgroundColor: color.surface, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xxs },
  limit: { gap: spacing.xs, alignItems: 'flex-start' },
}));
