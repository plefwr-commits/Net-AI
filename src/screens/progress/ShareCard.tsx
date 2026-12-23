// The card people share: the level, the streak, this week's day orbs, protein
// days and badges, on the app's white marble. Only what is worth
// showing off; never calories or weight.

import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentRef, Ref } from 'react';
import { StyleSheet, View } from 'react-native';

import type { DayOrb } from '@core/dayOrbs.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { MiniOrb } from '@/components/MiniOrb.tsx';
import { FlameIcon, flameTier } from '@/components/StreakFlame.tsx';
import { copy, levelName } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, radius, size, spacing } from '@/theme/tokens.ts';

export interface ShareCardProps {
  level: number;
  streak: number;
  proteinDays: number;
  badges: number;
  orbs: readonly DayOrb[];
  cardRef?: Ref<ComponentRef<typeof View>>;
}

export function ShareCard({ level, streak, proteinDays, badges, orbs, cardRef }: ShareCardProps) {
  return (
    // collapsable={false}: Android must keep this view so it can be captured.
    <View ref={cardRef} collapsable={false} style={styles.card} testID="share-card">
      <LinearGradient colors={gradient.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.brandRow}>
        <AppText variant="small" weight="semibold" tone="accent">
          {copy.share.brand}
        </AppText>
        <AppText variant="caption" weight="semibold" tone="secondary">
          {copy.share.week}
        </AppText>
      </View>

      <View style={styles.hero}>
        <LinearGradient colors={gradient.flame} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.medal}>
          <AppText variant="headline" weight="bold" tone="onPrimary">
            {String(level)}
          </AppText>
        </LinearGradient>
        <AppText variant="title" weight="bold" align="center">
          {`${copy.levels.badge(level)}: ${levelName(level)}`}
        </AppText>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <FlameIcon lit={streak > 0} tier={flameTier(streak)} />
          <AppText variant="small" weight="semibold">
            {copy.share.streak(streak)}
          </AppText>
        </View>
        <View style={styles.stat}>
          <Icon name="star" tint={color.gold} big />
          <AppText variant="small" weight="semibold">
            {copy.share.proteinDays(proteinDays)}
          </AppText>
        </View>
        <View style={styles.stat}>
          <Icon name="medal" tint={color.swap} big />
          <AppText variant="small" weight="semibold">
            {copy.share.badges(badges)}
          </AppText>
        </View>
      </View>

      <View style={styles.week}>
        {orbs.map((o) => (
          <View key={o.date} style={styles.day}>
            <MiniOrb fill={o.fill} hit={o.hit} isToday={o.isToday} future={o.future} diameter={Math.round(size.miniOrb * 0.8)} />
            <AppText variant="caption" weight="semibold" tone="secondary">
              {copy.weekdays[o.weekday - 1].slice(0, 1)}
            </AppText>
          </View>
        ))}
      </View>

      <AppText variant="caption" weight="semibold" tone="secondary" align="center">
        {copy.share.tagline}
      </AppText>
    </View>
  );
}

const styles = sheet(() => ({
  card: {
    width: size.shareCard,
    alignSelf: 'center',
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.lg,
    gap: spacing.lg,
    overflow: 'hidden',
  },
  brandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hero: { alignItems: 'center', gap: spacing.sm },
  medal: {
    width: size.shareMedal,
    height: size.shareMedal,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { flex: 1, alignItems: 'center', gap: spacing.xxs },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: spacing.xxs },
}));
