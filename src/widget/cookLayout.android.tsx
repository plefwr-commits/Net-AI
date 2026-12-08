// Stage 40: Chef mode in the Android notification shade, a notification that
// stays put while cooking. Like the home screen widget, the 'widget' line turns
// this function into text that the phone runs on its own, so everything it
// shows comes in as props (cookShape.ts), and only the views and modifiers
// Glance draws are used (see tests/app/cookLayout.test.ts).
//
// Android can't tick a countdown here, so a running timer says when it ends
// ("Timer done at 6:42pm"); the app redraws it as the cook goes, and the
// timer's own alert still goes off at the end. A tap opens Chef mode.

import { Column, LinearProgressIndicator, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxWidth, height, paddingAll } from '@expo/ui/jetpack-compose/modifiers';

import type { CookProps } from './cookShape.ts';

export function cookLayout(props: CookProps) {
  'widget';
  const look = props.look;
  const timeUp = props.phase === 'timeUp' || (props.phase === 'running' && Date.now() >= props.timerTo);
  const plated = props.phase === 'plated';
  const hot = timeUp || plated;
  const accent = hot ? look.gold : look.protein;
  const head = plated ? props.words.plated : props.stepOf;
  const timer = timeUp ? props.words.timeUpLine : props.timerLine;
  const box = [fillMaxWidth(), background(look.background), cornerRadius(look.corner), paddingAll(look.pad)];
  const top = (
    <Text color={accent} maxLines={1} style={{ fontSize: look.fontCaption, fontWeight: 'bold' }}>
      {props.words.title + ': ' + head + '  ' + props.proteinShort}
    </Text>
  );
  const dish = (
    <Text color={look.text} maxLines={1} style={{ fontSize: look.fontMid, fontWeight: 'bold' }}>
      {props.dish}
    </Text>
  );
  const bar = <LinearProgressIndicator progress={props.fill} color={accent} trackColor={look.track} modifiers={[fillMaxWidth()]} />;

  return {
    collapsed: (
      <Column modifiers={box}>
        {top}
        {dish}
        <Text color={hot ? look.gold : look.muted} maxLines={1} style={{ fontSize: look.fontCaption, fontWeight: timer || plated ? 'bold' : 'normal' }}>
          {plated ? props.platedLine : timer || props.step}
        </Text>
      </Column>
    ),
    expanded: (
      <Column modifiers={box}>
        {top}
        {dish}
        <Spacer modifiers={[height(look.gap)]} />
        <Text color={look.text} maxLines={look.stepLinesAndroid} style={{ fontSize: look.fontSmall }}>
          {plated ? props.platedLine : props.step}
        </Text>
        {timer ? (
          <Text color={hot ? look.gold : look.protein} maxLines={1} style={{ fontSize: look.fontSmall, fontWeight: 'bold' }}>
            {timer}
          </Text>
        ) : null}
        <Spacer modifiers={[height(look.gapMd)]} />
        {bar}
      </Column>
    ),
  };
}
