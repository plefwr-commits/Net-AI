// The share sheet: the card as it will be shared, a Share button, and a plain
// line if the phone (or browser) can't share.

import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { shareProgressCard, type ShareResult } from '@/share/shareProgress.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { ShareCard, type ShareCardProps } from './ShareCard.tsx';

export function ShareSheet({ card, onClose }: { card: Omit<ShareCardProps, 'cardRef'>; onClose: () => void }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ShareResult | null>(null);

  async function onShare() {
    setBusy(true);
    setResult(null);
    const outcome = await shareProgressCard(ref, copy.share.title);
    setBusy(false);
    if (outcome !== 'shared') setResult(outcome);
  }

  return (
    <View style={styles.scrim} testID="share-sheet">
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={copy.share.close} />
      <View style={styles.sheet}>
        <AppText variant="title" weight="bold" accessibilityRole="header">
          {copy.share.title}
        </AppText>
        <AppText variant="small" tone="secondary">
          {copy.share.hint}
        </AppText>
        <ShareCard {...card} cardRef={ref} />
        {result ? (
          <AppText variant="small" tone="secondary" align="center" testID="share-result">
            {result === 'unavailable' ? copy.share.unavailable : copy.share.failed}
          </AppText>
        ) : null}
        <PrimaryButton
          testID="share-now"
          label={copy.share.share}
          busy={busy}
          onPress={() => void onShare()}
          leading={<Icon name="share-outline" tint={color.onPrimary} />}
        />
        <TextLink label={copy.share.close} onPress={onClose} testID="share-close" />
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: color.dim,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    maxWidth: size.sheetMaxWidth,
    alignSelf: 'center',
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    padding: spacing.xl,
    gap: spacing.md,
  },
}));
