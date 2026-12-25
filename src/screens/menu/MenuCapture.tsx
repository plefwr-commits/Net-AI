// Taking the pages of a menu, one to three of them, and reading them. After the
// first page the camera makes way for the pages, so there's one next thing to
// tap: Read the menu. The photos are only on the phone, and only until the menu
// has been read or the person goes. When it can't be reached they stay, to try
// again. Used on Log food's camera and on its own screen (/menu).

import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, View } from 'react-native';

import { type AiLimitScope, limitMessageKey } from '@core/aiLimits.ts';
import { needsTags } from '@core/menuEater.ts';
import { MENU_MAX_PAGES } from '@core/menuScan.ts';

import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LinkRow } from '@/components/LinkRow.tsx';
import { PopIn } from '@/components/PopIn.tsx';
import { copy } from '@/copy/en-US.ts';
import { useEatingPrefs } from '@/eatingOut/useEatingPrefs.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { preparePhoto } from '@/log/api.ts';
import { MENU_UPLOAD } from '@/log/resize.ts';
import { readMenu, useLastMenu } from '@/menu/menuScan.ts';
import { dropPhoto } from '@/photos/mealPhotos.ts';
import { type Picture, pickPhotos } from '@/photos/pickPhoto.ts';
import { CameraGate } from '@/screens/log/CameraGate.tsx';
import { CameraSwitch, type Subject } from '@/screens/photos/CameraSwitch.tsx';
import { SnapWindow } from '@/screens/photos/SnapWindow.tsx';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

interface Page {
  key: number;
  /** The resized picture, in the phone's temporary storage. */
  uri: string;
  base64: string;
}

type Step =
  | { kind: 'camera' }
  | { kind: 'pages' }
  | { kind: 'reading' }
  | { kind: 'not_menu' | 'unreadable' | 'failed' }
  /** The phone couldn't open the photo. */
  | { kind: 'broken' }
  | { kind: 'limit'; scope: AiLimitScope };

let nextKey = 0;

export function MenuCapture({
  onRead,
  onOpenLast,
  onSearch,
  onSubject,
}: {
  /** The menu was read: it's the last menu now. */
  onRead: () => void;
  onOpenLast: () => void;
  /** Past the limit, looking a food up still works. */
  onSearch: () => void;
  /** On Log food: the way back to a meal photo. */
  onSubject?: (subject: Subject) => void;
}) {
  const { isGuest } = useSession();
  const { menu: last } = useLastMenu();
  const prefs = useEatingPrefs();
  const reduceMotion = useReduceMotion();
  const [step, setStep] = useState<Step>({ kind: 'camera' });
  const [pages, setPages] = useState<readonly Page[]>([]);
  // The picture just taken, on screen while it's made smaller.
  const [taking, setTaking] = useState<string | null>(null);
  // Counts up while the menu is read, for its lines and the page being shown.
  const [beat, setBeat] = useState(0);
  const [slow, setSlow] = useState(false);
  // Bumped whenever they move on, so an answer that arrives late doesn't pull them back.
  const request = useRef(0);
  const held = useRef<readonly Page[]>([]);
  const reading = step.kind === 'reading';

  function hold(next: readonly Page[]) {
    held.current = next;
    setPages(next);
  }

  // Leaving is a cancel: the photos go with it.
  useEffect(
    () => () => {
      request.current += 1;
      held.current.forEach((p) => dropPhoto({ uri: p.uri }));
      held.current = [];
    },
    [],
  );

  useEffect(() => {
    if (!reading) return;
    const lines = setInterval(() => setBeat((n) => n + 1), duration.scanLine);
    const long = setTimeout(() => setSlow(true), duration.scanSlow);
    return () => {
      clearInterval(lines);
      clearTimeout(long);
    };
  }, [reading]);

  async function take(pictures: readonly Picture[]) {
    const room = pictures.slice(0, MENU_MAX_PAGES - held.current.length);
    if (room.length === 0) return;
    const mine = request.current;
    setTaking(room[0].uri);
    const made = await Promise.all(room.map((p) => preparePhoto(p.uri, p.width, p.height, MENU_UPLOAD).catch(() => null)));
    const next = made.flatMap((p) => (p ? [{ key: (nextKey += 1), uri: p.uri, base64: p.base64 }] : []));
    if (mine !== request.current) next.forEach((p) => dropPhoto({ uri: p.uri }));
    else if (next.length === 0) setStep({ kind: 'broken' });
    else {
      hold([...held.current, ...next]);
      setStep({ kind: 'pages' });
    }
    // The full-size pictures have done their job (from the library, they're copies).
    room.forEach((p) => dropPhoto({ uri: p.uri }));
    setTaking(null);
  }

  async function fromLibrary() {
    const pictures = await pickPhotos(MENU_MAX_PAGES - held.current.length);
    if (pictures.length > 0) await take(pictures);
  }

  function takeOut(page: Page) {
    dropPhoto({ uri: page.uri });
    const next = held.current.filter((p) => p.key !== page.key);
    hold(next);
    if (next.length === 0) setStep({ kind: 'camera' });
  }

  function startOver() {
    request.current += 1;
    held.current.forEach((p) => dropPhoto({ uri: p.uri }));
    hold([]);
    setStep({ kind: 'camera' });
  }

  async function read() {
    const mine = ++request.current;
    setBeat(0);
    setSlow(false);
    setStep({ kind: 'reading' });
    const result = await readMenu(held.current.map((p) => p.base64), needsTags(prefs));
    if (mine !== request.current) return;
    if (result.status === 'ok') {
      startOver();
      onRead();
    } else if (result.status === 'limit') setStep({ kind: 'limit', scope: result.scope });
    else setStep({ kind: result.status });
  }

  function stop() {
    request.current += 1;
    setStep({ kind: 'pages' });
  }

  if (step.kind === 'camera' || reading) {
    const lines = copy.menu.reading;
    const line = slow ? copy.menu.readingSlow : lines[reduceMotion ? 0 : Math.min(beat, lines.length - 1)];
    // One page after another, while they're read.
    const shown = reading ? pages[reduceMotion ? 0 : beat % Math.max(pages.length, 1)]?.uri : taking;
    const top = onSubject && !taking && pages.length === 0 ? <CameraSwitch value="menu" onChange={onSubject} /> : null;
    return (
      <>
        <CameraGate onLibrary={() => void fromLibrary()} pictured={reading || taking !== null} top={top}>
          <SnapWindow
            testID="menu-shoot"
            label={copy.menu.shoot}
            hint={pages.length > 0 ? copy.menu.page(pages.length + 1) : copy.menu.hint}
            still={shown ?? null}
            reading={reading ? line : undefined}
            busy={taking !== null}
            onPicture={(picture) => void take([picture])}
            onLibrary={() => void fromLibrary()}
            onFail={() => setStep({ kind: 'broken' })}
          >
            {reading ? null : top}
          </SnapWindow>
        </CameraGate>
        {reading ? <TextLink testID="menu-stop" label={copy.menu.stop} onPress={stop} /> : null}
        {!reading && pages.length > 0 ? <TextLink testID="menu-back-to-pages" label={copy.menu.backToPages} onPress={() => setStep({ kind: 'pages' })} /> : null}
        {!reading && pages.length === 0 && last ? (
          <LinkRow testID="menu-last" icon="restaurant-outline" title={copy.menu.last} line={copy.menu.lastLine(last.dishes.length)} onPress={onOpenLast} />
        ) : null}
      </>
    );
  }

  return (
    <View style={styles.wrap}>
      {pages.length > 0 ? (
        <View style={styles.pages} testID="menu-pages">
          {pages.map((p, i) => (
            <PopIn key={p.key} style={styles.tile}>
              <View style={styles.page} testID={`menu-page-${i + 1}`}>
                <Image source={{ uri: p.uri }} style={styles.picture} resizeMode="cover" accessibilityLabel={copy.menu.page(i + 1)} accessibilityIgnoresInvertColors />
                {step.kind === 'pages' ? (
                  <Pressable
                    testID={`menu-page-${i + 1}-out`}
                    accessibilityRole="button"
                    accessibilityLabel={copy.menu.removePage(i + 1)}
                    hitSlop={size.hitSlop}
                    onPress={() => {
                      playHaptic('select');
                      takeOut(p);
                    }}
                    style={({ pressed }) => [styles.out, { opacity: pressed ? opacity.pressed : opacity.full }]}
                  >
                    <Icon name="close" small />
                  </Pressable>
                ) : null}
                <View style={styles.number}>
                  <AppText variant="caption" weight="semibold">
                    {copy.menu.page(i + 1)}
                  </AppText>
                </View>
              </View>
            </PopIn>
          ))}
          {step.kind === 'pages' && pages.length < MENU_MAX_PAGES ? (
            <View style={styles.tile}>
              <Pressable
                testID="menu-add-page"
                accessibilityRole="button"
                accessibilityLabel={copy.menu.addPage}
                onPress={() => {
                  playHaptic('select');
                  setStep({ kind: 'camera' });
                }}
                style={({ pressed }) => [styles.page, styles.add, { opacity: pressed ? opacity.pressed : opacity.full }]}
              >
                <Icon name="add" tint={color.accent} />
                <AppText variant="small" weight="semibold" tone="accent" align="center">
                  {copy.menu.addPage}
                </AppText>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}

      {step.kind === 'pages' ? (
        <>
          <AppText variant="small" tone="secondary" align="center">
            {copy.menu.pagesLine}
          </AppText>
          <PrimaryButton testID="menu-read" label={copy.menu.read} onPress={() => void read()} />
        </>
      ) : null}

      {step.kind === 'failed' ? (
        <Problem testID="menu-failed" title={copy.menu.failed} detail={copy.menu.failedDetail} button={copy.menu.tryAgain} onPress={() => void read()}>
          <TextLink testID="menu-start-over" label={copy.menu.startOver} onPress={startOver} />
        </Problem>
      ) : null}
      {step.kind === 'not_menu' ? <Problem testID="menu-not-menu" title={copy.menu.notMenu} button={copy.log.takeAnother} onPress={startOver} /> : null}
      {step.kind === 'unreadable' ? <Problem testID="menu-unreadable" title={copy.menu.unreadable} detail={copy.menu.unreadableDetail} button={copy.menu.retake} onPress={startOver} /> : null}
      {step.kind === 'broken' ? (
        <Problem testID="menu-broken" title={copy.log.photoBroken} detail={copy.menu.brokenDetail} button={copy.log.takeAnother} onPress={() => setStep({ kind: 'camera' })} />
      ) : null}
      {step.kind === 'limit' ? (
        <View style={styles.limit}>
          <AppText testID="menu-limit">{copy.ai[limitMessageKey(step.scope)]}</AppText>
          {isGuest && step.scope === 'guest_lifetime' ? <TextLink inline testID="menu-sign-up" label={copy.log.signUp} onPress={() => router.push('/sign-in')} /> : null}
          <PlusLimitLink inline scope={step.scope} from="scan" />
          <TextLink inline testID="menu-search" label={copy.menu.searchInstead} onPress={onSearch} />
        </View>
      ) : null}
    </View>
  );
}

function Problem({ testID, title, detail, button, onPress, children }: { testID: string; title: string; detail?: string; button: string; onPress: () => void; children?: React.ReactNode }) {
  return (
    <Card testID={testID}>
      <AppText variant="bodyLarge" weight="semibold">
        {title}
      </AppText>
      {detail ? <AppText tone="secondary">{detail}</AppText> : null}
      <PrimaryButton testID={`${testID}-go`} label={button} onPress={onPress} />
      {children}
    </Card>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.lg },
  pages: { flexDirection: 'row', gap: spacing.md, justifyContent: 'center' },
  tile: { flex: 1, maxWidth: size.menuPageWidth },
  page: { aspectRatio: size.menuPage, borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.borderGold, backgroundColor: color.surface, overflow: 'hidden' },
  picture: { width: '100%', height: '100%' },
  number: { position: 'absolute', left: spacing.sm, bottom: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: radius.pill, backgroundColor: color.surface },
  out: { position: 'absolute', top: spacing.sm, right: spacing.sm, width: size.iconLg, height: size.iconLg, borderRadius: radius.pill, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
  add: { alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderStyle: 'dashed' },
  limit: { gap: spacing.md, alignItems: 'flex-start' },
}));
