// Better help 3: where she is, at the top of the baby page. It asks once (pregnant,
// or the baby is here), takes a date on two wheels, and then says her week, what
// her day makes room for, and what comes next. A due date that has passed never
// means the baby came: she says so herself. "My pregnancy ended" is one step in,
// and puts it all away quietly. Nothing here is sent anywhere except the plan's own
// "pregnant or breastfeeding" answer, and it says so before she saves.

import { useState } from 'react';
import { View } from 'react-native';

import { babyNow, type BabyNow, type BabyPlan, birthDateFor, dueDateFor, PREGNANCY_DAYS, stageKcal } from '@core/baby.ts';
import { addDays } from '@core/days.ts';
import type { LocalDate } from '@core/types.ts';

import { fitPlanToStage, profileForStage, saveStage } from '@/baby/stage.ts';
import { stageName, stageTitle } from '@/baby/words.ts';
import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { OptionCard } from '@/components/OptionCard.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { WheelPicker } from '@/components/WheelPicker.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import type { Profile } from '@/profile/profile.ts';
import { shortDay } from '@/report/reportView.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

type Step = 'ask' | 'due' | 'born' | 'end';

/** The three trimesters, as wide as they are long. */
const PARTS = [14, 14, 12] as const;
const WEEKS = PREGNANCY_DAYS / 7;

/** Forty weeks as one line in three parts, filled up to hers. */
function WeeksBar({ week }: { week: number }) {
  return (
    <View style={styles.bar} testID="baby-weeks" accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: WEEKS, now: Math.min(week, WEEKS) }}>
      {PARTS.map((weeks, i) => {
        const before = PARTS.slice(0, i).reduce((sum, w) => sum + w, 0);
        const share = Math.min(1, Math.max(0, (week - before) / weeks));
        return (
          <View key={before} style={[styles.part, { flex: weeks }]}>
            <View style={[styles.fill, { width: `${Math.round(share * 100)}%` }]} />
          </View>
        );
      })}
    </View>
  );
}

/** A month and a day on two wheels. The year is worked out from which one fits. */
function DateWheels({ name, value, picked, onChange }: { name: string; value: { month: number; day: number }; picked: boolean; onChange: (next: { month: number; day: number }) => void }) {
  const months = copy.monthsLong.map((label, i) => ({ value: String(i + 1), label }));
  const last = new Date(Date.UTC(2028, value.month, 0)).getUTCDate();
  const days = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));
  const set = (month: number, day: number) => onChange({ month, day: Math.min(day, new Date(Date.UTC(2028, month, 0)).getUTCDate()) });
  return (
    <View style={styles.wheels}>
      <View style={styles.month}>
        <WheelPicker testID="baby-month" items={months} value={String(value.month)} picked={picked} onChange={(v) => set(Number(v), value.day)} accessibilityLabel={`${name} ${copy.baby.month}`} />
      </View>
      <View style={styles.day}>
        <WheelPicker testID="baby-day" items={days} value={String(Math.min(value.day, last))} picked={picked} onChange={(v) => set(value.month, Number(v))} accessibilityLabel={`${name} ${copy.baby.day}`} />
      </View>
    </View>
  );
}

const partsOf = (date: LocalDate) => ({ month: Number(date.slice(5, 7)), day: Number(date.slice(8, 10)) });

/** What saving does to her plan, said before she saves. */
function planLine(profile: Profile, plan: BabyPlan): string | null {
  const next = profileForStage(profile, plan);
  if (!next) return null;
  if (!next.pregnantOrBreastfeeding) return copy.baby.planOff;
  return next.goal === profile.goal ? copy.baby.planOn : copy.baby.planOnMaintain;
}

function Notes({ line }: { line: string | null }) {
  return (
    <AppText variant="small" tone="secondary" testID="baby-notes">
      {[line, copy.baby.dateStays].filter(Boolean).join(' ')}
    </AppText>
  );
}

function DueStep({ profile, today, plan, onSave, onCancel }: { profile: Profile; today: LocalDate; plan: BabyPlan | null; onSave: (plan: BabyPlan) => void; onCancel: () => void }) {
  const t = copy.baby;
  const had = plan?.kind === 'expecting' ? plan.due : null;
  const [value, setValue] = useState(partsOf(had ?? addDays(today, PREGNANCY_DAYS / 2)));
  const [picked, setPicked] = useState(had !== null);
  const due = dueDateFor(value.month, value.day, today);
  const now = due ? babyNow({ kind: 'expecting', due }, today) : null;
  return (
    <FadeIn style={styles.block}>
      <AppText variant="bodyLarge" weight="semibold" accessibilityRole="header">
        {t.dueAsk}
      </AppText>
      <DateWheels
        name={t.dueAsk}
        value={value}
        picked={picked}
        onChange={(next) => {
          setPicked(true);
          setValue(next);
        }}
      />
      <AppText weight="semibold" tone={picked && due ? 'accent' : 'muted'} align="center" accessibilityLiveRegion="polite" testID="baby-date-line">
        {!picked ? copy.setup.spinHint : now && now.kind === 'expecting' ? stageTitle(now) : t.tooFar}
      </AppText>
      <Notes line={planLine(profile, { kind: 'expecting', due: null })} />
      <PrimaryButton testID="baby-save" label={t.save} disabled={!picked || !due} onPress={() => onSave({ kind: 'expecting', due })} />
      <View style={styles.links}>
        <TextLink inline testID="baby-no-date" label={t.noDate} onPress={() => onSave({ kind: 'expecting', due: null })} />
        <TextLink inline tone="muted" testID="baby-cancel" label={t.cancel} onPress={onCancel} />
      </View>
    </FadeIn>
  );
}

function BornStep({ profile, today, plan, onSave, onCancel }: { profile: Profile; today: LocalDate; plan: BabyPlan | null; onSave: (plan: BabyPlan) => void; onCancel: () => void }) {
  const t = copy.baby;
  const had = plan?.kind === 'born' ? plan : null;
  const [value, setValue] = useState(partsOf(had?.on ?? today));
  const [picked, setPicked] = useState(had !== null);
  const [feeding, setFeeding] = useState<'yes' | 'no' | null>(had ? (had.feeding ? 'yes' : 'no') : null);
  const on = birthDateFor(value.month, value.day, today);
  const next: BabyPlan | null = on && feeding ? { kind: 'born', on, feeding: feeding === 'yes' } : null;
  const now = on ? babyNow({ kind: 'born', on, feeding: feeding === 'yes' }, today) : null;
  return (
    <FadeIn style={styles.block}>
      <AppText variant="bodyLarge" weight="semibold" accessibilityRole="header">
        {t.bornAsk}
      </AppText>
      <DateWheels
        name={t.bornAsk}
        value={value}
        picked={picked}
        onChange={(v) => {
          setPicked(true);
          setValue(v);
        }}
      />
      <AppText weight="semibold" tone={picked ? 'accent' : 'muted'} align="center" accessibilityLiveRegion="polite" testID="baby-date-line">
        {picked && now?.kind === 'born' ? stageTitle(now) : copy.setup.spinHint}
      </AppText>
      <AppText weight="semibold">{t.feedingAsk}</AppText>
      <Segmented
        testID="baby-feeding"
        options={[
          { value: 'yes', label: t.feedingYes },
          { value: 'no', label: t.feedingNo },
        ]}
        value={feeding}
        onChange={setFeeding}
      />
      <Notes line={next ? planLine(profile, next) : null} />
      <PrimaryButton testID="baby-save" label={t.save} disabled={!picked || !next} onPress={() => next && onSave(next)} />
      <View style={styles.links}>
        <TextLink inline tone="muted" testID="baby-cancel" label={t.cancel} onPress={onCancel} />
      </View>
    </FadeIn>
  );
}

/** Her plan says something else: her numbers haven't moved, and one tap fixes it. */
export function PlanMismatch({ profile, plan }: { profile: Profile; plan: BabyPlan }) {
  const t = copy.baby;
  const [failed, setFailed] = useState(false);
  if (!profileForStage(profile, plan)) return null;
  return (
    <View style={styles.block} testID="baby-plan">
      <AppText variant="small" tone="secondary">
        {failed ? t.planFailed : t.planWrong}
      </AppText>
      <SecondaryButton
        testID="baby-plan-fix"
        label={t.planFix}
        onPress={() => {
          playHaptic('select');
          void fitPlanToStage(plan).then((ok) => setFailed(!ok));
        }}
      />
    </View>
  );
}

/** More food at this stage, in her numbers or, with numbers off, in words. */
function Extra({ now }: { now: BabyNow }) {
  const t = copy.baby;
  const numbersOff = useNumbersOff();
  const kcal = stageKcal(now);
  if (kcal === 0) {
    return now.kind === 'expecting' && now.stage === 'first' ? (
      <AppText variant="small" tone="secondary" testID="baby-extra">
        {t.extraFirst}
      </AppText>
    ) : null;
  }
  return (
    <View testID="baby-extra">
      <AppText variant="small" weight="semibold">
        {t.extraTitle}
      </AppText>
      <AppText variant="small" tone="secondary">
        {numbersOff ? t.extraQuiet : t.extra(kcal)}
      </AppText>
    </View>
  );
}

export function StageCard({ profile, plan, today }: { profile: Profile; plan: BabyPlan | null; today: LocalDate }) {
  const t = copy.baby;
  const [step, setStep] = useState<Step | null>(null);
  const now = babyNow(plan, today);
  const go = (next: Step | null) => {
    playHaptic('select');
    setStep(next);
  };
  const save = (next: BabyPlan) => {
    playHaptic(next.kind === 'ended' ? 'select' : 'milestone');
    setStep(null);
    void saveStage(next);
  };

  if (step === 'due') {
    return (
      <Card testID="baby-stage">
        <DueStep profile={profile} today={today} plan={plan} onSave={save} onCancel={() => go(null)} />
      </Card>
    );
  }
  if (step === 'born') {
    return (
      <Card testID="baby-stage">
        <BornStep profile={profile} today={today} plan={plan} onSave={save} onCancel={() => go(null)} />
      </Card>
    );
  }
  if (step === 'end') {
    return (
      <Card testID="baby-stage">
        <FadeIn style={styles.block}>
          <View style={styles.words}>
            <AppText variant="bodyLarge" weight="semibold" accessibilityRole="header">
              {t.endedAskTitle}
            </AppText>
            <AppText tone="secondary">{t.endedAskLine}</AppText>
          </View>
          <SecondaryButton testID="baby-end-yes" label={t.endedYes} onPress={() => save({ kind: 'ended' })} />
          <TextLink testID="baby-end-back" label={t.endedBack} onPress={() => go(null)} />
        </FadeIn>
      </Card>
    );
  }
  if (step === 'ask' || !now || now.kind === 'ended') {
    return (
      <Card testID="baby-stage">
        <View style={styles.words}>
          <AppText variant="bodyLarge" weight="semibold" accessibilityRole="header">
            {t.askTitle}
          </AppText>
          <AppText tone="secondary">{t.askLine}</AppText>
        </View>
        <View style={styles.options}>
          <OptionCard testID="baby-pregnant" title={t.pregnant} detail={t.pregnantLine} selected={plan?.kind === 'expecting'} onPress={() => go('due')} />
          <OptionCard testID="baby-born" title={t.born} detail={t.bornLine} selected={plan?.kind === 'born'} onPress={() => go('born')} />
        </View>
        {step === 'ask' ? (
          <View style={styles.links}>
            {plan?.kind === 'expecting' ? <TextLink inline testID="baby-ended" label={t.endedLink} onPress={() => go('end')} /> : null}
            <TextLink inline tone="muted" testID="baby-cancel" label={t.cancel} onPress={() => go(null)} />
          </View>
        ) : null}
      </Card>
    );
  }

  const stage = stageName(now);
  const expecting = now.kind === 'expecting' ? now : null;
  const line = !expecting ? null : expecting.longPast ? t.longPastLine : expecting.dueNow ? t.dueNowLine : expecting.due ? t.due(shortDay(expecting.due)) : t.noDateLine;
  const matches = plan !== null && profileForStage(profile, plan) === null;
  return (
    <Card testID="baby-stage">
      <View style={styles.words}>
        {stage ? (
          <AppText variant="small" weight="semibold" tone="accent" testID="baby-stage-name">
            {stage}
          </AppText>
        ) : null}
        <AppText variant="title" weight="bold" testID="baby-title">
          {stageTitle(now)}
        </AppText>
        {line ? <AppText tone="secondary">{line}</AppText> : null}
      </View>
      {expecting && expecting.week !== null ? <WeeksBar week={expecting.week} /> : null}
      {matches ? <Extra now={now} /> : plan ? <PlanMismatch profile={profile} plan={plan} /> : null}
      {expecting?.dueNow ? <SecondaryButton testID="baby-here" label={t.born} onPress={() => go('born')} /> : null}
      <View style={styles.links}>
        {expecting?.longPast ? <TextLink inline testID="baby-ended" label={t.endedLink} onPress={() => go('end')} /> : null}
        <TextLink inline testID="baby-change" label={t.change} onPress={() => go('ask')} />
      </View>
    </Card>
  );
}

const styles = sheet(() => ({
  block: { gap: spacing.md },
  words: { gap: spacing.xxs },
  options: { gap: spacing.sm },
  links: { gap: spacing.xxs, alignItems: 'flex-start' },
  wheels: { flexDirection: 'row', gap: spacing.sm },
  month: { flex: 2, flexDirection: 'row' },
  day: { flex: 1, flexDirection: 'row' },
  bar: { flexDirection: 'row', gap: spacing.xs },
  part: { height: size.chefBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.accent },
}));
