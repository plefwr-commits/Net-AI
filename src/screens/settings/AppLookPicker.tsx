// Women part 3: the look of the app, blush or white marble, each shown as a
// little page of itself. It changes at once, on this phone.

import { View } from 'react-native';

import { CORNER_SPRAY } from '@/art/flowers.ts';
import { Plate } from '@/components/Material.tsx';
import { SprayArt } from '@/components/PageFlowers.tsx';
import { copy } from '@/copy/en-US.ts';
import { pickLook, useAppLook } from '@/theme/appLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { type Look, LOOKS, lookTokens, radius, size, spacing } from '@/theme/tokens.ts';

import { ChoicePair } from './ChoicePair.tsx';

function Sample({ look }: { look: Look }) {
  const own = lookTokens(look);
  const card = { backgroundColor: own.color.surface, borderColor: own.color.border, borderRadius: own.radius.md };
  return (
    <View style={styles.sample}>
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
  const { look } = useAppLook();
  return (
    <ChoicePair
      testID="app-look"
      label={copy.settings.appLookLabel}
      values={LOOKS}
      names={copy.settings.appLooks}
      hints={copy.settings.appLookHints}
      chosen={look}
      onPick={(next) => void pickLook(next)}
      sample={(value) => <Sample look={value} />}
    />
  );
}

const styles = sheet(() => ({
  sample: { height: size.lookSample, borderRadius: radius.md, overflow: 'hidden', justifyContent: 'flex-end', padding: spacing.sm, gap: spacing.sm },
  flower: { position: 'absolute', top: 0, right: 0 },
  card: { flexDirection: 'row', justifyContent: 'space-between', padding: spacing.sm, borderWidth: size.hairline },
  tile: { width: size.iconMd, height: size.iconMd, borderWidth: size.hairline },
  button: { height: spacing.lg, borderRadius: radius.pill, overflow: 'hidden' },
}));
