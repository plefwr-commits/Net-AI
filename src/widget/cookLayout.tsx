// Stage 40: Chef mode on the iPhone Lock Screen and in the Dynamic Island (a
// Live Activity), drawn by SwiftUI. Like the home screen widget, the 'widget'
// line turns this function into text that the phone runs on its own, so every
// word, color and size comes in as props (cookShape.ts) and nothing from
// outside the function can be used.
//
// Lock Screen: the flame with "Step 3 of 6" and the dish, the countdown (or
// the dish's protein), the step, and a bar through the steps. A running timer
// counts down by itself; when it ends the activity goes stale and the gold
// "Time's up!" shows, even with the app asleep. Dynamic Island: the step and
// the countdown, and the whole step when it's held open. A tap opens Chef mode.

import { Circle, Gauge, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import type { LiveActivityEnvironment, LiveActivityLayout } from 'expo-widgets';

import type { CookProps } from './cookShape.ts';

type WordColors = { text: string; muted: string; protein: string; gold: string };

export function cookLayout(props: CookProps, env: LiveActivityEnvironment): LiveActivityLayout {
  'widget';
  const look = props.look;
  // A countdown past its end says so (the activity goes stale at the end, with or without the app).
  const timeUp = props.phase === 'timeUp' || (props.phase === 'running' && (env.isStale === true || Date.now() >= props.timerTo));
  const running = props.phase === 'running' && !timeUp;
  const paused = props.phase === 'paused';
  const plated = props.phase === 'plated';
  const hot = timeUp || plated;
  // The Lock Screen card is marble; the Dynamic Island is always black. Same layout, two sets of words' colors.
  const card: WordColors = { text: look.text, muted: look.muted, protein: look.protein, gold: look.gold };
  const island: WordColors = { text: look.islandText, muted: look.islandMuted, protein: look.islandProtein, gold: look.islandGold };
  const cardAccent = hot ? card.gold : card.protein;
  const islandAccent = hot ? island.gold : island.protein;
  const symbol = plated ? 'fork.knife' : timeUp ? 'alarm.fill' : running || paused ? 'timer' : 'flame.fill';
  const badge = timeUp ? props.words.timeUp : props.badge;
  const bar = { type: 'linearGradient' as const, colors: [look.bar[0], look.bar[1]], startPoint: { x: 0, y: 0.5 }, endPoint: { x: 1, y: 0.5 } };
  const line = plated ? props.platedLine : props.step;

  const countdown = (fontSize: number, width: number, on: WordColors) => (
    <Text
      timerInterval={{ lower: new Date(props.timerFrom), upper: new Date(props.timerTo) }}
      countsDown
      modifiers={[
        font({ size: fontSize, weight: 'heavy', design: 'rounded' }),
        foregroundStyle(on.text),
        monospacedDigit(),
        multilineTextAlignment('trailing'),
        frame({ width, alignment: 'trailing' }),
      ]}
    />
  );
  // The big number on the right: the countdown, the paused time, an alarm, a trophy, or the dish's protein.
  const value = (fontSize: number, width: number, on: WordColors) => {
    if (running) return countdown(fontSize, width, on);
    if (paused) {
      return (
        <Text modifiers={[font({ size: fontSize, weight: 'heavy', design: 'rounded' }), foregroundStyle(on.muted), monospacedDigit()]}>{props.timerShown}</Text>
      );
    }
    if (timeUp) return <Image systemName="alarm.fill" size={fontSize} color={on.gold} />;
    if (plated) return <Image systemName="trophy.fill" size={fontSize} color={on.gold} />;
    return (
      <Text modifiers={[font({ size: fontSize, weight: 'heavy', design: 'rounded' }), foregroundStyle(on.protein), monospacedDigit(), minimumScaleFactor(look.shrink)]}>
        {props.proteinShort}
      </Text>
    );
  };
  const flame = (
    <ZStack modifiers={[frame({ width: look.icon, height: look.icon })]}>
      <Circle modifiers={[foregroundStyle(hot ? look.iconFillHot : look.iconFill)]} />
      <Image systemName={symbol} size={look.fontMid} color={look.onIcon} />
    </ZStack>
  );
  const steps = <Gauge value={props.fill} modifiers={[gaugeStyle('linearCapacity'), tint(bar)]} />;
  const stepText = (lines: number, on: WordColors) => (
    <Text modifiers={[font({ size: look.fontSmall, weight: 'semibold' }), foregroundStyle(hot ? on.gold : on.text), lineLimit(lines)]}>{line}</Text>
  );

  return {
    banner: (
      <VStack alignment="leading" spacing={look.gapMd} modifiers={[padding({ all: look.pad }), activityBackgroundTint(look.background)]}>
        <HStack spacing={look.gapMd}>
          {flame}
          <VStack alignment="leading" spacing={look.gapXs}>
            <Text modifiers={[font({ size: look.fontCaption, weight: 'heavy' }), foregroundStyle(cardAccent), lineLimit(1)]}>{plated ? props.words.plated : props.stepOf}</Text>
            <Text modifiers={[font({ size: look.fontMid, weight: 'heavy', design: 'rounded' }), foregroundStyle(look.text), lineLimit(1), minimumScaleFactor(look.shrink)]}>
              {props.dish}
            </Text>
          </VStack>
          <Spacer />
          <VStack alignment="trailing" spacing={look.gapXs}>
            {badge ? <Text modifiers={[font({ size: look.fontCaption, weight: 'heavy' }), foregroundStyle(cardAccent), lineLimit(1)]}>{badge}</Text> : null}
            {value(look.fontTimer, look.timerWide, card)}
          </VStack>
        </HStack>
        {stepText(look.stepLines, card)}
        {steps}
      </VStack>
    ),
    compactLeading: (
      <HStack spacing={look.gapXs}>
        <Image systemName={symbol} size={look.fontSmall} color={islandAccent} />
        <Text modifiers={[font({ size: look.fontSmall, weight: 'heavy', design: 'rounded' }), foregroundStyle(island.text), monospacedDigit()]}>{props.stepShort}</Text>
      </HStack>
    ),
    compactTrailing: value(look.fontSmall, look.timerCompact, island),
    minimal: <Image systemName={symbol} size={look.fontSmall} color={islandAccent} />,
    expandedLeading: (
      <VStack alignment="leading" spacing={look.gapXs} modifiers={[padding({ leading: look.gap })]}>
        {flame}
        <Text modifiers={[font({ size: look.fontCaption, weight: 'heavy' }), foregroundStyle(islandAccent), lineLimit(1)]}>{plated ? props.words.plated : props.stepOf}</Text>
      </VStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" spacing={look.gapXs} modifiers={[padding({ trailing: look.gap })]}>
        {badge ? <Text modifiers={[font({ size: look.fontCaption, weight: 'heavy' }), foregroundStyle(islandAccent), lineLimit(1)]}>{badge}</Text> : null}
        {value(look.fontTitle, look.timerWide, island)}
      </VStack>
    ),
    expandedCenter: (
      <Text modifiers={[font({ size: look.fontBody, weight: 'heavy', design: 'rounded' }), foregroundStyle(island.text), lineLimit(1), minimumScaleFactor(look.shrink)]}>
        {props.dish}
      </Text>
    ),
    expandedBottom: (
      <VStack alignment="leading" spacing={look.gap} modifiers={[padding({ horizontal: look.gap })]}>
        {stepText(look.stepLines, island)}
        {steps}
      </VStack>
    ),
  };
}
