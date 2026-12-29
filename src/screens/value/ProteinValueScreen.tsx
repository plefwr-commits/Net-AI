// Stage 49, route /protein-value: the cheap protein shelf. Every protein food
// that suits how they eat, ranked by what 20 g of protein costs, with medals
// for the top three and a bar for the protein a dollar buys. The hero shows
// the best buy and what $5 of it gets you. Tap a food for a tip, to set what
// you pay (it changes every price in the app) and to add it to the list; the
// one amber button adds the top three at once, with confetti.
// Prices are typical US store prices, worked out on the phone. Nothing is sent.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { PACK_PRICE_MAX, packOf, proteinForDollars, proteinShelf, SHELF_GROUPS, type ShelfGroup, type ShelfItem, type ShelfKey, shelfFoodFor } from '@core/proteinValue.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PlateView } from '@/components/Material.tsx';
import { NumberField } from '@/components/NumberField.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { SmartBuyStamp } from '@/components/ValueChip.tsx';
import { Screen } from '@/components/Screen.tsx';
import { loadCoachMemory, memoryPicks, useCoachMemory } from '@/coach/coachMemory.ts';
import { coachPrefs } from '@/coach/nextStop.ts';
import { addToShoppingList, useShoppingList } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { useFeelGood } from '@/feelGood/feelGood.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useHerMeals } from '@/meal/herMeals.ts';
import { useProfile } from '@/profile/profile.ts';
import { setPackPrice, usePrices } from '@/value/prices.ts';
import { colorMap, perLook } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const v = copy.value;

/** "dried lentils" -> "Dried lentils". */
export const titled = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);
const foodName = (key: ShelfKey) => v.foods[key] ?? key;
/** What goes on the shopping list. */
const listText = (key: ShelfKey) => titled(foodName(key));

const TOP = 3;
const MEDAL = perLook(() => [color.medalFirst, color.medalSecond, color.medalThird] as const);
const TIER_TONE = { great: 'gold', good: 'energy', fair: 'default' } as const;
const TIER_FILL = colorMap(() => ({ great: gradient.smartBuy, good: gradient.energy, fair: gradient.card } as const));

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/ideas');
}

/** "3.29" or "3,29" -> 3.29; null for anything that isn't a price. */
function parsePrice(text: string): number | null {
  const n = Number(text.replace(',', '.').trim());
  return Number.isFinite(n) && n > 0 && n <= PACK_PRICE_MAX ? Math.round(n * 100) / 100 : null;
}

/** The protein a dollar buys, as a bar that fills in (at once with Reduce Motion). */
function ValueBar({ fraction, tier, delayMs, testID }: { fraction: number; tier: ShelfItem['tier']; delayMs: number; testID: string }) {
  const reduceMotion = useReduceMotion();
  const target = Math.max(Math.min(fraction, 1), 0.04);
  const [fill] = useState(() => new Animated.Value(reduceMotion ? target : 0));
  useEffect(() => {
    if (reduceMotion) {
      fill.setValue(target);
      return;
    }
    const anim = Animated.timing(fill, { toValue: target, duration: duration.valueBarFill, delay: delayMs, useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [fill, target, delayMs, reduceMotion]);
  const width = fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={styles.barTrack} testID={testID}>
      <Animated.View style={[styles.barFill, { width }]}>
        <LinearGradient colors={TIER_FILL[tier]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

/** Gold, pearl and bronze medals for the top three; a plain number after. */
function Medal({ rank }: { rank: number }) {
  const medal = rank <= MEDAL().length ? MEDAL()[rank - 1] : null;
  return (
    <View style={[styles.medal, medal ? { backgroundColor: medal } : styles.medalPlain]}>
      <AppText variant="small" weight="semibold" tone={medal ? 'onPrimary' : 'secondary'}>
        {v.rank(rank)}
      </AppText>
    </View>
  );
}

function Details({ item, listed }: { item: ShelfItem; listed: boolean }) {
  const [draft, setDraft] = useState(() => item.packUsd.toFixed(2));
  const [saved, setSaved] = useState(false);
  const typical = packOf(item.key).usd;
  const pack = v.packs[item.key] ?? '';
  const price = parsePrice(draft);

  async function save() {
    if (price === null) return;
    playHaptic('select');
    await setPackPrice(item.key, price === typical ? null : price);
    setSaved(true);
  }

  return (
    <View style={styles.details} testID={`value-details-${item.key}`}>
      <View style={styles.tipRow}>
        <Icon name="bulb" tint={color.valueGreat} small />
        <AppText variant="small" style={styles.flex}>
          {v.tips[item.key]}
        </AppText>
      </View>
      <AppText variant="small" weight="semibold" tone="gold">
        {v.fiveBuys(proteinForDollars(item, 5))}
      </AppText>
      <AppText variant="small" weight="semibold" tone="secondary">
        {v.priceLabel(pack)}
      </AppText>
      <View style={styles.priceRow}>
        <AppText variant="bodyLarge" weight="semibold">
          $
        </AppText>
        <NumberField
          testID={`value-price-${item.key}`}
          value={draft}
          onChangeText={(t) => {
            setDraft(t);
            setSaved(false);
          }}
          placeholder={typical.toFixed(2)}
          accessibilityLabel={v.priceField(foodName(item.key))}
          maxLength={5}
          decimal
          width="narrow"
        />
        <TextLink inline testID={`value-save-${item.key}`} label={v.savePrice} disabled={price === null || price === item.packUsd} onPress={() => void save()} />
      </View>
      {saved ? (
        <AppText variant="small" weight="semibold" tone="energy" testID={`value-saved-${item.key}`}>
          {v.priceSaved}
        </AppText>
      ) : null}
      {item.mine ? (
        <TextLink
          inline
          testID={`value-typical-${item.key}`}
          label={v.typicalPrice(typical)}
          onPress={() => {
            playHaptic('tick');
            setDraft(typical.toFixed(2));
            setSaved(false);
            void setPackPrice(item.key, null);
          }}
        />
      ) : null}
      <SecondaryButton
        testID={`value-add-${item.key}`}
        label={listed ? v.onList : v.addToList}
        disabled={listed}
        leading={<Icon name={listed ? 'checkmark-circle' : 'cart'} tint={listed ? color.textMuted : color.accent} />}
        onPress={() => {
          playHaptic('log');
          playSound('quest');
          void addToShoppingList([listText(item.key)], null, 'value');
        }}
      />
    </View>
  );
}

export function ProteinValueScreen() {
  const profile = useProfile();
  const memory = useCoachMemory();
  const prices = usePrices();
  const { topics } = useFeelGood();
  const { notNow } = useHerMeals();
  const list = useShoppingList();
  const [group, setGroup] = useState<ShelfGroup | 'all'>('all');
  const [open, setOpen] = useState<ShelfKey | null>(null);
  const [added, setAdded] = useState<number | null>(null);

  useEffect(() => {
    void loadCoachMemory();
  }, []);

  if (!profile) return <Redirect href="/" />;

  const shelf = proteinShelf(coachPrefs(profile, [], memoryPicks(memory), topics, notNow), prices);
  const groups = SHELF_GROUPS.filter((g) => shelf.some((i) => i.group === g));
  const shown = group === 'all' ? shelf : shelf.filter((i) => i.group === group);
  const best = shelf[0] ?? null;
  const priciest = shelf.length > 1 ? shelf[shelf.length - 1] : null;
  const times = best && priciest ? Math.floor(best.gramsPerDollar / Math.max(priciest.gramsPerDollar, 1)) : 0;
  const maxGrams = best?.gramsPerDollar ?? 1;
  const listed = new Set(list.filter((i) => !i.checked).map((i) => shelfFoodFor(i.text)?.key ?? null));
  const top = shelf.slice(0, TOP);
  const missing = top.filter((i) => !listed.has(i.key));

  async function addTop() {
    const count = await addToShoppingList(
      missing.map((i) => listText(i.key)),
      null,
      'value',
    );
    playHaptic('milestone');
    playSound('quests');
    setAdded(Math.max(count, missing.length));
  }

  return (
    <Screen
      back={goBack}
      pageName={v.title}
      footer={
        shelf.length === 0 ? undefined : missing.length > 0 ? (
          <PrimaryButton testID="value-add-top" label={v.addTop(top.length)} onPress={() => void addTop()} leading={<Icon name="cart" tint={color.onPrimary} />} />
        ) : (
          <PrimaryButton testID="value-open-list" label={v.openList} onPress={() => router.push('/shopping')} leading={<Icon name="list" tint={color.onPrimary} />} />
        )
      }
    >
      <FadeIn>
        <PlateView colors={gradient.value} style={styles.hero} testID="value-hero">
          <AppText variant="small" weight="semibold" tone="onPrimary">
            {v.kicker}
          </AppText>
          <AppText variant="headline" weight="bold" tone="onPrimary" accessibilityRole="header">
            {v.title}
          </AppText>
          {best ? (
            <View style={styles.bestRow} testID="value-best">
              <View style={styles.heroDisc}>
                <Icon name="trophy" tint={color.onPrimary} big />
              </View>
              <View style={styles.flex}>
                <AppText variant="caption" weight="semibold" tone="onPrimary">
                  {v.bestBuy}
                </AppText>
                <AppText variant="title" weight="bold" tone="onPrimary" testID="value-best-name">
                  {titled(foodName(best.key))}
                </AppText>
                <AppText weight="semibold" tone="onPrimary" testID="value-best-price">
                  {`${v.usd(best.per20g)} ${v.per20g}`}
                </AppText>
              </View>
            </View>
          ) : (
            <AppText tone="onPrimary">{v.subtitle}</AppText>
          )}
          {best ? (
            <View style={styles.heroStats}>
              <View style={styles.heroPill} accessible accessibilityLabel={v.fiveBuysLabel(proteinForDollars(best, 5))}>
                <Icon name="cash" tint={color.onPrimary} small />
                <RollingNumber
                  value={proteinForDollars(best, 5)}
                  from={0}
                  format={(n) => v.fiveBuys(Math.round(n))}
                  variant="small"
                  weight="semibold"
                  tone="onPrimary"
                  testID="value-five"
                />
              </View>
              {times >= 2 && priciest ? (
                <View style={styles.heroPill}>
                  <Icon name="trending-up" tint={color.onPrimary} small />
                  <AppText variant="small" weight="semibold" tone="onPrimary" style={styles.shrink} testID="value-times">
                    {v.timesMore(times, foodName(priciest.key))}
                  </AppText>
                </View>
              ) : null}
            </View>
          ) : null}
        </PlateView>
      </FadeIn>

      {added !== null ? (
        <View style={styles.added} testID="value-added">
          <Confetti />
          <Icon name="cart" tint={color.valueGreat} big />
          <AppText variant="title" weight="bold" tone="gold" align="center">
            {v.topAdded(added)}
          </AppText>
          <AppText tone="secondary" align="center">
            {v.topAddedDetail}
          </AppText>
        </View>
      ) : null}

      {shelf.length === 0 ? (
        <AppText tone="secondary" testID="value-none">
          {v.none}
        </AppText>
      ) : (
        <>
          {groups.length > 1 ? (
            <View style={styles.filters} accessibilityRole="radiogroup">
              {(['all', ...groups] as const).map((g) => (
                <Pressable
                  key={g}
                  testID={`value-filter-${g}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: g === group }}
                  aria-checked={g === group}
                  onPress={() => {
                    playHaptic('tick');
                    setGroup(g);
                    setOpen(null);
                  }}
                  style={[styles.filter, g === group && styles.filterOn]}
                >
                  <AppText variant="caption" weight={g === group ? 'bold' : 'semibold'} tone={g === group ? 'gold' : 'muted'}>
                    {v.filters[g]}
                  </AppText>
                </Pressable>
              ))}
            </View>
          ) : null}
          <AppText variant="small" tone="secondary">
            {v.tapHint}
          </AppText>
          <View style={styles.list}>
            {shown.map((item, i) => {
              const rank = shelf.indexOf(item) + 1;
              const isOpen = open === item.key;
              const onList = listed.has(item.key);
              return (
                <FadeIn key={item.key} delayMs={Math.min(i, 10) * duration.quickStagger}>
                  <View style={[styles.row, rank === 1 && styles.rowFirst]} testID={`value-row-${item.key}`}>
                    <Pressable
                      testID={`value-open-${item.key}`}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: isOpen }}
                      accessibilityLabel={v.rankLabel(rank, foodName(item.key), item.per20g)}
                      accessibilityHint={v.tapHint}
                      onPress={() => {
                        playHaptic('tick');
                        setOpen(isOpen ? null : item.key);
                      }}
                      style={({ pressed }) => [styles.rowTop, { opacity: pressed ? opacity.pressed : opacity.full }]}
                    >
                      <View style={styles.rowHead}>
                        <Medal rank={rank} />
                        <View style={styles.flex}>
                          <AppText weight="semibold">{titled(foodName(item.key))}</AppText>
                          <View style={styles.packRow}>
                            <AppText variant="small" tone="secondary">
                              {v.pack(item.packUsd, v.packs[item.key] ?? '')}
                            </AppText>
                            {item.mine ? (
                              <View style={styles.mine} testID={`value-mine-${item.key}`}>
                                <AppText variant="caption" weight="semibold" tone="swap">
                                  {v.yourPrice}
                                </AppText>
                              </View>
                            ) : null}
                          </View>
                        </View>
                        <View style={styles.price}>
                          <AppText variant="title" weight="bold" tone={TIER_TONE[item.tier]} testID={`value-price-shown-${item.key}`}>
                            {v.usd(item.per20g)}
                          </AppText>
                          <AppText variant="caption" tone="secondary">
                            {v.per20gShort}
                          </AppText>
                        </View>
                      </View>
                      <ValueBar fraction={item.gramsPerDollar / maxGrams} tier={item.tier} delayMs={Math.min(i, 10) * duration.valueBarStagger} testID={`value-bar-${item.key}`} />
                      <View style={styles.rowFoot}>
                        {item.tier === 'great' && rank <= MEDAL().length ? <SmartBuyStamp testID={`value-smart-${item.key}`} /> : null}
                        <AppText variant="caption" weight="semibold" tone="secondary" style={styles.flex}>
                          {v.gramsPerDollar(item.gramsPerDollar)}
                        </AppText>
                        {onList ? (
                          <View style={styles.listedRow} testID={`value-listed-${item.key}`}>
                            <Icon name="checkmark-circle" tint={color.valueGood} small />
                            <AppText variant="caption" weight="semibold" tone="energy">
                              {v.onList}
                            </AppText>
                          </View>
                        ) : null}
                        <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} tint={color.textMuted} small />
                      </View>
                    </Pressable>
                    {isOpen ? <Details key={item.key} item={item} listed={onList} /> : null}
                  </View>
                </FadeIn>
              );
            })}
          </View>
        </>
      )}

      <View style={styles.noteRow}>
        <Icon name="information-circle" tint={color.textMuted} small />
        <AppText variant="small" tone="secondary" style={styles.flex} testID="value-note">
          {v.note}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = sheet(() => ({
  shrink: { flexShrink: 1 },
  flex: { flex: 1, gap: spacing.xxs },
  hero: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm, overflow: 'hidden' },
  bestRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  heroDisc: {
    width: size.valueHeroDisc,
    height: size.valueHeroDisc,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  heroPill: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  added: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.md },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  filter: {
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  filterOn: { borderColor: color.valueGreat, backgroundColor: color.valueGreatSoft },
  list: { gap: spacing.sm },
  row: {
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    overflow: 'hidden',
  },
  rowFirst: { borderColor: color.valueGreat },
  rowTop: { padding: spacing.md, gap: spacing.sm },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  packRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs },
  mine: { borderRadius: radius.pill, backgroundColor: color.swapSoft, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  price: { alignItems: 'flex-end' },
  medal: {
    width: size.valueMedal,
    height: size.valueMedal,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalPlain: { backgroundColor: color.surfaceRaised },
  barTrack: { height: size.valueBar, borderRadius: radius.pill, backgroundColor: color.valueBarTrack, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill, overflow: 'hidden' },
  rowFoot: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  listedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  details: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
}));
