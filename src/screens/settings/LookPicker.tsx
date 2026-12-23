// "Your look": rings or the liquid orb, and a color theme, with a live preview.
// Saved at once (and put back if the save fails), like the other preferences.

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { EnergyRings } from '@/components/EnergyRings.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LiquidOrb } from '@/components/LiquidOrb.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { CALORIE_VIEWS, type CalorieView, HOME_STYLES, type HomeStyle, isThemeUnlocked, THEME_NAMES, THEME_UNLOCK_LEVEL } from '@/theme/look.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing, type ThemeName, themes, wornLook } from '@/theme/tokens.ts';

const PREVIEW = { energy: 0.62, protein: 0.48 };

export function LookPicker({
  homeStyle,
  calorieView = 'protein_first',
  onCalorieView,
  theme,
  level,
  onStyle,
  onTheme,
}: {
  homeStyle: HomeStyle;
  /** What leads on Home (Stage 29). */
  calorieView?: CalorieView;
  onCalorieView?: (view: CalorieView) => void;
  theme: ThemeName;
  /** The user's level: some looks unlock as it rises. */
  level: number;
  onStyle: (style: HomeStyle) => void;
  onTheme: (theme: ThemeName) => void;
}) {
  const colors = themes[theme];
  const names = copy.settings.lookThemes[wornLook()];
  return (
    <View style={styles.wrap} testID="look-picker">
      <View style={styles.preview} testID={`look-preview-${homeStyle}-${theme}`} importantForAccessibility="no-hide-descendants">
        {homeStyle === 'orb' ? (
          <LiquidOrb key={theme} energy={PREVIEW.energy} protein={PREVIEW.protein} diameter={size.lookPreview} theme={colors} fromEmpty />
        ) : (
          <EnergyRings
            key={`${theme}-${calorieView}`}
            energy={PREVIEW.energy}
            protein={PREVIEW.protein}
            diameter={size.lookPreview}
            theme={colors}
            lead={calorieView === 'classic' ? 'energy' : 'protein'}
            fromEmpty
          />
        )}
      </View>
      {onCalorieView ? (
        <View style={styles.group}>
          <AppText variant="small" weight="semibold">
            {copy.settings.lookLeadLabel}
          </AppText>
          <Segmented
            testID="calorie-view"
            options={CALORIE_VIEWS.map((v) => ({ value: v, label: copy.settings.lookLeads[v], icon: v === 'classic' ? 'flash' : v === 'protein_only' ? 'barbell' : 'nutrition' }))}
            value={calorieView}
            onChange={onCalorieView}
          />
          <AppText variant="caption" tone="secondary" testID="calorie-view-hint">
            {copy.settings.lookLeadHints[calorieView]}
          </AppText>
        </View>
      ) : null}
      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.settings.lookStyleLabel}
        </AppText>
        <Segmented
          testID="home-style"
          options={HOME_STYLES.map((s) => ({ value: s, label: copy.settings.lookStyles[s], icon: s === 'orb' ? 'water' : 'aperture' }))}
          value={homeStyle}
          onChange={onStyle}
        />
      </View>
      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.settings.lookThemeLabel}
        </AppText>
        <View style={styles.swatches} accessibilityRole="radiogroup">
          {THEME_NAMES.map((name) => {
            const selected = name === theme;
            const open = isThemeUnlocked(name, level);
            const needs = THEME_UNLOCK_LEVEL[name] ?? 1;
            return (
              <Pressable
                key={name}
                testID={`theme-${name}`}
                accessibilityRole="radio"
                accessibilityState={{ selected, disabled: !open }}
                aria-checked={selected}
                aria-disabled={!open}
                accessibilityLabel={open ? names[name] : copy.settings.lookLockedLabel(names[name], needs)}
                disabled={!open}
                onPress={() => {
                  if (!selected) playHaptic('select');
                  onTheme(name);
                }}
                style={styles.swatchItem}
              >
                <View style={[styles.swatchRing, { borderColor: selected ? color.text : 'transparent' }]}>
                  <LinearGradient colors={themes[name].energy} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.swatch, open ? null : styles.locked]}>
                    {selected ? <Icon name="checkmark" tint={color.onPrimary} /> : null}
                    {!open ? <Icon name="lock-closed" tint={color.onPrimary} /> : null}
                  </LinearGradient>
                </View>
                <AppText variant="caption" weight={selected ? 'bold' : 'semibold'} tone={selected ? 'default' : open ? 'muted' : 'gold'}>
                  {open ? names[name] : copy.settings.lookLocked(needs)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.lg },
  preview: { alignItems: 'center' },
  group: { gap: spacing.sm },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
  locked: { opacity: opacity.muted },
  swatchItem: { alignItems: 'center', gap: spacing.xs, minWidth: size.touchMin },
  swatchRing: { borderWidth: size.borderWidth * 2, borderRadius: radius.pill, padding: spacing.xxs },
  swatch: { width: size.swatch, height: size.swatch, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
}));
