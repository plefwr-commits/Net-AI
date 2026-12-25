// A step's timer: the ring runs down around its play button, with the time beside
// it. And the timers of other steps, small, so nothing on the stove is forgotten:
// a tap goes back to that step.

import { Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { formatTimer } from '@core/chef.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import type { StepTimers, StepTimerState } from '@/cook/stepTimers.ts';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

/** Full when the timer is set, shrinking as it runs, gold when it's done. */
function TimerRing({ share, done }: { share: number; done: boolean }) {
  const d = size.stepTimer;
  const stroke = size.stepTimerRing;
  const r = (d - stroke) / 2;
  const around = 2 * Math.PI * r;
  return (
    <Svg width={d} height={d} style={styles.ring} pointerEvents="none">
      <Circle cx={d / 2} cy={d / 2} r={r} stroke={color.ringTrack} strokeWidth={stroke} fill="none" />
      <Circle
        cx={d / 2}
        cy={d / 2}
        r={r}
        stroke={done ? color.gold : color.protein}
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${around} ${around}`}
        strokeDashoffset={around * (1 - Math.max(0, Math.min(1, share)))}
      />
    </Svg>
  );
}

export function StepTimer({ step, seconds, timers }: { step: number; seconds: number; timers: StepTimers }) {
  const timer = timers.timers[step];
  const status = timer?.status ?? 'idle';
  const remaining = timer?.remaining ?? seconds;
  const shown = formatTimer(remaining);
  const done = status === 'done';
  const button = {
    idle: { id: 'chef-timer-start', label: copy.chef.timerStart(formatTimer(seconds)), icon: 'play', press: () => timers.start(step) },
    running: { id: 'chef-timer-pause', label: copy.chef.timerPause, icon: 'pause', press: () => timers.pause(step) },
    paused: { id: 'chef-timer-resume', label: copy.chef.timerResume, icon: 'play', press: () => timers.start(step) },
  } as const;
  const now = done ? null : button[status as keyof typeof button];
  return (
    <View style={[styles.timer, done ? styles.timerDone : null]} testID="chef-timer" accessibilityLabel={copy.chef.timerLabel(shown)}>
      <View style={styles.dial}>
        <TimerRing share={done ? 1 : remaining / Math.max(seconds, remaining, 1)} done={done} />
        {now ? (
          <Pressable testID={now.id} accessibilityRole="button" accessibilityLabel={now.label} onPress={now.press} hitSlop={size.hitSlop} style={({ pressed }) => [styles.play, pressed ? styles.pressed : null]}>
            <Icon name={now.icon} tint={color.onPrimary} />
          </Pressable>
        ) : (
          <Icon name="alarm" tint={color.gold} big />
        )}
      </View>
      <View style={styles.flex}>
        <AppText variant="headline" weight="bold" tone={done ? 'gold' : 'default'} testID="chef-timer-time">
          {shown}
        </AppText>
        <AppText variant="small" weight={done ? 'semibold' : 'regular'} tone={done ? 'gold' : 'secondary'} testID={done ? 'chef-timer-done' : 'chef-timer-note'} accessibilityLiveRegion={done ? 'assertive' : 'none'}>
          {done ? copy.chef.timerDone : copy.chef.timerNote[status as keyof typeof button]}
        </AppText>
      </View>
      <View style={styles.links}>
        <TextLink inline testID="chef-timer-add" label={copy.chef.timerAdd} onPress={() => timers.addMinute(step)} />
        {timer ? <TextLink inline testID="chef-timer-reset" label={copy.chef.timerReset} onPress={() => timers.reset(step)} /> : null}
      </View>
    </View>
  );
}

/** The timers going on other steps. */
export function OtherTimers({ now, timers, onOpen }: { now: number; timers: Readonly<Record<number, StepTimerState>>; onOpen: (step: number) => void }) {
  const others = Object.entries(timers)
    .map(([step, timer]) => ({ step: Number(step), timer }))
    .filter(({ step }) => step !== now);
  if (others.length === 0) return null;
  return (
    <View style={styles.others}>
      {others.map(({ step, timer }) => {
        const done = timer.status === 'done';
        return (
          <Pressable
            key={step}
            testID={`chef-other-timer-${step}`}
            accessibilityRole="button"
            accessibilityHint={copy.chef.otherTimerHint}
            onPress={() => onOpen(step)}
            style={({ pressed }) => [styles.other, done ? styles.timerDone : null, pressed ? styles.pressed : null]}
          >
            <Icon name={done ? 'alarm' : timer.status === 'paused' ? 'pause' : 'timer-outline'} tint={color.gold} small />
            <AppText variant="small" weight="semibold" tone="gold">
              {done ? copy.chef.otherTimerDone(step + 1) : copy.chef.otherTimer(step + 1, formatTimer(timer.remaining))}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  timerDone: { borderColor: color.gold, backgroundColor: color.goldSoft },
  dial: { width: size.stepTimer, height: size.stepTimer, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', top: 0, left: 0, transform: [{ rotate: '-90deg' }] },
  play: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, backgroundColor: color.chosen, borderWidth: size.hairline, borderColor: color.borderGold, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: opacity.pressed },
  links: { alignItems: 'flex-end', gap: spacing.sm },
  others: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  other: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
  },
}));
