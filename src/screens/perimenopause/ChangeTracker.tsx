// Better help 2: the part of the perimenopause page that's about her. Today,
// the last 14 days, what goes with her hot flashes, and her periods. A week with
// a lot of them says there are treatments, so she knows she can ask.

import { router } from 'expo-router';
import { View } from 'react-native';

import { daysBetween } from '@core/days.ts';
import type { FeelGoodDay } from '@core/feelGood.ts';
import { bledAfterYear, CHANGE_SIGNS, hadOn, MENOPAUSE_DAYS, OFTEN_DAYS } from '@core/perimenopause.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { copy } from '@/copy/en-US.ts';
import type { CycleData } from '@/cycle/cycle.ts';
import { playHaptic } from '@/lib/haptics.ts';
import type { ChangeNow } from '@/perimenopause/changeNow.ts';
import { saveChangeDay } from '@/perimenopause/perimenopause.ts';
import { longDay } from '@/report/reportView.ts';
import { SignChip } from '@/screens/cycle/CycleParts.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, spacing } from '@/theme/tokens.ts';

import { ChangeLearned } from './ChangeLearned.tsx';
import { FlashLog, HadAsk } from './ChangeParts.tsx';
import { ChangePicture } from './ChangePicture.tsx';

const t = copy.perimenopause;

function TodayPart({ today, change }: { today: LocalDate; change: ChangeNow }) {
  const signs = change.today?.signs ?? [];
  return (
    <Card testID="change-today">
      <FlashLog today={today} day={change.today} hotDays={0} />
      <View style={styles.block}>
        <AppText variant="small" weight="semibold">
          {t.signsTitle}
        </AppText>
        <View style={styles.chips}>
          {CHANGE_SIGNS.map((sign) => (
            <SignChip
              key={sign}
              testID={`change-sign-${sign}`}
              label={t.signs[sign]}
              on={signs.includes(sign)}
              onPress={() => {
                playHaptic('select');
                void saveChangeDay(today, { signs: signs.includes(sign) ? signs.filter((s) => s !== sign) : [...signs, sign] });
              }}
            />
          ))}
        </View>
      </View>
      <HadAsk
        none
        had={change.today?.had ? hadOn(change.today, change.spotted) : null}
        spotted={change.spotted}
        onChange={(had) => void saveChangeDay(today, { had, not: change.spotted.filter((x) => !had.includes(x)) })}
      />
    </Card>
  );
}

function PeriodsPart({ today, cycle }: { today: LocalDate; cycle: CycleData }) {
  const last = cycle.starts.find((d) => d <= today);
  const since = last ? daysBetween(last, today) : null;
  return (
    <Section title={t.periodsTitle}>
      <Card testID="change-periods">
        {last && since !== null ? (
          <AppText weight="semibold" testID="change-period-last">
            {since === 0 ? t.periodToday : t.periodLast(longDay(last), since)}
          </AppText>
        ) : null}
        {bledAfterYear(cycle.starts, today) ? (
          <View style={styles.point} testID="change-bled">
            <Icon name="medkit-outline" tint={color.accent} small />
            <AppText style={styles.flex}>{t.bledAfterYear}</AppText>
          </View>
        ) : (
          <AppText tone="secondary">{since === null ? t.periodUnknown : since >= MENOPAUSE_DAYS ? t.periodYear : t.periodChanging}</AppText>
        )}
        <TextLink inline testID="change-cycle" label={copy.feelGood.openCycle} onPress={() => router.push('/cycle')} />
      </Card>
    </Section>
  );
}

export function ChangeTracker({ today, change, feels, cycle }: { today: LocalDate; change: ChangeNow; feels: readonly FeelGoodDay[]; cycle: CycleData }) {
  return (
    <>
      <TodayPart today={today} change={change} />
      {change.hotDays >= OFTEN_DAYS ? (
        <Card testID="change-often" raised>
          <View style={styles.point}>
            <Icon name="medkit-outline" tint={color.accent} />
            <AppText variant="bodyLarge" weight="semibold" style={styles.flex}>
              {t.oftenTitle}
            </AppText>
          </View>
          <AppText>{t.oftenLine(change.hotDays)}</AppText>
        </Card>
      ) : null}
      <Section title={t.daysTitle} line={change.days.length > 0 ? null : t.daysEmpty}>
        {change.days.length > 0 ? <ChangePicture days={change.days} spotted={change.spottedDays} feels={feels} today={today} /> : null}
      </Section>
      <Section title={t.linksTitle}>
        <ChangeLearned learned={change.learned} />
      </Section>
      <PeriodsPart today={today} cycle={cycle} />
    </>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  block: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
}));
