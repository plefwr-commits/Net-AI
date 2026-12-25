// One of the app's own food drawings (art/foodArt.ts), at any size. It's only a
// picture: the name next to it is what a screen reader says.

import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { FOOD_ART, FOOD_ART_GRID, type FoodArtName, type FoodPaint, type FoodShape } from '@/art/foodArt.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, foodArt, radius, size, tileFor } from '@/theme/tokens.ts';

function Shape({ paint, d, lineWidth }: { paint: FoodPaint; d: string; lineWidth: number }) {
  if (paint === 'rope') {
    return (
      <>
        <Path d={d} fill="none" stroke={foodArt.line} strokeWidth={foodArt.rope} strokeLinecap="round" />
        <Path d={d} fill="none" stroke={foodArt.bright} strokeWidth={foodArt.ropeInside} strokeLinecap="round" />
      </>
    );
  }
  if (paint === 'line' || paint === 'lineSoft') {
    return (
      <Path
        d={d}
        fill="none"
        stroke={foodArt.line}
        strokeOpacity={paint === 'line' ? undefined : foodArt.soft}
        strokeWidth={lineWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }
  const flat = paint.endsWith('Flat');
  const fill = foodArt[(flat ? paint.slice(0, -'Flat'.length) : paint) as 'marble' | 'cream' | 'bright' | 'amber' | 'dark'];
  return flat ? <Path d={d} fill={fill} /> : <Path d={d} fill={fill} stroke={foodArt.line} strokeWidth={lineWidth} strokeLinejoin="round" strokeLinecap="round" />;
}

/** Any drawing made of these shapes (the gift box is one). A big one asks for a finer line, so it matches the drawings beside it. */
export const Drawing = memo(function Drawing({ shapes, width, lineWidth = foodArt.lineWidth }: { shapes: readonly FoodShape[]; width: number | '100%'; lineWidth?: number }) {
  return (
    <Svg width={width} height={width} viewBox={`0 0 ${FOOD_ART_GRID} ${FOOD_ART_GRID}`}>
      {shapes.map(([paint, d], i) => (
        <Shape key={i} paint={paint} d={d} lineWidth={lineWidth} />
      ))}
    </Svg>
  );
});

/** `width` sets its size; `fill` takes whatever room its parent gives it. */
export const FoodArt = memo(function FoodArt({ name, width = size.foodArt, fill = false }: { name: FoodArtName; width?: number; fill?: boolean }) {
  const side = fill ? '100%' : width;
  return (
    <View testID={`food-art-${name}`} style={fill ? styles.fill : null} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Drawing shapes={FOOD_ART[name]} width={side} />
    </View>
  );
});

/** The drawing in the same quiet tile a row's icon sits in. */
export function FoodTile({ name, big = false }: { name: FoodArtName; big?: boolean }) {
  return (
    <View style={[styles.tile, big ? styles.big : null, { backgroundColor: tileFor(name) }]}>
      <FoodArt name={name} width={big ? size.foodArt : size.foodArtRow} />
    </View>
  );
}

const styles = sheet(() => ({
  fill: { flex: 1, alignSelf: 'stretch' },
  tile: {
    width: size.iconTile,
    height: size.iconTile,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.hairline,
    borderColor: color.border,
  },
  big: { width: size.mealThumb, height: size.mealThumb },
}));
