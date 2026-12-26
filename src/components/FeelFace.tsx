// A small face for how someone feels, from 1 (rough) to 5 (great), drawn in the
// same gold line as the food drawings. It's only a picture: the word under it is
// what a screen reader says.

import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { FeelLevel } from '@core/feelGood.ts';

import { FACE_EYES, FACE_GRID, FACE_MOUTH } from '@/art/faceArt.ts';
import { feelFace, size } from '@/theme/tokens.ts';

export const FeelFace = memo(function FeelFace({ level, picked = false, side = size.feelFace }: { level: FeelLevel; picked?: boolean; side?: number }) {
  return (
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={side} height={side} viewBox={`0 0 ${FACE_GRID} ${FACE_GRID}`}>
        <Circle cx={24} cy={24} r={21} fill={picked ? feelFace.picked : feelFace.fill} stroke={feelFace.line} strokeWidth={feelFace.lineWidth} />
        {level >= 4 ? (
          <>
            <Circle cx={12.5} cy={28} r={3} fill={feelFace.cheek} fillOpacity={feelFace.cheekSoft} />
            <Circle cx={35.5} cy={28} r={3} fill={feelFace.cheek} fillOpacity={feelFace.cheekSoft} />
          </>
        ) : null}
        <Path d={FACE_EYES[level]} fill="none" stroke={feelFace.line} strokeWidth={feelFace.lineWidth} strokeLinecap="round" />
        <Path d={FACE_MOUTH[level]} fill={level === 5 ? feelFace.cheek : 'none'} stroke={feelFace.line} strokeWidth={feelFace.lineWidth} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
});
