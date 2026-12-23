// Better help 2: pieces the daily check-in, Today's card and the perimenopause
// page share. What the day had, and one tap for a hot flash with something kind
// said back. Nothing here is sent anywhere.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { type ChangeDay, MAX_FLASHES, type Trigger, TRIGGERS } from '@core/perimenopause.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { addFlashes } from '@/perimenopause/perimenopause.ts';
import { SignChip } from '@/screens/cycle/CycleParts.tsx';
import { TOPIC_ICON } from '@/screens/feelGood/parts.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, spacing } from '@/theme/tokens.ts';

const t = copy.perimenopause;

/**
 * Caffeine, alcohol or spicy food since last night. What her logged meals seem
 * to have is marked already, and one tap takes it back. `none` adds a chip for a
 * day with none of them, where no button says so.
 */
export function HadAsk({ had, spotted, none = false, onChange }: { had: readonly Trigger[] | null; spotted: readonly Trigger[]; none?: boolean; onChange: (had: Trigger[]) => void }) {
  const marked = had ?? spotted;
  return (
    <View style={styles.block} testID="change-had">
      <View>
        <AppText variant="small" weight="semibold">
          {t.hadTitle}
        </AppText>
        {spotted.some((x) => marked.includes(x)) ? (
          <AppText variant="small" tone="secondary" testID="change-had-spotted">
            {t.hadSpotted}
          </AppText>
        ) : null}
      </View>
      <View style={styles.chips}>
        {TRIGGERS.map((x) => (
          <SignChip
            key={x}
            testID={`change-had-${x}`}
            label={t.triggers[x]}
            on={marked.includes(x)}
            onPress={() => {
              playHaptic('select');
              onChange(TRIGGERS.filter((y) => (y === x ? !marked.includes(x) : marked.includes(y))));
            }}
          />
        ))}
        {none ? (
          <SignChip
            testID="change-had-none"
            label={t.hadNone}
            on={had !== null && had.length === 0}
            onPress={() => {
              playHaptic('select');
              onChange([]);
            }}
          />
        ) : null}
      </View>
    </View>
  );
}

/** Today's hot flashes, and one more with a tap. With `onOpen`, the count opens the page. */
export function FlashLog({ today, day, hotDays, onOpen }: { today: LocalDate; day: ChangeDay | null; hotDays: number; onOpen?: () => void }) {
  const [tapped, setTapped] = useState(false);
  const flashes = day?.flashes ?? 0;
  const count = (
    <>
      <IconTile name={TOPIC_ICON.perimenopause} />
      <View style={styles.flex}>
        <AppText variant="bodyLarge" weight="semibold" testID="change-count" accessibilityLiveRegion="polite">
          {t.todayCount(flashes)}
        </AppText>
        {hotDays > 0 ? (
          <AppText variant="small" tone="secondary" testID="change-week">
            {t.weekHot(hotDays)}
          </AppText>
        ) : null}
      </View>
    </>
  );
  return (
    <View style={styles.block}>
      {onOpen ? (
        <Pressable
          testID="change-open"
          accessibilityRole="button"
          accessibilityHint={t.openPage}
          onPress={onOpen}
          style={({ pressed }) => [styles.top, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          {count}
          <Icon name="chevron-forward" tint={color.textMuted} small />
        </Pressable>
      ) : (
        <View style={styles.top}>{count}</View>
      )}
      <SecondaryButton
        testID="change-add"
        label={t.add}
        disabled={flashes >= MAX_FLASHES}
        leading={<Icon name="add" tint={color.accent} small />}
        onPress={() => {
          playHaptic('stepDone');
          setTapped(true);
          void addFlashes(today, 1);
        }}
      />
      {tapped && flashes > 0 ? (
        <FadeIn key={flashes}>
          <AppText variant="small" testID="change-kind">
            {t.kind[(flashes - 1) % t.kind.length]}
          </AppText>
        </FadeIn>
      ) : null}
      {flashes > 0 ? (
        <View style={styles.links}>
          {tapped ? <TextLink inline testID="change-breathe" label={t.breathe} onPress={() => router.push({ pathname: '/breathe', params: { kind: 'quick' } })} /> : null}
          <TextLink
            inline
            testID="change-undo"
            label={t.undo}
            onPress={() => {
              playHaptic('select');
              setTapped(false);
              void addFlashes(today, -1);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1, gap: spacing.xxs },
  block: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  links: { gap: spacing.xxs, alignItems: 'flex-start' },
}));
