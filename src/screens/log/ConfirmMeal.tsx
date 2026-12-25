// The confirm step for every way in: the estimated portion to confirm or adjust
// in one tap, then "Log it". Nothing is logged until the user taps it. A snapped
// meal leads with its photo, which says where it stays and can be left out. The
// scan's answer can be made right here: bigger or smaller, how much of it they
// had, or Edit for the name and the numbers. It says when it remembered a fix.
// A dish from a menu asks half, whole or another amount.

import { type ReactNode, useState } from 'react';
import { Pressable, View } from 'react-native';

import { SERVING_STEPS } from '@core/meals.ts';
import { sameDish, type ScanFix } from '@core/scanFixes.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { Glints } from '@/components/BeingRead.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { PhotoFrame } from '@/components/DishPhoto.tsx';
import { FreshLightChip } from '@/components/FreshLight.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PopIn } from '@/components/PopIn.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { copy, formatGrams, formatServings } from '@/copy/en-US.ts';
import { type SnappedPhoto, useFreshLight } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { chosenPortion, type ConfirmChoice, type ConfirmItem, FIRST_CHOICE } from '@/log/foods.ts';

import { PlateSizer } from './PlateSizer.tsx';

/** How much of a plate they had: one row, since the size of the plate is its own question. */
const HAD_STEPS: readonly number[] = [0.25, 0.5, 0.75, 1, 2];

export function confirmTotals(item: ConfirmItem, choice: ConfirmChoice) {
  const portion = chosenPortion(item, choice);
  return {
    calories: Math.round(portion.caloriesPerServing * choice.servings),
    protein: Math.round(portion.proteinGPerServing * choice.servings * 10) / 10,
  };
}

function Chip({ label, selected, onPress, testID, quarter = false, third = false, fifth = false }: { label: string; selected: boolean; onPress: () => void; testID?: string; quarter?: boolean; third?: boolean; fifth?: boolean }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      aria-checked={selected}
      onPress={onPress}
      style={[styles.chip, quarter ? styles.quarter : null, third ? styles.third : null, fifth ? styles.fifth : null, { borderColor: selected ? color.accent : color.border, backgroundColor: selected ? color.accentSoft : color.surface }]}
    >
      <AppText variant="small" weight={selected ? 'semibold' : 'medium'} align="center">
        {label}
      </AppText>
    </Pressable>
  );
}

/** Every amount but the two that have their own chip. */
const OTHER_STEPS: readonly number[] = SERVING_STEPS.filter((s) => s !== 0.5 && s !== 1);

/** How much of a dish: half, whole, or another amount from a second row. */
function DishAmount({ servings, onChange }: { servings: number; onChange: (servings: number) => void }) {
  const custom = OTHER_STEPS.includes(servings);
  const [asked, setAsked] = useState(custom);
  return (
    <>
      <View style={[styles.chips, styles.steps]}>
        <Chip fifth testID="confirm-half" label={copy.menu.half} selected={servings === 0.5} onPress={() => onChange(0.5)} />
        <Chip fifth testID="confirm-whole" label={copy.menu.whole} selected={servings === 1} onPress={() => onChange(1)} />
        <Chip fifth testID="confirm-other" label={copy.menu.other} selected={custom} onPress={() => setAsked(true)} />
      </View>
      {asked || custom ? (
        <PopIn style={[styles.chips, styles.steps]}>
          {OTHER_STEPS.map((step) => (
            <Chip key={step} third testID={`confirm-servings-${step}`} label={formatServings(step)} selected={step === servings} onPress={() => onChange(step)} />
          ))}
        </PopIn>
      ) : null}
    </>
  );
}

/** Around the protein number, as it's counted. */
const AROUND: readonly { x: number; y: number; scale: number }[] = [
  { x: 0.12, y: 0.3, scale: 0.8 },
  { x: 0.86, y: 0.22, scale: 1 },
  { x: 0.9, y: 0.66, scale: 0.6 },
];

/** What the meal comes to, protein first: the numbers roll as the portion changes, and count up when the scan has just read them. */
function Totals({ calories, protein, arrived }: { calories: number; protein: number; arrived: boolean }) {
  // Counting up waits for the name. A change to the portion shows right away.
  const [first] = useState({ calories, protein });
  const wait = arrived && first.calories === calories && first.protein === protein ? duration.normal : 0;
  return (
    <Card style={styles.totals}>
      <View style={styles.totalsRow} accessible accessibilityLabel={copy.home.mealNumbers(calories, protein)} accessibilityLiveRegion="polite" testID="confirm-totals">
        <View style={styles.total}>
          {arrived ? <Glints spots={AROUND} once testID="confirm-glints" /> : null}
          <RollingNumber
            value={Math.round(protein)}
            from={arrived ? 0 : undefined}
            format={formatGrams}
            delayMs={wait}
            variant="display"
            weight="bold"
            tone="protein"
            align="center"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.tails}
            testID="confirm-protein"
          />
          <AppText variant="small" weight="semibold" tone="secondary" align="center">
            {copy.log.resultProtein}
          </AppText>
        </View>
        <View style={styles.rule} />
        <View style={styles.total}>
          <RollingNumber value={calories} from={arrived ? 0 : undefined} delayMs={wait} variant="headline" weight="semibold" align="center" numberOfLines={1} adjustsFontSizeToFit testID="confirm-calories" />
          <AppText variant="small" weight="semibold" tone="secondary" align="center">
            {copy.log.resultCalories}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

/** What it remembered from last time, and the way back to what the scan says today. */
function LastTime({ fix, item, onUseScan }: { fix: ScanFix; item: ConfirmItem; onUseScan: () => void }) {
  const line = fix.kind === 'size' ? copy.scan.sameSize : sameDish(fix.seen, item.name) ? copy.scan.same : copy.scan.changed(fix.seen);
  return (
    <View style={styles.last} testID="confirm-last">
      <Icon name="repeat" tint={color.accent} small />
      <View style={styles.lastWords}>
        <AppText variant="small" weight="semibold">
          {line}
        </AppText>
        <TextLink inline testID="confirm-use-scan" label={copy.scan.useScan} onPress={onUseScan} />
      </View>
    </View>
  );
}

/** The meal's name: it pops in when the scan has just found it. */
function Title({ arrived, children }: { arrived: boolean; children: ReactNode }) {
  return arrived ? <PopIn style={[styles.title, styles.fromLeft]}>{children}</PopIn> : <View style={styles.title}>{children}</View>;
}

export function ConfirmMeal({
  item,
  choice,
  onChange,
  photo = null,
  photoKept = true,
  onLeavePhotoOut,
  onEdit,
  last = null,
  onUseScan,
  willRemember = false,
  arrived = false,
}: {
  item: ConfirmItem;
  choice: ConfirmChoice;
  onChange: (choice: ConfirmChoice) => void;
  /** The photo just taken, which goes with this meal. */
  photo?: SnappedPhoto | null;
  /** Off when photos aren't kept: it shows here, then it's gone. */
  photoKept?: boolean;
  onLeavePhotoOut?: () => void;
  /** Opens the name and the numbers to fix (photos only). */
  onEdit?: () => void;
  /** The fix from last time it opened with. */
  last?: ScanFix | null;
  onUseScan?: () => void;
  /** What they changed will be there next time. */
  willRemember?: boolean;
  /** The scan has just read it, so its name and numbers arrive. */
  arrived?: boolean;
}) {
  // Stage 45: with numbers off, no calories or grams before it's logged.
  const numbersOff = useNumbersOff();
  const totals = confirmTotals(item, choice);
  const freshLight = useFreshLight();
  const scanned = item.source === 'photo';
  const fromMenu = item.source === 'menu';
  const portion = chosenPortion(item, choice);
  const steps = scanned && HAD_STEPS.includes(choice.servings) ? HAD_STEPS : SERVING_STEPS;
  return (
    <View style={styles.wrap} testID="confirm-meal">
      {photo ? (
        <PhotoFrame uri={photo.uri} fresh={freshLight ? photo.fresh : null} label={copy.photos.of(item.name)} height={size.photoSnapped} testID="confirm-photo">
          {photoKept ? (
            <>
              {photo.fresh ? <FreshLightChip on={freshLight} testID="confirm-photo-light" /> : null}
              <View style={styles.stays} testID="confirm-photo-stays">
                <Icon name="lock-closed" small />
                <AppText variant="caption" weight="semibold">
                  {copy.photos.onlyHere}
                </AppText>
              </View>
              <Pressable
                testID="confirm-photo-out"
                accessibilityRole="button"
                accessibilityLabel={copy.photos.leaveOut}
                hitSlop={size.hitSlop}
                onPress={onLeavePhotoOut}
                style={({ pressed }) => [styles.out, { opacity: pressed ? opacity.pressed : opacity.full }]}
              >
                <Icon name="close" small />
              </Pressable>
            </>
          ) : null}
        </PhotoFrame>
      ) : null}
      <View style={styles.name}>
        <Title arrived={arrived}>
          <AppText variant="title" weight="bold">
            {item.name}
          </AppText>
          {scanned ? (
            <AppText tone="secondary" testID="confirm-portion">
              {portion.label}
            </AppText>
          ) : null}
          {item.printedName ? (
            <AppText tone="secondary" testID="confirm-printed-name">
              {item.printedName}
            </AppText>
          ) : null}
        </Title>
        {onEdit ? (
          <Pressable
            testID="confirm-edit"
            accessibilityRole="button"
            accessibilityLabel={numbersOff ? copy.scan.editLabelQuiet : copy.scan.editLabel}
            onPress={onEdit}
            style={({ pressed }) => [styles.edit, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <Icon name="pencil" tint={color.accent} small />
            <AppText variant="small" weight="semibold">
              {copy.scan.edit}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {last && onUseScan ? <LastTime fix={last} item={item} onUseScan={onUseScan} /> : null}
      {item.isEstimate ? (
        <AppText variant="small" tone="secondary" testID="confirm-estimate">
          {item.printedCalories && !numbersOff ? copy.menu.printedCalories : copy.log.estimate}
        </AppText>
      ) : null}
      {numbersOff ? null : <Totals calories={totals.calories} protein={totals.protein} arrived={arrived} />}

      {scanned ? <PlateSizer name={item.name} size={choice.size} onChange={(next) => onChange({ ...choice, size: next })} /> : null}

      {scanned || fromMenu ? null : item.portions.length > 1 ? (
        <View style={styles.group}>
          <AppText variant="small" weight="semibold">
            {copy.log.portionLabel}
          </AppText>
          <View style={styles.chips}>
            {item.portions.map((p, i) => (
              <Chip
                key={`${p.label}-${i}`}
                testID={`portion-${i}`}
                label={p.label}
                selected={i === choice.portionIndex}
                onPress={() => onChange({ ...choice, portionIndex: i })}
              />
            ))}
          </View>
        </View>
      ) : (
        <AppText tone="secondary">{item.portions[0]?.label}</AppText>
      )}

      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {scanned ? copy.scan.had : copy.log.howMuch}
        </AppText>
        {fromMenu ? (
          <DishAmount servings={choice.servings} onChange={(servings) => onChange({ ...choice, servings })} />
        ) : (
          <View style={[styles.chips, styles.steps]}>
            {steps.map((step) => (
              <Chip
                key={step}
                testID={`confirm-servings-${step}`}
                quarter={steps === SERVING_STEPS}
                fifth={steps === HAD_STEPS}
                label={steps === SERVING_STEPS || step < 1 ? formatServings(step) : step === 1 ? copy.scan.hadAll : copy.scan.hadTwice}
                selected={step === choice.servings}
                onPress={() => onChange({ ...choice, servings: step })}
              />
            ))}
          </View>
        )}
      </View>

      {willRemember ? (
        <View style={styles.remember} testID="confirm-remember" accessibilityLiveRegion="polite">
          <Icon name="bookmark" tint={color.accent} small />
          <AppText variant="small" weight="semibold" tone="secondary" style={styles.lastWords}>
            {copy.scan.willRemember}
          </AppText>
        </View>
      ) : null}

      {numbersOff ? (
        <AppText weight="semibold" tone="secondary" testID="confirm-totals">
          {copy.calm.logQuiet}
        </AppText>
      ) : null}
    </View>
  );
}

/** Keeps a confirm choice per item; resets when the item changes. */
export function useConfirmChoice(): [ConfirmChoice, (c: ConfirmChoice) => void, () => void] {
  const [choice, setChoice] = useState<ConfirmChoice>(FIRST_CHOICE);
  return [choice, setChoice, () => setChoice(FIRST_CHOICE)];
}

const styles = sheet(() => ({
  wrap: { gap: spacing.md },
  group: { gap: spacing.sm },
  name: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  title: { flex: 1, gap: spacing.xxs },
  fromLeft: { transformOrigin: 'left' },
  edit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  last: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radius.box,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.goldSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  lastWords: { flex: 1 },
  remember: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stays: {
    position: 'absolute',
    left: spacing.md,
    bottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  out: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: size.iconLg,
    height: size.iconLg,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totals: { paddingVertical: spacing.md },
  totalsRow: { flexDirection: 'row', alignItems: 'stretch' },
  total: { flex: 1, justifyContent: 'flex-end', gap: spacing.xxs, paddingHorizontal: spacing.sm },
  /** Room for the tail of the "g", which a one-line text would cut off. */
  tails: { paddingBottom: spacing.xs, marginBottom: -spacing.xs },
  rule: { width: size.hairline, backgroundColor: color.border },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  steps: { gap: spacing.xs },
  /** Eight steps in two even rows of four. */
  quarter: { flexGrow: 1, flexBasis: '22%', paddingHorizontal: spacing.xs },
  third: { flexGrow: 1, flexBasis: '30%', paddingHorizontal: spacing.xs },
  fifth: { flex: 1, paddingHorizontal: spacing.xs },
  chip: {
    minHeight: size.touchMin,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
