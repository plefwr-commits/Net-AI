// "Your plates" on Progress: the last few photos and the way to the whole wall.
// With none yet it's a plain row, like the ones around it.

import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LinkRow } from '@/components/LinkRow.tsx';
import { PhotoRow } from '@/components/PhotoCell.tsx';
import { copy } from '@/copy/en-US.ts';
import { useMealPhotos } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, size, spacing } from '@/theme/tokens.ts';

const SHOWN = 4;

export function PlatesEntry() {
  const { photos } = useMealPhotos();
  const open = () => router.push('/photos');
  if (photos.length === 0) return <LinkRow testID="open-photos" icon="images-outline" title={copy.photos.title} line={copy.photos.openDetail(0)} onPress={open} />;
  return (
    <Card testID="plates-card">
      <Pressable testID="open-photos" accessibilityRole="button" accessibilityHint={copy.photos.seeAll} onPress={open} style={({ pressed }) => [styles.head, { opacity: pressed ? opacity.pressed : opacity.full }]}>
        <View style={styles.words}>
          <AppText weight="semibold">{copy.photos.title}</AppText>
          <AppText variant="small" tone="secondary">
            {copy.photos.openDetail(photos.length)}
          </AppText>
        </View>
        <Icon name="chevron-forward" tint={color.textMuted} small />
      </Pressable>
      <PhotoRow photos={photos.slice(0, SHOWN)} of={SHOWN} />
    </Card>
  );
}

const styles = sheet(() => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touchMin },
  words: { flex: 1, gap: spacing.xxs },
}));
