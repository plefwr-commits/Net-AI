// Women part 2: the week's bouquet, one flower for each day with something kind
// in it, drawn in the same gold line as the food drawings. With no flowers yet
// it's a sprig of leaves tied with a ribbon, never a row of gaps.

import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Bloom } from '@core/kindness.ts';

import { BOUQUET_GRID, bouquetDrawing } from '@/art/flowers.ts';
import { copy } from '@/copy/en-US.ts';
import { flower, size } from '@/theme/tokens.ts';

/** With no flowers, only the leaves and the ribbon are there, so the picture closes in on them. */
const SPRIG = '24 46 112 112';

export const Bouquet = memo(function Bouquet({ blooms, side = size.bouquet, testID }: { blooms: readonly Bloom[]; side?: number; testID?: string }) {
  const { stems, leaves, blooms: flowers, ribbon } = bouquetDrawing(blooms);
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={copy.kind.bouquetLabel(blooms.length)}>
      <Svg width={side} height={side} viewBox={blooms.length === 0 ? SPRIG : `0 0 ${BOUQUET_GRID} ${BOUQUET_GRID}`}>
        <Path d={stems} fill="none" stroke={flower.stem} strokeWidth={flower.stemWidth} strokeLinecap="round" />
        {leaves.map((l, i) => (
          <Path key={`leaf-${i}`} d={l.leaf} fill={flower.leaf} stroke={flower.line} strokeWidth={flower.lineWidth} strokeLinejoin="round" />
        ))}
        {leaves.map((l, i) => (
          <Path key={`veins-${i}`} d={l.veins} fill="none" stroke={flower.line} strokeWidth={flower.veinWidth} strokeLinecap="round" />
        ))}
        {flowers.flatMap((parts, i) => parts.map((p, j) => <Path key={`${i}-${j}`} d={p.d} fill={flower[p.paint]} stroke={flower.line} strokeWidth={flower.lineWidth} strokeLinejoin="round" />))}
        <Path d={ribbon} fill={flower.ribbon} stroke={flower.line} strokeWidth={flower.lineWidth} strokeLinejoin="round" />
        <Circle cx={80} cy={122} r={5} fill={flower.ribbon} stroke={flower.line} strokeWidth={flower.lineWidth} />
      </Svg>
    </View>
  );
});
