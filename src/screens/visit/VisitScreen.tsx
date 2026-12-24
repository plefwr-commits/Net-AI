// Better help 4: the page she takes to her doctor. The page itself is up top,
// already filled in from the days she noted. Under it: what she wants help with
// most, questions to tap (the first few come from her own days), what she takes,
// and what to take off the page. She can hand over her phone or share a PDF.
//
// Made on the phone and kept there. Nothing is sent, and nothing here is
// counted: opening it, what's on it and sharing it are hers alone.

import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { upcomingVisit } from '@core/careReport.ts';
import { inCrisis } from '@core/coachChat.ts';
import type { LocalDate } from '@core/types.ts';
import { CARE_MAX_CHARS, MAIN_MAX_CHARS, offeredQuestions, OWN_QUESTIONS_MAX, partsWithData, pickedQuestions, QUESTION_MAX_CHARS, type QuestionKey, visitHasDays, type VisitPart, type VisitPrefs } from '@core/visit.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { TextField } from '@/components/TextField.tsx';
import { copy } from '@/copy/en-US.ts';
import { currentLanguage, type Language } from '@/copy/languageState.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { resyncReminders } from '@/reminders/index.ts';
import { reportMaker } from '@/report/makeReport';
import { pageSize } from '@/report/makeTypes.ts';
import { setReportPrefs, useReportPrefs } from '@/report/reportPrefs.ts';
import { longDay, shortDay } from '@/report/reportView.ts';
import { CallLine } from '@/screens/baby/CallLine.tsx';
import { BledLine, SignChip } from '@/screens/cycle/CycleParts.tsx';
import { VisitDay } from '@/screens/report/VisitDay.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { useVisitPage, type VisitNow } from '@/visit/useVisitPage.ts';
import { setVisitPrefs } from '@/visit/visitPrefs.ts';
import { visitHtml } from '@/visit/visitHtml.ts';

import { VisitPaper } from './VisitPaper.tsx';

const t = copy.visit;

function back() {
  if (router.canGoBack()) router.back();
  else router.replace('/health');
}

/** One question, on the page or off it. */
function QuestionRow({ text, on, own = false, onPress, testID }: { text: string; on: boolean; own?: boolean; onPress: () => void; testID: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole={own ? 'button' : 'checkbox'}
      accessibilityState={own ? undefined : { checked: on }}
      aria-checked={own ? undefined : on}
      accessibilityLabel={own ? t.ownRemove(text) : text}
      onPress={() => {
        playHaptic('select');
        onPress();
      }}
      style={({ pressed }) => [styles.question, on ? styles.questionOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <AppText variant="small" weight="semibold" style={styles.flex}>
        {text}
      </AppText>
      <Icon name={own ? 'close' : on ? 'checkmark-circle' : 'add-circle-outline'} tint={on && !own ? color.accent : color.textMuted} small />
    </Pressable>
  );
}

function Questions({ now }: { now: VisitNow }) {
  const { facts, prefs } = now;
  const [draft, setDraft] = useState('');
  const picked = pickedQuestions(facts, prefs);
  const offered = offeredQuestions(facts, prefs);
  const mine = offered.filter((q) => facts.ask.includes(q));
  const others = offered.filter((q) => !facts.ask.includes(q));
  const full = prefs.own.length >= OWN_QUESTIONS_MAX;
  const ready = draft.trim() !== '' && !full;
  const toggle = (q: QuestionKey) => void setVisitPrefs({ picked: picked.includes(q) ? picked.filter((p) => p !== q) : [...picked, q] });
  const add = () => {
    if (!ready) return;
    playHaptic('stepDone');
    void setVisitPrefs({ own: [...prefs.own, draft.trim()] });
    setDraft('');
  };
  const rows = (list: readonly QuestionKey[]) => list.map((q) => <QuestionRow key={q} testID={`visit-ask-${q}`} text={t.page.ask[q]} on={picked.includes(q)} onPress={() => toggle(q)} />);
  return (
    <Section title={t.questionsTitle} line={t.questionsLine}>
      <Card testID="visit-questions">
        {prefs.own.map((q) => (
          <QuestionRow key={q} own on testID={`visit-own-${prefs.own.indexOf(q)}`} text={q} onPress={() => void setVisitPrefs({ own: prefs.own.filter((x) => x !== q) })} />
        ))}
        {full ? (
          <AppText variant="small" tone="secondary" testID="visit-own-full">
            {t.ownFull}
          </AppText>
        ) : (
          <View style={styles.adding}>
            <View style={styles.flex}>
              <TextField
                testID="visit-own-input"
                value={draft}
                onChangeText={setDraft}
                onSubmitEditing={add}
                submitBehavior="submit"
                placeholder={t.ownPlaceholder}
                maxLength={QUESTION_MAX_CHARS}
                returnKeyType="done"
                accessibilityLabel={t.ownPlaceholder}
              />
            </View>
            {ready ? (
              <Pressable testID="visit-own-add" accessibilityRole="button" accessibilityLabel={t.ownAdd} onPress={add} style={({ pressed }) => [styles.add, { opacity: pressed ? opacity.pressed : opacity.full }]}>
                <AppText variant="small" weight="semibold">
                  {t.ownAdd}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        )}
        {mine.length > 0 ? (
          <AppText variant="small" weight="semibold" tone="accent">
            {t.fromDays}
          </AppText>
        ) : null}
        {rows(mine)}
        <AppText variant="small" weight="semibold" tone="accent">
          {t.anyTime}
        </AppText>
        {rows(others)}
      </Card>
    </Section>
  );
}

function VisitDayCard({ today, reminders }: { today: LocalDate; reminders: boolean }) {
  const visit = upcomingVisit(useReportPrefs(), today);
  const web = Platform.OS === 'web';
  const line = visit === null ? null : visit === today ? t.dayToday : web ? t.daySetWeb(longDay(visit)) : reminders ? t.daySet(longDay(visit)) : copy.report.visitRemindersOff;
  return (
    <Section title={t.dayTitle} line={web ? t.dayBodyWeb : t.dayBody}>
      <Card testID="visit-day">
        <VisitDay
          testID="visit-day"
          today={today}
          visit={visit}
          onPick={(day) => {
            playHaptic('select');
            void setReportPrefs({ visit: day, visitPage: day !== null }).then(() => resyncReminders());
          }}
        />
        {line ? (
          <AppText variant="small" weight="semibold" tone="accent" testID="visit-day-line">
            {line}
          </AppText>
        ) : null}
      </Card>
    </Section>
  );
}

function VisitBody({ now }: { now: VisitNow }) {
  const { foods, facts, prefs, page, language } = now;
  const { profile, today, cycle } = foods;
  // The fields keep their own text, so the cursor never jumps; the page follows with every letter.
  const [main, setMain] = useState(prefs.main);
  const [care, setCare] = useState(prefs.care);
  const [making, setMaking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const parts = partsWithData(facts, profile.displayName ?? '');
  const hard = inCrisis([main, care, ...prefs.own].join('. '));
  // Cycle mode, where the dates are, is paused while pregnant or breastfeeding.
  const dates = profile.pregnantOrBreastfeeding !== true && (profile.sex !== 'male' || cycle.on);

  const save = (change: Partial<VisitPrefs>) => void setVisitPrefs(change);
  const togglePart = (part: VisitPart) => {
    playHaptic('select');
    save({ out: prefs.out.includes(part) ? prefs.out.filter((p) => p !== part) : [...prefs.out, part] });
  };

  async function share() {
    if (making) return;
    playHaptic('select');
    setMessage(null);
    setMaking(true);
    // Made again each time, so what she shares is always the page she sees.
    const result = await reportMaker.make(visitHtml(page, pageSize()), pageSize(), t.fileName(shortDay(today)));
    setMaking(false);
    if (!result.ok) setMessage(result.reason === 'update' ? copy.report.needsUpdate : copy.report.failed);
    else if (reportMaker.kind === 'print') setMessage(t.opened);
    else if (result.uri) {
      const outcome = await reportMaker.share(result.uri, t.shareTitle);
      if (outcome === 'unavailable') await reportMaker.print(result.uri);
      else if (outcome === 'failed') setMessage(copy.report.failed);
    }
  }

  return (
    <Screen
      back={back}
      leaveID="visit-back"
      footer={
        <PrimaryButton
          testID="visit-share"
          label={reportMaker.kind === 'print' ? t.shareWeb : t.share}
          busy={making}
          disabled={page.sections.length === 0}
          busyLabel={t.making}
          onPress={() => void share()}
          leading={<Icon name={reportMaker.kind === 'print' ? 'print' : 'share-outline'} tint={color.onPrimary} small />}
        />
      }
    >
      <ScreenHeader title={t.title} line={t.line} testID="visit-title" />
      {facts.call === 'head' ? <CallLine /> : null}
      {facts.call === 'bled' ? <BledLine /> : null}
      <VisitPaper page={page} />
      {visitHasDays(facts) ? null : (
        <Card testID="visit-empty">
          <AppText weight="semibold">{t.emptyTitle}</AppText>
          <AppText variant="small" tone="secondary">
            {t.emptyLine}
          </AppText>
        </Card>
      )}
      {page.sections.length > 0 ? (
        <SecondaryButton
          testID="visit-show"
          label={t.whole}
          onPress={() => {
            playHaptic('select');
            router.push('/visit-page');
          }}
        />
      ) : null}
      {message ? (
        <AppText variant="small" weight="semibold" tone="accent" testID="visit-message" accessibilityLiveRegion="polite">
          {message}
        </AppText>
      ) : null}

      <Section title={t.mainTitle} line={t.mainLine}>
        <TextField
          tall
          testID="visit-main"
          value={main}
          onChangeText={(text) => {
            setMain(text);
            save({ main: text });
          }}
          placeholder={t.mainPlaceholder}
          maxLength={MAIN_MAX_CHARS}
          accessibilityLabel={t.mainTitle}
        />
      </Section>
      {hard ? (
        <Card testID="visit-crisis" raised>
          <AppText>{copy.coachChat.reply.crisis}</AppText>
          <SecondaryButton testID="visit-support" label={copy.coachChat.actions.support} onPress={() => router.push('/support')} />
        </Card>
      ) : null}

      <Questions now={now} />

      <Section title={t.careTitle} line={t.careLine}>
        <TextField
          tall
          testID="visit-care"
          value={care}
          onChangeText={(text) => {
            setCare(text);
            save({ care: text });
          }}
          placeholder={t.carePlaceholder}
          maxLength={CARE_MAX_CHARS}
          accessibilityLabel={t.careTitle}
        />
      </Section>

      {parts.length > 0 ? (
        <Section title={t.partsTitle} line={t.partsLine}>
          <View style={styles.chips} testID="visit-parts">
            {parts.map((part) => (
              <SignChip key={part} testID={`visit-part-${part}`} label={t.parts[part]} on={!prefs.out.includes(part)} onPress={() => togglePart(part)} />
            ))}
          </View>
        </Section>
      ) : null}

      {currentLanguage() === 'es' ? (
        <Section title={t.languageTitle} line={t.languageLine}>
          <Segmented
            testID="visit-language"
            options={(['es', 'en'] as const).map((l) => ({ value: l, label: t.languages[l] }))}
            value={language}
            onChange={(l: Language) => {
              playHaptic('select');
              save({ language: l });
            }}
          />
        </Section>
      ) : null}

      <VisitDayCard today={today} reminders={profile.reminderEnabled} />

      <LinkGroup testID="visit-more">
        {dates ? <LinkRow testID="visit-dates" icon="calendar-outline" title={facts.periods ? t.datesFix : t.datesAdd} line={t.datesLine} onPress={() => router.push('/cycle')} /> : null}
        <LinkRow testID="visit-food" icon="nutrition-outline" title={t.foodRow} line={t.foodLine} onPress={() => router.push({ pathname: '/report', params: { for: 'dietitian' } })} />
      </LinkGroup>

      <View style={styles.privacy}>
        <Icon name="lock-closed" tint={color.textMuted} small />
        <AppText variant="small" tone="secondary" style={styles.flex} testID="visit-privacy">
          {t.privacy}
        </AppText>
      </View>
    </Screen>
  );
}

export function VisitScreen() {
  const now = useVisitPage();
  if (!now) return <Redirect href="/" />;
  if (now.waiting) return <HoldingScreen title={t.title} />;
  if (!now.applies) return <Redirect href="/report" />;
  return <VisitBody now={now} />;
}

/** The page by itself, bigger, to hand over in the room. Nothing else of hers is on this screen. */
export function VisitPageScreen() {
  const now = useVisitPage();
  if (!now) return <Redirect href="/" />;
  if (now.waiting) return <HoldingScreen />;
  if (!now.applies) return <Redirect href="/report" />;
  return (
    <Screen
      close={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/visit');
      }}
      leaveID="visit-page-close"
      flower={false}
    >
      <VisitPaper page={now.page} large />
    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  question: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touchMin,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.box,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  questionOn: { backgroundColor: color.chosen, borderColor: color.borderGold },
  adding: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  add: { minHeight: size.touchMin, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: color.chosen },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
}));
