// The shopping list (Stage 18). What to get, aisle by aisle (fruit and veg
// first, the pantry last), each with the dish it's for. Tap to drop it in the
// cart: a pop, a tick, and the bar fills; the last one is "All shopped!" with
// confetti. Type anything else in at the top. "Clear the cart" takes away what's
// checked off; the list can be shared as text (to a partner, or a notes app).
// Stage 31: "Get it delivered" opens Cart Run with what's still to get.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, Share, StyleSheet, TextInput, View } from 'react-native';

import { type ShoppingItem, shoppingByAisle, shoppingText } from '@core/shopping.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { CartRunEntry } from '@/screens/grocery/CartRunScreen.tsx';
import { addToShoppingList, clearShoppingCart, removeShopping, shoppingStore, toggleShopping, useShoppingList } from '@/cook/shoppingList.ts';
import { ShelfLink } from '@/screens/value/ShelfLink.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { color, fontSize, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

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

export function ShoppingScreen() {
  const items = useShoppingList();
  const [draft, setDraft] = useState('');
  const inCart = items.filter((i) => i.checked).length;
  const toGet = items.length - inCart;
  const allShopped = items.length > 0 && toGet === 0;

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
      glow="protein"
      footer={
        <>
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
          ) : (
            <PrimaryButton
              testID="shopping-cookbook"
              label={copy.shopping.fromCookbook}
              onPress={() => router.push('/cookbook')}
              leading={<Icon name="book" tint={color.onPrimary} />}
            />
          )}
          <TextLink label={copy.shopping.back} onPress={goBack} />
        </>
      }
    >
      <View style={styles.titleRow}>
        <AppText variant="headline" weight="extrabold" accessibilityRole="header" style={styles.flex}>
          {copy.shopping.title}
        </AppText>
        {canShare && toGet > 0 ? (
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
        ) : null}
      </View>
      <AppText tone="muted">{copy.shopping.subtitle}</AppText>

      <CartRunEntry items={items} />

      {items.length > 0 ? (
        <View style={styles.progress}>
          <AppText weight="extrabold" tone={allShopped ? 'gold' : 'protein'} testID="shopping-status">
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
          <AppText variant="title" weight="extrabold" tone="gold" align="center">
            {copy.shopping.allShopped}
          </AppText>
          <AppText tone="muted" align="center">
            {copy.shopping.allShoppedDetail}
          </AppText>
        </View>
      ) : null}

      <View style={styles.addRow}>
        <TextInput
          testID="shopping-input"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={() => void addTyped()}
          placeholder={copy.shopping.addPlaceholder}
          placeholderTextColor={color.textMuted}
          selectionColor={color.accent}
          cursorColor={color.accent}
          maxLength={120}
          returnKeyType="done"
          accessibilityLabel={copy.shopping.addLabel}
          style={styles.input}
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

      {items.length === 0 ? (
        <AppText tone="muted" testID="shopping-empty">
          {copy.shopping.empty}
        </AppText>
      ) : null}

      {shoppingByAisle(items).map(({ aisle, items: inAisle }) => (
        <View key={aisle} style={styles.section} testID={`shopping-aisle-${aisle}`}>
          <SectionLabel>{copy.shopping.aisles[aisle]}</SectionLabel>
          {inAisle.map((item) => (
            <Row key={item.id} item={item} />
          ))}
        </View>
      ))}

      {inCart > 0 ? (
        <View style={styles.section} testID="shopping-cart">
          <SectionLabel>{copy.shopping.inCart}</SectionLabel>
          {items
            .filter((i) => i.checked)
            .map((item) => (
              <Row key={item.id} item={item} />
            ))}
        </View>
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
            <AppText variant="caption" tone="muted" numberOfLines={1}>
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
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
  input: {
    flex: 1,
    minHeight: size.touchMin,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.body,
    paddingHorizontal: spacing.md,
  },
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
  section: { gap: spacing.xs },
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
});
