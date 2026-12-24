// Women part 1 on Today: the daily check-in. One small question at a time (sleep,
// energy, mood, stress, tummy, then a craving), each answered with one tap on a
// drawn face. While they follow their cycle, or chose help with perimenopause or a
// pregnancy or new baby, it
// also asks how their body feels, so nothing else on Today has to. The last tap saves it, and the card answers
// with foods for today.
// Nothing here is sent anywhere. With Reduce Motion on, the questions just change.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { type BabySign, CALL_SIGNS } from '@core/baby.ts';
import { BODY_SIGNS, type BodySign, canStart, signsToAsk } from '@core/cycle.ts';
import type { FeelSlot, LabProgress } from '@core/feel.ts';
import { type Craving, CRAVINGS, FEEL_GOOD_DIMS, FEEL_LEVELS, type FeelGoodDay, type FeelGoodDim, type FeelLevel, type FoodPick, type Need } from '@core/feelGood.ts';
import { hardDay } from '@core/kindness.ts';
import { CHANGE_SIGNS, type ChangeDay, type ChangeSign, hadOn, MAX_FLASHES, type Trigger } from '@core/perimenopause.ts';
import type { LocalDate } from '@core/types.ts';
import type { TestNow } from '@core/weekTest.ts';

import { foodArtFor } from '@/art/foodArtFor.ts';
import type { FoodArtName } from '@/art/foodArt.ts';
import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { CountStepper } from '@/components/CountStepper.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FeelFace } from '@/components/FeelFace.tsx';
import { FoodTile } from '@/components/FoodArt.tsx';
import { saveBabyDay } from '@/baby/baby.ts';
import { copy } from '@/copy/en-US.ts';
import { addStart, saveSigns } from '@/cycle/cycle.ts';
import { answerFor } from '@/feelGood/answer.ts';
import type { BodyToday } from '@/feelGood/body.ts';
import { saveFeelGoodDay } from '@/feelGood/feelGood.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { saveChangeDay } from '@/perimenopause/perimenopause.ts';
import { CallLine } from '@/screens/baby/CallLine.tsx';
import { SignChip } from '@/screens/cycle/CycleParts.tsx';
import { LabLine } from '@/screens/feel/FeelCard.tsx';
import { HadAsk } from '@/screens/perimenopause/ChangeParts.tsx';
import { TestLine } from '@/screens/why/TestParts.tsx';
import { WhyButton } from '@/screens/why/WhyLink.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export const CRAVING_ART: Record<Craving, FoodArtName> = { sweet: 'chocolate', salty: 'chips', comfort: 'mac', fresh: 'salad' };

type Answers = Partial<Record<FeelGoodDim, FeelLevel>>;

/** Five faces in a row, each with its word. */
function Faces({ dim, value, onPick }: { dim: FeelGoodDim; value: FeelLevel | undefined; onPick: (n: FeelLevel) => void }) {
  return (
    <View style={styles.faces}>
      {FEEL_LEVELS.map((n) => {
        const word = copy.feelGood.levels[dim][n - 1];
        const picked = value === n;
        return (
          <Pressable
            key={n}
            testID={`feel-good-${dim}-${n}`}
            accessibilityRole="button"
            accessibilityLabel={copy.feelGood.answerLabel(copy.feelGood.dims[dim], word)}
            accessibilityState={{ selected: picked }}
            aria-selected={picked}
            onPress={() => onPick(n)}
            style={({ pressed }) => [styles.face, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <FeelFace level={n} picked={picked} />
            <AppText variant="caption" weight="semibold" tone={picked ? 'default' : 'secondary'} align="center">
              {word}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

function CravingTiles({ onPick }: { onPick: (craving: Craving | null) => void }) {
  return (
    <View style={styles.cravings}>
      {CRAVINGS.map((c) => (
        <Pressable
          key={c}
          testID={`feel-good-craving-${c}`}
          accessibilityRole="button"
          accessibilityLabel={copy.feelGood.cravings[c]}
          onPress={() => onPick(c)}
          style={({ pressed }) => [styles.craving, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <FoodTile name={CRAVING_ART[c]} />
          <AppText variant="small" weight="semibold" style={styles.flex}>
            {copy.feelGood.cravings[c]}
          </AppText>
        </Pressable>
      ))}
      <Pressable
        testID="feel-good-craving-none"
        accessibilityRole="button"
        accessibilityLabel={copy.feelGood.noCraving}
        onPress={() => onPick(null)}
        style={({ pressed }) => [styles.craving, styles.cravingNone, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <AppText variant="small" weight="semibold" align="center" style={styles.flex}>
          {copy.feelGood.noCraving}
        </AppText>
      </Pressable>
    </View>
  );
}

/** What they said about their body: signs of their cycle, a period that started, today's hot flashes, and how a pregnancy or the first weeks feel. */
interface BodySaid {
  signs: BodySign[];
  started: boolean;
  change: Omit<ChangeDay, 'date'> | null;
  baby: BabySign[] | null;
}

/** How their body feels: any that fit, or none, then on to the last question. */
function BodyAsk({ body, onDone }: { body: BodyToday; onDone: (said: BodySaid) => void }) {
  const { change, baby } = body;
  const [signs, setSigns] = useState<BodySign[]>(() => BODY_SIGNS.filter((s) => body.kinds.includes(s)));
  const [started, setStarted] = useState(false);
  const [flashes, setFlashes] = useState(change?.day?.flashes ?? 0);
  const [changeSigns, setChangeSigns] = useState<ChangeSign[]>(change?.day?.signs ?? []);
  const [had, setHad] = useState<Trigger[]>(() => (change?.day ? hadOn(change.day, change.spotted) : [...(change?.spotted ?? [])]));
  const [babySigns, setBabySigns] = useState<BabySign[]>(() => [...(baby?.signs ?? [])]);
  const asked = body.now ? signsToAsk(body.now, started) : [];
  const picked = signs.filter((s) => asked.includes(s));
  const nothing = picked.length === 0 && !started && flashes === 0 && changeSigns.length === 0 && had.length === 0 && babySigns.length === 0;

  function toggle(sign: BodySign) {
    playHaptic('select');
    setSigns(signs.includes(sign) ? signs.filter((s) => s !== sign) : [...signs, sign]);
  }

  return (
    <View style={styles.block} testID="feel-good-body">
      <View style={styles.signs}>
        {body.now && canStart(body.now) ? (
          <SignChip
            testID="feel-good-started"
            label={copy.feelGood.bodyStarted}
            on={started}
            onPress={() => {
              playHaptic('select');
              setStarted(!started);
            }}
          />
        ) : null}
        {change ? (
          <SignChip
            testID="feel-good-sign-flashes"
            label={copy.perimenopause.signs.flashes}
            on={flashes > 0}
            onPress={() => {
              playHaptic('select');
              setFlashes(flashes > 0 ? 0 : 1);
            }}
          />
        ) : null}
        {change
          ? CHANGE_SIGNS.map((sign) => (
              <SignChip
                key={sign}
                testID={`feel-good-sign-${sign}`}
                label={copy.perimenopause.signs[sign]}
                on={changeSigns.includes(sign)}
                onPress={() => {
                  playHaptic('select');
                  setChangeSigns(changeSigns.includes(sign) ? changeSigns.filter((s) => s !== sign) : [...changeSigns, sign]);
                }}
              />
            ))
          : null}
        {baby
          ? baby.asked.map((sign) => (
              <SignChip
                key={sign}
                testID={`feel-good-sign-${sign}`}
                label={copy.baby.signs[sign]}
                on={babySigns.includes(sign)}
                onPress={() => {
                  playHaptic('select');
                  setBabySigns(babySigns.includes(sign) ? babySigns.filter((s) => s !== sign) : [...babySigns, sign]);
                }}
              />
            ))
          : null}
        {asked.map((sign) => (
          <SignChip key={sign} testID={`feel-good-sign-${sign}`} label={copy.cycle.symptoms[sign]} on={picked.includes(sign)} onPress={() => toggle(sign)} />
        ))}
      </View>
      {flashes > 0 ? (
        <FadeIn>
          <CountStepper
            testID="feel-good-flashes"
            title={copy.perimenopause.howMany}
            value={flashes}
            valueText={String(flashes)}
            min={1}
            max={MAX_FLASHES}
            fewer={copy.perimenopause.fewer}
            more={copy.perimenopause.more}
            onChange={setFlashes}
          />
        </FadeIn>
      ) : null}
      {babySigns.some((s) => CALL_SIGNS.includes(s)) ? (
        <FadeIn>
          <CallLine />
        </FadeIn>
      ) : null}
      {change ? <HadAsk had={had} spotted={change.spotted} onChange={setHad} /> : null}
      <SecondaryButton
        testID="feel-good-body-next"
        label={nothing ? copy.feelGood.bodyNone : copy.feelGood.bodyNext}
        onPress={() => {
          playHaptic('select');
          onDone({ signs: picked, started, change: change ? { flashes, signs: changeSigns, had, not: change.spotted.filter((x) => !had.includes(x)) } : null, baby: baby ? babySigns : null });
        }}
      />
    </View>
  );
}

/**
 * The questions. `sleep` is already answered on a day with a good morning
 * check-in, and `body` is only asked while they follow their cycle, or chose
 * help with perimenopause or a pregnancy or new baby.
 */
export function FeelGoodQuestions({ today, slot, sleep, body, onDone }: { today: LocalDate; slot: FeelSlot; sleep: FeelLevel | null; body: BodyToday | null; onDone?: () => void }) {
  const [answers, setAnswers] = useState<Answers>({});
  const [at, setAt] = useState(0);
  const dims = FEEL_GOOD_DIMS.filter((d) => !(d === 'sleep' && sleep !== null));
  const of = dims.length + (body ? 2 : 1);
  const dim = at < dims.length ? dims[at] : null;
  const ask = dim ?? (body && at === dims.length ? 'body' : 'craving');

  function pick(n: FeelLevel) {
    if (!dim) return;
    playHaptic('select');
    setAnswers({ ...answers, [dim]: n });
    setAt(at + 1);
  }

  // Kept as soon as it's said: a period that started matters even if they stop here.
  async function bodySaid({ signs, started, change, baby }: BodySaid) {
    setAt(at + 1);
    if (change) await saveChangeDay(today, change);
    if (baby) await saveBabyDay(today, baby);
    if (started) await addStart(today);
    if (body?.now) await saveSigns(today, signs);
  }

  function finish(craving: Craving | null) {
    const day: FeelGoodDay = {
      date: today,
      sleep: answers.sleep ?? sleep ?? 3,
      energy: answers.energy ?? 3,
      mood: answers.mood ?? 3,
      calm: answers.calm ?? 3,
      gut: answers.gut ?? 3,
      craving,
      at: new Date().toISOString(),
    };
    playHaptic('milestone');
    playSound('quest');
    void saveFeelGoodDay(day, slot);
    setAnswers({});
    setAt(0);
    onDone?.();
  }

  return (
    <View style={styles.block} testID="feel-good-questions">
      <View style={styles.head}>
        <AppText variant="small" weight="semibold" tone="secondary" style={styles.flex}>
          {copy.feelGood.title}
        </AppText>
        <View style={styles.dots} accessible accessibilityLabel={copy.feelGood.stepLabel(at + 1, of)} testID="feel-good-step">
          {Array.from({ length: of }, (_, i) => (
            <View key={i} style={[styles.dot, i <= at ? styles.dotOn : null]} />
          ))}
        </View>
      </View>
      <FadeIn key={ask} style={styles.block}>
        <AppText variant="bodyLarge" weight="semibold" accessibilityRole="header" testID="feel-good-ask">
          {copy.feelGood.questions[ask]}
        </AppText>
        {dim ? <Faces dim={dim} value={answers[dim]} onPick={pick} /> : ask === 'body' && body ? <BodyAsk body={body} onDone={(said) => void bodySaid(said)} /> : <CravingTiles onPick={finish} />}
      </FadeIn>
      {at > 0 ? (
        <TextLink
          inline
          testID="feel-good-back"
          label={copy.feelGood.back}
          onPress={() => {
            playHaptic('select');
            setAt(at - 1);
          }}
        />
      ) : null}
    </View>
  );
}

/** A dish on the answer: its drawing and its name. */
function DishTile({ pick }: { pick: FoodPick }) {
  return (
    <View style={styles.dish} testID={`feel-good-dish-${pick.recipe.key}`}>
      <FoodTile name={foodArtFor(pick.recipe.name)} big />
      <AppText variant="caption" weight="semibold" align="center" numberOfLines={5}>
        {pick.recipe.name}
      </AppText>
    </View>
  );
}

function openFoods() {
  playHaptic('select');
  router.push('/foods-today');
}

export function FeelGoodCard({
  today,
  slot,
  day,
  needs,
  picks,
  sleep,
  body,
  canPlanDay,
  test = null,
  lab,
  labName,
}: {
  today: LocalDate;
  slot: FeelSlot;
  day: FeelGoodDay | null;
  needs: readonly Need[];
  picks: readonly FoodPick[];
  /** How the night felt, from the good morning check-in. */
  sleep: FeelLevel | null;
  /** Null unless they follow their cycle, or chose help with perimenopause or a pregnancy or new baby. */
  body: BodyToday | null;
  /** The good morning check-in hasn't been done yet, and there's day enough to plan. */
  canPlanDay: boolean;
  /** "Test this for 7 days", while one is going. */
  test?: TestNow | null;
  /** An experiment from the Food and feel lab that was still going when the test took its place. */
  lab: LabProgress | null;
  labName: string | null;
}) {
  const [editing, setEditing] = useState(false);
  if (!day || editing) {
    return (
      <Card testID="feel-good-card">
        <FeelGoodQuestions today={today} slot={slot} sleep={sleep} body={body} onDone={() => setEditing(false)} />
        {test?.state === 'ready' ? <TestLine now={test} today={today} /> : null}
      </Card>
    );
  }
  const answer = answerFor(needs[0] ?? 'good', today);
  return (
    <Card testID="feel-good-card">
      <FadeIn style={styles.block}>
        <View style={styles.answer}>
          <AppText variant="bodyLarge" weight="semibold" accessibilityRole="header" testID="feel-good-answer">
            {answer.title}
          </AppText>
          <AppText variant="small" tone="secondary">
            {answer.line}
          </AppText>
        </View>
        {body?.baby?.signs.some((s) => CALL_SIGNS.includes(s)) ? <CallLine /> : null}
        {picks.length > 0 ? (
          <Pressable
            testID="feel-good-dishes"
            accessibilityRole="button"
            accessibilityLabel={`${copy.feelGood.foodsTitle}: ${picks.map((p) => p.recipe.name).join(', ')}`}
            onPress={openFoods}
            style={({ pressed }) => [styles.dishes, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            {picks.map((p) => (
              <DishTile key={p.recipe.key} pick={p} />
            ))}
          </Pressable>
        ) : null}
        <SecondaryButton testID="feel-good-open" label={copy.feelGood.seeFoods} onPress={openFoods} />
        <WhyButton day={day} testID="feel-good-why" />
      </FadeIn>
      {test ? <TestLine now={test} today={today} /> : null}
      {lab ? <LabLine lab={lab} labName={labName} /> : null}
      <View style={styles.links}>
        {hardDay(day) ? <TextLink inline testID="feel-good-breathe" label={copy.kind.breatheLink} onPress={() => router.push({ pathname: '/breathe', params: { kind: 'quick' } })} /> : null}
        <TextLink inline testID="feel-good-change" label={copy.feelGood.change} onPress={() => setEditing(true)} />
        {canPlanDay ? (
          <TextLink inline testID="feel-good-plan" label={copy.feelGood.planDay} onPress={() => router.push({ pathname: '/checkin', params: { quality: String(day.sleep) } })} />
        ) : null}
        {lab?.finished ? <TextLink inline testID="feel-good-lab" label={copy.feel.seeResult} onPress={() => router.push('/lab')} /> : null}
      </View>
    </Card>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  block: { gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dots: { flexDirection: 'row', gap: spacing.xs },
  dot: { width: size.labBubbleDot, height: size.labBubbleDot, borderRadius: radius.pill, backgroundColor: color.track },
  dotOn: { backgroundColor: color.accent },
  faces: { flexDirection: 'row', justifyContent: 'space-between' },
  face: { flex: 1, alignItems: 'center', gap: spacing.xs, minHeight: size.touchMin },
  signs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cravings: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  craving: {
    flexGrow: 1,
    flexBasis: '40%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touchMin,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  cravingNone: { flexBasis: '100%' },
  answer: { gap: spacing.xxs },
  dishes: { flexDirection: 'row', gap: spacing.sm },
  dish: { flex: 1, alignItems: 'center', gap: spacing.sm },
  links: { gap: spacing.xxs, alignItems: 'flex-start' },
}));
