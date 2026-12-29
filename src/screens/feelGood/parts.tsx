// Women part 1: pieces the check-in's pages share. A dish with why it's here and
// what it brings, the seven days as rows of dots, the topics to choose from, and
// the small gold tags for iron, calcium and fiber.

import { View } from 'react-native';

import type { BabyNow } from '@core/baby.ts';
import { isoWeekday } from '@core/days.ts';
import { type DishTag, FEEL_GOOD_DIMS, type FeelGoodDay, feelGoodWeek, type FoodPick, HELP_TOPICS, type HelpTopic } from '@core/feelGood.ts';
import type { LocalDate } from '@core/types.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { DishRow } from '@/components/DishRow.tsx';
import type { IconName } from '@/components/Icon.tsx';
import { OptionCard } from '@/components/OptionCard.tsx';
import { cookRecipe } from '@/cook/cookRecipe.ts';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import type { ChangeNow } from '@/perimenopause/changeNow.ts';
import { weekLine } from '@/baby/words.ts';
import { plateReason } from '@/meal/words.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export const TOPIC_ICON: Record<HelpTopic, IconName> = {
  cycle: 'sync-outline',
  baby: 'heart-outline',
  perimenopause: 'flower-outline',
  energy: 'battery-charging-outline',
  calm: 'moon-outline',
};

/** The line under a topic's name: her week once there's something to say, or what the page helps with. */
export function topicLine(topic: HelpTopic, change: ChangeNow | null, baby: BabyNow | null = null): string {
  const week = topic === 'baby' ? weekLine(baby) : null;
  if (week) return week;
  return topic === 'perimenopause' && change && change.hotDays > 0 ? copy.perimenopause.weekHot(change.hotDays) : copy.feelGood.topics[topic].detail;
}

/** "Iron, calcium": what a dish brings plenty of. */
export function tagLine(tags: readonly DishTag[]): string {
  return tags.map((tag, i) => (i === 0 ? copy.feelGood.tags[tag] : copy.feelGood.tags[tag].toLowerCase())).join(', ');
}

/** Dishes with why each one is here. A tap cooks along. */
export function PickRows({ picks, reasons = true }: { picks: readonly FoodPick[]; reasons?: boolean }) {
  const numbersOff = useNumbersOff();
  return (
    <View style={styles.rows}>
      {picks.map(({ recipe, why, tags, plate }) => {
        // Her plate says why it's hers, and doesn't name that nutrient twice.
        const brings = tagLine(plate?.why?.kind === 'brings' ? tags.filter((tag) => plate.why?.kind !== 'brings' || tag !== plate.why.nutrient) : tags);
        const facts = numbersOff ? copy.feelGood.dishMinutes(recipe.minutes) : copy.feelGood.dishLine(recipe.proteinG, recipe.minutes);
        // A day that asks for nothing in particular has nothing to answer: the dish speaks for itself.
        const reason = !reasons ? null : plate ? plateReason(plate.why) : why !== 'good' ? copy.feelGood.why[why] : null;
        const hook = [reason ?? recipe.hook, brings ? `${brings}.` : null].filter(Boolean).join(' ');
        return (
          <DishRow
            key={recipe.key}
            testID={`foods-dish-${recipe.key}`}
            pressTestID={`foods-cook-${recipe.key}`}
            name={recipe.name}
            hook={hook}
            detail={facts}
            accessibilityLabel={copy.feelGood.cook(recipe.name)}
            onPress={() => cookRecipe(recipe)}
          />
        );
      })}
    </View>
  );
}

const letterOf = (date: LocalDate) => copy.weekdays[isoWeekday(date) - 1].slice(0, 1);

/** The last seven days: a row for each feeling, a dot for each day, bigger on better days. */
export function FeelWeek({ days, today }: { days: readonly FeelGoodDay[]; today: LocalDate }) {
  const week = feelGoodWeek(days, today);
  const step = (size.feelWeekDot - size.feelWeekDotLeast) / 4;
  return (
    <Card testID="feel-week">
      <View style={styles.weekRow}>
        <View style={styles.weekName} />
        {week.map(({ date }) => (
          <View key={date} style={styles.weekCell}>
            <AppText variant="caption" weight="semibold" tone={date === today ? 'accent' : 'secondary'}>
              {letterOf(date)}
            </AppText>
          </View>
        ))}
      </View>
      {FEEL_GOOD_DIMS.map((dim) => (
        <View key={dim} style={styles.weekRow} testID={`feel-week-${dim}`}>
          <AppText variant="small" weight="semibold" style={styles.weekName} numberOfLines={1}>
            {copy.feelGood.dims[dim]}
          </AppText>
          {week.map(({ date, day }) => {
            const weekday = copy.weekdays[isoWeekday(date) - 1];
            const side = day ? size.feelWeekDotLeast + step * (day[dim] - 1) : size.feelWeekDotLeast;
            return (
              <View key={date} style={styles.weekCell} accessible accessibilityLabel={day ? copy.feelGood.weekDay(weekday, copy.feelGood.dims[dim], copy.feelGood.levels[dim][day[dim] - 1]) : copy.feelGood.weekNone(weekday)}>
                <View style={[styles.weekDot, { width: side, height: side, borderRadius: radius.pill }, day ? null : styles.weekDotNone]} />
              </View>
            );
          })}
        </View>
      ))}
    </Card>
  );
}

/** What they'd like help with: pick any, in setup and in Settings. */
export function TopicsField({ options = HELP_TOPICS, value, onChange }: { options?: readonly HelpTopic[]; value: readonly HelpTopic[]; onChange: (topics: HelpTopic[]) => void }) {
  return (
    <View style={styles.rows}>
      {options.map((topic) => (
        <OptionCard
          key={topic}
          many
          testID={`help-topic-${topic}`}
          icon={TOPIC_ICON[topic]}
          title={copy.feelGood.topics[topic].label}
          detail={copy.feelGood.topics[topic].detail}
          selected={value.includes(topic)}
          onPress={() => {
            playHaptic('select');
            onChange(value.includes(topic) ? value.filter((x) => x !== topic) : [...value, topic]);
          }}
        />
      ))}
    </View>
  );
}

const styles = sheet(() => ({
  rows: { gap: spacing.sm },
  weekRow: { flexDirection: 'row', alignItems: 'center' },
  weekName: { width: size.feelWeekName },
  weekCell: { flex: 1, minHeight: size.feelWeekDot, alignItems: 'center', justifyContent: 'center' },
  weekDot: { backgroundColor: color.accent },
  weekDotNone: { backgroundColor: color.track },
}));
