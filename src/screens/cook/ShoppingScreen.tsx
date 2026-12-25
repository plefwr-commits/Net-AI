// The shopping list (Stage 18). What to get, aisle by aisle (fruit and veg
// first, the pantry last), each with the dish it's for. Tap to tick it off
// (ShoppingRow.tsx): once the ticking pauses, what's ticked slides off to the cart
// (useLeaving.ts), and the cart above the button rolls along its bar (CartBar.tsx).
// The last one fills a basket (AllShopped.tsx). Type anything else in at the top.
// "Clear the cart" takes away what's checked off; the list can be shared as text (to
// a partner, or a notes app). Stage 31: "Get it delivered" opens Cart Run with what's
// still to get. The button under it adds tonight's dinner when there's one planned,
// and never sends anyone to an empty cookbook.

import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Share, View } from 'react-native';

import { type ShoppingItem, shoppingByAisle, shoppingText } from '@core/shopping.ts';
import { dishOn } from '@core/weekPlan.ts';

import { track } from '@/analytics/index.ts';
import { PrimaryButton } from '@/components/Buttons.tsx';
import { EmptyState } from '@/components/EmptyState.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PopIn } from '@/components/PopIn.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { SlideAway } from '@/components/SlideAway.tsx';
import { TextField } from '@/components/TextField.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { TickBurst } from '@/components/TickBurst.tsx';
import { CartRunEntry } from '@/screens/grocery/CartRunScreen.tsx';
import { useCookbook } from '@/cook/cookbook.ts';
import { addToShoppingList, clearShoppingCart, shoppingStore, toggleShopping, useShoppingList } from '@/cook/shoppingList.ts';
import { usePlan } from '@/cook/weekPlan.ts';
import { listTonight, toBuy, useDinner } from '@/dinner/dinner.ts';
import { ShelfLink } from '@/screens/value/ShelfLink.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { appNow } from '@/lib/time.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AllShopped } from './AllShopped.tsx';
import { CartBar } from './CartBar.tsx';
import { ShoppingRow } from './ShoppingRow.tsx';
import { useLeaving } from './useLeaving.ts';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** Sharing as text: phones always; the web only where the browser can share. */
const canShare = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && typeof navigator.share === 'function');

async function tick(item: ShoppingItem) {
  await toggleShopping(item.id);
  const items = shoppingStore.get().items;
  if (!item.checked && items.length > 0 && items.every((i) => i.checked)) {
    playHaptic('stepDone');
    playSound('quests');
    track('shopping_done', { items: items.length });
  } else {
    const aisleDone = !item.checked && items.every((i) => i.checked || i.aisle !== item.aisle);
    playHaptic(aisleDone ? 'log' : 'tick');
  }
}

/** Beside an aisle's name, once everything in it is ticked. */
function AisleDone() {
  return (
    <View>
      <TickBurst />
      <PopIn>
        <Icon name="checkmark-circle" tint={color.gold} />
      </PopIn>
    </View>
  );
}

const BASKET = ['carrot', 'egg', 'fish'] as const;

export function ShoppingScreen() {
  const items = useShoppingList();
  const [draft, setDraft] = useState('');
  // Rows pop in once the list is being used, not as the page opens.
  const [used, setUsed] = useState(false);
  const { leaving, hold, keep } = useLeaving();
  const inCart = items.filter((i) => i.checked).length;
  const toGet = items.length - inCart;
  // Ticked, but still in its aisle for a moment (never with Reduce Motion).
  const onItsWay = new Map([...leaving].filter(([id]) => items.some((i) => i.id === id && i.checked)));
  const allShopped = items.length > 0 && toGet === 0 && onItsWay.size === 0;
  const inPlace = items.map((i) => (onItsWay.has(i.id) ? { ...i, checked: false } : i));
  const carted = items.filter((i) => i.checked && !onItsWay.has(i.id));

  // Tonight's dinner, until what it takes is on the list.
  const today = appNow().date;
  const plan = usePlan(today);
  const { record } = useDinner();
  const cookbook = useCookbook();
  const tonight = dishOn(plan, today, 'dinner');
  const dinner = tonight && !tonight.cooked && !items.some((i) => i.dish === tonight.recipe.name) ? tonight : null;
  const needs = dinner ? (toBuy(dinner, record) ?? dinner.recipe.ingredients).length : 0;

  async function addTyped() {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    setUsed(true);
    playHaptic('tick');
    await addToShoppingList([text], null, 'typed');
  }

  function tap(item: ShoppingItem) {
    const { checked } = items.find((i) => i.id === item.id) ?? item;
    setUsed(true);
    if (checked) keep(item.id);
    else hold(item.id, toGet === 1);
    void tick({ ...item, checked });
  }

  function share() {
    void Share.share({ message: shoppingText(items, copy.shopping.aisles, copy.shopping.title) }).catch(() => {});
  }

  return (
    <Screen
      back={goBack}
      footer={
        <>
          {items.length > 0 ? <CartBar inCart={inCart} toGet={toGet} /> : null}
          {inCart > 0 ? (
            <PrimaryButton
              testID="shopping-clear"
              label={copy.shopping.clearCart(inCart)}
              onPress={() => {
                playHaptic('stepDone');
                void clearShoppingCart();
              }}
              leading={<Icon name="cart" tint={color.onPrimary} />}
            />
          ) : dinner && needs > 0 ? (
            <PrimaryButton
              testID="shopping-dinner"
              label={copy.shopping.addDinner}
              onPress={() => {
                playHaptic('stepDone');
                void listTonight(dinner);
              }}
              leading={<Icon name="restaurant" tint={color.onPrimary} />}
            />
          ) : cookbook.length === 0 ? (
            <PrimaryButton testID="shopping-find" label={copy.cookbook.findSomething} onPress={() => router.push('/ideas')} leading={<Icon name="albums" tint={color.onPrimary} />} />
          ) : (
            <PrimaryButton
              testID="shopping-cookbook"
              label={copy.shopping.fromCookbook}
              onPress={() => router.push('/cookbook')}
              leading={<Icon name="book" tint={color.onPrimary} />}
            />
          )}
        </>
      }
    >
      <ScreenHeader
        title={copy.shopping.title}
        line={copy.shopping.subtitle}
        side={
          canShare && toGet > 0 ? (
            <Pressable
              testID="shopping-share"
              accessibilityRole="button"
              accessibilityLabel={copy.shopping.share}
              hitSlop={size.hitSlop}
              onPress={share}
              style={({ pressed }) => [styles.iconButton, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              <Icon name="share-outline" tint={color.protein} />
            </Pressable>
          ) : undefined
        }
      />

      {/* It counts what's still in its aisle, so it steps away with the last of them and not under a tap. */}
      <CartRunEntry items={inPlace} />

      {allShopped ? <AllShopped items={items} party={used} /> : null}

      <View style={styles.addRow}>
        <TextField
          round
          testID="shopping-input"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={() => void addTyped()}
          placeholder={copy.shopping.addPlaceholder}
          maxLength={120}
          returnKeyType="done"
          accessibilityLabel={copy.shopping.addLabel}
        />
        <Pressable
          testID="shopping-add"
          accessibilityRole="button"
          accessibilityLabel={copy.shopping.add}
          accessibilityState={{ disabled: !draft.trim() }}
          aria-disabled={!draft.trim()}
          disabled={!draft.trim()}
          onPress={() => void addTyped()}
          style={({ pressed }) => [styles.addButton, { opacity: !draft.trim() ? opacity.muted : pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name="add" tint={color.protein} />
        </Pressable>
      </View>

      {items.length === 0 ? <EmptyState art={BASKET} testID="shopping-empty" line={dinner && needs > 0 ? copy.shopping.emptyDinner(dinner.recipe.name, needs) : copy.shopping.empty} /> : null}

      {shoppingByAisle(inPlace).map(({ aisle, items: inAisle }) => {
        const states = inAisle.map((item) => onItsWay.get(item.id));
        const done = states.every((l) => l !== undefined);
        // Everything in it is going, so the aisle goes as one.
        const goes = states.every((l) => l?.going);
        return (
          <SlideAway key={aisle} away={goes} gap={spacing.xl} delayMs={states[0]?.delayMs}>
            <Section title={copy.shopping.aisles[aisle]} mark={done ? <AisleDone /> : null} testID={`shopping-aisle-${aisle}`}>
              {inAisle.map((item, i) => (
                <SlideAway key={item.id} away={!goes && states[i]?.going === true} gap={spacing.md} delayMs={states[i]?.delayMs}>
                  <ShoppingRow item={item} fresh={states[i] !== undefined} arriving={used} onTick={tap} />
                </SlideAway>
              ))}
            </Section>
          </SlideAway>
        );
      })}

      {carted.length > 0 ? (
        <Section title={copy.shopping.inCart} testID="shopping-cart">
          {carted.map((item) => (
            <ShoppingRow key={item.id} item={item} fresh={false} arriving={used} onTick={tap} />
          ))}
        </Section>
      ) : null}

      <ShelfLink testID="shopping-value-shelf" />
    </Screen>
  );
}

const styles = sheet(() => ({
  iconButton: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.proteinSoft,
  },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  addButton: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.borderWidth,
    borderColor: color.protein,
    backgroundColor: color.proteinSoft,
  },
}));
