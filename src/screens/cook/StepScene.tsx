// The small moving picture over a step: a pan that tosses, a pot that simmers, a
// knife that rocks (art/cookArt.ts), picked from what the step says. When the step
// is to plate it, it's the dish itself, with a few glints. Still with Reduce Motion.

import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { stepKind } from '@core/cookStep.ts';

import { COOK_SCENES, type CookScene, type ScenePart, type Track } from '@/art/cookArt.ts';
import { FOOD_ART, FOOD_ART_GRID, type FoodArtName } from '@/art/foodArt.ts';
import { eased } from '@/art/playTrack.ts';
import { Glints } from '@/components/BeingRead.tsx';
import { Drawing, FoodArt } from '@/components/FoodArt.tsx';
import { loopOf } from '@/components/loopOf.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { duration, foodArt, radius, size, tileFor } from '@/theme/tokens.ts';

const ROUND = { quick: duration.sceneQuick, steady: duration.sceneSteady, slow: duration.sceneSlow } as const;
const UNIT = size.stepScene / FOOD_ART_GRID;
/** The dish under what's landing on it: a little smaller and lower. */
const DISH = { transform: [{ translateY: 5 * UNIT }, { scale: 0.79 }] };

const px = (track: Track): Track => [track[0], track[1].map((v) => v * UNIT)];
const spun = (track: Track, at: Animated.Value) => {
  const { inputRange, outputRange } = eased(track);
  return at.interpolate({ inputRange, outputRange: outputRange.map((deg) => `${deg}deg`) });
};

function Part({ part, at, dish }: { part: ScenePart; at: Animated.Value; dish: FoodArtName }) {
  const moving = useMemo(() => {
    const [px_, py] = part.pivot ?? [FOOD_ART_GRID / 2, FOOD_ART_GRID / 2];
    return {
      transformOrigin: [px_ * UNIT, py * UNIT, 0],
      opacity: part.fade ? at.interpolate(eased(part.fade)) : 1,
      transform: [
        ...(part.x ? [{ translateX: at.interpolate(eased(px(part.x))) }] : []),
        ...(part.y ? [{ translateY: at.interpolate(eased(px(part.y))) }] : []),
        ...(part.turn ? [{ rotate: spun(part.turn, at) }] : []),
        ...(part.tall ? [{ scaleY: at.interpolate(eased(part.tall)) }] : []),
      ],
    };
  }, [part, at]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, moving]}>
      {part.shapes === 'dish' ? (
        <View style={DISH}>
          <Drawing shapes={FOOD_ART[dish]} width={size.stepScene} lineWidth={foodArt.fineWidth} />
        </View>
      ) : (
        <Drawing shapes={part.shapes} width={size.stepScene} lineWidth={foodArt.fineWidth} />
      )}
    </Animated.View>
  );
}

function Playing({ scene, dish }: { scene: CookScene; dish: FoodArtName }) {
  const reduceMotion = useReduceMotion();
  const [at] = useState(() => new Animated.Value(reduceMotion ? scene.still : 0));
  useEffect(() => {
    if (reduceMotion) {
      at.setValue(scene.still);
      return;
    }
    at.setValue(0);
    const play = loopOf(Animated.timing(at, { toValue: 1, duration: ROUND[scene.round], easing: Easing.linear, useNativeDriver: true }));
    play.start();
    return () => play.stop();
  }, [at, scene, reduceMotion]);
  const turn = useMemo(() => (scene.turn ? { transform: [{ rotate: spun(scene.turn, at) }] } : null), [scene, at]);
  return (
    <Animated.View style={[styles.scene, turn]}>
      {scene.parts.map((part, i) => (
        <Part key={i} part={part} at={at} dish={dish} />
      ))}
    </Animated.View>
  );
}

export function StepScene({ step, dish }: { step: string; dish: FoodArtName }) {
  const kind = stepKind(step);
  return (
    <View style={[styles.panel, { backgroundColor: tileFor(dish) }]} testID={`step-scene-${kind}`} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {kind === 'serve' ? (
        <>
          <FoodArt name={dish} width={size.dinnerArt} />
          <Glints />
        </>
      ) : (
        <Playing scene={COOK_SCENES[kind]} dish={dish} />
      )}
    </View>
  );
}

const styles = sheet(() => ({
  panel: { alignSelf: 'stretch', height: size.dinnerPanel, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  scene: { width: size.stepScene, height: size.stepScene },
}));
