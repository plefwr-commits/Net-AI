// Menu Scan: photograph a restaurant's menu, see three dishes that suit today,
// and log one. Claude reads the menu; the three are picked here from today's own
// numbers (core/menuScan.ts), so they change with everything that's logged. The
// menu stays on the phone until the day ends, and opening it again costs
// nothing. ?show=new opens the menu that was just read on Log food, and
// ?show=last the last one.

import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { needsTags } from '@core/menuEater.ts';
import { toAppDay } from '@core/days.ts';
import { longPages, menuDay, type MenuDish, type MenuPageStatus, pickThree } from '@core/menuScan.ts';

import { track } from '@/analytics/index.ts';
import { bootStore } from '@/boot/boot.ts';
import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { copy } from '@/copy/en-US.ts';
import { useEatingPrefs } from '@/eatingOut/useEatingPrefs.ts';
import { useHomeData, useWaitingForHome } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { chosenPortion, fromMenuDish } from '@/log/foods.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { type SavedMenu, useLastMenu } from '@/menu/menuScan.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { type Profile, useProfile } from '@/profile/profile.ts';
import { ConfirmMeal, useConfirmChoice } from '@/screens/log/ConfirmMeal.tsx';
import { useStore } from '@/state/store.ts';
import { sheet } from '@/theme/sheet.ts';
import { duration, spacing } from '@/theme/tokens.ts';

import { MenuCapture } from './MenuCapture.tsx';
import { MenuList } from './MenuList.tsx';
import { MenuPicks } from './MenuPicks.tsx';

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** On every view with a dish's numbers. */
function Allergens() {
  return (
    <AppText variant="caption" tone="secondary" align="center" testID="menu-allergens">
      {copy.menu.allergens}
    </AppText>
  );
}

export function MenuScreen() {
  const params = useLocalSearchParams<{ show?: string }>();
  const boot = useStore(bootStore);
  const profile = useProfile();
  // Asked for while the menu is read, when this is the first screen open.
  useHomeData();
  const waiting = useWaitingForHome();
  const { menu, loaded } = useLastMenu();
  const [showing, setShowing] = useState(params.show === 'new' || params.show === 'last');
  // Read just now, so the three turn over. Once: not when they come back to it.
  const [arriving, setArriving] = useState(params.show === 'new');

  // Signed out (a link opened on its own): back to the start.
  if (!profile) return boot.ready ? <Redirect href="/" /> : <Screen>{null}</Screen>;
  if (showing && (!loaded || (menu && waiting))) return <Screen close={leave}>{null}</Screen>;
  if (showing && menu) {
    return (
      <Menu
        menu={menu}
        profile={profile}
        arriving={arriving}
        onArrived={() => setArriving(false)}
        onAnother={() => {
          setArriving(false);
          setShowing(false);
        }}
      />
    );
  }
  return (
    <Screen key="scan" close={leave}>
      <ScreenHeader title={copy.menu.title} line={copy.menu.line} testID="menu-title" />
      <MenuCapture
        onRead={() => {
          setArriving(true);
          setShowing(true);
        }}
        onOpenLast={() => setShowing(true)}
        onSearch={() => router.replace({ pathname: '/log', params: { mode: 'search' } })}
      />
    </Screen>
  );
}

const BAD_PAGE: Partial<Record<MenuPageStatus, (n: number) => string>> = {
  unreadable: (n) => copy.menu.badPage.unreadable(n),
  not_menu: (n) => copy.menu.badPage.notMenu(n),
  failed: (n) => copy.menu.badPage.failed(n),
};

function Menu({ menu, profile, arriving, onArrived, onAnother }: { menu: SavedMenu; profile: Profile; arriving: boolean; onArrived: () => void; onAnother: () => void }) {
  const timeZone = useTimeZone();
  const numbersOff = useNumbersOff();
  const reduceMotion = useReduceMotion();
  const { server } = useHomeData();
  const ops = useOutboxOps();
  const eater = useEatingPrefs();
  const [open, setOpen] = useState<{ dish: MenuDish; from: 'top3' | 'list' } | null>(null);
  const [choice, setChoice, resetChoice] = useConfirmChoice();
  // Looking for a dish: the three step aside, so what's found isn't under the keyboard.
  const [finding, setFinding] = useState(false);
  const [query, setQuery] = useState('');
  // The full menu comes up once the three have turned over.
  const [rested, setRested] = useState(!arriving || reduceMotion);
  useEffect(() => {
    if (rested) return;
    const timer = setTimeout(() => setRested(true), duration.menuRest);
    return () => clearTimeout(timer);
  }, [rested]);

  const { merged, state } = homeNow(profile, server, ops, timeZone);
  const logged = new Set([...merged.meals.values()].flatMap((m) => (m.source === 'menu' && toAppDay(Date.parse(m.loggedAt), timeZone).date === menu.day ? [m.foodName] : [])));
  const day = menuDay(state.targets, { calories: state.today.calories, proteinG: state.today.proteinG });
  const picks = pickThree(menu.dishes, day, eater, logged);
  const showCalories = profile.calorieView !== 'protein_only' && !numbersOff;

  function show(dish: MenuDish, from: 'top3' | 'list') {
    resetChoice();
    onArrived();
    setRested(true);
    setOpen({ dish, from });
  }

  if (open) {
    const item = fromMenuDish(open.dish);
    const logIt = () => {
      const portion = chosenPortion(item, choice);
      const meal = logMeal({
        foodName: item.name,
        portion: portion.label,
        servings: choice.servings,
        caloriesPerServing: portion.caloriesPerServing,
        proteinGPerServing: portion.proteinGPerServing,
        isEstimate: true,
        source: 'menu',
      });
      if (!meal) return;
      track('menu_dish_logged', { from: open.from });
      router.dismissTo('/home');
    };
    return (
      <Screen
        key="confirm"
        back={() => setOpen(null)}
        footer={
          <>
            <PrimaryButton testID="log-it" label={copy.log.logIt} onPress={logIt} />
            <Allergens />
          </>
        }
      >
        <ConfirmMeal item={item} choice={choice} onChange={setChoice} />
      </Screen>
    );
  }

  const note = numbersOff ? copy.menu.needQuiet : day.proteinNeedG > 0 ? copy.menu.need(day.proteinNeedG) : copy.menu.needDone;
  return (
    <Screen key="menu" close={leave} page={finding ? 'find' : 'picks'} footer={<Allergens />}>
      {finding ? (
        <ScreenHeader title={copy.menu.fullTitle} kicker={copy.menu.kicker} testID="menu-full-title">
          {picks.length > 0 ? (
            <TextLink
              inline
              testID="menu-back-to-picks"
              label={copy.menu.backToPicks}
              onPress={() => {
                setFinding(false);
                setQuery('');
              }}
            />
          ) : null}
        </ScreenHeader>
      ) : (
        <View style={styles.head}>
          <ScreenHeader title={copy.menu.picksTitle} kicker={copy.menu.kicker} line={picks.length > 0 ? note : eater.expecting ? copy.menu.noPicksCareful : copy.menu.noPicks} testID="menu-picks-title" />
          {picks.length > 0 && needsTags(eater) ? (
            <AppText variant="small" tone="secondary" testID="menu-suits">
              {eater.expecting ? copy.menu.careful : copy.menu.suits}
            </AppText>
          ) : null}
          {menu.pages.map((status, i) =>
            BAD_PAGE[status] ? (
              <AppText key={i} variant="small" weight="semibold" testID={`menu-bad-page-${i + 1}`}>
                {BAD_PAGE[status](i + 1)}
              </AppText>
            ) : null,
          )}
        </View>
      )}
      {picks.length > 0 && !finding ? <MenuPicks picks={picks} arriving={arriving} showCalories={showCalories} quiet={numbersOff} onOpen={(dish) => show(dish, 'top3')} /> : null}
      {rested ? (
        <FadeIn style={styles.rest}>
          <MenuList
            dishes={menu.dishes}
            logged={logged}
            showCalories={showCalories}
            query={query}
            finding={finding}
            onQuery={setQuery}
            onFind={() => {
              onArrived();
              setFinding(true);
            }}
            onOpen={(dish) => show(dish, 'list')}
          />
          {longPages(menu.dishes).length > 0 ? (
            <AppText variant="small" tone="secondary" testID="menu-long">
              {copy.menu.long}
            </AppText>
          ) : null}
          <TextLink testID="menu-another" label={copy.menu.scanAnother} onPress={onAnother} />
        </FadeIn>
      ) : null}
    </Screen>
  );
}

const styles = sheet(() => ({
  head: { gap: spacing.sm },
  rest: { gap: spacing.xl },
}));
