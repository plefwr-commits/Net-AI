// Stage 37: the home screen widget on iPhone, drawn by SwiftUI. The 'widget'
// line turns this function into text when the app is built; the phone runs it
// on its own, with the SwiftUI views and modifiers below as its only names. So
// nothing from outside the function can be used: every word, color and size
// comes in as props (widgetShape.ts), and plain loops stand in for helpers.
//
// Small: the ring with today's grams, the flame and the next stop. Wide: the
// same plus Log and Say it buttons. Lock Screen: a ring, a row or one line.
// Tapping anywhere else opens Today.

import { Circle, Gauge, HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  background,
  blur,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  layoutPriority,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  padding,
  scaleEffect,
  shapes,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';
import type { ReactElement } from 'react';

import type { WidgetProps } from './widgetShape.ts';

export function todayLayout(props: WidgetProps, env: WidgetEnvironment) {
  'widget';
  const look = props.look;
  const at = env.date ? env.date.getTime() : Date.now();
  let face = props.faces[0];
  for (let i = 0; i < props.faces.length; i += 1) if (props.faces[i].from <= at) face = props.faces[i];
  const family = env.widgetFamily ?? 'systemSmall';
  const diagonal = (colors: readonly string[]) => ({ type: 'linearGradient' as const, colors: [colors[0], colors[1]], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } });
  const open = widgetURL(props.links.open);

  if (family === 'accessoryInline') {
    return <Text modifiers={[open, containerBackground(look.clear, 'widget')]}>{face.inline}</Text>;
  }

  if (family === 'accessoryCircular') {
    return (
      <Gauge
        value={face.fill}
        currentValueLabel={<Text modifiers={[font({ weight: 'bold', design: 'rounded' }), minimumScaleFactor(look.shrink)]}>{face.big}</Text>}
        modifiers={[gaugeStyle('circularCapacity'), open, containerBackground(look.clear, 'widget')]}
      />
    );
  }

  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={look.gapXs} modifiers={[open, containerBackground(look.clear, 'widget')]}>
        <HStack spacing={look.gap}>
          <Image systemName="flame.fill" size={look.icon} />
          <Text modifiers={[font({ weight: 'bold', design: 'rounded' }), monospacedDigit()]}>{face.streak}</Text>
          <Text modifiers={[font({ weight: 'semibold' })]}>{props.words.title}</Text>
        </HStack>
        <Text modifiers={[font({ weight: 'heavy', design: 'rounded' }), minimumScaleFactor(look.shrink), lineLimit(1)]}>{face.big + ' ' + face.of}</Text>
        <Gauge value={face.fill} modifiers={[gaugeStyle('linearCapacity')]} />
      </VStack>
    );
  }

  const container = containerBackground(diagonal(face.hit ? look.backgroundHit : look.background), 'widget');
  const flame = (
    <HStack spacing={look.gapXs}>
      <Image systemName="flame.fill" size={look.icon} color={face.lit ? look.protein : look.flameOff} />
      <Text modifiers={[font({ size: look.fontSmall, weight: 'heavy', design: 'rounded' }), foregroundStyle(face.lit ? look.gold : look.muted), monospacedDigit()]}>
        {face.streak}
      </Text>
    </HStack>
  );
  const ring = (box: number, center: ReactElement) => (
    <ZStack modifiers={[frame({ width: box, height: box }), layoutPriority(1)]}>
      <Circle modifiers={[foregroundStyle(face.hit ? look.glowHit : look.glow), frame({ width: box * look.glowScale, height: box * look.glowScale }), blur(look.glowBlur)]} />
      <Gauge value={face.fill} modifiers={[gaugeStyle('circularCapacity'), tint(diagonal(look.ring)), scaleEffect(box / look.gauge)]} />
      {center}
    </ZStack>
  );
  const line = (lines: number) => (
    <Text
      modifiers={[
        font({ size: look.fontLine, weight: 'semibold', design: 'rounded' }),
        foregroundStyle(face.hit ? look.gold : look.text),
        lineLimit(lines),
        minimumScaleFactor(look.shrink),
      ]}
    >
      {face.line}
    </Text>
  );

  if (family === 'systemMedium' || family === 'systemLarge' || family === 'systemExtraLarge') {
    const center = face.hit ? (
      <Image systemName="trophy.fill" size={look.fontBig} color={look.gold} />
    ) : (
      <Text modifiers={[font({ size: look.fontMid, weight: 'heavy', design: 'rounded' }), foregroundStyle(look.text), monospacedDigit(), minimumScaleFactor(look.shrink)]}>
        {face.percent}
      </Text>
    );
    return (
      <HStack spacing={look.gapLg} modifiers={[container, open]}>
        {ring(look.ringMedium, center)}
        <VStack alignment="leading" spacing={look.gap}>
          <HStack spacing={look.gap}>
            <Text modifiers={[font({ size: look.fontSmall, weight: 'bold' }), foregroundStyle(look.muted)]}>{props.words.title}</Text>
            <Spacer />
            {flame}
          </HStack>
          <HStack alignment="firstTextBaseline" spacing={look.gap}>
            <Text modifiers={[font({ size: look.fontHuge, weight: 'heavy', design: 'rounded' }), foregroundStyle(face.hit ? look.gold : look.text), monospacedDigit(), minimumScaleFactor(look.shrink)]}>
              {face.big}
            </Text>
            <Text modifiers={[font({ size: look.fontSmall, weight: 'semibold' }), foregroundStyle(look.muted), lineLimit(1)]}>{face.of}</Text>
          </HStack>
          {line(2)}
          <Spacer />
          <HStack spacing={look.gapMd}>
            <Link destination={props.links.log}>
              <HStack spacing={look.gap} modifiers={[padding({ horizontal: look.pad, vertical: look.padChip }), background(look.log, shapes.capsule())]}>
                <Image systemName="plus" size={look.icon} color={look.onLog} />
                <Text modifiers={[font({ size: look.fontSmall, weight: 'heavy' }), foregroundStyle(look.onLog)]}>{props.words.log}</Text>
              </HStack>
            </Link>
            <Link destination={props.links.say}>
              <HStack spacing={look.gap} modifiers={[padding({ horizontal: look.pad, vertical: look.padChip }), background(look.chip, shapes.capsule())]}>
                <Image systemName="mic.fill" size={look.icon} color={look.text} />
                <Text modifiers={[font({ size: look.fontSmall, weight: 'heavy' }), foregroundStyle(look.text)]}>{props.words.say}</Text>
              </HStack>
            </Link>
          </HStack>
        </VStack>
      </HStack>
    );
  }

  const small = (
    <VStack spacing={look.gapXs}>
      <Text modifiers={[font({ size: look.fontMid, weight: 'heavy', design: 'rounded' }), foregroundStyle(face.hit ? look.gold : look.text), monospacedDigit(), minimumScaleFactor(look.shrink)]}>
        {face.big}
      </Text>
      <Text modifiers={[font({ size: look.fontSmall, weight: 'semibold' }), foregroundStyle(look.muted), lineLimit(1), minimumScaleFactor(look.shrink)]}>{face.of}</Text>
    </VStack>
  );
  return (
    <VStack alignment="leading" spacing={look.gap} modifiers={[container, open]}>
      <HStack spacing={look.gap}>
        <Text modifiers={[font({ size: look.fontSmall, weight: 'bold' }), foregroundStyle(look.muted)]}>{props.words.title}</Text>
        <Spacer />
        {flame}
      </HStack>
      <HStack>
        <Spacer />
        {ring(look.ringSmall, small)}
        <Spacer />
      </HStack>
      {line(2)}
    </VStack>
  );
}
