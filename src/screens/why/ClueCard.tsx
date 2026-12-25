// One thing that may be behind how she feels: what it is, her own days next to it
// once they say something, and her last word on it. Each comes on a card that
// lies face down. The top one turns over by itself; the others wait for her. On a
// hard day nothing waits: they turn one after another, slowly.

import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import { DAY_FLOWERS } from '@core/dayFlower.ts';
import type { FeelGoodDim } from '@core/feelGood.ts';
import type { LocalDate } from '@core/types.ts';
import type { WeekTest } from '@core/weekTest.ts';
import { type Clue, type ClueKey, CLUES, type OwnDays } from '@core/why.ts';

import { DAY_BLOOMS } from '@/art/flowers.ts';
import { AppText } from '@/components/AppText.tsx';
import { Bounce } from '@/components/Bounce.tsx';
import { SecondaryButton } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { SlideAway } from '@/components/SlideAway.tsx';
import { TurnCard } from '@/components/TurnCard.tsx';
import { copy } from '@/copy/en-US.ts';
import { reduceMotionNow, useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { clueID, saveVote, turnedOver, useTurned } from '@/why/why.ts';

import { openTest } from './TestParts.tsx';

const t = copy.why;

const CLUE_ICON: Record<ClueKey, IconName> = {
  nights: 'moon-outline',
  night: 'moon-outline',
  hot: 'flame-outline',
  newborn: 'heart-outline',
  first: 'heart-outline',
  second: 'heart-outline',
  third: 'heart-outline',
  either: 'heart-outline',
  heavy: 'water-outline',
  period: 'water-outline',
  before: 'sync-outline',
  stress: 'cloud-outline',
  dayBefore: 'cloud-outline',
  noFood: 'restaurant-outline',
  longGap: 'time-outline',
  lateCaffeine: 'cafe-outline',
  alcohol: 'wine-outline',
  caffeine: 'cafe-outline',
  spicy: 'flame-outline',
  moved: 'walk-outline',
  dose: 'medkit-outline',
  water: 'water-outline',
  iron: 'nutrition-outline',
  fiber: 'leaf-outline',
};

/** How big "Sounds right" gets for a moment. */
const YES_POP = 1.12;

function OwnBar({ name, n, of, strong, grows }: { name: string; n: number; of: number; strong: boolean; grows: boolean }) {
  const reduceMotion = useReduceMotion();
  const share = of > 0 ? n / of : 0;
  const [full] = useState(() => new Animated.Value(grows && !reduceMotion ? 0 : 1));
  useEffect(() => {
    if (!grows || reduceMotion) {
      full.setValue(1);
      return;
    }
    const grow = Animated.timing(full, { toValue: 1, duration: duration.barGrow, delay: duration.clueTurn, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    grow.start();
    return () => grow.stop();
  }, [grows, reduceMotion, full]);
  return (
    <View style={styles.barBlock} accessible accessibilityLabel={`${name}: ${t.ownDays(n, of)}`}>
      <View style={styles.barWords}>
        <AppText variant="small" weight="semibold" style={styles.flex}>
          {name}
        </AppText>
        <RollingNumber variant="small" weight="semibold" tone={strong ? 'accent' : 'secondary'} value={n} from={grows ? 0 : n} format={(shown) => t.ownDays(shown, of)} durationMs={duration.barGrow} delayMs={duration.clueTurn} />
      </View>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, strong ? styles.fillStrong : null, { flex: share, transform: [{ scaleX: full }] }]} />
        <View style={{ flex: 1 - share }} />
      </View>
    </View>
  );
}

/** Her own days: how often she felt this way on days like today, and on the others. The bars grow when the card is turned over. */
function Own({ dim, own, grows }: { dim: FeelGoodDim; own: OwnDays; grows: boolean }) {
  return (
    <View style={styles.own} testID="why-own">
      <View>
        <AppText variant="small" weight="semibold" tone="accent">
          {t.ownTitle}
        </AppText>
        <AppText variant="small" tone="secondary">
          {t.own[dim]}
        </AppText>
      </View>
      <OwnBar name={t.ownWith} n={own.low} of={own.of} strong grows={grows} />
      <OwnBar name={t.ownOthers} n={own.otherLow} of={own.others} strong={false} grows={grows} />
    </View>
  );
}

const FACTS: Partial<Record<ClueKey, (n: number, of: number) => string>> = {
  nights: (n, of) => t.facts.nights(n, of),
  longGap: (n) => t.facts.longGap(n),
  water: (n) => t.facts.water(n),
  iron: (n, of) => t.facts.iron(n, of),
};

/** What's said under a clue's name: her number first, then what's common. */
function clueLine(clue: Pick<Clue, 'key' | 'n' | 'of'>, dim: FeelGoodDim): string {
  const own: Partial<Record<ClueKey, string>> = dim === 'gut' ? t.gutLines : dim === 'mood' ? t.moodLines : {};
  const line = own[clue.key] ?? t.clues[clue.key].line;
  const fact = FACTS[clue.key]?.(clue.n, clue.of);
  return fact ? `${fact} ${line}` : line;
}

interface ClueProps {
  clue: Clue;
  dim: FeelGoodDim;
  today: LocalDate;
  /** She can test this guess for 7 days, or is testing it now. */
  test: 'can' | 'now' | null;
  /** What it said the last time. */
  last: WeekTest | null;
}

function ClueFace({ clue, dim, today, test, last, turned, onNo }: ClueProps & { turned: boolean; onNo: () => void }) {
  const { title } = t.clues[clue.key];
  const [saidYes, setSaidYes] = useState(false);
  return (
    <Card testID={`why-clue-${clue.key}`}>
      <View style={styles.clue}>
        <IconTile name={CLUE_ICON[clue.key]} tone={clue.own || clue.yes ? 'accent' : 'default'} />
        <View style={styles.words}>
          <AppText variant="bodyLarge" weight="semibold">
            {title}
          </AppText>
          <AppText tone="secondary">{clueLine(clue, dim)}</AppText>
        </View>
      </View>
      {clue.own ? <Own dim={dim} own={clue.own} grows={turned} /> : null}
      <View style={styles.chips}>
        <Bounce on={saidYes && clue.yes} to={YES_POP}>
          <Pressable
            testID={`why-yes-${clue.key}`}
            accessibilityRole="checkbox"
            accessibilityLabel={`${title}: ${t.yes}`}
            accessibilityState={{ checked: clue.yes }}
            aria-checked={clue.yes}
            onPress={() => {
              playHaptic(clue.yes ? 'select' : 'log');
              setSaidYes(!clue.yes);
              void saveVote({ date: today, dim, clue: clue.key, yes: clue.yes ? null : true });
            }}
            style={({ pressed }) => [styles.chip, clue.yes ? styles.chipOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            {clue.yes ? <Icon name="checkmark" tint={color.accent} small /> : null}
            <AppText variant="small" weight="semibold">
              {t.yes}
            </AppText>
          </Pressable>
        </Bounce>
        {clue.yes ? null : (
          <Pressable testID={`why-no-${clue.key}`} accessibilityRole="button" accessibilityLabel={`${title}: ${t.no}`} onPress={onNo} style={({ pressed }) => [styles.chip, { opacity: pressed ? opacity.pressed : opacity.full }]}>
            <AppText variant="small" weight="semibold">
              {t.no}
            </AppText>
          </Pressable>
        )}
      </View>
      {last && last.verdict ? (
        <AppText variant="small" tone="secondary" testID={`why-tested-${clue.key}`}>
          {copy.weekTest.tested(copy.weekTest.changes[last.change].title, copy.weekTest.verdicts[last.verdict])}
        </AppText>
      ) : null}
      {test === 'can' ? (
        <SecondaryButton
          testID={`why-test-${clue.key}`}
          label={copy.weekTest.button}
          leading={<Icon name="flask-outline" tint={color.accent} small />}
          onPress={() => openTest({ feel: dim, clue: clue.key })}
        />
      ) : test === 'now' ? (
        <View style={styles.testing} testID={`why-testing-${clue.key}`}>
          <Icon name="flask-outline" tint={color.accent} small />
          <AppText variant="small" weight="semibold" tone="accent">
            {copy.weekTest.testing}
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}

/** `place`: where it is in the list, from the top. `soft`: a hard day, so it turns by itself, slowly. */
export function ClueCard({ place, soft, ...props }: ClueProps & { place: number; soft: boolean }) {
  const { clue, dim, today } = props;
  const [away, setAway] = useState(false);
  const id = clueID(today, dim, clue.key);
  const seen = useTurned().has(id) || clue.yes;

  function notThis() {
    if (away) return;
    playHaptic('select');
    const save = () => void saveVote({ date: today, dim, clue: clue.key, yes: false });
    if (reduceMotionNow()) {
      save();
      return;
    }
    // It slides away first. This isn't stopped when the page is left: she did say it.
    setAway(true);
    setTimeout(save, duration.slideAway + duration.closeUp);
  }

  return (
    <SlideAway away={away}>
      <TurnCard
        testID={`why-card-${place}`}
        seen={seen}
        turnsAfter={soft ? duration.clueWait + place * duration.clueNextSoft : place === 0 ? duration.clueWait : null}
        soft={soft}
        title={place > 1 ? t.card.last : t.card.next}
        line={t.card.tap}
        art={DAY_BLOOMS[DAY_FLOWERS[CLUES.indexOf(clue.key) % DAY_FLOWERS.length]]}
        beckons={place === 1}
        onTurn={() => turnedOver(id)}
      >
        {(turned) => <ClueFace {...props} turned={turned} onNo={notThis} />}
      </TurnCard>
    </SlideAway>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  chipOn: { borderColor: color.borderGold, backgroundColor: color.chosen },
  clue: { flexDirection: 'row', gap: spacing.md },
  words: { flex: 1, gap: spacing.xxs },
  own: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: color.accentFaint },
  barBlock: { gap: spacing.xxs },
  barWords: { flexDirection: 'row', gap: spacing.sm },
  track: { flexDirection: 'row', height: size.changeBar, borderRadius: radius.pill, backgroundColor: color.track, overflow: 'hidden' },
  fill: { borderRadius: radius.pill, backgroundColor: color.textMuted, transformOrigin: 'left' },
  fillStrong: { backgroundColor: color.accent },
  testing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
