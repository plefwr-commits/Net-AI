// How a move of her stage is done: a woman drawn in the app's own gold line
// (art/moveArt.ts), doing it again and again at an easy pace. Only a picture:
// the words beside it say the same, so a screen reader reads those instead.
// With Reduce Motion she stands still, once where the move starts and once
// where it goes.

import { memo, useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { artFor, closeUp, frameOf, layersOf, lengthOf, type MoveArt, poseAt, stillOf, twoOf } from '@/art/moveArt.ts';
import type { Pose } from '@/art/moveFigure.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, moveArt, radius, size, spacing, tileFor } from '@/theme/tokens.ts';

import { loopOf } from './loopOf.ts';

/** As smooth as it looks, and half the work of drawing her for every frame of the screen. */
const PER_SECOND = 30;
const SECOND_MS = 1000;

const Drawn = memo(function Drawn({ art, pose, bump, width, small = false }: { art: MoveArt; pose: Pose; bump: number; width: number; small?: boolean }) {
  const [left, top, wide, high] = small ? closeUp(art) : frameOf(art);
  // The line stays as fine on the screen, however much of the stage is in the picture.
  const line = small ? (moveArt.thin * wide) / width : (moveArt.lineWidth * wide) / 200;
  return (
    <Svg width={width} height={(width * high) / wide} viewBox={`${left} ${top} ${wide} ${high}`}>
      {layersOf(art, pose, bump).map((layer, i) => (
        <Path
          key={i}
          d={layer.d}
          fill={layer.fill ? moveArt[layer.fill] : 'none'}
          stroke={layer.line ? moveArt.line : undefined}
          strokeWidth={layer.line ? layer.line * line : undefined}
          strokeOpacity={layer.faint ? moveArt.faint : undefined}
          strokeLinejoin="round"
          strokeLinecap={layer.flat ? 'butt' : 'round'}
        />
      ))}
    </Svg>
  );
});

/** Again and again, from the start of the move. */
function Moving({ art, bump, width }: { art: MoveArt; bump: number; width: number }) {
  const [frame, setFrame] = useState(0);
  const length = lengthOf(art);
  const frames = Math.round((length / SECOND_MS) * PER_SECOND);
  useEffect(() => {
    const run = new Animated.Value(0);
    const id = run.addListener(({ value }) => setFrame(Math.floor(value * frames) % frames));
    const loop = loopOf(Animated.timing(run, { toValue: 1, duration: length, easing: Easing.linear, useNativeDriver: false }));
    loop.start();
    return () => {
      loop.stop();
      run.removeListener(id);
    };
  }, [frames, length]);
  return <Drawn art={art} pose={poseAt(art, frame / frames)} bump={bump} width={width} />;
}

const HIDDEN = { accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

/** The move, moving. Nothing for a move the app has no drawing of. */
export function MoveFigure({ move, bump = 0, width = size.moveArt }: { /** Its key (core/stageMoveList.ts). */ move?: string; /** 0 to 1: how far along she is. */ bump?: number; width?: number }) {
  const still = useReduceMotion();
  const art = artFor(move);
  if (!art) return null;
  const two = twoOf(art);
  return (
    <View testID={`move-figure-${move}`} style={styles.figure} {...HIDDEN}>
      {still ? two.map((pose, i) => <Drawn key={i} art={art} pose={pose} bump={bump} width={two.length > 1 ? size.moveStill : width} />) : <Moving key={move} art={art} bump={bump} width={width} />}
    </View>
  );
}

/** Her at the point that shows the move best, as small as the picture beside a row's name. */
export function MoveTile({ move, bump = 0 }: { move?: string; bump?: number }) {
  const art = artFor(move);
  if (!art || !move) return null;
  return (
    <View testID={`move-tile-${move}`} style={[styles.tile, { backgroundColor: tileFor(move) }]} {...HIDDEN}>
      <Drawn art={art} pose={stillOf(art)} bump={bump} width={size.moveTile - 2 * size.hairline} small />
    </View>
  );
}

const styles = sheet(() => ({
  figure: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs },
  tile: { width: size.moveTile, height: size.moveTile, borderRadius: radius.md, borderWidth: size.hairline, borderColor: color.border, overflow: 'hidden' },
}));
