// The shopping list (Stage 18). What to get, aisle by aisle (fruit and veg
// first, the pantry last), each with the dish it's for. Tap to drop it in the
// cart: a pop, a tick, and the bar fills; the last one is "All shopped!" with
// confetti. Type anything else in at the top. "Clear the cart" takes away what's
// checked off; the list can be shared as text (to a partner, or a notes app).
// Stage 31: "Get it delivered" opens Cart Run with what's still to get. The
// button under it adds tonight's dinner when there's one planned, and never
// sends anyone to an empty cookbook.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, Share, View } from 'react-native';

import { type ShoppingItem, shoppingByAisle, shoppingText } from '@core/shopping.ts';
import { dishOn } from '@core/weekPlan.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { EmptyState } from '@/components/EmptyState.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { TextField } from '@/components/TextField.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { CartRunEntry } from '@/screens/grocery/CartRunScreen.tsx';
import { useCookbook } from '@/cook/cookbook.ts';
import { addToShoppingList, clearShoppingCart, removeShopping, shoppingStore, toggleShopping, useShoppingList } from '@/cook/shoppingList.ts';
import { usePlan } from '@/cook/weekPlan.ts';
import { listTonight, toBuy, useDinner } from '@/dinner/dinner.ts';
import { ShelfLink } from '@/screens/value/ShelfLink.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { appNow } from '@/lib/time.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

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
    playHaptic('tick');
  }
}

const BASKET = ['carrot', 'egg', 'fish'] as const;

export function ShoppingScreen() {
  const items = useShoppingList();
  const [draft, setDraft] = useState('');
  const inCart = items.filter((i) => i.checked).length;
  const toGet = items.length - inCart;
  const allShopped = items.length > 0 && toGet === 0;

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
    playHaptic('tick');
    await addToShoppingList([text], null, 'typed');
  }

  function share() {
    void Share.share({ message: shoppingText(items, copy.shopping.aisles, copy.shopping.title) }).catch(() => {});
  }

  return (
    <Screen
      back={goBack}
      footer={
        inCart > 0 ? (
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
        )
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

      <CartRunEntry items={items} />

      {items.length > 0 ? (
        <View style={styles.progress}>
          <AppText weight="semibold" tone={allShopped ? 'gold' : 'protein'} testID="shopping-status">
            {copy.shopping.status(toGet, inCart)}
          </AppText>
          <View style={styles.bar}>
            <LinearGradient
              colors={allShopped ? gradient.flame : gradient.protein}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.barFill, { width: `${Math.round((inCart / items.length) * 100)}%` }]}
            />
          </View>
        </View>
      ) : null}

      {allShopped ? (
        <View style={styles.done} testID="shopping-all-done">
          <Confetti />
          <Icon name="cart" tint={color.gold} big />
          <AppText variant="title" weight="bold" tone="gold" align="center">
            {copy.shopping.allShopped}
          </AppText>
          <AppText tone="secondary" align="center">
            {copy.shopping.allShoppedDetail}
          </AppText>
        </View>
      ) : null}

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

      {shoppingByAisle(items).map(({ aisle, items: inAisle }) => (
        <Section key={aisle} title={copy.shopping.aisles[aisle]} testID={`shopping-aisle-${aisle}`}>
          {inAisle.map((item) => (
            <Row key={item.id} item={item} />
          ))}
        </Section>
      ))}

      {inCart > 0 ? (
        <Section title={copy.shopping.inCart} testID="shopping-cart">
          {items
            .filter((i) => i.checked)
            .map((item) => (
              <Row key={item.id} item={item} />
            ))}
        </Section>
      ) : null}

      <ShelfLink testID="shopping-value-shelf" />
    </Screen>
  );
}

function Row({ item }: { item: ShoppingItem }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!item.checked || reduceMotion) return;
    pop.setValue(0.6);
    const anim = Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [item.checked, pop, reduceMotion]);
  return (
    <View style={[styles.row, item.checked && styles.rowOn]}>
      <Pressable
        testID={`shopping-item-${item.id}`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.checked }}
        aria-checked={item.checked}
        accessibilityLabel={item.dish ? `${item.text}, ${copy.shopping.forDish(item.dish)}` : item.text}
        onPress={() => void tick(item)}
        style={({ pressed }) => [styles.rowMain, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          {item.checked ? (
            <LinearGradient colors={gradient.protein} style={styles.check}>
              <Icon name="checkmark" tint={color.onPrimary} small />
            </LinearGradient>
          ) : (
            <View style={[styles.check, styles.checkOpen]} />
          )}
        </Animated.View>
        <View style={styles.flex}>
          <AppText style={item.checked ? styles.struck : undefined} tone={item.checked ? 'muted' : 'default'}>
            {item.text}
          </AppText>
          {item.dish ? (
            <AppText variant="caption" tone="secondary" numberOfLines={1}>
              {copy.shopping.forDish(item.dish)}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        testID={`shopping-remove-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={copy.shopping.remove(item.text)}
        hitSlop={size.hitSlop}
        onPress={() => {
          playHaptic('tick');
          void removeShopping(item.id);
        }}
        style={({ pressed }) => [styles.remove, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name="close" tint={color.textMuted} small />
      </Pressable>
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  iconButton: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.proteinSoft,
  },
  progress: { gap: spacing.xs },
  bar: { alignSelf: 'stretch', height: size.chefBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill },
  done: {
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.goldSoft,
    padding: spacing.lg,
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
  },
  rowOn: { borderColor: color.protein, backgroundColor: color.proteinSoft },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touchMin, paddingVertical: spacing.sm },
  check: { width: size.chefCheck, height: size.chefCheck, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  checkOpen: { borderWidth: size.borderWidth, borderColor: color.protein },
  struck: { textDecorationLine: 'line-through' },
  remove: { width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center' },
}));
