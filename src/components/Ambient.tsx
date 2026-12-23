// The glow behind a full-screen moment (a celebration): two soft light sources
// on the marble. Everyday screens are flat; light is saved for moments.

import { View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useSvgId } from '@/hooks/useSvgId.ts';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, size } from '@/theme/tokens.ts';

import { Marble } from './Material.tsx';

export type AmbientTone = 'energy' | 'protein' | 'swap' | 'freeze';

const SECOND: Record<AmbientTone, string> = colorMap(() => ({
  energy: color.ambientEnergy,
  protein: color.ambientProtein,
  swap: color.swapSoft,
  freeze: color.freezeSoft,
}));

export function Ambient({ tone = 'energy' }: { tone?: AmbientTone }) {
  const glowA = useSvgId('glowA');
  const glowB = useSvgId('glowB');
  return (
    <>
    <Marble />
    <View pointerEvents="none" style={styles.wrap}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={glowA} cx="15%" cy="0%" rx="75%" ry="70%">
            <Stop offset="0" stopColor={color.gold} stopOpacity={opacity.ambient} />
            <Stop offset="1" stopColor={color.gold} stopOpacity={opacity.none} />
          </RadialGradient>
          <RadialGradient id={glowB} cx="95%" cy="10%" rx="70%" ry="60%">
            <Stop offset="0" stopColor={SECOND[tone]} stopOpacity={opacity.full} />
            <Stop offset="1" stopColor={SECOND[tone]} stopOpacity={opacity.none} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${glowA})`} />
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${glowB})`} />
      </Svg>
    </View>
    </>
  );
}

const styles = sheet(() => ({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, height: size.ambientHeight },
}));
