// Women part 2: Time for you. The week's bouquet, one kind thing, a breath with
// the flower, and one good thing to keep, with the ones kept before. Everything
// here stays on this phone. No streaks, no points: a week with one flower is a
// bouquet too.

import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { toAppDay, weekStart } from '@core/days.ts';
import { bouquetOf, cleanNote, goodThings, kindDay, NOTE_MAX, pastBouquets } from '@core/kindness.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { Bouquet } from '@/components/Bouquet.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { OpeningFlower } from '@/components/OpeningFlower.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { TextField } from '@/components/TextField.tsx';
import { copy } from '@/copy/en-US.ts';
import { useFeelGood } from '@/feelGood/feelGood.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { deleteGoodThing, saveGoodThing, undoKindThing, useKind } from '@/kind/kind.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useProfile } from '@/profile/profile.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, flowerOpen, opacity, size, spacing } from '@/theme/tokens.ts';

import { dayName, doneLine, GoodThingBack, kindDone, KindThing } from './parts.tsx';

const MINUTE_MS = 60_000;
/** Good things shown before "See more", and earlier bouquets. */
const NOTES_SHOWN = 3;
const PAST_SHOWN = 4;

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** The way in to breathing, with its flower. */
function BreatheCard() {
  const [open] = useState(() => new Animated.Value(flowerOpen.resting));
  return (
    <Pressable
      testID="for-you-breathe"
      accessibilityRole="button"
      accessibilityLabel={`${copy.kind.breatheTitle}. ${copy.kind.breatheCard}`}
      onPress={() => {
        playHaptic('select');
        router.push('/breathe');
      }}
      style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
    >
      <Card style={styles.breathe}>
        <OpeningFlower open={open} side={size.flowerRow} />
        <View style={styles.breatheWords}>
          <AppText variant="bodyLarge" weight="semibold">
            {copy.kind.breatheTitle}
          </AppText>
          <AppText variant="small" tone="secondary">
            {copy.kind.breatheCard}
          </AppText>
        </View>
        <Icon name="chevron-forward" tint={color.textMuted} small />
      </Card>
    </Pressable>
  );
}

/** Today's good thing: a line to write, or the one they kept. */
function GoodThing({ today, note }: { today: LocalDate; note: string | null }) {
  const [text, setText] = useState<string | null>(null);
  const writing = note === null || text !== null;
  if (!writing) {
    return (
      <FadeIn style={styles.block}>
        <AppText variant="small" weight="semibold" tone="accent">
          {copy.kind.noteSaved}
        </AppText>
        <AppText variant="bodyLarge" weight="medium" testID="good-thing">
          {note}
        </AppText>
        <TextLink inline testID="good-thing-change" label={copy.kind.noteChange} onPress={() => setText(note)} />
      </FadeIn>
    );
  }
  const value = text ?? '';
  return (
    <View style={styles.block}>
      <TextField
        tall
        testID="good-thing-field"
        accessibilityLabel={copy.kind.noteLabel}
        placeholder={copy.kind.notePlaceholder}
        maxLength={NOTE_MAX}
        value={value}
        onChangeText={setText}
      />
      <SecondaryButton
        testID="good-thing-save"
        label={copy.kind.noteSave}
        disabled={cleanNote(value) === null}
        onPress={() => {
          playHaptic('milestone');
          void saveGoodThing(today, value);
          setText(null);
        }}
      />
      {note !== null ? <TextLink inline testID="good-thing-cancel" label={copy.kind.noteCancel} onPress={() => setText(null)} /> : null}
    </View>
  );
}

/** The good things from before, newest first. */
function Kept({ notes, today }: { notes: { date: LocalDate; note: string }[]; today: LocalDate }) {
  const [all, setAll] = useState(false);
  // Their own words: a second tap before one goes for good.
  const [asking, setAsking] = useState<LocalDate | null>(null);
  const shown = all ? notes : notes.slice(0, NOTES_SHOWN);
  const more = notes.length - shown.length;
  return (
    <Card testID="good-things">
      {shown.map(({ date, note }, i) => (
        <View key={date} style={[styles.kept, i > 0 ? styles.divided : null]} testID={`good-thing-${date}`}>
          <AppText>{note}</AppText>
          <View style={styles.keptFoot}>
            <AppText variant="small" tone="secondary" style={styles.flex}>
              {dayName(date)}
            </AppText>
            {asking === date ? (
              <>
                <TextLink inline testID={`good-thing-keep-${date}`} label={copy.kind.noteCancel} onPress={() => setAsking(null)} />
                <TextLink
                  inline
                  testID={`good-thing-sure-${date}`}
                  label={copy.kind.noteDeleteSure}
                  onPress={() => {
                    playHaptic('select');
                    setAsking(null);
                    void deleteGoodThing(date, today);
                  }}
                />
              </>
            ) : (
              <TextLink inline testID={`good-thing-delete-${date}`} label={copy.kind.noteDelete} accessibilityLabel={copy.kind.noteDeleteLabel(note)} onPress={() => setAsking(date)} />
            )}
          </View>
        </View>
      ))}
      {more > 0 ? <TextLink inline testID="good-things-more" label={copy.kind.notesMore(more)} onPress={() => setAll(true)} /> : null}
    </Card>
  );
}

export function TimeForYouScreen() {
  const profile = useProfile();
  const feelGood = useFeelGood();
  const data = useKind();
  const timeZone = useTimeZone();
  const { date: today, minutes } = toAppDay(useNow(MINUTE_MS), timeZone);
  if (!profile) return <Redirect href="/" />;
  if (!data.loaded || !feelGood.loaded) return <HoldingScreen title={copy.kind.title} line={copy.kind.line} />;

  const day = feelGood.days.find((d) => d.date === today) ?? null;
  const { blooms } = bouquetOf(data.days, weekStart(today));
  const past = pastBouquets(data.days, today, PAST_SHOWN);
  const kept = goodThings(data.days).filter((n) => n.date !== today);

  return (
    <Screen back={goBack} leaveID="for-you-back">
      <ScreenHeader title={copy.kind.title} line={copy.kind.line} testID="for-you-title" />

      <Card testID="for-you-bouquet" style={styles.bouquet}>
        <Bouquet key={blooms.length} blooms={blooms} />
        <View style={styles.bouquetWords}>
          <AppText variant="bodyLarge" weight="semibold" align="center">
            {copy.kind.bouquetTitle}
          </AppText>
          <AppText tone="secondary" align="center" testID="for-you-bouquet-line">
            {blooms.length === 0 ? copy.kind.bouquetEmpty : copy.kind.bouquetLine(blooms.length)}
          </AppText>
        </View>
      </Card>

      <Section title={copy.kind.kindTitle}>
        <Card testID="for-you-kind">
          {kindDone(data, today) ? (
            <FadeIn style={styles.block}>
              <AppText variant="bodyLarge" weight="semibold" testID="kind-done">
                {copy.kind.doneTitle}
              </AppText>
              <AppText tone="secondary">{doneLine(today)}</AppText>
              <TextLink inline testID="kind-undo" label={copy.kind.undo} onPress={() => void undoKindThing(today)} />
            </FadeIn>
          ) : (
            <KindThing today={today} minutes={minutes} day={day} data={data} />
          )}
        </Card>
      </Section>

      <BreatheCard />

      <Section title={copy.kind.noteTitle} line={copy.kind.noteLine}>
        <Card testID="for-you-good-thing" style={styles.good}>
          <GoodThingBack today={today} day={day} data={data} />
          <GoodThing today={today} note={kindDay(data.days, today).note} />
        </Card>
      </Section>

      {kept.length > 0 ? (
        <Section title={copy.kind.notesTitle}>
          <Kept notes={kept} today={today} />
        </Section>
      ) : null}

      {past.length > 0 ? (
        <Section title={copy.kind.pastTitle} testID="for-you-past">
          <Card style={styles.past}>
            {past.map((b) => (
              <View key={b.week} style={styles.pastOne}>
                <Bouquet blooms={b.blooms} side={size.bouquetSmall} />
                <AppText variant="caption" weight="semibold" tone="secondary" align="center" accessibilityLabel={copy.kind.pastWeek(dayName(b.week))}>
                  {dayName(b.week)}
                </AppText>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      <LinkGroup>
        <LinkRow testID="for-you-support" icon="chatbubbles-outline" title={copy.kind.support} line={copy.kind.supportLine} onPress={() => router.push('/support')} />
      </LinkGroup>
      <AppText variant="small" tone="secondary" testID="for-you-private">
        {copy.kind.privateNote}
      </AppText>
    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  block: { gap: spacing.sm },
  bouquet: { alignItems: 'center', gap: spacing.md },
  bouquetWords: { gap: spacing.xxs },
  breathe: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: spacing.md },
  breatheWords: { flex: 1, gap: spacing.xxs },
  good: { gap: spacing.lg },
  kept: { gap: spacing.xs },
  divided: { borderTopWidth: size.hairline, borderTopColor: color.border, paddingTop: spacing.md, marginTop: spacing.xs },
  keptFoot: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  past: { flexDirection: 'row', justifyContent: 'flex-start', gap: spacing.sm },
  pastOne: { flex: 1, alignItems: 'center', gap: spacing.xs },
}));
