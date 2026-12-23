// Women part 3: the look of the app, blush or white marble, each shown as a
// little page of itself. It changes at once, on this phone.

import { Pressable, View } from 'react-native';

import { CORNER_SPRAY } from '@/art/flowers.ts';
import { AppText } from '@/components/AppText.tsx';
import { Plate } from '@/components/Material.tsx';
import { SprayArt } from '@/components/PageFlowers.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { pickLook, useAppLook } from '@/theme/appLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, type Look, LOOKS, lookTokens, opacity, radius, size, spacing } from '@/theme/tokens.ts';

function Sample({ look }: { look: Look }) {
  const own = lookTokens(look);
  const card = { backgroundColor: own.color.surface, borderColor: own.color.border, borderRadius: own.radius.md };
  return (
    <View style={styles.sample} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Plate material="marble" look={look} />
      {look === 'blush' ? (
        <View style={styles.flower}>
          <SprayArt spray={CORNER_SPRAY} width={size.lookSample / 2 + spacing.sm} look="blush" />
        </View>
      ) : null}
      <View style={[styles.card, card]}>
        {[own.palette.tile, own.palette.tileButter, own.palette.tileSand].map((fill, i) => (
          <View key={i} style={[styles.tile, { backgroundColor: fill, borderColor: own.color.border, borderRadius: own.radius.sm }]} />
        ))}
      </View>
      <View style={styles.button}>
        <Plate />
      </View>
    </View>
  );
}

export function AppLookPicker() {
  const { look: worn } = useAppLook();
  return (
    <View style={styles.wrap} testID="app-look">
      <AppText variant="small" weight="semibold">
        {copy.settings.appLookLabel}
      </AppText>
      <View style={styles.row} accessibilityRole="radiogroup">
        {LOOKS.map((look) => {
          const selected = look === worn;
          return (
            <Pressable
              key={look}
              testID={`app-look-${look}`}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              aria-checked={selected}
              accessibilityLabel={copy.settings.appLooks[look]}
              accessibilityHint={copy.settings.appLookHints[look]}
              onPress={() => {
                if (selected) return;
                playHaptic('select');
                void pickLook(look);
              }}
              style={({ pressed }) => [styles.choice, selected ? styles.on : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              <Sample look={look} />
              <AppText variant="small" weight="semibold" align="center">
                {copy.settings.appLooks[look]}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="caption" tone="secondary" testID="app-look-hint">
        {copy.settings.appLookHints[worn]}
      </AppText>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  choice: {
    flex: 1,
    gap: spacing.sm,
    padding: spacing.sm,
    paddingBottom: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  on: { backgroundColor: color.chosen, borderColor: color.borderGold },
  sample: { height: size.lookSample, borderRadius: radius.md, overflow: 'hidden', justifyContent: 'flex-end', padding: spacing.sm, gap: spacing.sm },
  flower: { position: 'absolute', top: 0, right: 0 },
  card: { flexDirection: 'row', justifyContent: 'space-between', padding: spacing.sm, borderWidth: size.hairline },
  tile: { width: size.iconMd, height: size.iconMd, borderWidth: size.hairline },
  button: { height: spacing.lg, borderRadius: radius.pill, overflow: 'hidden' },
}));
