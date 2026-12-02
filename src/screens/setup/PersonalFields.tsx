// Make it yours (Stage 11): a first name, what matters most, and how you eat.
// Used one per card in Setup and together on Settings' Make it yours screen.

import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AVOIDS, type Avoid, DIETS, type Diet, FOCUSES, type Focus, NAME_MAX } from '@core/personal.ts';

import { AppText } from '@/components/AppText.tsx';
import { type IconName } from '@/components/Icon.tsx';
import { OptionCard } from '@/components/OptionCard.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, fontFamily, fontSize, radius, size, spacing } from '@/theme/tokens.ts';

export const FOCUS_ICON: Record<Focus, IconName> = {
  energy: 'flash',
  strength: 'barbell',
  health: 'heart',
  confidence: 'sparkles',
  performance: 'trophy',
};

export function NameField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  return (
    <TextInput
      testID="name-input"
      value={value}
      onChangeText={onChange}
      placeholder={copy.personal.namePlaceholder}
      placeholderTextColor={color.textMuted}
      selectionColor={color.accent}
      cursorColor={color.accent}
      maxLength={NAME_MAX}
      autoCapitalize="words"
      autoComplete="given-name"
      textContentType="givenName"
      returnKeyType="done"
      accessibilityLabel={copy.personal.nameLabel}
      style={styles.name}
    />
  );
}

export function FocusField({ value, onChange }: { value: Focus | null; onChange: (focus: Focus) => void }) {
  return (
    <View style={styles.group}>
      {FOCUSES.map((f) => (
        <OptionCard
          key={f}
          testID={`focus-${f}`}
          icon={FOCUS_ICON[f]}
          title={copy.personal.focus[f].label}
          detail={copy.personal.focus[f].detail}
          selected={value === f}
          onPress={() => onChange(f)}
        />
      ))}
    </View>
  );
}

export function EatingField({
  diet,
  avoid,
  onDiet,
  onAvoid,
}: {
  diet: Diet;
  avoid: readonly Avoid[];
  onDiet: (diet: Diet) => void;
  onAvoid: (avoid: Avoid[]) => void;
}) {
  return (
    <View style={styles.group}>
      <AppText variant="small" weight="semibold">
        {copy.personal.dietLabel}
      </AppText>
      <Segmented testID="diet" columns={2} options={DIETS.map((d) => ({ value: d, label: copy.personal.diets[d] }))} value={diet} onChange={onDiet} />
      <AppText variant="small" weight="semibold">
        {copy.personal.avoidLabel}
      </AppText>
      <View style={styles.chips}>
        {AVOIDS.map((a) => {
          const on = avoid.includes(a);
          return (
            <Pressable
              key={a}
              testID={`avoid-${a}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              onPress={() => {
                playHaptic('select');
                onAvoid(on ? avoid.filter((x) => x !== a) : AVOIDS.filter((x) => x === a || avoid.includes(x)));
              }}
              style={[styles.chip, on && styles.chipOn]}
            >
              <AppText variant="small" weight={on ? 'extrabold' : 'medium'} tone={on ? 'default' : 'muted'}>
                {on ? `✓ ${copy.personal.avoids[a]}` : copy.personal.avoids[a]}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  name: {
    minHeight: size.buttonHeight,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.title,
    fontFamily: fontFamily.extrabold,
    paddingHorizontal: spacing.lg,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: size.touchMin,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
  },
  chipOn: { borderColor: color.accent, backgroundColor: color.accentSoft },
});
