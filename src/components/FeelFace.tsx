// A small face for how someone feels, from 1 (rough) to 5 (great), drawn in the
// same gold line as the food drawings. It's only a picture: the word under it is
// what a screen reader says.

import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { FeelLevel } from '@core/feelGood.ts';

import { feelFace, size } from '@/theme/tokens.ts';

const GRID = 48;

/** The mouth, from a small frown to a wide smile. */
const MOUTH: Record<FeelLevel, string> = {
  1: 'M17 34c2-4 12-4 14 0',
  2: 'M18 33c3-2.2 9-2.2 12 0',
  3: 'M18 32h12',
  4: 'M17 30c3 4.5 11 4.5 14 0',
  5: 'M15 28.5c2.5 8.5 15.5 8.5 18 0z',
};

/** Tired lids at the low end, open eyes in the middle, smiling ones at the top. */
const EYES: Record<FeelLevel, string> = {
  1: 'M14.5 21c1.5 1.8 4 1.8 5.5 0M28 21c1.5 1.8 4 1.8 5.5 0',
  2: 'M17.5 19.500v3M30.5 19.500v3',
  3: 'M17.5 18.500v4M30.5 18.500v4',
  4: 'M17.5 18.500v4M30.5 18.500v4',
  5: 'M14.5 21.500c1.5-2.8 4-2.8 5.5 0M28 21.500c1.5-2.8 4-2.8 5.5 0',
};

export const FeelFace = memo(function FeelFace({ level, picked = false, side = size.feelFace }: { level: FeelLevel; picked?: boolean; side?: number }) {
  return (
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={side} height={side} viewBox={`0 0 ${GRID} ${GRID}`}>
        <Circle cx={24} cy={24} r={21} fill={picked ? feelFace.picked : feelFace.fill} stroke={feelFace.line} strokeWidth={feelFace.lineWidth} />
        {level >= 4 ? (
          <>
            <Circle cx={12.5} cy={28} r={3} fill={feelFace.cheek} fillOpacity={feelFace.cheekSoft} />
            <Circle cx={35.5} cy={28} r={3} fill={feelFace.cheek} fillOpacity={feelFace.cheekSoft} />
          </>
        ) : null}
        <Path d={EYES[level]} fill="none" stroke={feelFace.line} strokeWidth={feelFace.lineWidth} strokeLinecap="round" />
        <Path d={MOUTH[level]} fill={level === 5 ? feelFace.cheek : 'none'} stroke={feelFace.line} strokeWidth={feelFace.lineWidth} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
});
