// Cart Run (Stage 31), route /cart-run: the shopping list, delivered.
//   Pick: where you shop (Instacart, Walmart, Amazon Fresh, Target, Kroger),
//     remembered for next time.
//   Ready: how many things, your best pace to beat, Start.
//   Run: one card at a time, aisle by aisle, with the clock running. "Find it
//     on Walmart" opens the store's own search for that item; "In my cart"
//     ticks it off the list and the card flies into the cart; "Skip it" leaves
//     it on the list. Combos for a streak of cards in a row.
//   Done: "Cart full!" with confetti, the time, seconds an item and a new best,
//     then "Check out on Walmart".
// Nothing about the list leaves the phone except each search the user opens.
// One amber button per view. Reduce Motion: cards change without flying.

import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import {
  type CartRunItem,
  cartRunItems,
  cartRunPace,
  formatRunTime,
  GROCERY_STORES,
  type GroceryStore,
  storeCheckoutUrl,
  storeSearchUrl,
} from '@core/grocery.ts';
import { type PriceOverrides, shelfFoodFor } from '@core/proteinValue.ts';
import type { Aisle, ShoppingItem } from '@core/shopping.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { checkShopping, shoppingStore, useShoppingList } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { finishCartRun, setGroceryStore, useGrocery } from '@/grocery/grocery.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useStore } from '@/state/store.ts';
import { SmartBuyStamp, ValueChip } from '@/components/ValueChip.tsx';
import { ShelfLink } from '@/screens/value/ShelfLink.tsx';
import { usePrices } from '@/value/prices.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export const STORE_ICON: Record<GroceryStore, IconName> = {
  instacart: 'basket',
  walmart: 'storefront',
  amazon_fresh: 'cube',
  target: 'locate',
  kroger: 'cart',
};

export const STORE_GRADIENT: Record<GroceryStore, readonly [string, string, ...string[]]> = {
  instacart: gradient.energy,
  walmart: gradient.flameHot,
  amazon_fresh: gradient.protein,
  target: gradient.swap,
  kroger: gradient.badgeTiers,
};

const AISLE_ICON: Record<Aisle, IconName> = {
  produce: 'leaf',
  protein: 'fish',
  dairy: 'egg',
  grains: 'pizza',
  frozen: 'snow',
  pantry: 'cube',
  other: 'basket',
};

/** "chicken breast" -> "Chicken breast". */
const named = (query: string) => query.charAt(0).toUpperCase() + query.slice(1);

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/shopping');
}

function open(url: string) {
  void WebBrowser.openBrowserAsync(url).catch(() => {});
}

interface Run {
  store: GroceryStore;
  cards: CartRunItem[];
  index: number;
  got: number;
  skipped: number;
  combo: number;
  startedAt: number;
  /** Whether this card's search was opened. */
  searched: boolean;
}

interface Result {
  store: GroceryStore;
  ms: number;
  got: number;
  skipped: number;
  total: number;
  newBest: boolean;
  bestPace: number | null;
}

export function CartRunScreen() {
  const items = useShoppingList();
  const listLoaded = useStore(shoppingStore).userId === currentUserId();
  const grocery = useGrocery();
  const prices = usePrices();
  const [picking, setPicking] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  if (!listLoaded || !grocery.loaded) return <Screen glow="swap">{null}</Screen>;
  if (result) return <Done result={result} />;
  if (run) return <Running run={run} setRun={setRun} onDone={setResult} prices={prices} />;
  if (picking || !grocery.store) {
    return (
      <Pick
        current={grocery.store}
        onPick={(store) => {
          playHaptic('select');
          void setGroceryStore(store);
          setPicking(false);
        }}
      />
    );
  }

  const store = grocery.store;
  const cards = cartRunItems(items);
  const storeName = copy.grocery.stores[store];
  // Stage 49: the protein foods on the run that are smart buys.
  const smart = new Set(cards.filter((c) => shelfFoodFor(c.query, prices)?.tier === 'great').map((c) => c.query));

  function start() {
    playHaptic('stepDone');
    playSound('open');
    track('cart_run_started', { store, items: cards.length });
    setRun({ store, cards, index: 0, got: 0, skipped: 0, combo: 0, startedAt: Date.now(), searched: false });
  }

  return (
    <Screen
      glow="swap"
      footer={
        <>
          {cards.length > 0 ? (
            <PrimaryButton testID="cart-start" label={copy.grocery.start} onPress={start} leading={<Icon name="rocket" tint={color.onPrimary} />} />
          ) : (
            <PrimaryButton testID="cart-back-list" label={copy.grocery.backToList} onPress={goBack} />
          )}
          {cards.length > 0 ? <TextLink label={copy.grocery.backToList} onPress={goBack} /> : null}
        </>
      }
    >
      <FadeIn>
        <LinearGradient colors={STORE_GRADIENT[store]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero} testID="cart-ready">
          <View style={styles.heroTop}>
            <View style={styles.heroDisc}>
              <Icon name="rocket" tint={color.onPrimary} big />
            </View>
            <View style={styles.flex}>
              <AppText variant="small" weight="extrabold" tone="onPrimary">
                {copy.grocery.kicker}
              </AppText>
              <AppText variant="headline" weight="extrabold" tone="onPrimary" accessibilityRole="header" testID="cart-ready-title">
                {cards.length > 0 ? copy.grocery.readyTitle(cards.length) : copy.grocery.entryTitle}
              </AppText>
            </View>
          </View>
          <Pressable
            testID="cart-change-store"
            accessibilityRole="button"
            accessibilityLabel={`${copy.grocery.shoppingOn(storeName)}. ${copy.grocery.changeStore}`}
            onPress={() => {
              playHaptic('tick');
              setPicking(true);
            }}
            style={({ pressed }) => [styles.storeChip, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <Icon name={STORE_ICON[store]} tint={color.onPrimary} small />
            <AppText variant="small" weight="extrabold" tone="onPrimary" style={styles.flex}>
              {copy.grocery.shoppingOn(storeName)}
            </AppText>
            <View style={styles.changePill}>
              <Icon name="swap-horizontal" tint={color.onPrimary} small />
              <AppText variant="small" weight="bold" tone="onPrimary">
                {copy.grocery.changeStore}
              </AppText>
            </View>
          </Pressable>
        </LinearGradient>
      </FadeIn>

      {cards.length === 0 ? (
        <AppText tone="muted" testID="cart-empty">
          {copy.grocery.empty}
        </AppText>
      ) : (
        <>
          <AppText tone="muted">{copy.grocery.readyHint(storeName)}</AppText>
          <View style={styles.bestRow} testID="cart-best">
            <Icon name={grocery.bestPace === null ? 'flash' : 'stopwatch'} tint={color.gold} />
            <AppText weight="extrabold" tone="gold" style={styles.flex}>
              {grocery.bestPace === null ? copy.grocery.readyFirst : copy.grocery.readyBest(grocery.bestPace)}
            </AppText>
          </View>
          {smart.size > 0 ? (
            <View style={styles.smartRow} testID="cart-smart-buys">
              <Icon name="sparkles" tint={color.valueGreat} />
              <AppText weight="extrabold" tone="gold" style={styles.flex}>
                {copy.value.smartBuys(smart.size)}
              </AppText>
            </View>
          ) : null}
          <View style={styles.chips} testID="cart-preview">
            {cards.map((card, i) => (
              <FadeIn key={card.query} delayMs={Math.min(i, 8) * duration.quickStagger}>
                <View style={[styles.chip, smart.has(card.query) && styles.chipSmart]} testID={smart.has(card.query) ? `cart-preview-smart-${i}` : undefined}>
                  <Icon name={smart.has(card.query) ? 'sparkles' : AISLE_ICON[card.aisle]} tint={smart.has(card.query) ? color.valueGreat : color.swap} small />
                  <AppText variant="small" weight="bold">
                    {named(card.query)}
                  </AppText>
                </View>
              </FadeIn>
            ))}
          </View>
          <ShelfLink testID="cart-value-shelf" />
        </>
      )}
    </Screen>
  );
}

function Pick({ current, onPick }: { current: GroceryStore | null; onPick: (store: GroceryStore) => void }) {
  return (
    <Screen glow="swap" footer={<TextLink label={copy.grocery.backToList} onPress={goBack} />}>
      <AppText variant="small" weight="extrabold" tone="swap">
        {copy.grocery.kicker}
      </AppText>
      <AppText variant="headline" weight="extrabold" accessibilityRole="header">
        {copy.grocery.pickTitle}
      </AppText>
      <AppText tone="muted">{copy.grocery.pickHint}</AppText>
      <View style={styles.grid} testID="cart-stores">
        {GROCERY_STORES.map((store, i) => {
          const on = store === current;
          return (
            <FadeIn key={store} delayMs={i * duration.quickStagger} style={styles.tileWrap}>
              <Pressable
                testID={`cart-store-${store}`}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                aria-checked={on}
                accessibilityLabel={copy.grocery.stores[store]}
                onPress={() => onPick(store)}
                style={({ pressed }) => [styles.tile, on && styles.tileOn, { opacity: pressed ? opacity.pressed : opacity.full }]}
              >
                <LinearGradient colors={STORE_GRADIENT[store]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.storeDisc}>
                  <Icon name={STORE_ICON[store]} tint={color.onPrimary} />
                </LinearGradient>
                <AppText weight="extrabold" align="center">
                  {copy.grocery.stores[store]}
                </AppText>
                {on ? <Icon name="checkmark-circle" tint={color.swap} small /> : null}
              </Pressable>
            </FadeIn>
          );
        })}
      </View>
      <View style={styles.noteRow}>
        <Icon name="lock-closed" tint={color.textMuted} small />
        <AppText variant="small" tone="muted" style={styles.flex}>
          {copy.grocery.pickNote}
        </AppText>
      </View>
    </Screen>
  );
}

function Running({ run, setRun, onDone, prices }: { run: Run; setRun: (run: Run | null) => void; onDone: (result: Result) => void; prices: PriceOverrides }) {
  const reduceMotion = useReduceMotion();
  const now = useNow(duration.cartTick);
  const [fly] = useState(() => new Animated.Value(0));
  const [comboPop] = useState(() => new Animated.Value(1));
  const busy = useRef(false);
  const card = run.cards[run.index];
  const next = run.cards[run.index + 1] ?? null;
  const total = run.cards.length;
  const storeName = copy.grocery.stores[run.store];

  useEffect(() => {
    if (run.combo < 2 || reduceMotion) return;
    comboPop.setValue(size.cartComboPop);
    const anim = Animated.spring(comboPop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [run.combo, comboPop, reduceMotion]);

  async function finish(after: Run) {
    const ms = Date.now() - after.startedAt;
    const { newBest, bestPace } = await finishCartRun({ store: after.store, ms, got: after.got, skipped: after.skipped });
    if (after.got > 0) {
      playHaptic('stepDone');
      playSound('quests');
    }
    onDone({ store: after.store, ms, got: after.got, skipped: after.skipped, total: after.cards.length, newBest, bestPace });
  }

  function advance(gotIt: boolean) {
    if (busy.current || !card) return;
    busy.current = true;
    if (gotIt) {
      void checkShopping(card.ids);
      playHaptic(run.combo + 1 >= 3 ? 'milestone' : 'log');
      playSound('quest');
    } else {
      playHaptic('tick');
    }
    const after: Run = {
      ...run,
      index: run.index + 1,
      got: run.got + (gotIt ? 1 : 0),
      skipped: run.skipped + (gotIt ? 0 : 1),
      combo: gotIt ? run.combo + 1 : 0,
      searched: false,
    };
    const land = () => {
      fly.setValue(0);
      busy.current = false;
      if (after.index >= total) void finish(after);
      else setRun(after);
    };
    if (reduceMotion) land();
    else Animated.timing(fly, { toValue: gotIt ? 1 : -1, duration: duration.cartFly, useNativeDriver: true }).start(land);
  }

  if (!card) return <Screen glow="swap">{null}</Screen>;

  const translateX = fly.interpolate({ inputRange: [-1, 0, 1], outputRange: [-size.cartFly, 0, size.cartFly] });
  const rotate = fly.interpolate({ inputRange: [-1, 0, 1], outputRange: [`-${size.cartTilt}deg`, '0deg', `${size.cartTilt}deg`] });
  const fade = fly.interpolate({ inputRange: [-1, 0, 1], outputRange: [opacity.none, opacity.full, opacity.none] });
  const name = named(card.query);
  const asWritten = card.texts.find((t) => t.trim().toLowerCase() !== card.query) ?? null;
  // Stage 49: a protein food shows what 20 g of protein costs, and a smart buy gets its stamp.
  const value = shelfFoodFor(card.query, prices);

  return (
    <Screen
      glow="swap"
      footer={
        <>
          <PrimaryButton
            testID="cart-find"
            label={copy.grocery.find(storeName)}
            leading={<Icon name="search" tint={color.onPrimary} />}
            onPress={() => {
              playHaptic('select');
              setRun({ ...run, searched: true });
              open(storeSearchUrl(run.store, card.query));
            }}
          />
          <View style={styles.actions}>
            <Pressable
              testID="cart-skip"
              accessibilityRole="button"
              accessibilityLabel={`${copy.grocery.skip}: ${name}`}
              onPress={() => advance(false)}
              style={({ pressed }) => [styles.skip, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              <Icon name="play-forward" tint={color.textMuted} />
              <AppText weight="bold" tone="muted">
                {copy.grocery.skip}
              </AppText>
            </Pressable>
            <Pressable
              testID="cart-got"
              accessibilityRole="button"
              accessibilityLabel={copy.grocery.gotLabel(name)}
              onPress={() => advance(true)}
              style={({ pressed }) => [styles.got, run.searched && styles.gotReady, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              <LinearGradient colors={gradient.swap} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
              <Icon name="cart" tint={color.onPrimary} />
              <AppText weight="extrabold" tone="onPrimary">
                {copy.grocery.got}
              </AppText>
            </Pressable>
          </View>
        </>
      }
    >
      <View style={styles.runTop}>
        <View style={styles.storePill}>
          <Icon name={STORE_ICON[run.store]} tint={color.swap} small />
          <AppText variant="small" weight="extrabold" tone="swap">
            {storeName}
          </AppText>
        </View>
        <View style={styles.flex} />
        <View style={styles.timer} accessible accessibilityLabel={copy.grocery.timer(formatRunTime(now - run.startedAt))}>
          <Icon name="stopwatch" tint={color.gold} small />
          <AppText weight="extrabold" tone="gold" testID="cart-timer">
            {formatRunTime(Math.max(now - run.startedAt, 0))}
          </AppText>
        </View>
      </View>

      <View style={styles.progress}>
        <View style={styles.progressRow}>
          <AppText weight="extrabold" tone="swap" testID="cart-progress" style={styles.flex}>
            {copy.grocery.progress(run.got, total)}
          </AppText>
          {run.combo >= 2 ? (
            <Animated.View style={[styles.combo, { transform: [{ scale: comboPop }] }]} testID="cart-combo">
              <Icon name="flash" tint={color.onPrimary} small />
              <AppText variant="small" weight="extrabold" tone="onPrimary">
                {copy.grocery.combo(run.combo)}
              </AppText>
            </Animated.View>
          ) : null}
        </View>
        <View style={styles.bar}>
          <LinearGradient
            colors={gradient.swap}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.barFill, { width: `${Math.round((run.index / total) * 100)}%` }]}
          />
        </View>
      </View>

      <View style={styles.stack}>
        {next ? (
          <View style={[styles.card, styles.peek]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <LinearGradient colors={gradient.card} style={StyleSheet.absoluteFill} />
          </View>
        ) : null}
        <Animated.View style={[styles.card, { opacity: fade, transform: [{ translateX }, { rotate }] }]} testID="cart-card">
          <LinearGradient colors={gradient.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={styles.watermark} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Icon name={AISLE_ICON[card.aisle]} tint={color.swap} big />
          </View>
          <View style={styles.cardTop}>
            <LinearGradient colors={gradient.swap} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.aisleDisc}>
              <Icon name={AISLE_ICON[card.aisle]} tint={color.onPrimary} />
            </LinearGradient>
            <AppText variant="small" weight="bold" tone="muted" style={styles.flex}>
              {copy.shopping.aisles[card.aisle]}
            </AppText>
            <AppText variant="small" weight="extrabold" tone="swap" testID="cart-card-of">
              {copy.grocery.cardOf(run.index + 1, total)}
            </AppText>
          </View>
          {value?.tier === 'great' ? <SmartBuyStamp testID="cart-smart-buy" /> : null}
          <AppText variant="headline" weight="extrabold" testID="cart-card-name">
            {name}
          </AppText>
          {value ? <ValueChip per20g={value.per20g} tier={value.tier} testID="cart-card-value" /> : null}
          {asWritten ? (
            <AppText tone="muted" numberOfLines={2}>
              {asWritten}
            </AppText>
          ) : null}
          {card.dishes.length > 0 ? (
            <View style={styles.dishRow}>
              <Icon name="restaurant" tint={color.protein} small />
              <AppText variant="small" weight="bold" tone="protein" numberOfLines={1} style={styles.flex}>
                {card.dishes.length === 1 ? copy.shopping.forDish(card.dishes[0]) : copy.grocery.forDishes(card.dishes.length)}
              </AppText>
            </View>
          ) : null}
        </Animated.View>
      </View>
    </Screen>
  );
}

function Done({ result }: { result: Result }) {
  const storeName = copy.grocery.stores[result.store];
  const pace = cartRunPace(result.ms, result.got);
  const all = result.got === result.total;
  const none = result.got === 0;
  return (
    <Screen
      glow="swap"
      footer={
        none ? (
          <PrimaryButton testID="cart-back-list" label={copy.grocery.backToList} onPress={goBack} />
        ) : (
          <>
            <PrimaryButton
              testID="cart-checkout"
              label={copy.grocery.checkout(storeName)}
              leading={<Icon name="bag-check" tint={color.onPrimary} />}
              onPress={() => {
                playHaptic('select');
                open(storeCheckoutUrl(result.store));
              }}
            />
            <TextLink label={copy.grocery.backToList} onPress={goBack} />
          </>
        )
      }
    >
      <View style={styles.done} testID="cart-done">
        {none ? null : <Confetti />}
        <LinearGradient colors={none ? gradient.card : gradient.flame} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.trophy}>
          <Icon name={none ? 'basket' : 'trophy'} tint={none ? color.textMuted : color.onPrimary} big />
        </LinearGradient>
        <AppText variant="headline" weight="extrabold" tone={none ? 'default' : 'gold'} align="center" accessibilityRole="header" testID="cart-done-title">
          {none ? copy.grocery.doneNone : all ? copy.grocery.doneTitle : copy.grocery.doneSome(result.got)}
        </AppText>
        <AppText tone="muted" align="center">
          {none ? copy.grocery.doneNoneDetail : copy.grocery.doneDetail(storeName)}
        </AppText>
      </View>

      {none ? null : (
        <View style={styles.stats}>
          <Card style={styles.stat} testID="cart-done-time">
            <Icon name="stopwatch" tint={color.gold} />
            <AppText variant="title" weight="extrabold">
              {formatRunTime(result.ms)}
            </AppText>
            <AppText variant="small" tone="muted">
              {copy.grocery.kicker}
            </AppText>
          </Card>
          <Card style={styles.stat} accent={result.newBest ? color.gold : undefined} testID="cart-done-pace">
            <Icon name="flash" tint={color.swap} />
            <AppText variant="title" weight="extrabold">
              {pace === null ? '' : copy.grocery.donePace(pace)}
            </AppText>
            <AppText variant="small" weight={result.newBest ? 'extrabold' : 'regular'} tone={result.newBest ? 'gold' : 'muted'} testID="cart-done-best">
              {result.newBest ? copy.grocery.newBest : result.bestPace !== null ? copy.grocery.best(result.bestPace) : copy.grocery.doneTime(formatRunTime(result.ms))}
            </AppText>
          </Card>
        </View>
      )}

      {result.skipped > 0 && !none ? (
        <View style={styles.noteRow} testID="cart-done-still">
          <Icon name="list" tint={color.textMuted} small />
          <AppText variant="small" tone="muted" style={styles.flex}>
            {copy.grocery.stillOnList(result.skipped)}
          </AppText>
        </View>
      ) : null}
    </Screen>
  );
}

/** The shopping list's way in: what a run would be, and the best pace to beat. */
export function CartRunEntry({ items }: { items: readonly ShoppingItem[] }) {
  const grocery = useGrocery();
  // Counted as cards, the way the run counts them (two egg lines are one thing).
  const toGet = cartRunItems(items).length;
  if (toGet === 0) return null;
  const storeName = grocery.store ? copy.grocery.stores[grocery.store] : null;
  return (
    <Pressable
      testID="shopping-deliver"
      accessibilityRole="button"
      accessibilityLabel={`${copy.grocery.entryTitle}. ${copy.grocery.entryDetail(toGet, storeName)}`}
      onPress={() => {
        playHaptic('select');
        router.push('/cart-run');
      }}
      style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
    >
      <LinearGradient colors={grocery.store ? STORE_GRADIENT[grocery.store] : gradient.swap} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.entry}>
        <View style={styles.heroDisc}>
          <Icon name="rocket" tint={color.onPrimary} />
        </View>
        <View style={styles.flex}>
          <AppText weight="extrabold" tone="onPrimary">
            {copy.grocery.entryTitle}
          </AppText>
          <AppText variant="small" weight="bold" tone="onPrimary">
            {copy.grocery.entryDetail(toGet, storeName)}
          </AppText>
          {grocery.bestPace !== null ? (
            <AppText variant="caption" weight="extrabold" tone="onPrimary" testID="shopping-deliver-best">
              {copy.grocery.entryBest(grocery.bestPace)}
            </AppText>
          ) : null}
        </View>
        <Icon name="chevron-forward" tint={color.onPrimary} />
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroDisc: {
    width: size.cartStoreDisc,
    height: size.cartStoreDisc,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.onPrimarySoft,
  },
  storeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    backgroundColor: color.onPrimarySoft,
  },
  bestRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  smartRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chipSmart: { borderColor: color.valueGreat, backgroundColor: color.valueGreatSoft },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tileWrap: { flexBasis: '47%', flexGrow: 1 },
  tile: {
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  tileOn: { borderColor: color.swap, backgroundColor: color.swapSoft },
  storeDisc: { width: size.cartStoreDisc, height: size.cartStoreDisc, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  runTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  storePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.swapSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.goldSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  progress: { gap: spacing.xs },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  combo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.gold,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  bar: { alignSelf: 'stretch', height: size.chefBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill },
  stack: { paddingBottom: size.cartPeek },
  card: {
    minHeight: size.cartCard,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.swap,
    padding: spacing.lg,
    gap: spacing.sm,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  peek: {
    position: 'absolute',
    top: size.cartPeek,
    left: 0,
    right: 0,
    bottom: 0,
    borderColor: color.border,
    transform: [{ scale: size.cartPeekScale }],
  },
  watermark: {
    position: 'absolute',
    right: size.cartWatermarkInset,
    bottom: size.cartWatermarkInset,
    opacity: opacity.track,
    transform: [{ scale: size.cartWatermark }],
  },
  changePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  aisleDisc: { width: size.cartStoreDisc, height: size.cartStoreDisc, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dishRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  skip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, minHeight: size.touchMin, paddingHorizontal: spacing.md },
  got: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    overflow: 'hidden',
    paddingVertical: spacing.sm,
  },
  gotReady: { borderWidth: size.borderWidth, borderColor: color.gold },
  done: {
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.goldSoft,
    padding: spacing.lg,
  },
  trophy: { width: size.seasonEmblem, height: size.seasonEmblem, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, alignItems: 'flex-start', gap: spacing.xs },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.xl, padding: spacing.md },
});
