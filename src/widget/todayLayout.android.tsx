// Stage 37: the home screen widget on Android, drawn by Jetpack Glance. Like
// the iPhone layout, the 'widget' line turns this function into text that the
// phone runs on its own, so everything it shows comes in as props.
//
// Android widgets here can't open the app on a tap, so this one shows the day:
// the flame, the ring with today's grams, and the next stop or the win. Only
// the views and modifiers Glance supports are used (see the widget test).

import { Box, CircularProgressIndicator, Column, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, height, paddingAll, size } from '@expo/ui/jetpack-compose/modifiers';

import type { WidgetProps } from './widgetShape.ts';

export function todayLayout(props: WidgetProps) {
  'widget';
  const look = props.look;
  const at = Date.now();
  let face = props.faces[0];
  for (let i = 0; i < props.faces.length; i += 1) if (props.faces[i].from <= at) face = props.faces[i];
  return (
    <Column
      horizontalAlignment="center"
      verticalAlignment="center"
      modifiers={[fillMaxSize(), background(face.hit ? look.backgroundHit[0] : look.background[1]), cornerRadius(look.corner), paddingAll(look.pad)]}
    >
      <Text color={face.lit ? look.gold : look.muted} maxLines={1} style={{ fontSize: look.fontSmall, fontWeight: 'bold' }}>
        {face.streakWords}
      </Text>
      <Spacer modifiers={[height(look.gap)]} />
      <Box contentAlignment="center" modifiers={[size(look.ringAndroid, look.ringAndroid)]}>
        <CircularProgressIndicator progress={face.fill} color={face.hit ? look.gold : look.protein} trackColor={look.track} modifiers={[size(look.ringAndroid, look.ringAndroid)]} />
        <Column horizontalAlignment="center" verticalAlignment="center">
          <Text color={face.hit ? look.gold : look.text} maxLines={1} style={{ fontSize: look.fontMid, fontWeight: 'bold' }}>
            {face.big}
          </Text>
          <Text color={look.muted} maxLines={1} style={{ fontSize: look.fontSmall }}>
            {face.of}
          </Text>
        </Column>
      </Box>
      <Spacer modifiers={[height(look.gap)]} />
      <Text color={face.hit ? look.gold : look.text} maxLines={2} style={{ fontSize: look.fontLine, fontWeight: 'bold', textAlign: 'center' }}>
        {face.line}
      </Text>
    </Column>
  );
}
