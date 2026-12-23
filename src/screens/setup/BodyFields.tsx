// Units, sex, the pregnancy question, birth date, weight and height. Shared by
// Setup step 2 (one card at a time, Stage 10) and the Plan editor in Settings
// (all at once), so both apply the same rules. Birthday, height and weight are
// picked on wheels and rulers (BodyPickers.tsx), never typed.

import { View } from 'react-native';

import { ACTIVITY_LEVELS } from '@core/activity.ts';
import { pregnancyQuestionApplies } from '@core/eligibility.ts';
import type { ActivityLevel, LocalDate, Sex } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton } from '@/components/Buttons.tsx';
import { type IconName } from '@/components/Icon.tsx';
import { OptionCard } from '@/components/OptionCard.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { spacing } from '@/theme/tokens.ts';

import { BirthField, HeightField, UnitsField, WeightField } from './BodyPickers.tsx';
import { activityApplies, needsGoalChange, type SetupDraft } from './setupFlow.ts';

const SEXES: Sex[] = ['female', 'male', 'prefer_not_to_say'];
const ACTIVITY_ICON: Record<ActivityLevel, IconName> = {
  sitting: 'desktop-outline',
  light: 'walk-outline',
  active: 'footsteps-outline',
  very_active: 'construct-outline',
};

export interface BodyFieldsProps {
  draft: SetupDraft;
  today: LocalDate;
  onChange: (update: (prev: SetupDraft) => SetupDraft) => void;
}

type Update = BodyFieldsProps['onChange'];

/** Sex, then (where it applies) the pregnancy question, and Maintain or Gain if Lose can't stay. */
export function SexField({ draft, onChange }: { draft: SetupDraft; onChange: Update }) {
  const askPregnancy = draft.sex !== null && pregnancyQuestionApplies(draft.sex);
  const mustPickGoal = needsGoalChange(draft);
  const patch = (fields: Partial<SetupDraft>) => onChange((prev) => ({ ...prev, ...fields }));
  return (
    <View style={styles.group}>
      <Segmented
        testID="sex"
        options={SEXES.map((s) => ({ value: s, label: copy.setup.sexOptions[s] }))}
        value={draft.sex}
        onChange={(sex) => patch({ sex, pregnantOrBreastfeeding: pregnancyQuestionApplies(sex) ? draft.pregnantOrBreastfeeding : false })}
      />
      {askPregnancy ? (
        <View style={styles.group}>
          <Toggle
            testID="pregnant"
            label={copy.setup.pregnancyQuestion}
            value={draft.pregnantOrBreastfeeding}
            onChange={(pregnantOrBreastfeeding) => patch({ pregnantOrBreastfeeding })}
          />
          {draft.pregnantOrBreastfeeding ? (
            <AppText variant="small" tone="secondary">
              {copy.setup.pregnancyDoctorLine}
            </AppText>
          ) : null}
          {mustPickGoal ? (
            <View style={styles.group}>
              <AppText variant="small">{copy.setup.pregnancyPickAnother}</AppText>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <SecondaryButton testID="pick-maintain" label={copy.setup.pickMaintain} onPress={() => patch({ goal: 'maintain' })} />
                </View>
                <View style={styles.flex}>
                  <SecondaryButton testID="pick-gain" label={copy.setup.pickGain} onPress={() => patch({ goal: 'gain' })} />
                </View>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Daily life, not counting workouts. */
export function ActivityField({ draft, onChange, showHint = true }: { draft: SetupDraft; onChange: Update; showHint?: boolean }) {
  return (
    <View style={styles.group} testID="activity">
      {showHint ? (
        <AppText variant="caption" tone="secondary">
          {copy.setup.activityHint}
        </AppText>
      ) : null}
      {ACTIVITY_LEVELS.map((level) => (
        <OptionCard
          key={level}
          testID={`activity-${level}`}
          icon={ACTIVITY_ICON[level]}
          title={copy.setup.activityLevels[level].label}
          detail={copy.setup.activityLevels[level].detail}
          selected={draft.activity === level}
          onPress={() => onChange((prev) => ({ ...prev, activity: level }))}
        />
      ))}
    </View>
  );
}

export function BodyFields({ draft, today, onChange }: BodyFieldsProps) {
  return (
    <>
      <Section label={copy.setup.unitsLabel}>
        <UnitsField draft={draft} onChange={onChange} />
      </Section>
      <Section label={copy.setup.sexLabel}>
        <SexField draft={draft} onChange={onChange} />
      </Section>
      <Section label={copy.setup.birthLabel}>
        <BirthField draft={draft} today={today} onChange={onChange} />
      </Section>
      <Section label={copy.setup.weightLabel}>
        <WeightField draft={draft} onChange={onChange} />
      </Section>
      <Section label={copy.setup.heightLabel}>
        <HeightField draft={draft} onChange={onChange} />
      </Section>
      {activityApplies(draft) ? (
        <Section label={copy.setup.activityLabel}>
          <ActivityField draft={draft} onChange={onChange} />
        </Section>
      ) : null}
    </>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <AppText variant="small" weight="semibold">
        {label}
      </AppText>
      {children}
    </View>
  );
}

const styles = sheet(() => ({
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
}));
