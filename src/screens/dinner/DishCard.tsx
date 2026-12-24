// The one dish that answers "What should I eat?", for now or for tonight: the
// photo the person took of it, or its drawing, what it is, why it was picked,
// and what it takes. When it has just been picked, a few others turn past first
// and it lands on this one. Still, with Reduce Motion.

import { type ReactNode, useEffect, useState } from 'react';
import { View } from 'react-native';

import { foodArtFor } from '@/art/foodArtFor.ts';
import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { PhotoFrame } from '@/components/DishPhoto.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FoodArt } from '@/components/FoodArt.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useDishPhoto } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, radius, size, spacing, tileFor } from '@/theme/tokens.ts';

const t = copy.dinner;

export interface DishFacts {
  /** Over its name: what it's for, or who. */
  eyebrow: ReactNode;
  name: string;
  hook: string | null;
  /** The need of hers it answers ("One of our quickest."). */
  reason: string | null;
  /** What it takes and what it brings ("25 min, 34g protein on your plate"). */
  facts: readonly string[];
}

function Drawing({ name }: { name: string }) {
  const art = foodArtFor(name);
  return (
    <View style={[styles.panel, { backgroundColor: tileFor(art) }]} testID="dinner-art">
      <FoodArt name={art} width={size.dinnerArt} />
    </View>
  );
}

/** Their own photo of the dish, or its drawing. */
export function DishPicture({ name }: { name: string }) {
  const photo = useDishPhoto(name);
  return photo ? <PhotoFrame uri={photo.uri} label={copy.photos.of(name)} height={size.photoCard} testID="dinner-photo" /> : <Drawing name={name} />;
}

/** The small gold words over a dish's name. */
export function Eyebrow({ children }: { children: string }) {
  return (
    <AppText variant="small" weight="semibold" tone="accent">
      {children}
    </AppText>
  );
}

/** `turning`: the names that go by before it lands (none: it's simply there). `id` starts its test IDs. */
export function DishCard({ id, dish, turning, children }: { id: 'dinner' | 'eat'; dish: DishFacts; turning: readonly string[]; children?: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const [turn, setTurn] = useState(0);
  const passing = reduceMotion ? undefined : turning[turn];
  useEffect(() => {
    if (passing === undefined) return;
    const timer = setTimeout(() => {
      playHaptic(turn + 1 < turning.length ? 'tick' : 'stepDone');
      setTurn(turn + 1);
    }, duration.dinnerTurn);
    return () => clearTimeout(timer);
  }, [passing, turn, turning.length]);

  if (passing !== undefined) {
    return (
      <Card testID={`${id}-deciding`}>
        <Drawing name={passing} />
        <Eyebrow>{t.deciding}</Eyebrow>
        <AppText variant="title" weight="bold" tone="secondary" numberOfLines={1}>
          {passing}
        </AppText>
      </Card>
    );
  }
  return (
    <Card testID={`${id}-dish`}>
      <FadeIn style={styles.block}>
        <DishPicture name={dish.name} />
        <View style={styles.words} accessibilityLiveRegion="polite">
          {dish.eyebrow}
          <AppText variant="title" weight="bold" testID={`${id}-name`} accessibilityRole="header">
            {dish.name}
          </AppText>
          {dish.hook ? <AppText tone="secondary">{dish.hook}</AppText> : null}
        </View>
        {dish.reason ? (
          <View style={styles.fact} testID={`${id}-reason`}>
            <Icon name="heart-outline" tint={color.accent} small />
            <AppText weight="semibold" style={styles.flex}>
              {dish.reason}
            </AppText>
          </View>
        ) : null}
        {dish.facts.length > 0 ? (
          <AppText variant="small" weight="semibold" tone="protein" testID={`${id}-facts`}>
            {dish.facts.join(t.factJoin)}
          </AppText>
        ) : null}
        {children}
      </FadeIn>
    </Card>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  block: { gap: spacing.md },
  words: { gap: spacing.xxs },
  panel: { alignSelf: 'stretch', height: size.dinnerPanel, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
