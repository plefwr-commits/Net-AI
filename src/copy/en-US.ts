// Every string the app shows, in US English. Kept in one file so the copy
// rules can be tested (tests/guards/copy.test.ts):
// - Never "left", "remaining", "budget" or "goal".
// - Never "guilt-free", "cheat" or "bad food".
// - No em dashes and no emoji.
// - Never praise eating less.

import type { CoachPick } from '@core/coach.ts';
import type { CoachVibe } from '@core/coachChat.ts';
import type { PathSlot } from '@core/coachMoves.ts';
import type { MilestoneKey } from '@core/milestones.ts';
import type { SlotName } from '@core/mealSlots.ts';
import type { ActivityLevel } from '@core/types.ts';
import type { Intensity, WorkoutActivity } from '@core/workouts.ts';
import type { MealKind } from '@core/aiSchemas.ts';
import type { BadgeKey } from '@core/badges.ts';
import type { Quest } from '@core/quests.ts';
import type { WeekChallengeKey } from '@core/weekChallenge.ts';

import type { HealthKey, HealthStatus, ScoreLabel, ScorePart } from '@core/health.ts';
import type { Avoid, Diet, Practice, Focus } from '@core/personal.ts';
import type { Kitchen } from '@core/kitchens.ts';
import type { ChefRankKey } from '@core/chef.ts';
import { bySpeed, type DistanceActivity, type DistanceBest, type DistanceBestKind, KM_PER_MILE } from '@core/distanceBests.ts';
import type { CalorieView, HomeStyle } from '@/theme/look.ts';
import type { Look, ThemeName } from '@/theme/tokens.ts';
import type { CalorieState, ProteinState } from '@core/status.ts';

import { coachMemoryCopy } from './coachMemoryCopy.ts';
import { cookAlongCopy } from './cookAlongCopy.ts';
import { legalCopy } from './legalCopy.ts';
import { gardenCopy } from './gardenCopy.ts';
import { calmCopy } from './calmCopy.ts';
import { glp1Copy } from './glp1Copy.ts';
import { cycleCopy } from './cycleCopy.ts';
import { babyCopy } from './babyCopy.ts';
import { feelGoodCopy } from './feelGoodCopy.ts';
import { kindCopy } from './kindCopy.ts';
import { muscleCopy, recoveryCopy } from './recoveryCopy.ts';
import { safeFoodCopy } from './safeFoodCopy.ts';
import { visitCopy } from './visitCopy.ts';
import { dinnerCopy } from './dinnerCopy.ts';
import { eatCopy } from './eatCopy.ts';
import { scanCopy } from './scanCopy.ts';
import { whyCopy } from './whyCopy.ts';
import { perimenopauseCopy } from './perimenopauseCopy.ts';
import { photosCopy } from './photosCopy.ts';
import { valueCopy } from './valueCopy.ts';
import { plusCopy } from './plusCopy.ts';
import { comebackCopy } from './comebackCopy.ts';
import { freezeCopy } from './freezeCopy.ts';
import { inviteCopy } from './inviteCopy.ts';
import { firstWeekCopy } from './firstWeekCopy.ts';
import { reportCopy } from './reportCopy.ts';
import { PROTEIN_NAMES } from './proteinNames.ts';
import { kitchensCopy } from './kitchensCopy.ts';
import { siriCopy } from './siriCopy.ts';
import { feelCopy } from './feelCopy.ts';
import { grabCopy } from './grabCopy.ts';
import { widgetCopy } from './widgetCopy.ts';
import { formatGrams, formatNumber, formatServings } from './format.ts';
import { currentLanguage, type Language } from './languageState.ts';
import { liveCopy } from './live.ts';
import { spanishCopy } from './es/es-US.ts';
import { currentVoice, type Voice } from './voiceState.ts';
import { warmCopy } from './warm/en.ts';
import { warmCopyEs } from './warm/es.ts';

export { formatGrams, formatNumber, formatServings };

/** Stage 21: how each food style is named. */
const STYLE_NAMES = {
  mexican: 'Mexican food',
  asian: 'Asian food',
  italian: 'Italian food',
  mediterranean: 'Mediterranean food',
  american: 'American classics',
  breakfast: 'breakfast foods',
  bowls: 'bowls',
  salads: 'salads',
  smoothies: 'smoothies',
} as const;

/** Stage 26: 432 -> "7h 12m", 420 -> "7h". */
function sleepTime(minutes: number): string {
  const h = Math.floor(Math.max(0, minutes) / 60);
  const m = Math.round(Math.max(0, minutes) - h * 60);
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

function clockTime(appMinutes: number): string {
  const m = ((appMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const min = m % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${min ? `:${String(min).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

const en = {
  calories: {
    maxLabel: 'Your max',
    targetLabel: 'Your target',
    under: (kcal: number) => `${formatNumber(kcal)} under your max`,
    atMax: 'At your max',
    over: (kcal: number) => `${formatNumber(kcal)} over your max. Tomorrow resets.`,
    toTarget: (kcal: number) => `${formatNumber(kcal)} to your target`,
    targetReached: 'Target reached.',
    kcal: (kcal: number) => `${formatNumber(kcal)} cal`,
    // The orb shows the number large and these words under it; together they
    // read exactly as the full lines above.
    underLabel: 'under your max',
    overLabel: 'over your max',
    overAfter: 'Tomorrow resets.',
    toTargetLabel: 'to your target',
  },
  protein: {
    toGo: (grams: number) => `${formatGrams(grams)} to go`,
    hit: 'Protein hit',
    ringOf: (targetG: number) => `of ${formatGrams(targetG)}`,
    winLine: 'Protein hit. Strong day.',
    gainLead: (grams: number) => `+${formatGrams(grams)} protein`,
    /** Stage 29: the middle of Home when protein leads. */
    centerOf: (targetG: number) => `of ${formatGrams(targetG)} protein`,
    centerHit: 'Protein hit!',
    centerHitLine: (targetG: number) => `${formatGrams(targetG)} done. Strong day.`,
    energySmall: (line: string) => `Energy: ${line}`,
  },
  streak: {
    days: (n: number) => (n === 1 ? '1 day' : `${formatNumber(n)} days`),
    freezeUsed: 'Freeze used',
    unit: 'day streak',
    restart: 'Fresh start. Log one meal to light it again.',
    firstLight: 'Log one meal to light your streak.',
  },
  swaps: {
    counter: (n: number) => (n === 1 ? '1 flip made' : `${formatNumber(n)} flips made`),
    label: (n: number) => (n === 1 ? 'flip made' : 'flips made'),
  },
  nudge: {
    today: 'Today ran light. A protein-rich snack would help you recover.',
    yesterday: 'Yesterday ran light. A protein-rich breakfast would help you recover.',
  },
  milestones: {
    first_meal: { title: 'First meal logged', body: 'That is the start. Nice work showing up.' },
    first_protein_hit: { title: 'First protein target hit', body: 'You fueled your body well today.' },
    protein_3_in_week: { title: 'Three protein days this week', body: 'That consistency adds up.' },
    first_swap: { title: 'First craving flipped', body: 'Same craving, more protein.' },
    swaps_10: { title: '10 cravings flipped', body: 'You know your cravings and how to feed them well.' },
    meals_50: { title: '50 meals logged', body: 'Fifty times you checked in with yourself.' },
    streak_7: { title: '7-day streak', body: 'A full week of logging.' },
    streak_30: { title: '30-day streak', body: 'A month of showing up for yourself.' },
  } satisfies Record<MilestoneKey, { title: string; body: string }>,
  months: SHORT_MONTHS,
  /** Monday first, matching isoWeekday 1..7. */
  weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const,
  monthsLong: MONTHS_LONG,
  recap: {
    title: 'Your week',
    proteinDays: 'Protein days hit',
    mealsLogged: 'Meals logged',
    swapsMade: 'Flips made',
    currentStreak: 'Current streak',
  },
  moments: {
    tapToClose: 'Tap to close',
    milestoneEyebrow: 'Milestone unlocked',
    recapRange: (from: string, to: string) => `${from} to ${to}`,
  },
  reminders: [
    'Time to log? Snap your meal.',
    'What are you eating? Snap it.',
    'Protein check: 2 taps to log.',
  ] as const,
  /** The evening streak saver (Stage 8), rotated by day. */
  streakSaver: [
    (days: number) => `Your ${days}-day streak is still lit. One log keeps it going.`,
    (days: number) => `${days} days in a row. Log anything tonight to make it ${days + 1}.`,
  ] as const,
  ai: {
    guestLimit: 'Sign up free to keep scanning.',
    dailyLimit: "You've hit today's AI limit. Search and barcode still work.",
    /** Stage 50: the free plan's 5 a day, once Plus is live. */
    freeLimit: "That's today's 5 free AI uses. Search and barcode still work, and they're back tomorrow.",
  },
  /** The first screen of all: what the app does, shown before anything is asked. */
  welcome: {
    name: 'Net AI',
    title: 'Eat for how\nyou want to feel.',
    line: 'Food ideas for the day you are having, meals logged with a photo, and help for your cycle, a new baby and perimenopause.',
    start: 'Get started',
    /** Four ways a day can start. Tapping one changes the food under it. */
    feelings: { tired: 'Tired', stressed: 'Stressed', craving: 'Craving', good: 'Good' },
  },
  setup: {
    goalTitle: "What's the plan?",
    goalSubtitle: 'This sets your daily numbers. You can change it any time.',
    goals: {
      lose: { label: 'Lose weight', detail: 'A daily max that helps you lose steadily.' },
      maintain: { label: 'Maintain', detail: 'A daily max that holds you where you are.' },
      gain: { label: 'Gain weight', detail: 'A daily target that helps you build.' },
    },
    continue: 'Continue',
    back: 'Back',
    aboutTitle: 'A few basics',
    ageLine: (age: number) => `${age} years strong.`,
    spinHint: 'Spin the wheels.',
    slideHint: 'Drag the ruler. Every notch clicks.',
    next: 'Next',
    stepDots: (step: number, total: number) => `Question ${step} of ${total}`,
    cards: {
      name: { title: 'Hi! What should we call you?', detail: 'Just a first name, so Net AI can cheer you on. Only you see it.' },
      focus: { title: 'What matters most to you?', detail: 'Net AI puts it first, from Home to your Health hub.' },
      help: { title: 'Want extra help with anything?', detail: 'Pick any, or none. It stays on your phone.' },
      eating: { title: 'How do you like to eat?', detail: 'Recipes and ideas will follow it.' },
      kitchens: { title: 'Which kitchens do you love?', detail: 'Pick as many as you like. Their dishes come first.' },
      you: { title: "First up: who's this plan for?", detail: 'It sets how much energy and protein your body needs.' },
      birth: { title: "When's your birthday?", detail: 'Your plan changes a little with every one.' },
      height: { title: 'How tall are you?', detail: 'Shoes off. Close enough is fine.' },
      weight: { title: 'And your weight today?', detail: 'It only sets your numbers. Only you see it.' },
      activity: { title: 'How active is a normal day?', detail: 'Not counting workouts: you log those with Power Up.' },
    },
    cardDone: ['Nice.', 'Got it.', 'Locked in.', 'Perfect.', 'Done.'],
    nameCheer: (name: string) => `Nice to meet you, ${name}!`,
    /** Stage 24: how far the plan is built, and a line that reacts to each answer. */
    built: (pct: number) => `Your plan: ${formatNumber(pct)}% built`,
    reactions: {
      nameEmpty: 'Type it in, or skip. Either way works.',
      name: (name: string) => `Hey ${name}! Let's build your plan.`,
      you: 'Got it. Your numbers will fit you.',
      youEmpty: 'Pick one to keep going.',
      birth: 'Perfect. Your plan fits your age.',
      height: 'Locked in.',
      weight: 'Locked in. Only you see this.',
      activity: 'Nice. Every step counts here.',
      focusEmpty: "Pick what matters most, and we'll put it first.",
      focus: {
        energy: 'Energy it is. Quick, fueling meals ahead.',
        strength: 'Strength it is. Protein comes first.',
        health: 'Health it is. Fiber and color, all the way.',
        confidence: 'Confidence it is. Small wins, every day.',
        performance: 'Performance it is. Fuel for big days.',
      } as Record<Focus, string>,
      helpEmpty: 'Choose what fits your life right now, or skip.',
      help: "We've got you. Change it any time in Settings.",
      eatingEmpty: 'Everything works too. Pick what fits you.',
      eating: 'Your menu is getting personal.',
      kitchensEmpty: 'Tap the ones that make you hungry, or skip.',
      kitchens: 'Passport stamped. Your menu just went global.',
    },
    aboutSubtitle: 'Used only to work out your numbers.',
    unitsLabel: 'Units',
    units: { imperial: 'lb and ft', metric: 'kg and cm' },
    sexLabel: 'Sex',
    sexOptions: { female: 'Female', male: 'Male', prefer_not_to_say: 'Prefer not to say' },
    birthLabel: 'Birth date',
    birthMonth: 'MM',
    birthDay: 'DD',
    birthYear: 'YYYY',
    birthHint: 'Enter a real date, like 04 18 1990.',
    weightLabel: 'Weight',
    weightHint: (min: number, max: number, unit: string) => `Enter a weight between ${min} and ${max} ${unit}.`,
    heightLabel: 'Height',
    heightHintImperial: 'Enter feet, and inches from 0 to 11.',
    heightHintMetric: (min: number, max: number) => `Enter a height between ${min} and ${max} cm.`,
    unitLb: 'lb',
    unitKg: 'kg',
    unitFt: 'ft',
    unitIn: 'in',
    unitCm: 'cm',
    placeholders: { weightLb: '160', weightKg: '72', heightFt: '5', heightIn: '7', heightCm: '170' },
    activityLabel: 'How active is a normal day?',
    activityHint: 'Not counting workouts. Those get added on the days you do them.',
    activityLevels: {
      sitting: { label: 'Mostly sitting', detail: 'Desk work, little walking' },
      light: { label: 'Some walking', detail: 'On your feet now and then' },
      active: { label: 'On my feet a lot', detail: 'Retail, nursing, lots of walking' },
      very_active: { label: 'Hard physical work', detail: 'Building, farm work, lifting all day' },
    } as Record<ActivityLevel, { label: string; detail: string }>,
    pregnancyQuestion: 'Pregnant or breastfeeding?',
    pregnancyDoctorLine: 'Your needs change right now. Check them with your doctor.',
    pregnancyPickAnother: 'Lose is not available while pregnant or breastfeeding. Pick Maintain or Gain.',
    pickMaintain: 'Maintain',
    pickGain: 'Gain weight',
    saving: 'Saving',
    connectError: "Couldn't connect. Check your connection and try again.",
    ageBlocked: "Net AI is built for adults. Talk to a doctor or dietitian about what's right for you.",
    revealProtein: (grams: number) => `Protein: ${grams}g a day`,
    revealCaloriesUnit: 'cal a day',
    revealWhy: 'Based on your age, height, weight and a lightly active day.',
    revealWhyGain: 'Based on your age, height, weight and a lightly active day, with room to build.',
    revealWhyFloor: 'Set at the safe minimum for your body.',
    revealHelp: 'Also ready for you',
    estimatesLine: 'Net AI gives estimates, not medical advice.',
    startLogging: 'Start logging',
    tryPhotoScan: 'Try a photo scan',
  },
  days: {
    weekTitle: 'This week',
    orb: (weekday: string, grams: number, hit: boolean, future: boolean) =>
      future ? `${weekday}, still to come` : `${weekday}: ${formatGrams(grams)} protein${hit ? ', target hit' : ''}`,
    title: (weekday: string, month: string, day: number) => `${weekday}, ${month} ${day}`,
    today: 'Today',
    proteinOf: (target: number) => `of ${formatGrams(target)} protein`,
    lines: {
      hit: 'Protein target hit. That was a strong day.',
      logged: 'You showed up and logged. Every log counts.',
      empty: 'Nothing logged. A fresh start is one meal away.',
      future: 'Still to come.',
    },
    meals: (n: number) => (n === 1 ? '1 meal' : `${n} meals`),
    swaps: (n: number) => (n === 1 ? '1 flip' : `${n} flips`),
    energy: (kcal: number) => `${formatNumber(kcal)} cal`,
    mealsTitle: 'Meals',
    workoutsTitle: 'Workouts',
    close: 'Close',
    add: (weekday: string) => `Add a meal to ${weekday}`,
    added: 'Just added',
    mealHint: 'Change the portion or delete it',
  },
  quests: {
    title: "Today's quests",
    count: (done: number, total: number) => `${done} of ${total}`,
    allDone: 'All three done. What a day.',
    fresh: 'New quests every day.',
    grams: (current: number, need: number) => `${current} of ${need}g`,
    meals: (current: number, need: number) => `${Math.min(current, need)} of ${need}`,
    done: 'Done',
    row: (title: string, done: boolean) => `${title}${done ? ', done' : ''}`,
    weekDot: 'All quests done',
    /** Each quest's line, with its number where it has one. */
    titles: {
      log_early: 'Log something before 11am',
      two_meals: 'Log 2 meals',
      three_meals: 'Log 3 meals',
      protein_target: (need: number) => `Reach ${need}g of protein`,
      protein_half_by_2: (need: number) => `Get ${need}g of protein by 2pm`,
      protein_30_meal: (need: number) => `Have a meal with ${need}g of protein`,
      swap: 'Flip a craving',
      workout: 'Log a workout',
      idea: 'Log a meal idea',
    },
    /** The protein ones with numbers off: the same quest, said without grams. */
    quiet: {
      protein_target: 'Fill up on protein today',
      protein_half_by_2: 'Have some protein by 2pm',
      protein_30_meal: 'Make one meal big on protein',
    },
  },
  /** Stage 53: times and dates as words. */
  time: {
    /** "12:30pm", "1pm": minutes after midnight. */
    clock: (minutes: number) => clockTime(minutes),
    /** "7h 12m", "7h". */
    sleep: (minutes: number) => sleepTime(minutes),
    /** "mid-March", "early April", "late January 2028" (the year only when it isn't this one). */
    arrival: (part: 'early' | 'mid' | 'late', month: number, year: number, thisYear: number) => {
      const name = MONTHS_LONG[month - 1];
      const base = part === 'mid' ? `mid-${name}` : `${part} ${name}`;
      return year === thisYear ? base : `${base} ${year}`;
    },
    /** "Jan 9" (month 1 to 12). */
    shortDate: (month: number, day: number) => `${SHORT_MONTHS[month - 1] ?? ''} ${day}`,
    /** "Jan 9, 2027". */
    longDate: (month: number, day: number, year: number) => `${SHORT_MONTHS[month - 1] ?? ''} ${day}, ${year}`,
  },
  nav: {
    back: 'Back',
    close: 'Close',
  },
  tabs: {
    today: 'Today',
    progress: 'Progress',
    add: 'Log',
    ideas: 'Ideas',
    health: 'Health',
    you: 'You',
  },
  quickAdd: {
    open: 'Log something',
    title: 'Log something',
    photo: 'Snap a meal',
    search: 'Search food',
    barcode: 'Scan a barcode',
    type: 'Type it in',
    workout: 'Power Up',
    swap: 'Craving Flip',
    /** Stage 34: the wide tile at the top. */
    say: 'Just say it',
    sayHint: 'Two eggs, toast and a latte. Done.',
    close: 'Close',
  },
  share: {
    button: 'Share your progress',
    title: 'Share your progress',
    hint: 'This card is what gets shared. No calories, no weight.',
    share: 'Share',
    close: 'Close',
    unavailable: "Sharing isn't available here.",
    failed: "Couldn't share. Try again.",
    brand: 'Net AI',
    week: 'This week',
    streak: (n: number) => (n === 1 ? '1-day streak' : `${n}-day streak`),
    proteinDays: (n: number) => (n === 1 ? '1 protein day' : `${n} protein days`),
    badges: (n: number) => (n === 1 ? '1 badge' : `${n} badges`),
    tagline: 'Protein first. Every log counts.',
  },
  badges: {
    title: 'Badges',
    names: {
      logger: 'Logger',
      meals: 'Meal master',
      protein: 'Protein pro',
      peak: 'Protein peak',
      swapper: 'Flipper',
      streak: 'On fire',
      early: 'Early bird',
      mover: 'Mover',
      comeback: 'Bounce back',
    } as Record<BadgeKey, string>,
    about: {
      logger: (n: number) => `Log on ${n} days`,
      meals: (n: number) => `Log ${n} meals`,
      protein: (n: number) => `Reach your protein on ${n} days`,
      peak: (n: number) => `Have a ${n}g protein day`,
      swapper: (n: number) => (n === 1 ? 'Flip your first craving' : `Flip ${n} cravings`),
      streak: (n: number) => `Log ${n} days in a row`,
      early: (n: number) => `Log before 9am on ${n} days`,
      mover: (n: number) => `Power Up ${n} times`,
      comeback: (n: number) => (n === 1 ? 'Finish a comeback run' : `Finish ${n} comeback runs`),
    } as Record<BadgeKey, (n: number) => string>,
    tiers: ['Bronze', 'Silver', 'Gold'] as const,
    notYet: 'Not yet',
    progress: (value: number, next: number) => `${formatNumber(Math.min(value, next))} of ${formatNumber(next)}`,
    top: 'Top tier',
    label: (name: string, tier: string, detail: string) => `${name}, ${tier}. ${detail}`,
    newTitle: (tier: string, name: string) => `${tier} ${name}`,
    newBody: 'New badge. That took showing up.',
    unlocked: (themeName: string) => `New look unlocked: ${themeName}. Find it in Settings.`,
  },
  weekChallenge: {
    title: "This week's challenge",
    titles: {
      protein_days: (n: number) => `Reach your protein on ${n} days`,
      days_logged: (n: number) => `Log on ${n} days`,
      swaps: (n: number) => `Flip ${n} cravings`,
      quests: (n: number) => `Finish ${n} quests`,
      early: (n: number) => `Log before 9am on ${n} days`,
      workouts: (n: number) => `Log ${n} workouts`,
    } as Record<WeekChallengeKey, (n: number) => string>,
    progress: (current: number, need: number) => `${Math.min(current, need)} of ${need}`,
    ends: 'A new one every Monday.',
    done: 'Done. What a week.',
    toastTitle: 'Week challenge done',
    label: (title: string, progress: string, done: boolean) => `${title}. ${done ? 'Done' : progress}.`,
  },
  levels: {
    names: ['Sprout', 'Spark', 'Steady', 'Fueled', 'Strong', 'Charged', 'Powerhouse', 'Unstoppable', 'Legend'] as const,
    badge: (level: number) => `Level ${level}`,
    badgeLabel: (level: number, name: string, into: number, forNext: number) => `Level ${level}, ${name}. ${into} of ${forNext} XP to the next level.`,
    xpGain: (n: number) => `+${n} XP`,
    toNext: (into: number, forNext: number, next: number) => `${into} of ${forNext} XP to Level ${next}`,
    total: (xp: number) => `${formatNumber(xp)} XP in all`,
    levelUpTitle: (level: number) => `Level ${level}`,
    levelUpBody: (name: string) => `You're ${name} now. Keep showing up.`,
    howTitle: 'How you earn XP',
    how: [
      'Each day you log: +20',
      'Each meal: +10 (up to 6 a day)',
      'Every 5g of protein: +1 (up to 200g a day)',
      'Each flip: +25',
      'Each Power Up: +15 (up to 2 a day)',
    ],
  },
  progress: {
    title: 'Your progress',
    subtitle: 'Everything you showed up for.',
    views: { week: 'Week', wins: 'Wins', moves: 'Moves' } as Record<'week' | 'wins' | 'moves', string>,
    startTitle: 'Your story starts with one meal',
    startLine: 'Log it and today lights up. Here is what grows from there.',
    startThings: {
      protein: { title: 'Your protein, day by day', line: 'Seven bars that fill as you eat.' },
      streak: { title: 'A streak that forgives', line: 'Streak freezes hold it on the days life gets busy.' },
      wins: { title: 'Levels and badges', line: 'Every meal, plant and workout earns XP.' },
    },
    startButton: 'Log your first meal',
    daysLogged: 'Days logged',
    daysLoggedValue: (n: number, of: number) => `${n} of ${of}`,
    proteinDays: 'Protein days',
    swaps: 'Flips made',
    streak: 'Streak',
    streakValue: (n: number) => (n === 1 ? '1 day' : `${n} days`),
    bestStreak: (n: number) => `Best: ${n === 1 ? '1 day' : `${n} days`}`,
    chartTitle: 'Protein each day',
    target: (grams: number) => `Target ${formatGrams(grams)}`,
    bar: (weekday: string, grams: number, hit: boolean) => `${weekday}: ${formatGrams(grams)} protein${hit ? ', target hit' : ''}`,
    bestDay: (weekday: string, grams: number) => `Best protein day: ${weekday}, ${formatGrams(grams)}`,
    noProteinYet: 'Log a meal and your protein shows up here.',
    gridTitle: 'Last 4 weeks',
    legendLogged: 'Logged',
    legendProtein: 'Protein hit',
    gridHint: 'Tap a day to see it, fix it, or add a meal you forgot.',
    cell: (day: string, state: 'none' | 'logged' | 'protein') =>
      `${day}: ${state === 'protein' ? 'protein target hit' : state === 'logged' ? 'logged' : 'nothing logged yet'}`,
    milestonesTitle: 'Earned',
    open: 'See your progress',
    back: 'Back',
  },
  usuals: {
    title: 'Your usuals',
    hint: 'Tap to log it again.',
    numbers: (protein: number, kcal: number) => `${formatGrams(protein)} protein, ${formatNumber(kcal)} cal`,
    times: (n: number) => (n === 1 ? 'Once lately' : `${n} times lately`),
    logAgain: (name: string) => `Log ${name} again`,
  },
  log: {
    title: 'Log food',
    back: 'Back',
    earlierTitle: (weekday: string) => `Add to ${weekday}`,
    earlierDetail: (day: string) => `Forgot a meal on ${day}? Add it here and that day's orb and your streak catch up.`,
    earlierMeal: 'Which meal?',
    addingTo: (weekday: string, meal: string) => `Adding to ${weekday}'s ${meal}`,
    modes: { photo: 'Photo', search: 'Search', barcode: 'Barcode', type: 'Type' },
    typeHint: 'Know the numbers? From a menu or a label, type them in.',
    typeNameLabel: 'What was it?',
    typeNamePlaceholder: 'What was it? (optional)',
    typeDefaultName: 'Quick add',
    typeCalories: 'Calories',
    typeCaloriesUnit: 'cal',
    typeProtein: 'Protein',
    typeProteinUnit: 'g',
    typeNext: 'Next',
    typeTooMuch: { calories: 'Up to 5,000 cal in one entry. Split it into two?', protein: 'Up to 500g protein in one entry. Split it into two?' },
    typeProteinHigh: 'That is more protein than those calories can hold. Worth a second look.',
    estimate: 'Estimate. Adjust if needed.',
    saving: 'Saving',
    stillSaving: 'Still saving',
    saveFailed: 'Not saved yet',
    retry: 'Retry',
    snap: 'Snap',
    reading: 'Reading your meal',
    pickClosest: 'Pick the closest match, or search.',
    notRight: 'Not right? Search instead',
    readingSlow: 'Still reading, hang on',
    searchInstead: 'Search for it instead',
    photoFailed: "Couldn't reach the scanner",
    photoFailedDetail: 'Your photo is still here. Read it again, or search for the food below.',
    readAgain: 'Read it again',
    photoNoFood: "I can't spot a meal in that one",
    photoNoFoodDetail: 'Get the whole plate in the picture, in good light. Or search for the food below.',
    photoBroken: "That photo didn't open",
    photoBrokenDetail: 'Take another one, or search for the food below.',
    takeAnother: 'Take another photo',
    signUp: 'Sign up free',
    cameraNeeded: 'Net AI needs the camera to read your meals and barcodes.',
    allowCamera: 'Allow camera',
    cameraBlocked: 'Camera access is off for Net AI. Turn it on in your phone settings, or search instead.',
    scanHint: 'Point at a barcode',
    lookingUp: 'Looking it up',
    barcodeNotFound: "We couldn't find that product. Search for it instead.",
    barcodeError: "Couldn't look that up right now. Search for it instead.",
    searchPlaceholder: 'Search foods, like "banana"',
    searching: 'Searching',
    noMatches: 'No matches yet. Try fewer words.',
    searchOffline: "Couldn't reach the food list.",
    addYourself: (food: string) => `Add "${food}" yourself`,
    loggedBefore: 'You logged this before',
    portionLabel: 'Portion',
    howMuch: 'How much',
    resultProtein: 'protein',
    resultCalories: 'calories',
    logIt: 'Log it',
    perPortion: (kcal: number, protein: number, portion: string) =>
      `${formatNumber(kcal)} cal, ${formatGrams(protein)} protein per ${portion}`,
  },
  whatFits: {
    button: 'What fits next?',
    finding: 'Finding what fits',
    atMax: "At your max. If you're still hungry, this fits best.",
    logIt: 'Log it',
    close: 'Close',
    noneRightNow: "Couldn't find one right now.",
    tryAgain: 'Try again',
  },
  ideas: {
    title: 'Meal ideas',
    subtitle: 'Five ideas that fit your day, protein first. Swipe right to log one, or skip to the next.',
    mealLabel: 'Ideas for',
    meals: { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' } as Record<MealKind, string>,
    deal: 'Deal 5 ideas',
    dealing: 'Shuffling the deck',
    counter: (n: number, total: number) => `${n} of ${total}`,
    minutes: (m: number) => (m <= 1 ? 'Ready to eat' : `${m} min`),
    tapForRecipe: 'Tap for the recipe',
    tapToFlipBack: 'Tap to flip back',
    ingredients: 'Ingredients',
    steps: 'Steps',
    ingredientLine: (line: string) => `\u2022 ${line}`,
    stepLine: (n: number, line: string) => `${n}. ${line}`,
    logIt: 'Log this one',
    skip: 'Skip',
    stampLog: 'Log it',
    stampSkip: 'Skip',
    atMax: "At your max. If you're still hungry, these are light and protein-rich.",
    done: "That's the deck.",
    doneDetail: 'Deal again for five new ideas.',
    dealAgain: 'Deal 5 more',
    noneRightNow: "Couldn't deal ideas right now.",
    /** When the dishes are the app's own recipes, not Claude's. */
    house: "From Net AI's own recipes, picked for your day.",
    houseLimit: "That's today's AI. These are Net AI's own recipes, picked for your day.",
    houseGuest: "These are Net AI's own recipes. Sign up free for ideas from AI too.",
    tryAgain: 'Try again',
    back: 'Back',
    homeTitle: 'Meal ideas',
    homeDetail: 'Five ideas that fit your day. Swipe to pick one.',
  },
  home: {
    today: 'Today',
    settings: 'Settings',
    logFood: 'Log food',
    swapIt: 'Craving Flip',
    mealsTitle: "Today's meals",
    noMealsYet: 'Nothing logged yet today.',
    firstMeal: 'Snap your first meal',
    firstMealIdeas: 'Not sure what to eat? See what fits',
    firstMealLine: 'Your meals land here, with the photos you take.',
    proteinLabel: 'Protein',
    edit: 'Edit',
    delete: 'Delete',
    editPortionTitle: 'Portion',
    done: 'Done',
    deleteMeal: 'Delete this meal',
    deleteConfirm: 'Tap again to delete it',
    servings: (servings: number, portion: string) => (servings === 1 ? portion : `${formatServings(servings)} x ${portion}`),
    mealNumbers: (kcal: number, protein: number) => `${formatNumber(kcal)} cal, ${formatGrams(protein)} protein`,
    mealProtein: (protein: number) => `${formatGrams(protein)} protein`,
    loading: 'Loading',
    energyLegend: 'Energy',
    proteinLegend: 'Protein',
    mealCalories: (kcal: number) => `${formatNumber(kcal)} cal`,
    deltaCalories: (kcal: number) => `+${formatNumber(kcal)} cal`,
    deltaProtein: (grams: number) => `+${formatGrams(grams)} protein`,
    dateLine: (weekday: string, month: string, day: number) => `${weekday}, ${month} ${day}`,
    greeting: (part: 'morning' | 'afternoon' | 'evening' | 'night', name: string) =>
      part === 'night' ? `Still up, ${name}?` : `Good\u00A0${part}, ${name}`,
    focusLine: {
      energy: "Steady meals, steady energy. Let's keep you fueled.",
      strength: "Protein builds strength. Let's feed it.",
      health: 'Small habits today, a healthier you later.',
      confidence: 'You showed up. That counts.',
      performance: 'Fuel today for your best next session.',
    } as Record<Focus, string>,
    nudgeTitle: 'Make Net AI yours',
    nudgeBody: 'Add your name, what matters most and how you eat. Everything shapes itself around you.',
    nudgeCta: 'Make it yours',
    nudgeDismiss: 'Not now',
  },
  /** Stage 10 names: Craving Flip (Swap It) and Power Up (logging a workout). */
  flip: {
    name: 'Craving Flip',
    tagline: 'Same craving, more protein.',
    count: (n: number) => (n === 0 ? 'Flip your first' : n === 1 ? '1 flip so far' : `${formatNumber(n)} flips so far`),
    xp: '+25 XP',
  },
  power: {
    name: 'Power Up',
    tagline: 'Log a workout. Every move counts.',
    thisWeek: (n: number) => (n === 0 ? 'None yet this week' : n === 1 ? '1 this week' : `${n} this week`),
    xp: '+15 XP',
  },
  /** The Health hub (Stage 11): advanced measurements, said simply. */
  health: {
    tab: 'Health',
    title: (name: string | null) => (name ? `${name}'s health` : 'Your health'),
    subtitle: 'Measured from your body and your logs. Tap any of them to see more.',
    pregnantNote: 'Pregnancy and breastfeeding change these numbers. Check them with your doctor.',
    status: { great: 'Strong', good: 'On the way', building: 'Building', none: 'Log to see it', info: '' } as Record<HealthStatus, string>,
    how: 'How it works',
    hide: 'Got it',
    titles: {
      energy: 'Energy your body uses',
      protein: 'Protein for your weight',
      active: 'Active minutes',
      perMeal: 'Protein per meal',
      rhythm: 'Eating rhythm',
      weight: 'Healthy weight range',
      water: 'Water each day',
    } as Record<HealthKey, string>,
    energyValue: (kcal: number) => `${formatNumber(kcal)} cal at rest`,
    energyLine: (kcal: number) => `About ${formatNumber(kcal)} cal on a normal day, with your daily life. Workouts add to that.`,
    energyHow:
      "Worked out with the Mifflin-St Jeor equation from your age, height, weight and sex, then how active a normal day is. Your plan starts from the same number. It's an estimate: every body is a little different.",
    proteinValue: (per: number | null, unit: string) => (per === null ? '' : `${per} g/${unit}`),
    proteinLine: (per: number | null, target: number, unit: string) =>
      per === null
        ? `Your plan aims for ${target} g per ${unit} of body weight. Log a few days to see yours.`
        : `On days you log, you average ${per} g per ${unit}. Your plan aims for ${target}.`,
    proteinOlder: (floor: number, unit: string) => `After 65, at least ${floor} g per ${unit} helps keep muscle strong.`,
    proteinHow: (build: number, hold: number, unit: string) =>
      `Your average protein on the days you logged in the last week, divided by your weight. Plans for losing or gaining aim for ${build} g per ${unit} to protect muscle; maintaining aims for ${hold}.`,
    activeValue: (minutes: number, goal: number) => `${minutes} of ${goal} min`,
    activeLine: (minutes: number, goal: number) =>
      minutes >= goal
        ? 'You hit the weekly amount health experts suggest. Strong week.'
        : minutes === 0
          ? 'Power Up to start. Every minute counts.'
          : `${goal - minutes} more minutes reaches the weekly amount health experts suggest.`,
    activeHow:
      'Health experts (the WHO) suggest at least 150 minutes of moderate activity a week for adults. Hard sessions count double. Worked out from your Power Ups in the last 7 days.',
    perMealValue: (hits: number, meals: number) => (meals === 0 ? '' : `${hits} of ${meals}`),
    perMealLine: (hits: number, meals: number, average: number | null) =>
      meals < 3
        ? 'Log a few meals to see how your protein is spread.'
        : `${hits} of your last ${meals} meals had 25g+ protein. Your average is ${average ?? 0}g a meal.`,
    perMealHow: 'Muscles build best from about 25 to 30g of protein at a time, spread across the day. Worked out from your meals in the last two weeks.',
    rhythmValue: (hours: number | null) => (hours === null ? '' : `${hours} h window`),
    rhythmLine: (first: string | null, last: string | null) =>
      first && last ? `You usually eat from ${first} to ${last}.` : 'Log two meals a day for a few days to see your rhythm.',
    rhythmHow:
      'Your usual first and last meal, from days with two or more meals in the last two weeks. A steady rhythm helps keep energy and hunger steady.',
    weightValue: (min: string, max: string, unit: string) => `${min} to ${max} ${unit}`,
    weightLine: (bmi: number, inside: boolean) =>
      inside ? `Your BMI is ${bmi}, inside that range for your height.` : `Your BMI is ${bmi}. BMI is a rough guide: it can't tell muscle from fat.`,
    weightHow:
      "The weights with a BMI from 18.5 to 24.9 for your height. BMI is weight divided by height squared. It's a population guide, not a verdict on you.",
    waterValue: (ml: number, imperial: boolean) => (imperial ? `About ${Math.round(ml / 237)} cups` : `About ${(ml / 1000).toFixed(1)} L`),
    waterLine: (workoutMl: number, imperial: boolean) =>
      workoutMl > 0
        ? `Including about ${imperial ? `${Math.round(workoutMl / 237)} more cups` : `${(workoutMl / 1000).toFixed(1)} L more`} for today's workout.`
        : 'A starting point from your weight. More on hot days and workout days.',
    waterHow: 'About 35 ml per kg of body weight, plus about 500 ml per hour of exercise. Food and other drinks count too.',
    scoreTitle: 'Health score',
    scoreStart: 'It starts with your first meal',
    /** A new account: the score looks at a week, so it waits until it has a few days to go on. */
    scoreSoon: 'On its way',
    scoreSoonLine: (days: number) => `${days} more ${days === 1 ? 'day' : 'days'} with a meal and it's ready.`,
    scoreStartLine: 'Show up, get your protein, move. How much you eat never counts.',
    scoreLabels: { building: 'Building', onTheWay: 'On the way', strong: 'Strong', thriving: 'Thriving' } as Record<ScoreLabel, string>,
    parts: { showingUp: 'Showing up', protein: 'Protein', moving: 'Moving', spread: 'Protein spread' } as Record<ScorePart, string>,
    wins: {
      showingUp: 'log something today to keep showing up.',
      protein: 'add a protein-rich food to your next meal.',
      moving: 'a 20-minute Power Up moves your score the most.',
      spread: 'aim for 25g+ protein in your next meal.',
    } as Record<ScorePart, string>,
    quickestWin: (win: string) => `Your quickest win: ${win}`,
    scoreHow:
      'Four habits from the last 7 days, each worth a quarter: days you logged, protein against your plan, active minutes against 150, and meals with 25g+ protein. How much you eat never counts.',
    homeTitle: (name: string | null) => (name ? `${name}, your health score` : 'Your health score'),
    glasses: (n: number, target: number, imperial: boolean) => `${n} of ${target} ${imperial ? 'cups' : 'glasses'}`,
    hydrated: 'Hydrated! Nice work.',
    glassLabel: (i: number, full: boolean, imperial: boolean) => `${imperial ? 'Cup' : 'Glass'} ${i}${full ? ', full' : ''}`,
  },
  /** Make it yours (Stage 11). */
  personal: {
    nameLabel: 'First name',
    namePlaceholder: 'Your first name',
    skip: 'Skip for now',
    focus: {
      energy: { label: 'More energy', detail: 'Steady fuel that lasts all day.' },
      strength: { label: 'Getting stronger', detail: 'Protein to build and keep muscle.' },
      health: { label: 'Long-term health', detail: 'Small habits that add up.' },
      confidence: { label: 'Feeling good', detail: 'Showing up for yourself, every day.' },
      performance: { label: 'Performance', detail: 'Fuel for training and sport.' },
    } as Record<Focus, { label: string; detail: string }>,
    dietLabel: 'How do you eat?',
    diets: { any: 'Everything', pescatarian: 'Pescatarian', vegetarian: 'Vegetarian', vegan: 'Vegan' } as Record<Diet, string>,
    title: 'Make it yours',
    subtitle: 'Your name, what matters most and how you eat. Net AI shapes itself around it.',
    save: 'Save',
    saving: 'Saving',
    saveFailed: "Couldn't save that. Check your connection and try again.",
    edit: 'Make it yours',
    summaryNoName: 'Add your name',
    /** "Getting stronger · Vegetarian · no nuts or dairy". */
    summary: (focus: string | null, diet: string, avoidLine: string | null) => [focus, diet, avoidLine].filter(Boolean).join(' · '),
    /** One or two foods skipped, named ("nuts or dairy", lower case from the caller); more, counted. */
    noFoods: (names: string) => `no ${names}`,
    orJoin: ' or ',
    skipsFoods: (n: number) => `skips ${n} foods`,
    avoidLabel: 'Anything you avoid?',
    practiceLabel: 'Do you follow any of these?',
    practices: {
      kosher: 'Kosher',
      halal: 'Halal',
      keto: 'Keto',
      low_carb: 'Low carb',
      paleo: 'Paleo',
      mediterranean: 'Mediterranean',
      no_pork: 'No pork',
      no_beef: 'No beef',
      no_red_meat: 'No red meat',
    } as Record<Practice, string>,
    noFood: (food: string) => `no ${food}`,
    listComma: ', ',
    menuMatches: (list: string) => `Every recipe and idea will fit: ${list}.`,
    avoids: { dairy: 'Dairy', gluten: 'Gluten', nuts: 'Nuts', eggs: 'Eggs', fish: 'Fish', shellfish: 'Shellfish', soy: 'Soy' } as Record<Avoid, string>,
  },
  /** Cook this (Stage 10): built-in recipes on Home. */
  cook: {
    title: 'Cook this',
    shuffle: 'Shuffle',
    letsCook: "Let's cook →",
    openHint: 'Opens the recipe to cook it step by step.',
    moreIdeas: 'More ideas',
    reason: (
      r:
        | { kind: 'protein'; grams: number }
        | { kind: 'quick'; minutes: number }
        | { kind: 'fuel'; calories: number }
        | { kind: 'loved'; protein: keyof typeof PROTEIN_NAMES }
        | { kind: 'kitchen'; kitchen: Kitchen },
    ) =>
      r.kind === 'loved'
        ? `Picked because you love ${PROTEIN_NAMES[r.protein]}`
        : r.kind === 'kitchen'
        ? `From a kitchen you love: ${kitchensCopy.names[r.kitchen]}`
        : r.kind === 'protein'
        ? `Picked for your strength: ${r.grams}g protein`
        : r.kind === 'quick'
          ? `Picked for your energy: ready in ${r.minutes} min`
          : `Picked for your performance: ${formatNumber(r.calories)} cal of fuel`,
    fitsYou: (diet: Diet) => (diet === 'any' ? 'Picked to fit what you avoid' : `Picked for you: ${diet}`),
    noneFit: 'No built-in recipe fits every filter for this meal yet. Try another meal, or More ideas.',
    cooked: (n: number) => (n === 1 ? "You've cooked 1 lately. Chef!" : `You've cooked ${n} lately. Chef!`),
    protein: (g: number) => `${g}g protein`,
    minutes: (n: number) => `${n} min`,
    calories: (n: number) => `${formatNumber(n)} cal`,
    ingredients: 'Ingredients',
    steps: 'Steps',
    stepHint: 'Marks the step done.',
    progress: (done: number, total: number) => `${done} of ${total} steps`,
    allDone: 'Chef mode: complete!',
    made: 'I made it! Log it',
    portion: '1 serving',
    estimates: 'Numbers are estimates for one serving.',
    close: 'Close',
  },
  /** Your cookbook (Stage 17): recipes saved with the heart or cooked in Chef mode. */
  cookbook: {
    title: 'Your cookbook',
    subtitle: 'Every dish you saved or cooked, ready to cook again.',
    stats: (dishes: number, cooks: number) =>
      `${dishes === 1 ? '1 dish' : `${formatNumber(dishes)} dishes`}, cooked ${cooks === 1 ? 'once' : `${formatNumber(cooks)} times`}`,
    filters: { all: 'All', saved: 'Saved', most: 'Most cooked' },
    save: 'Save to your cookbook',
    saveHere: 'Save to your cookbook',
    savedHere: 'Saved to your cookbook',
    cooked: (n: number) => (n === 1 ? 'Cooked once' : `Cooked ${formatNumber(n)} times`),
    notYet: 'Not cooked yet',
    cookAgain: 'Cook it again',
    empty: 'Cook something in Chef mode, or tap the heart on a recipe, and it lands here.',
    emptySaved: 'Tap the heart on any recipe to save it here.',
    findSomething: 'Find something to cook',
    open: 'Your cookbook',
    openDetail: (dishes: number) => (dishes === 0 ? 'Recipes you save or cook land here' : dishes === 1 ? '1 dish' : `${formatNumber(dishes)} dishes`),
    back: 'Back',
  },
  /** Home's Now feed (Stage 25): the three cards for right now, and the rest. */
  feed: {
    titles: { morning: 'Your morning', midday: 'Your afternoon', evening: 'Your evening', night: 'Wind-down' },
    lines: {
      morning: 'Three things to start strong.',
      midday: 'Three things to keep it rolling.',
      evening: 'Three things to finish the day well.',
      night: 'Three things before bed.',
    },
    more: (n: number) => `${formatNumber(n)} more for today`,
    less: 'Show less',
  },
  /** The daily recap (Stage 19): a day scored out of 100. Points only for doing things. */
  dayRecap: {
    title: (isToday: boolean) => (isToday ? 'Your day so far' : 'Your day recap'),
    outOf: 'out of 100',
    scoreLabel: (score: number, tier: string) => `Day score ${formatNumber(score)} out of 100. ${tier}`,
    tiers: {
      fresh: 'Fresh start',
      warm: 'Warm-up day',
      solid: 'Solid day',
      strong: 'Strong day',
      fire: 'On fire',
      legendary: 'Legendary day',
    },
    tierLines: {
      fresh: 'Log a meal and watch this climb.',
      warm: 'You showed up. Every point counts.',
      solid: 'A solid day. Keep stacking them.',
      strong: 'Strong work. That is a day to be proud of.',
      fire: 'You were on fire. Look at that.',
      legendary: 'Legendary. It does not get better than this.',
    },
    parts: { protein: 'Protein', logging: 'Logged', fuel: 'Fueled', move: 'Moved', quests: 'Quests' },
    partPoints: (points: number, max: number) => `${formatNumber(points)} of ${formatNumber(max)}`,
    breakdown: 'How you scored',
    highlights: 'Highlights',
    protein: (grams: number, target: number) => `${formatGrams(grams)} of ${formatGrams(target)} protein`,
    meals: (n: number) => (n === 1 ? '1 meal logged' : `${formatNumber(n)} meals logged`),
    bestMeal: (name: string, grams: number) => `Top protein: ${name}, ${formatGrams(grams)}`,
    moved: (minutes: number) => `${formatNumber(minutes)} min Power Up`,
    quests: (done: number, total: number) => `${formatNumber(done)} of ${formatNumber(total)} quests`,
    flips: (n: number) => (n === 1 ? '1 flip made' : `${formatNumber(n)} flips made`),
    streak: (n: number) => `${formatNumber(n)}-day streak`,
    newBest: 'New best day!',
    bestSoFar: (score: number) => `Your best day: ${formatNumber(score)}`,
    boostTitle: (isToday: boolean) => (isToday ? 'Still time today' : "Tomorrow's boost"),
    boosts: {
      protein: (points: number) => `Hit your protein for up to +${formatNumber(points)} points.`,
      logging: (points: number) => `Log every meal for +${formatNumber(points)} points.`,
      fuel: (points: number) => `Eat enough to feel strong for +${formatNumber(points)} points.`,
      move: (points: number) => `A 30 minute Power Up adds up to +${formatNumber(points)} points.`,
      quests: (points: number) => `Finish the day's quests for +${formatNumber(points)} points.`,
    },
    perfect: 'A perfect 100. Nothing to add.',
    done: 'Keep it going',
    dayBefore: 'Day before',
    nextDay: 'Next day',
    card: {
      today: 'Your day score',
      yesterday: "Yesterday's recap",
      tapToSee: 'See your recap',
    },
  },
  /** The good morning check-in (Stage 23): sleep, charge, and the kind of day. */
  goodMorning: {
    hello: (name: string | null) => (name ? `Good morning, ${name}!` : 'Good morning!'),
    sleepQ: 'How did you sleep?',
    moodNames: ['Rough', 'Meh', 'Okay', 'Good', 'Amazing'],
    moodLines: [
      "Rough nights happen. We'll go easy on you.",
      "Meh is a start. Let's find your rhythm.",
      'Okay! Solid enough to build on.',
      'Good sleep, good day ahead.',
      "Amazing! You're fully loaded.",
    ],
    hoursQ: 'How many hours?',
    feeling: (mood: string) => `Feeling: ${mood}`,
    tapToPick: 'Tap the one that fits',
    sweetSpotHit: 'Sweet spot!',
    checkinStreak: (n: number) => (n <= 1 ? 'Day 1 of your check-in streak' : `${formatNumber(n)}-day check-in streak!`),
    hoursValue: (h: number) => (Number.isInteger(h) ? `${h}` : h.toFixed(1)),
    hoursUnit: 'hours',
    more: 'Half an hour more',
    less: 'Half an hour less',
    sweetSpot: (min: number, max: number) => `Your sweet spot: ${min} to ${max} hours`,
    verdicts: {
      short: "Short night. Today's plan will go easy on you.",
      little: 'Just under your sweet spot.',
      sweet: 'Right in the sweet spot!',
      long: 'A big recharge. Nice.',
    },
    chargeTitle: 'Your charge',
    chargePercent: (n: number) => `${formatNumber(n)}%`,
    chargeTiers: { full: 'Fully charged', high: 'Charged up', half: 'Half charged', low: 'Running low' },
    chargeLines: {
      full: "You're ready for anything today.",
      high: 'Plenty in the tank.',
      half: "Enough to move. Let's pace it.",
      low: 'Today is for recharging. That counts too.',
    },
    sleepStreak: (n: number) => (n === 1 ? '1 good night' : `${formatNumber(n)} good nights in a row!`),
    sleepAverage: (h: number) => `${h} hours a night this week`,
    pickTitle: 'Pick your day',
    pickSubtitle: 'Your food stays the same. This is about moving and recharging.',
    recommended: 'Recommended',
    days: {
      full: { name: 'Full day', line: 'Big energy, big moves.' },
      light: { name: 'Light day', line: 'Keep it moving, keep it easy.' },
      rest: { name: 'Rest day', line: 'Recover, stretch and recharge.' },
    },
    steps: (n: number) => `${formatNumber(n)} steps`,
    move: (minutes: number, kind: 'any' | 'easy' | 'stretch') =>
      kind === 'stretch' ? `${formatNumber(minutes)} min stretch` : kind === 'easy' ? `${formatNumber(minutes)} min easy movement` : `${formatNumber(minutes)} min Power Up`,
    protein: (grams: number) => `${formatGrams(grams)} protein`,
    bedtime: (minutes: number) => `Lights out by ${clockTime(minutes)}`,
    next: 'Next',
    lockIn: 'Lock it in',
    setTitle: 'Your day is set!',
    setLines: { full: "Full day. Let's go!", light: 'Light day. Smooth and steady.', rest: 'Rest day. Recharge mode on.' },
    letsGo: "Let's go",
    logBreakfast: 'Log breakfast',
    notNow: 'Not now',
    back: 'Back',
    stepOf: (n: number, total: number) => `${formatNumber(n)} of ${formatNumber(total)}`,
    missionTitle: (day: string) => `Today's mission: ${day}`,
    stepsTap: 'Tap when you hit them',
    stepsDone: 'Steps done!',
    moveProgress: (minutes: number, target: number) => `${formatNumber(minutes)} of ${formatNumber(target)} min`,
    proteinProgress: (grams: number, target: number) => `${formatGrams(grams)} of ${formatGrams(target)}`,
    missionComplete: 'Mission complete!',
    missionCompleteLine: 'You did everything you set out to do today.',
    promptTitle: 'How did you sleep?',
    promptLine: 'Check in for your day plan. Takes 20 seconds.',
    promptCta: 'Check in',
  },
  /** Friend crews (Stage 30): up to 6 friends, cheers, a weekly challenge. Never calories or weight. */
  crews: {
    title: 'Your crew',
    hero: 'Better together',
    heroLine: 'A small crew of friends who cheer each other on.',
    perks: ['See who showed up today', 'Send a high five, a fire or a flex', 'Team up on a weekly protein challenge'],
    privacy: 'Your crew sees protein progress, streaks and levels. Never calories, weight or what you ate.',
    modes: { start: 'Start a crew', join: 'Join with a code' },
    nameLabel: 'Crew name',
    namePlaceholder: 'The Protein Squad',
    youLabel: 'Your name in the crew',
    youPlaceholder: 'Sam',
    codeLabel: 'Invite code',
    codePlaceholder: 'ABC234',
    startButton: 'Start the crew',
    joinButton: 'Join the crew',
    busy: 'One moment',
    errors: {
      crew_not_found: 'No crew with that code. Check the letters and try again.',
      crew_full: 'That crew is full: 6 friends already.',
      already_in_crew: 'You are already in a crew.',
      offline: 'Crews need a connection. Try again in a moment.',
    },
    loading: 'Finding your crew',
    loadFailed: 'Could not reach your crew. Pull down to try again.',
    membersCount: (n: number) => `${formatNumber(n)} of 6 friends`,
    inviteTitle: 'Invite code',
    inviteHint: 'Friends join with this code.',
    inviteButton: 'Invite a friend',
    inviteMessage: (name: string, code: string) => `Join my crew "${name}" on Net AI. Open the app, tap Crew and use the code ${code}.`,
    full: 'Your crew is full. 6 friends strong.',
    challengeTitle: 'Crew challenge',
    challengeLine: (target: number) => `Hit ${formatNumber(target)} protein days together this week`,
    challengeProgress: (done: number, target: number) => `${formatNumber(Math.min(done, target))} of ${formatNumber(target)} protein days`,
    challengeDone: 'Challenge done! What a crew.',
    todayTitle: 'Today',
    showedUp: (n: number, total: number) => `${formatNumber(n)} of ${formatNumber(total)} showed up today`,
    you: 'You',
    logged: 'Showed up today',
    notYet: 'Not yet today',
    proteinHit: 'Protein hit',
    proteinPct: (pct: number) => `${formatNumber(pct)}% protein`,
    streak: (n: number) => `${formatNumber(n)} day streak`,
    level: (n: number) => `Lv ${formatNumber(n)}`,
    tier: (n: number) => `Tier ${formatNumber(n)}`,
    cheerKinds: { high_five: 'High five', fire: 'Fire', flex: 'Flex' },
    sendCheer: (kind: string, name: string) => `${kind} for ${name}`,
    cheerSent: (kind: string, name: string) => `${kind} sent to ${name}`,
    cheersTitle: 'Cheers for you',
    cheerFrom: { high_five: (name: string) => `${name} sent you a high five`, fire: (name: string) => `${name} says you're on fire`, flex: (name: string) => `${name} flexed for you` },
    noCheers: 'Cheers from your crew show up here.',
    friend: 'A crewmate',
    leave: 'Leave the crew',
    leaveConfirm: 'Tap again to leave the crew',
    homeLine: (n: number, total: number) => `${formatNumber(n)} of ${formatNumber(total)} showed up today`,
    homeInvite: 'Start a crew',
    homeInviteLine: 'Team up with friends and cheer each other on.',
    toastTitle: (name: string) => `${name} cheered you on!`,
    toastMany: (n: number) => `${formatNumber(n)} cheers from your crew!`,
    toastBody: 'Your crew sees you showing up. Keep it going.',
    back: 'Back',
  },
  /** Seasons (Stage 28): four weeks, a theme, twelve tiers, trophies. */
  seasons: {
    number: (n: number) => `Season ${formatNumber(n)}`,
    themes: {
      protein: { name: 'Protein Power', bonus: 'Every protein day earns +30', line: 'Hit your protein and climb fast.' },
      move: { name: 'Move Mode', bonus: 'Every Power Up earns +25 (2 a day)', line: 'Every workout pushes you up the track.' },
      chef: { name: 'Chef Season', bonus: 'Every recipe you cook earns +25 (2 a day)', line: 'Cook along and level up your kitchen.' },
      flip: { name: 'Flip Fest', bonus: 'Every craving flipped earns +25', line: 'Flip your cravings, double the points.' },
      early: { name: 'Early Bird Season', bonus: 'Breakfast logged before 9am earns +25', line: 'Strong mornings, fast climbing.' },
      streak: { name: 'Streak Summit', bonus: 'Every day in a row earns +20', line: 'Show up day after day and watch it stack.' },
    },
    daysToGo: (n: number) => (n === 0 ? 'Last day!' : n === 1 ? '1 day to go' : `${formatNumber(n)} days to go`),
    tier: (n: number) => `Tier ${formatNumber(n)}`,
    tierOf: (n: number, total: number) => `Tier ${formatNumber(n)} of ${formatNumber(total)}`,
    notStarted: 'Log a meal to start climbing',
    points: (n: number) => `${formatNumber(n)} pts`,
    toNext: (n: number, tier: number) => `${formatNumber(n)} pts to tier ${formatNumber(tier)}`,
    top: 'Top tier! You are the Season Champion.',
    ranks: { start: 'Ready to climb', rookie: 'Rookie', contender: 'Contender', pro: 'Pro', champion: 'Season Champion' },
    stickers: ['Spark', 'Sprout', 'Star', 'Bronze trophy', 'Rocket', 'Diamond', 'Planet', 'Silver trophy', 'Flame', 'Lightning', 'Ribbon', 'Gold trophy'],
    trophies: { bronze: 'Bronze trophy', silver: 'Silver trophy', gold: 'Gold trophy' },
    bonusTitle: "This season's bonus",
    bonusEarned: (n: number, points: number) => (n === 0 ? 'Not earned yet this season' : `Earned ${formatNumber(n)} ${n === 1 ? 'time' : 'times'}: +${formatNumber(points)} pts`),
    trackTitle: 'The track',
    reached: 'Unlocked',
    at: (points: number) => `at ${formatNumber(points)} pts`,
    nextReward: (name: string, tier: number) => `Next: ${name} at tier ${formatNumber(tier)}`,
    earnTitle: 'How to earn points',
    earn: ['Log a day: +20', 'Each meal: +10 (up to 6 a day)', 'Every 5g of protein: +1', 'Each craving flipped: +25', 'Each Power Up: +15 (up to 2 a day)'],
    earnNote: 'Points only ever come from doing things. A new season starts every 4 weeks.',
    shelfTitle: 'Trophy shelf',
    trophyCount: (n: number) => (n === 1 ? '1 trophy' : `${formatNumber(n)} trophies`),
    shelfEmpty: 'Reach tier 4 this season to win your first trophy.',
    pastSeason: (n: number, theme: string, tier: number) => `Season ${formatNumber(n)}, ${theme}: tier ${formatNumber(tier)}`,
    tierUpTitle: (n: number) => `Season tier ${formatNumber(n)}!`,
    tierUpBody: (sticker: string) => `You unlocked the ${sticker} sticker.`,
    trophyBody: (trophy: string) => `You won the ${trophy}. It is yours forever.`,
    cardTitle: (n: number, theme: string) => `Season ${formatNumber(n)}: ${theme}`,
    feedNew: 'New season',
    back: 'Back',
  },
  /** Week Wrapped (Stage 27): the week told as a story, with a title and a card to share. */
  wrapped: {
    title: 'Your week, wrapped',
    range: (fromMonth: string, fromDay: number, toMonth: string, toDay: number) =>
      fromMonth === toMonth ? `${fromMonth} ${fromDay} to ${toDay}` : `${fromMonth} ${fromDay} to ${toMonth} ${toDay}`,
    tapToStart: 'Tap to start',
    holdToPause: 'Tap for next. Hold to pause.',
    close: 'Close',
    next: 'Next',
    back: 'Back',
    slideOf: (n: number, total: number) => `${formatNumber(n)} of ${formatNumber(total)}`,
    showedUp: 'You showed up',
    days: (n: number, of: number) => `${formatNumber(n)} of ${formatNumber(of)} days`,
    showedUpLines: { all: 'Every. Single. Day. Incredible.', most: 'Most of the week. That is how habits are built.', some: 'You kept coming back. That counts.' },
    proteinTitle: 'Protein this week',
    proteinGrams: (g: number) => formatGrams(g),
    chicken: (n: number) => (n === 1 ? "That's about 1 chicken breast's worth" : `That's about ${formatNumber(n)} chicken breasts' worth`),
    proteinDays: (n: number) => (n === 0 ? 'Next week: chase that protein target' : n === 1 ? 'You hit your protein on 1 day' : `You hit your protein on ${formatNumber(n)} days`),
    bestDayTitle: 'Your best day',
    bestDayScore: (score: number) => `${formatNumber(score)}`,
    outOf: 'out of 100',
    dishTitle: 'Your signature dish',
    dishTimes: (n: number) => `Logged ${formatNumber(n)} times this week`,
    heroTitle: 'Your protein hero',
    heroGrams: (g: number) => `${formatGrams(g)} protein in one meal`,
    movesTitle: 'You kept it moving',
    minutes: (n: number) => `${formatNumber(n)} min`,
    minutesLabel: 'of Power Up',
    workoutDays: (n: number) => (n === 1 ? 'on 1 day' : `on ${formatNumber(n)} days`),
    /** Under a big number, so these never say the number again. */
    quests: (n: number) => (n === 1 ? 'quest done' : 'quests done'),
    flips: (n: number) => (n === 1 ? 'craving flipped' : 'cravings flipped'),
    sleep: 'of sleep a night',
    personaTeaser: "Your week's title is...",
    personas: {
      protein_machine: { name: 'The Protein Machine', line: 'Protein hit after protein hit. Your muscles say thanks.' },
      mover: { name: 'The Mover', line: 'You kept moving all week. That energy is contagious.' },
      chef: { name: 'The Chef', line: 'Real food, made by you. Chef mode suits you.' },
      flipper: { name: 'The Flip Master', line: 'Cravings came, you flipped them. Smooth.' },
      early_bird: { name: 'The Early Bird', line: 'Strong starts, morning after morning.' },
      dreamer: { name: 'The Sleep Champion', line: 'Great nights, great days. Rest is a superpower.' },
      steady: { name: 'The Steady One', line: 'Every single day. Consistency is your thing.' },
      fresh_start: { name: 'The Fresh Start', line: 'Every week is a new story. This one starts now.' },
    },
    cardWeek: (range: string) => `Week of ${range}`,
    cardDays: 'days',
    cardProtein: 'protein',
    cardBest: 'best day',
    cardMoves: 'moving',
    cardQuests: 'quests done',
    cardMeals: 'meals logged',
    cardDish: (name: string) => `Signature dish: ${name}`,
    cardBrand: 'Net AI',
    share: 'Share your week',
    shareTitle: 'My week on Net AI',
    shareUnavailable: "Sharing isn't available here. Take a screenshot instead!",
    shareFailed: "That didn't work. Try again?",
    again: 'Watch again',
    done: 'Done',
    homeTitle: 'Your week, wrapped',
    homeLine: (persona: string) => `Your title this week: ${persona}. Tap to see your story.`,
    homeNew: 'New',
    progressTitle: 'Week Wrapped',
    progressLine: 'Your week as a story, ready to share',
  },
  /** Steps and sleep from Apple Health or Health Connect (Stage 26). */
  healthSync: {
    sources: { apple: 'Apple Health', google: 'Health Connect' },
    connectTitle: 'Let your phone do the counting',
    connectLine: 'Your steps fill your mission live and last night\'s sleep fills your check-in. Read only, and it stays on your phone.',
    connect: (source: string) => `Connect ${source}`,
    connecting: 'Syncing...',
    synced: 'Synced!',
    syncedSteps: (n: number) => `${formatNumber(n)} steps today`,
    syncedSleep: (minutes: number) => `${sleepTime(minutes)} of sleep`,
    syncedEmpty: 'Connected! Your numbers show up here as they come in.',
    notAllowed: (source: string) => `Nothing came through yet. You can allow it in ${source} and try again.`,
    tryAgain: 'Try again',
    from: (source: string) => `From ${source}`,
    slept: (minutes: number) => `You slept ${sleepTime(minutes)}`,
    fillIn: 'Fill it in from my phone',
    live: 'Live',
    stepsOf: (n: number, target: number) => `${formatNumber(n)} of ${formatNumber(target)} steps`,
    stepsToGo: (n: number) => `${formatNumber(n)} more to finish`,
    stepsCounted: 'Counted for you. Steps done!',
    stepsBoost: (pct: number) => `${formatNumber(pct)}% there`,
    settingsTitle: 'Steps and sleep',
    settingsLine: (source: string) => `Read from ${source}. Nothing leaves your phone.`,
    settingsOff: 'Stop reading',
    settingsHint: (source: string) => `To take back the permission too, open ${source} on your phone.`,
  },
  /** Plan your week (Stage 22): a dish for each of the next seven days. */
  weekPlan: {
    title: 'Your week',
    subtitle: 'Plan it once, cook it all week. Every dish cooked counts.',
    slots: { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' },
    status: (planned: number, cooked: number, days: number) =>
      planned === 0 ? `Nothing planned yet for the ${formatNumber(days)} days ahead` : `${formatNumber(planned)} of ${formatNumber(days)} planned, ${formatNumber(cooked)} cooked`,
    today: 'Today',
    tomorrow: 'Tomorrow',
    day: (weekday: string, month: string, day: number) => `${weekday}, ${month} ${day}`,
    fill: 'Fill my week',
    filled: (n: number) => (n === 1 ? 'Planned 1 dish' : `Planned ${formatNumber(n)} dishes`),
    shop: 'Shop for the week',
    shopped: (n: number) => (n === 0 ? 'Everything is already on your list' : n === 1 ? 'Added 1 to your list' : `Added ${formatNumber(n)} to your list`),
    add: 'Add a dish',
    pickTitle: (day: string) => `Pick a dish for ${day}`,
    fromCookbook: 'From your cookbook',
    fromRecipes: 'Quick recipes',
    cook: 'Cook it',
    swap: 'Swap',
    remove: (name: string) => `Remove ${name}`,
    cooked: 'Cooked!',
    protein: (grams: number) => `${formatGrams(grams)} protein`,
    allCooked: 'Every dish cooked. What a week!',
    allCookedDetail: 'Plan the next one and keep it rolling.',
    empty: 'Tap Fill my week and I will plan it from your favorites and what you love.',
    open: 'Plan your week',
    openDetail: (planned: number) => (planned === 0 ? 'A dish for every day, in one tap' : planned === 1 ? '1 dish planned' : `${formatNumber(planned)} dishes planned`),
    tonight: (slot: 'breakfast' | 'lunch' | 'dinner') => (slot === 'dinner' ? 'Tonight' : slot === 'lunch' ? "Today's lunch" : "Today's breakfast"),
    tonightCook: 'Cook it now',
    planLink: 'Plan your week',
    back: 'Back',
    cancel: 'Cancel',
  },
  /** What the app learns from you (Stage 21). */
  learned: {
    title: "What I've learned",
    subtitle: 'From what you log, cook and do. It makes every suggestion more you.',
    /** How well it knows you, in words: a percent would claim more than counting meals can. */
    knowYou: (pct: number) => (pct >= 100 ? 'I know your taste well' : pct >= 50 ? 'I know your favorites' : pct >= 10 ? 'Getting to know you' : 'We just met'),
    knowYouHint: (meals: number) => (meals === 1 ? 'Learned from 1 meal. Every log teaches me more.' : `Learned from ${formatNumber(meals)} meals. Every log teaches me more.`),
    notYet: (more: number) => (more === 1 ? 'Log 1 more meal and I start learning what you love.' : `Log ${formatNumber(more)} more meals and I start learning what you love.`),
    newBadge: 'New',
    proteinsTitle: 'Your go-to proteins',
    proteins: (list: string) => `You keep coming back to ${list}.`,
    proteinName: (key: keyof typeof PROTEIN_NAMES) => PROTEIN_NAMES[key],
    stylesTitle: 'Your kind of food',
    styles: (list: string) => `You love ${list}.`,
    and: ' and ',
    comma: ', ',
    styleName: (key: keyof typeof STYLE_NAMES) => STYLE_NAMES[key],
    favoritesTitle: 'Your favorites',
    favorite: (name: string, n: number) => `${name}, ${formatNumber(n)} times`,
    timesTitle: 'Your rhythm',
    times: (first: number, last: number | null) =>
      last === null ? `Your first meal is usually around ${clockTime(first)}.` : `You usually eat between ${clockTime(first)} and ${clockTime(last)}.`,
    peakTitle: 'Where your protein comes from',
    peak: (part: 'morning' | 'midday' | 'evening', pct: number) =>
      `${formatNumber(pct)}% of your protein comes ${part === 'morning' ? 'in the morning' : part === 'midday' ? 'at midday' : 'in the evening'}.`,
    peakTip: (part: 'morning' | 'midday' | 'evening') =>
      part === 'evening' ? 'A protein breakfast spreads it out and keeps you full longer.' : 'Nice spread. Keep it up.',
    moveTitle: 'How you move',
    move: (activity: string, minutes: number) => `Your go-to is ${activity}, usually ${formatNumber(minutes)} min.`,
    cookedTitle: 'Your signature dish',
    cooked: (name: string, n: number) => `${name}: cooked ${formatNumber(n)} times.`,
    usingIt: 'Using it in your meal ideas, recipes and workout ideas.',
    useSwitch: 'Use what I learn',
    useSwitchDetail: 'Suggestions lean toward what you love, and photo scans remember your fixes. Nothing new leaves your phone but a few food and workout types.',
    off: "Learning is off. Turn it on and I'll tailor your suggestions again.",
    open: "What I've learned",
    noticedTitle: 'I noticed something',
    noticedSee: 'See what I learned',
    back: 'Back',
  },
  /** Workout ideas (Stage 20): ready-made and AI-built workouts, and the player that runs them. */
  workoutIdeas: {
    title: 'Workout ideas',
    subtitle: 'Pick your time, place and focus. Start in one tap.',
    time: 'Time',
    place: 'Where',
    focus: 'Focus',
    minutes: (n: number) => `${formatNumber(n)} min`,
    places: { home: 'Home', gym: 'Gym', outside: 'Outside' },
    focuses: { full: 'Full body', strength: 'Strength', cardio: 'Cardio', core: 'Core', mobility: 'Stretch' },
    intensities: { easy: 'Easy', moderate: 'Steady', hard: 'Hard' },
    noteLabel: 'Anything else? (optional)',
    notePlaceholder: 'Only dumbbells, go easy on my knees...',
    make: 'Make me a workout',
    making: 'Building your workouts',
    madeForYou: 'Made for you',
    ready: 'Ready to go',
    limit: "That's all the AI workouts for now. The ready-made ones are always here.",
    limitGuest: 'Sign up free for more AI workouts. The ready-made ones are always here.',
    fallback: "Couldn't build one right now. Try a ready-made workout, or try again.",
    moves: (n: number) => (n === 1 ? '1 move' : `${formatNumber(n)} moves`),
    rounds: (n: number) => (n === 1 ? '' : `${formatNumber(n)} rounds`),
    andMore: (n: number) => `and ${formatNumber(n)} more`,
    start: 'Start it',
    open: 'Workout ideas',
    openHint: 'Ready-made or built for you',
    back: 'Back',
  },
  /** The workout player (Stage 20): move by move, timed moves count down. */
  workoutPlay: {
    moveOf: (n: number, total: number) => `Move ${formatNumber(n)} of ${formatNumber(total)}`,
    roundOf: (n: number, total: number) => `Round ${formatNumber(n)} of ${formatNumber(total)}`,
    upNext: (name: string) => `Up next: ${name}`,
    next: 'Next move',
    finish: 'Finish workout',
    back: 'Previous move',
    close: 'Close',
    pause: 'Pause',
    resume: 'Resume',
    timeUp: 'Done! Nice work.',
    cheers: ['You got this.', 'Strong!', 'Keep that form.', 'Breathe and go.', 'Halfway there!', 'Nearly done.'],
    doneTitle: 'Workout done!',
    doneLine: (minutes: number, moves: number) => `${formatNumber(minutes)} min, ${formatNumber(moves)} moves. That counts.`,
    logIt: 'Log it as a Power Up',
    dayPoints: 'Your day score just got its move points.',
    elapsed: (text: string) => `Time ${text}`,
  },
  /** The shopping list (Stage 18): ingredients for the dishes you want to cook, by aisle. */
  shopping: {
    title: 'Shopping list',
    subtitle: 'Everything for the dishes you want to cook, aisle by aisle.',
    status: (toGet: number, inCart: number) =>
      toGet === 0 ? `All ${formatNumber(inCart)} in the cart` : `${formatNumber(toGet)} to get${inCart > 0 ? `, ${formatNumber(inCart)} in the cart` : ''}`,
    aisles: {
      produce: 'Fruit and veg',
      protein: 'Meat, fish and tofu',
      dairy: 'Dairy and eggs',
      grains: 'Bread and grains',
      frozen: 'Frozen',
      pantry: 'Pantry',
      other: 'Everything else',
    },
    forDish: (dish: string) => `For ${dish}`,
    addLabel: 'Add an item',
    addPlaceholder: 'Add your own item',
    add: 'Add',
    remove: (item: string) => `Remove ${item}`,
    inCart: 'In the cart',
    allShopped: 'All shopped! Time to cook.',
    allShoppedDetail: 'Clear the cart, then cook something great.',
    clearCart: (n: number) => (n === 1 ? 'Clear 1 from the cart' : `Clear ${formatNumber(n)} from the cart`),
    fromCookbook: 'Add from your cookbook',
    share: 'Share the list',
    empty: "Nothing on it yet. Add a recipe's ingredients from your cookbook or Chef mode, or type your own above.",
    back: 'Back',
    open: 'Shopping list',
    openDetail: (toGet: number) => (toGet === 0 ? 'Ingredients for your recipes' : toGet === 1 ? '1 to get' : `${formatNumber(toGet)} to get`),
    addRecipe: 'Add ingredients to my list',
    added: (n: number) => (n === 0 ? 'Already on your list' : n === 1 ? 'Added 1 to your list' : `Added ${formatNumber(n)} to your list`),
    addMissing: (n: number) => (n === 1 ? "Add the 1 you don't have to my list" : `Add the ${formatNumber(n)} you don't have to my list`),
    addAll: 'Add them all to my shopping list',
    openList: 'Open list',
  },
  /** Ask Coach (Stage 32): a chat with a coach that knows your day. */
  coachChat: {
    title: 'Coach',
    subtitle: 'Knows your day. Ask about food, protein, cravings or workouts.',
    open: 'Ask Coach',
    online: 'Here for you',
    inputLabel: 'Ask Coach anything',
    placeholder: 'What should I eat next?',
    send: 'Send',
    typing: 'Coach is typing',
    you: 'You',
    back: 'Back',
    proteinPill: (g: number, target: number) => `${formatNumber(g)}g of ${formatNumber(target)}g protein`,
    streakPill: (n: number) => (n === 1 ? '1 day streak' : `${formatNumber(n)} day streak`),
    limit: "You've asked a lot today! I'm answering straight from your day for now.",
    newDay: 'A fresh chat for a fresh day.',
    suggestions: {
      protein: 'How do I hit my protein?',
      breakfast: "What's a good breakfast?",
      lunch: 'What should I have for lunch?',
      dinner: "What's for dinner?",
      snack: 'A quick high-protein snack?',
      craving: "I'm craving something sweet",
      week: 'How was my week?',
      workout: 'What should I eat around a workout?',
      streak: "How's my streak?",
      water: 'How much water today?',
    },
    actions: {
      log: 'Log food',
      ideas: 'Meal ideas',
      flip: 'Craving Flip',
      workout: 'Power Up',
      checkin: 'Check in',
      shopping: 'Shopping list',
      progress: 'My progress',
      health: 'Health',
      personal: 'Make it yours',
      out: 'Eating out',
      outAt: (place: string) => `Power order at ${place}`,
      grab: 'Recipe from a link',
      grabThis: 'Grab this recipe',
      value: 'Cheap protein shelf',
      help: 'Extra help',
      safe: 'Is it safe to eat?',
      support: 'Find support',
      visit: 'Open my page',
      why: 'See what may be behind it',
      dinner: 'Decide dinner for me',
      cook: (dish: string) => `Cook ${dish}`,
    },
    reply: {
      hello: (name: string | null) =>
        `${name === null ? 'Hey!' : `Hey ${name}!`} I know your day so far. Ask me what to eat next, how your protein is going, or how to flip a craving.`,
      proteinStart: (target: number, dish: string, grams: number) =>
        `Nothing logged yet today, so let's start strong: ${dish} has ${formatNumber(grams)}g of protein toward your ${formatNumber(target)}g.`,
      proteinThere: (g: number, target: number, toGo: number, dish: string, grams: number) =>
        `You're at ${formatNumber(g)}g of ${formatNumber(target)}g protein. ${formatNumber(toGo)}g to go, and ${dish} has ${formatNumber(grams)}g. That gets you there!`,
      proteinPart: (g: number, target: number, toGo: number, dish: string, grams: number) =>
        `You're at ${formatNumber(g)}g of ${formatNumber(target)}g protein, ${formatNumber(toGo)}g to go. ${dish} has ${formatNumber(grams)}g, a big step toward it.`,
      proteinHit: (g: number, target: number) => `Protein hit! ${formatNumber(g)}g of ${formatNumber(target)}g today. Anything more is a bonus. Nice work.`,
      meal: (meal: string, dish: string, grams: number, minutes: number, hook: string) =>
        `For ${meal}: ${dish}. ${formatNumber(grams)}g of protein, ready in ${formatNumber(minutes)} minutes. ${hook}`,
      mealNone: (meal: string) => `Meal ideas deals ${meal} ideas that fit how you eat. Give it a spin.`,
      mealNames: { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner', snack: 'a snack' },
      snack: (dish: string, grams: number, minutes: number) => `Try ${dish}: ${formatNumber(grams)}g of protein in ${formatNumber(minutes)} minutes. Easy win.`,
      craving: (craving: string, flip: string, grams: number) =>
        `Craving ${craving}? Flip it: ${flip} has ${formatNumber(grams)}g of protein and still hits the spot.`,
      out: (place: string) => `Eating at ${place}? Let's build your power order: the most protein on the menu, plus power-ups that add more.`,
      outAny: "Eating out? Tell me where, or snap the menu, and I'll build your power order with the most protein on it.",
      cravingAny: 'Tell Craving Flip what you want, and it finds a version with more protein that still hits the spot.',
      week: (logged: number, proteinDays: number, powerUps: number) => {
        if (logged === 0) return 'This week is just getting started.';
        const parts = [
          logged === 1 ? '1 day logged' : `${formatNumber(logged)} days logged`,
          ...(proteinDays > 0 ? [proteinDays === 1 ? '1 protein day' : `${formatNumber(proteinDays)} protein days`] : []),
          ...(powerUps > 0 ? [powerUps === 1 ? '1 Power Up' : `${formatNumber(powerUps)} Power Ups`] : []),
        ];
        const last = parts.pop();
        return `This week so far: ${parts.length > 0 ? `${parts.join(', ')} and ${last}` : last}.`;
      },
      weekStrong: "That's a strong week. Keep it rolling!",
      weekBuilding: 'Every day you show up counts. Today is a great one to add.',
      streak: (n: number) => `${formatNumber(n)} day streak, and today already counts. Keep stacking!`,
      streakToday: (n: number) => `${formatNumber(n)} day streak! Log anything today to keep it going.`,
      streakNone: 'Log one meal today and a new streak starts. Small steps stack up fast.',
      workout: (dish: string, grams: number) =>
        `Before: something easy to digest about an hour ahead, like a banana with yogurt. After: aim for 20 to 40g of protein within a couple of hours. ${dish} has ${formatNumber(grams)}g.`,
      workoutPlain: 'Before: something easy to digest about an hour ahead, like a banana with yogurt. After: aim for 20 to 40g of protein within a couple of hours.',
      water: (glasses: number) =>
        glasses === 0
          ? 'No glasses tapped yet today. Keep a bottle where you can see it, and tap a glass on Health each time.'
          : `${glasses === 1 ? '1 glass' : `${formatNumber(glasses)} glasses`} so far today. Keep a bottle where you can see it, and tap a glass on Health each time.`,
      sleep: "Good sleep makes hunger, cravings and energy easier to handle. The morning check-in tracks it and sets the day's mission.",
      calories: (eaten: number, max: number) => `You've had ${formatNumber(eaten)} calories so far today, and your max is ${formatNumber(max)}.`,
      caloriesTarget: (eaten: number, target: number) => `You've had ${formatNumber(eaten)} calories so far today, and your target is ${formatNumber(target)}.`,
      caloriesQuiet: 'Home leads with protein for you, so I keep it there too.',
      weight: 'Steady wins. Hit your protein, keep showing up and move most days. Progress shows your trend, and the Pace Dial on You sets the pace.',
      weightGentle: "Right now your plan is about feeling good and well fueled. Hit your protein, eat when you're hungry, and ask your doctor or midwife about anything specific.",
      care: "Your body needs fuel every day, and going without usually backfires. If food has been feeling hard lately, a doctor or a registered dietitian can really help. I'm here for easy ideas whenever you want one.",
      crisis: "I'm really glad you told me. You matter, and you don't have to carry this alone. Please call or text 988 now. It's free, day and night, and a real person answers. If you are in danger, call 911.",
      medical: "That's one for your doctor or a registered dietitian, since they know your health. I can help with food ideas that fit how you eat.",
      style: 'Set how you eat and what you avoid in Make it yours, and every idea here follows it, mine included.',
      thanks: "Anytime! Keep showing up, it's working.",
      other: 'Not sure what to ask? Tap a move and I take it from there: I can map your day, raid your fridge, or quiz you.',
    },
    // ---------- Stage 33: the coach leads ----------
    vibes: { hype: 'Hype', chill: 'Chill', science: 'Science' },
    vibeLabel: (vibe: string) => `Coach vibe: ${vibe}. Tap to change`,
    greet: {
      hype: {
        morning: (name: string | null) => (name === null ? "Morning! Let's go!" : `Morning, ${name}! Let's go!`),
        midday: (name: string | null) => `${name === null ? 'Halftime!' : `Halftime, ${name}!`} Let's make it count.`,
        evening: (name: string | null) => `${name === null ? 'Evening!' : `Evening, ${name}!`} Big finish time.`,
        night: (name: string | null) => `${name === null ? 'Late one!' : `Late one, ${name}!`} Night owl mode.`,
      },
      chill: {
        morning: (name: string | null) => `Morning${name === null ? '' : `, ${name}`}. Good to see you.`,
        midday: (name: string | null) => `Hey${name === null ? '' : ` ${name}`}. How's the day treating you?`,
        evening: (name: string | null) => `Evening${name === null ? '' : `, ${name}`}. Time to ease into the night.`,
        night: (name: string | null) => `Still up${name === null ? '' : `, ${name}`}? No stress.`,
      },
      science: {
        morning: (name: string | null) => `Morning${name === null ? '' : `, ${name}`}. Here's today's data.`,
        midday: (name: string | null) => `Midday check-in${name === null ? '' : `, ${name}`}.`,
        evening: (name: string | null) => `Evening report${name === null ? '' : `, ${name}`}.`,
        night: (name: string | null) => `Late-night numbers${name === null ? '' : `, ${name}`}.`,
      },
    },
    read: {
      nothing: (pct: number, target: number) => `Nothing logged yet. A 30g start is ${formatNumber(pct)}% of your ${formatNumber(target)}g already.`,
      going: (g: number, toGo: number) => `${formatNumber(g)}g down, ${formatNumber(toGo)}g to go.`,
      close: 'One snack gets you there.',
      plan: 'Want me to map out the rest?',
      hit: (g: number, target: number) => `Protein hit: ${formatNumber(g)}g of ${formatNumber(target)}g! Anything more is a bonus.`,
      noticed: 'I spotted a pattern in your logs too.',
      facts: [
        'Fact: protein is the most filling of the three macros.',
        'Fact: your body uses protein best spread across meals, about 20 to 40g at a time.',
        'Fact: muscles keep rebuilding for a day or two after a workout, so protein the next day counts too.',
        'Fact: beans and grains through the day cover every building block your body needs.',
      ],
    },
    movesTitle: 'Pick a move',
    moves: {
      plan: { title: 'Plan my day', ask: 'Plan the rest of my day' },
      fridge: { title: 'Fridge raid', ask: "What can I make with what I've got?" },
      surprise: { title: 'Surprise me', ask: 'Surprise me!' },
      quiz: { title: 'Protein quiz', ask: 'Quiz me!' },
      noticed: { title: 'What I noticed', ask: 'What have you noticed?' },
      plate: { title: 'Rate my plate', ask: 'Rate my last meal' },
    },
    moveHints: {
      plan: (target: number) => `Your path to ${formatNumber(target)}g`,
      fridge: 'Cook what you have',
      surprise: 'Spin for a dish',
      quiz: (best: number) => (best > 0 ? `Your best: ${formatNumber(best)} of 5` : 'Five rounds. Go!'),
      noticed: 'Patterns in your logs',
      plate: 'How your last meal did',
    },
    path: {
      title: (target: number) => `Path to ${formatNumber(target)}g`,
      intro: (lands: number, target: number) =>
        lands >= target
          ? `Here's your path. It lands you at ${formatNumber(lands)}g, right past ${formatNumber(target)}g!`
          : `Here's your path. It gets you to ${formatNumber(lands)}g, a big step toward ${formatNumber(target)}g.`,
      done: (g: number) => `You're already at ${formatNumber(g)}g. Protein done for today! Anything more is a bonus.`,
      none: "I couldn't find dishes for the rest of today that fit how you eat. Meal ideas deals more.",
      slots: { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner', late: 'Late snack' },
      times: { breakfast: '8am', lunch: '12:30pm', snack: '4pm', dinner: '7pm', late: '9pm' },
      now: 'Now',
      plus: (g: number) => `+${formatNumber(g)}g`,
      lands: (g: number) => `Lands at ${formatNumber(g)}g`,
      reroll: 'Reroll',
      cook: 'Cook',
      cookStop: (dish: string) => `Cook ${dish}`,
      openStop: (meal: string, dish: string) => `${meal}: ${dish}. Open this stop`,
      planned: 'Planned',
    },
    fridge: {
      ask: "What's in your kitchen? Tap everything you've got.",
      build: (n: number) => (n === 0 ? 'Tap what you have' : n === 1 ? 'Build my dish (1)' : `Build my dish (${formatNumber(n)})`),
      items: {
        eggs: 'Eggs',
        chicken: 'Chicken',
        turkey: 'Turkey',
        beef: 'Beef',
        salmon: 'Salmon',
        tuna: 'Tuna',
        shrimp: 'Shrimp',
        tofu: 'Tofu',
        yogurt: 'Yogurt',
        cottage: 'Cottage cheese',
        cheese: 'Cheese',
        milk: 'Milk',
        beans: 'Beans',
        lentils: 'Lentils',
        chickpeas: 'Chickpeas',
        edamame: 'Edamame',
        powder: 'Protein powder',
        oats: 'Oats',
        rice: 'Rice',
        pasta: 'Pasta',
        bread: 'Bread or wraps',
        quinoa: 'Quinoa',
        veggies: 'Veggies',
        fruit: 'Fruit',
        peanut: 'Peanut butter',
        avocado: 'Avocado',
      } as Record<string, string>,
      found: (have: number, total: number) =>
        have >= total ? 'You have everything for this one. Cook it!' : `Found one! You've got ${formatNumber(have)} of the ${formatNumber(total)} things it needs.`,
      none: 'Nothing in my cookbook uses those yet. Add a protein, like eggs, chicken, beans or yogurt, and try again.',
      madeUp: 'Nothing in my cookbook fit, so I made this one up from what you have.',
      have: 'You have',
      need: 'To get',
      addNeeds: (n: number) => (n === 1 ? 'Add 1 thing to my list' : `Add ${formatNumber(n)} things to my list`),
      listed: 'On your shopping list',
      another: 'Another one',
    },
    dish: {
      protein: (g: number) => `${formatNumber(g)}g protein`,
      minutes: (m: number) => `${formatNumber(m)} min`,
      cook: 'Cook it',
    },
    surprise: {
      intro: "Let's see what the wheel picks for you.",
      again: 'Spin again',
      none: "I couldn't find a dish that fits how you eat. Meal ideas deals more.",
    },
    quiz: {
      intro: 'Which has more protein? Five rounds. Go!',
      round: (n: number, of: number) => `Round ${formatNumber(n)} of ${formatNumber(of)}`,
      score: (n: number) => (n === 1 ? '1 right' : `${formatNumber(n)} right`),
      combo: (n: number) => `${formatNumber(n)} in a row!`,
      right: 'Correct!',
      wrong: 'Close one!',
      grams: (g: number) => `${formatNumber(g)}g`,
      wins: (food: string, by: number) => `${food} wins by ${formatNumber(by)}g.`,
      next: 'Next',
      results: 'See my score',
      tiers: {
        perfect: 'Perfect score! Protein genius.',
        pro: 'So close to perfect. Protein pro!',
        rising: 'Nice! You know your protein.',
        rookie: 'Every round teaches something. Run it back?',
      },
      final: (n: number, of: number) => `${formatNumber(n)} of ${formatNumber(of)}`,
      newBest: 'New best!',
      best: (n: number) => `Your best: ${formatNumber(n)}`,
      again: 'Play again',
      note: 'Typical amounts. Brands vary a little.',
    },
    noticed: {
      intro: "Here's what I see in your last four weeks.",
      early: (days: number) =>
        days === 0 ? 'Log for 3 days and I start spotting patterns.' : `${formatNumber(days)} of 3 days logged. A little more and I start spotting patterns.`,
      weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      mvp: { title: 'Your protein MVP', detail: (grams: number, times: number) => `${formatNumber(grams)}g of protein over ${formatNumber(times)} logs.` },
      bestDay: { title: 'Your power day', detail: (avg: number) => `${formatNumber(avg)}g of protein on average. Make every day feel like it!` },
      firstMeal: {
        title: 'Strong starts win',
        big: (hit: number, days: number) => `${formatNumber(hit)} of ${formatNumber(days)}`,
        detail: (sh: number, sd: number, wh: number, wd: number) =>
          `Days that start with 25g+ of protein hit your target ${formatNumber(sh)} of ${formatNumber(sd)} times. Other days: ${formatNumber(wh)} of ${formatNumber(wd)}.`,
      },
      firstMealAvg: {
        title: 'Your first meal',
        big: (g: number) => `${formatNumber(g)}g`,
        detail: (g: number) => (g >= 25 ? 'of protein on average. Strong starts make the rest of the day easy.' : 'of protein on average. Try 25g+ first thing and the rest of the day gets easier.'),
      },
      timing: {
        title: 'When it lands',
        big: (pct: number) => `${formatNumber(pct)}%`,
        detail: (pct: number) =>
          pct >= 55
            ? 'of your protein lands after 5pm. Moving some earlier makes the number easier to hit.'
            : pct <= 35
              ? 'of your protein lands after 5pm. You front-load like a pro.'
              : 'of your protein lands after 5pm. Nicely spread across the day.',
      },
      workout: {
        title: 'Workout days',
        big: (g: number) => `${formatNumber(g)}g`,
        detail: (w: number, r: number) =>
          w >= r ? `on workout days, and ${formatNumber(r)}g on the others. Your muscles say thanks.` : `on workout days, and ${formatNumber(r)}g on the others. A shake after training closes it fast.`,
      },
      consistency: {
        title: 'The last two weeks',
        big: (days: number) => `${formatNumber(days)} of 14`,
        detail: (days: number, hits: number) =>
          `days logged, with ${hits === 1 ? '1 protein day' : `${formatNumber(hits)} protein days`}. ${days >= 10 ? 'That is serious consistency.' : 'Every logged day sharpens what I can tell you.'}`,
      },
    },
    plate: {
      text: (meal: string, g: number) => `${meal}: ${formatNumber(g)}g of protein.`,
      none: "Log a meal today and I'll rate its protein.",
      tiers: { power: 'Protein powerhouse', solid: 'Solid fuel', boost: 'Room to boost' },
      lines: {
        power: '30g+ in one meal. That is the sweet spot!',
        solid: (toAim: number) => `${formatNumber(toAim)}g more makes it a powerhouse.`,
        boost: (toAim: number) => `Add ${formatNumber(toAim)}g and this plate hits the 30g sweet spot.`,
      },
      boostsTitle: 'Easy boosts, one tap to log',
      add: (name: string, g: number) => `${name} +${formatNumber(g)}g`,
      added: (g: number) => `Logged +${formatNumber(g)}g`,
      scale: (g: number) => `${formatNumber(g)}g`,
    },
  },
  /** Cart Run (Stage 31): the shopping list, delivered. */
  grocery: {
    stores: { instacart: 'Instacart', walmart: 'Walmart', amazon_fresh: 'Amazon Fresh', target: 'Target', kroger: 'Kroger' },
    entryTitle: 'Get it delivered',
    entryDetail: (n: number, store: string | null) =>
      store === null
        ? `Pick a store and race through ${n === 1 ? '1 thing' : `${formatNumber(n)} things`}`
        : `Race through ${n === 1 ? '1 thing' : `${formatNumber(n)} things`} on ${store}`,
    entryBest: (s: number) => `Best ${formatNumber(s)}s an item`,
    kicker: 'Cart run',
    pickTitle: 'Where do you shop?',
    pickHint: 'Pick a delivery store. Each card opens that item in the store, you drop it in your cart there.',
    pickNote: 'Prices, delivery and checkout are all on the store. Net AI never sees your cart.',
    readyTitle: (n: number) => (n === 1 ? '1 thing to get' : `${formatNumber(n)} things to get`),
    readyHint: (store: string) => `One card at a time: find it on ${store}, add it, tap In my cart. The clock is running.`,
    readyBest: (s: number) => `Your best: ${formatNumber(s)}s an item. Beat it!`,
    readyFirst: 'Your first cart run. Set the pace!',
    changeStore: 'Change store',
    shoppingOn: (store: string) => `Shopping on ${store}`,
    start: 'Start the cart run',
    find: (store: string) => `Find it on ${store}`,
    got: 'In my cart',
    gotLabel: (item: string) => `${item} is in my cart`,
    skip: 'Skip it',
    progress: (got: number, total: number) => `${formatNumber(got)} of ${formatNumber(total)} in the cart`,
    cardOf: (n: number, total: number) => `${formatNumber(n)} of ${formatNumber(total)}`,
    combo: (n: number) => `${formatNumber(n)} in a row!`,
    forDishes: (n: number) => `For ${formatNumber(n)} dishes`,
    timer: (time: string) => `Time ${time}`,
    doneTitle: 'Cart full!',
    doneDetail: (store: string) => `Everything is in your ${store} cart. Check out and the food comes to you.`,
    doneSome: (got: number) => (got === 1 ? '1 in the cart!' : `${formatNumber(got)} in the cart!`),
    doneNone: 'Nothing added this time',
    doneNoneDetail: 'Everything is still on your list for next time.',
    doneTime: (time: string) => `${time} cart run`,
    donePace: (s: number) => `${formatNumber(s)}s an item`,
    newBest: 'New best!',
    best: (s: number) => `Your best: ${formatNumber(s)}s an item`,
    stillOnList: (n: number) => (n === 1 ? '1 is still on your list for next time' : `${formatNumber(n)} are still on your list for next time`),
    checkout: (store: string) => `Check out on ${store}`,
    backToList: 'Back to the list',
    empty: 'Nothing to get right now. Add ingredients to your shopping list first.',
  },
  /** Chef mode (Stage 15): the cook-along every recipe in the app opens. */
  chef: {
    gatherTitle: 'Gather your ingredients',
    gatherHint: 'Tap each one as you grab it.',
    gathered: (n: number, total: number) => `${formatNumber(n)} of ${formatNumber(total)} ready`,
    allGathered: "Everything's here. Let's cook!",
    start: 'Start cooking',
    stepOf: (n: number, total: number) => `Step ${formatNumber(n)} of ${formatNumber(total)}`,
    stepsCount: (n: number) => (n === 1 ? '1 step' : `${formatNumber(n)} steps`),
    next: 'Done! Next step',
    plate: 'Plate it up!',
    backStep: 'Back a step',
    backToIngredients: 'Back to ingredients',
    close: 'Close',
    timerStart: (time: string) => `Start ${time} timer`,
    timerPause: 'Pause',
    timerResume: 'Resume',
    timerReset: 'Reset',
    timerAdd: '+1 min',
    timerDone: "Time's up! Check it.",
    timerLabel: (time: string) => `Timer, ${time}`,
    timerAlertTitle: "Time's up!",
    handsFree: 'Read aloud',
    handsFreeHint: 'Reads each step out loud, so your hands stay free.',
    cheers: ['Nice work, chef!', 'Smells good already.', 'Look at you go.', 'Pro moves.', 'Almost there!', 'Keep it rolling.'] as const,
    halfway: 'Halfway there!',
    doneTitle: 'Chef mode: complete!',
    dishNumber: (n: number) => `Dish number ${formatNumber(n)} cooked`,
    rank: { rookie: 'Rookie', home_cook: 'Home cook', line_cook: 'Line cook', sous_chef: 'Sous chef', head_chef: 'Head chef' } as Record<ChefRankKey, string>,
    toNext: (n: number, rank: string) => (n === 1 ? `1 more dish to ${rank}` : `${formatNumber(n)} more dishes to ${rank}`),
    topRank: 'Top rank. Every dish still counts.',
    rankUp: (rank: string) => `New rank: ${rank}!`,
    proteinOnLog: (grams: number) => `Log it for +${formatGrams(grams)} protein today`,
    made: 'I made it! Log it',
    howToMake: 'How to make it',
    cookIt: 'Cook it step by step',
  },
  /** Progress's Your moves (Stage 10): minutes and counts, never calories. */
  moves: {
    title: 'Your moves',
    minutes: (n: number) => `${formatNumber(n)} min`,
    thisWeek: 'this week',
    vsLast: (more: number) => `+${formatNumber(more)} min on last week`,
    lastWeek: (n: number) => `Last week: ${formatNumber(n)} min`,
    weekStreak: (n: number) => (n === 1 ? '1-week streak' : `${n}-week streak`),
    weekStreakStart: 'Power Up this week to start a streak',
    total: (n: number) => (n === 1 ? '1 Power Up' : `${formatNumber(n)} Power Ups`),
    bestsTitle: 'Personal bests',
    bests: { longest: 'Longest session', bestDayMinutes: 'Biggest day', bestWeekCount: 'Best week' },
    bestValue: {
      longest: (n: number) => `${n} min`,
      bestDayMinutes: (n: number) => `${n} min`,
      bestWeekCount: (n: number) => (n === 1 ? '1 time' : `${n} times`),
    },
    noBest: 'Not set yet',
    newTag: 'New',
    yoursTitle: 'Your workouts',
    yoursHint: 'Tap one to log it again today.',
    logged: 'Logged!',
    favorite: (activity: string, minutes: number) => `${activity}, ${minutes} min`,
    times: (n: number) => (n === 1 ? 'once lately' : `${n} times lately`),
    empty: 'Your first Power Up sets your first personal best.',
    powerUp: 'Power Up',
    powerUpDetail: 'Log a workout',
    day: (weekday: string, minutes: number) => `${weekday}: ${minutes} min`,
    newBestTitle: 'New personal best!',
    newBest: {
      longest: (n: number) => `Longest Power Up yet: ${n} min.`,
      bestDayMinutes: (n: number) => `Biggest day yet: ${n} min.`,
      bestWeekCount: (n: number) => `Most Power Ups in one week: ${n}.`,
    },
    /** Stage 13: pace and distance bests, from Power Ups described with a distance. */
    distanceTitle: 'Pace and distance bests',
    distanceHint: 'Describe a Power Up with a distance, like "ran 5k in 28 min", to set these.',
    distanceActivity: { run: 'Run', walk: 'Walk', hike: 'Hike', bike: 'Ride', swim: 'Swim' } as Record<DistanceActivity, string>,
    farthest: (value: string) => `Farthest ${value}`,
    fastest: (value: string) => `Fastest ${value}`,
    distance: (km: number, imperial: boolean) => {
      const value = imperial ? km / KM_PER_MILE : km;
      return `${Math.round(value * 10) / 10} ${imperial ? 'mi' : 'km'}`;
    },
    pace: (minPerKm: number, imperial: boolean) => {
      const total = Math.round((imperial ? minPerKm * KM_PER_MILE : minPerKm) * 60);
      return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')} /${imperial ? 'mi' : 'km'}`;
    },
    speed: (kmh: number, imperial: boolean) => `${Math.round((imperial ? kmh / KM_PER_MILE : kmh) * 10) / 10} ${imperial ? 'mph' : 'km/h'}`,
    newDistanceBest: {
      farthest: (activity: string, value: string) => `Farthest ${activity} yet: ${value}.`,
      fastest: (activity: string, value: string) => `Fastest ${activity} yet: ${value}.`,
    },
    distanceNoun: { run: 'run', walk: 'walk', hike: 'hike', bike: 'ride', swim: 'swim' } as Record<DistanceActivity, string>,
  },
  workout: {
    title: 'Power Up',
    subtitleShare: (share: number, mode: 'max' | 'target') =>
      share >= 100
        ? `What it burns is added to today's ${mode}.`
        : share <= 0
          ? `Workouts aren't added to your ${mode}. You can change that in Settings.`
          : `Half of what it burns is added to today's ${mode}.`,
    activityLabel: 'What did you do?',
    activities: {
      walk: 'Walk',
      run: 'Run',
      bike: 'Bike',
      strength: 'Strength',
      swim: 'Swim',
      yoga: 'Yoga',
      hiit: 'HIIT',
      sports: 'Sports',
      dance: 'Dance',
      hike: 'Hike',
      other: 'Other',
    } as Record<WorkoutActivity, string>,
    minutesLabel: 'How long?',
    minutesUnit: 'min',
    minutesHint: (min: number, max: number) => `Enter ${min} to ${max} minutes.`,
    intensityLabel: 'How hard?',
    intensities: { easy: 'Easy', moderate: 'Moderate', hard: 'Hard' } as Record<Intensity, string>,
    intensityHints: {
      easy: 'You could chat the whole time.',
      moderate: 'Breathing harder, but you could still talk.',
      hard: 'Hard to say more than a few words.',
    } as Record<Intensity, string>,
    estimate: (low: number, high: number) => `About ${formatNumber(low)} to ${formatNumber(high)} cal`,
    estimateCaption: 'Estimated from the activity, time and your weight.',
    modes: { pick: 'Pick it', describe: 'Describe it' },
    describeLabel: 'What did you do?',
    describePlaceholder: 'Like "ran 5k in 28 min" or "45 min heavy leg day"',
    examples: ['Ran 5k in 28 min', '45 min heavy leg day', '1 hour of pickup basketball', '30 min brisk walk'],
    readAs: 'Read as',
    readMinutes: (n: number) => `${n} min`,
    readDistance: (km: number, imperial: boolean) => (imperial ? `${(km / 1.609).toFixed(1)} mi` : `${km % 1 === 0 ? km : km.toFixed(1)} km`),
    readSpeed: (kmh: number, imperial: boolean) => (imperial ? `${(kmh / 1.609).toFixed(1)} mph` : `${kmh} km/h`),
    readMet: (met: number) => `${met} MET`,
    readAsParts: (n: number) => `Read as ${formatNumber(n)} Power Ups`,
    /** Stage 13: shown live in the Read as card when the words beat a best. */
    wouldBeat: { farthest: 'Farthest yet!', fastest: 'Fastest yet!' } as Record<DistanceBestKind, string>,
    unknownHint: "Didn't catch the activity, so it counts as a general workout from your effort words. Naming it, like \"rowing\" or \"tennis\", makes it exact.",
    describeCaption: 'From the Compendium of Physical Activities (your pace when you give a distance and time), your weight and the minutes, not counting what you burn at rest.',
    adds: (kcal: number, mode: 'max' | 'target') => `+${formatNumber(kcal)} cal to today's ${mode}`,
    log: 'Log workout',
    back: 'Back',
  },
  workouts: {
    title: "Today's Power Ups",
    add: 'Add',
    addLabel: 'Power Up: log a workout',
    emptyShare: "Moved today? Log it and it adds to today's max.",
    emptyOff: 'Moved today? Log it to keep track.',
    row: (activity: string, minutes: number) => `${activity}, ${minutes} min`,
    burn: (kcal: number) => `about ${formatNumber(kcal)} cal`,
    added: (kcal: number) => `+${formatNumber(kcal)}`,
    fromWorkouts: (kcal: number) => `+${formatNumber(kcal)} cal from workouts`,
    delta: (kcal: number) => `+${formatNumber(kcal)} cal room`,
  },
  swap: {
    title: 'Craving Flip',
    tagline: 'Same craving, more protein. Tap one, or type your own.',
    prompt: 'What are you craving?',
    placeholder: 'Or type any craving',
    swapIt: 'Flip it',
    finding: 'Flipping',
    xpChip: (xp: number) => `+${formatNumber(xp)} XP a flip`,
    flipsChip: (n: number) => (n === 1 ? '1 flip so far' : `${formatNumber(n)} flips so far`),
    /** The craving as it should read mid-sentence. */
    flipping: (craving: string) => `Flipping ${craving}`,
    shuffleHint: 'Finding the same hit with more protein',
    yourCraving: 'Your craving',
    flipsHeader: (n: number) => (n === 1 ? '1 flip, same hit' : `${formatNumber(n)} flips, same hit`),
    tailored: 'Picked for how you eat',
    pickOne: 'Tap a flip for the recipe.',
    mostProtein: 'Most protein',
    mostFiber: 'Most fiber',
    boost: (from: number, to: number) => `Protein ${formatGrams(from)} to ${formatGrams(to)}`,
    versus: (name: string) => `vs ${name}`,
    logOriginal: 'Just log the original',
    anotherCraving: 'Flip another craving',
    aiMore: (typed: string) => `More ideas for "${typed}"`,
    tryAnother: 'Try another craving',
    noneRightNow: (craving: string) => `Couldn't flip "${craving}" just now.`,
    limit: "That's today's AI.",
    limitGuest: 'Sign up free to flip anything you type.',
    closeTo: 'These come close, and they are ready now.',
    recipeLoading: 'Getting the recipe',
    recipeFailed: "Couldn't load the recipe.",
    ingredients: 'Ingredients',
    step: (n: number, total: number) => `Step ${n} of ${total}`,
    swipeHint: 'Swipe for each step',
    logIt: 'Flip it!',
    back: 'Back',
    doneTitle: 'Craving flipped!',
    doneXp: (xp: number) => `+${formatNumber(xp)} XP`,
    doneProtein: (grams: number) => `+${formatGrams(grams)} protein vs the original`,
    doneCount: (n: number) => `Flip number ${formatNumber(n)}`,
    doneHome: 'Back home',
    cardNumbers: (kcal: number, protein: number) => `${formatNumber(kcal)} cal, ${formatGrams(protein)} protein`,
    proteinChip: (protein: number) => `${formatGrams(protein)} protein`,
    caloriesChip: (kcal: number) => `${formatNumber(kcal)} cal`,
    fiberChip: (fiber: number) => `${formatGrams(fiber)} fiber`,
    /** Stage 13: the flip collection. */
    collectionChip: (made: number, total: number) => `${formatNumber(made)} of ${formatNumber(total)} flips collected`,
    tileLabel: (label: string, made: number, total: number) =>
      total > 0 && made === total ? `${label}, mastered` : `${label}, ${formatNumber(made)} of ${formatNumber(total)} flips made`,
    madePill: 'Made',
    newPill: 'New',
    collectedNew: (made: number, total: number, craving: string) => `New flip collected! ${formatNumber(made)} of ${formatNumber(total)} ${craving} flips`,
    collectedAgain: (made: number, total: number, craving: string) => `Made again. ${formatNumber(made)} of ${formatNumber(total)} ${craving} flips collected`,
    mastered: (label: string) => `${label} mastered!`,
    masteredLine: 'Every flip made. Collect them all.',
  },
  settings: {
    title: 'Settings',
    back: 'Back',
    thingsSection: 'Your things',
    lookRow: 'Look and numbers',
    lookLine: (look: string, lead: string, style: string) => `${look}, ${lead}, ${style}`,
    remindersRow: 'Reminders and sounds',
    remindersLine: (reminders: boolean, sounds: boolean) => `Reminders ${reminders ? 'on' : 'off'}, sounds ${sounds ? 'on' : 'off'}`,
    generalRow: 'Language and units',
    generalLine: (language: string, units: string) => `${language}, ${units}`,
    maxLine: (kcal: number) => `Max: ${formatNumber(kcal)} cal a day`,
    targetLine: (kcal: number) => `Target: ${formatNumber(kcal)} cal a day`,
    proteinLine: (grams: number) => `Protein: ${formatGrams(grams)} a day`,
    maxCaption: 'cal max a day',
    targetCaption: 'cal target a day',
    proteinCaption: 'protein a day',
    editPlan: 'Edit plan',
    preferencesSection: 'Preferences',
    /** Stage 53: the app's language. */
    languageLabel: 'Language',
    languageDetail: 'Automatic follows your phone.',
    languageSwitched: 'Net AI speaks English now.',
    languages: { auto: 'Automatic', en: 'English', es: 'Español' },
    appLookLabel: 'The look of the app',
    appLooks: { blush: 'Blush', marble: 'White marble' } as Record<Look, string>,
    appLookHints: { blush: 'Warm blush, soft corners and gold-line flowers.', marble: 'Bright white marble and clean lines.' } as Record<Look, string>,
    /** How the app talks (voiceState.ts), each with a line said its own way. */
    voiceLabel: 'How the app talks',
    voices: { warm: 'Warm', sporty: 'Sporty' } as Record<Voice, string>,
    voiceSamples: { warm: 'You ate well today.', sporty: 'Protein hit. Strong day.' } as Record<Voice, string>,
    voiceHints: { warm: 'Calm and kind, with small wins and points.', sporty: 'High energy, with quests and XP.' } as Record<Voice, string>,
    lookStyleLabel: 'Home shows your day as',
    lookStyles: { rings: 'Rings', orb: 'Orb' } as Record<HomeStyle, string>,
    lookLeadLabel: 'Home leads with',
    lookLeads: { protein_first: 'Protein', classic: 'Energy', protein_only: 'Protein only' } as Record<CalorieView, string>,
    lookLeadHints: {
      protein_first: 'Protein grams in the middle, energy in small print.',
      classic: 'Energy in the middle, protein right under it.',
      protein_only: 'No calorie numbers on Home. The rings still fill as you eat.',
    } as Record<CalorieView, string>,
    lookThemeLabel: 'Colors',
    /** The quiet colors have their own names in each look. */
    lookThemes: {
      blush: { lime: 'Rose', glacier: 'Petal', ocean: 'Copper', citrus: 'Honey', aurora: 'Sunrise', electric: 'Antique' },
      marble: { lime: 'Stone', glacier: 'Pearl', ocean: 'Bronze', citrus: 'Honey', aurora: 'Sunrise', electric: 'Antique' },
    } as Record<Look, Record<ThemeName, string>>,
    lookLocked: (level: number) => `Lv ${level}`,
    lookLockedLabel: (name: string, level: number) => `${name}, unlocks at Level ${level}`,
    burnShareLabel: 'Workouts add to your max',
    burnShareDetail: 'Burn estimates run high, so Half is a safe middle.',
    burnShareOptions: { 0: 'Off', 50: 'Half', 100: 'All' } as Record<number, string>,
    soundsLabel: 'Sounds',
    soundsDetail: 'Soft sounds when you log, finish quests and level up. Quiet when your phone is on silent.',
    reminderLabel: 'Meal reminder',
    reminderDetail: "A nudge to log around the times you usually eat, unless you already have. With a streak going, one evening heads-up that it's still lit.",
    slotNames: { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' } as Record<SlotName, string>,
    slotToggle: (name: string, time: string) => `${name}, around ${time}`,
    slotsCaption: 'Your meal times',
    coachNudgesLabel: 'Coach nudges',
    coachNudgesDetail: "Meal reminders name the next dish on your protein path and how far it gets you, in your coach's vibe.",
    nextNudge: (time: string, title: string, body: string) => `Next nudge, ${time}: ${title} ${body}`,
    nudgeDay: (day: string, clock: string) => `${day} ${clock}`,
    nudgeTomorrow: (clock: string) => `tomorrow ${clock}`,
    remindersBlocked: "Notifications are off for Net AI. Turn them on in your phone's settings to get reminders.",
    openPhoneSettings: 'Open phone settings',
    accountSection: 'Account',
    guestLine: "You're using Net AI as a guest. Sign up free to keep your meals safe and get 40 AI actions a day.",
    signUp: 'Sign up free',
    signedInAs: (who: string) => `Signed in as ${who}`,
    signedIn: 'Signed in',
    signOut: 'Sign out',
    privacy: 'Privacy policy',
    terms: 'Terms of use',
    deleteAccount: 'Delete account',
    deleteTitle: 'Delete your account?',
    deleteBody: "This permanently deletes your account and everything you've logged. It can't be undone.",
    deleteConfirm: 'Delete my account',
    deleting: 'Deleting',
    deleteFailed: "Couldn't delete your account. Check your connection and try again.",
    cancel: 'Cancel',
    saveFailed: "Couldn't save that. Check your connection and try again.",
  },
  plan: {
    title: 'Plan',
    subtitle: 'Change anything here and your numbers update.',
    whatToDo: 'What do you want to do?',
    save: 'Save my plan',
    saving: 'Saving',
    savedTitle: 'Your new numbers',
    was: (kcal: number, protein: number) => `Before: ${formatNumber(kcal)} cal and ${formatGrams(protein)} protein a day.`,
    done: 'Done',
  },
  signIn: {
    signUpTitle: 'Sign up free',
    signUpSubtitle: 'Keep your meals and streak, and get 40 AI actions a day.',
    returningTitle: 'Welcome back',
    returningSubtitle: 'Sign in to the account you made in Net AI.',
    google: 'Continue with Google',
    orEmail: 'Or use your email',
    emailLabel: 'Email',
    emailPlaceholder: 'you@example.com',
    sendLink: 'Email me a link',
    sending: 'Sending',
    working: 'Signing you in',
    checkEmailTitle: 'Check your email',
    checkEmailBody: (email: string) => `Tap the link we sent to ${email}. Open it on this phone.`,
    differentEmail: 'Use a different email',
    failed: "Couldn't sign you in. Try again.",
    noAccount: 'No Net AI account uses that sign-in. Set up first, then sign up from Settings.',
    setUp: 'Set up Net AI',
    back: 'Back',
    haveAccount: 'I already have an account',
    signUpLink: 'Sign up free',
  },
  coach: {
    eyebrow: 'Coach',
    protein_days: (n: number, d: number) => `You hit protein on ${formatNumber(n)} of ${formatNumber(d)} days.`,
    best_protein_meal: (meal: string, grams: number) => `Your strongest protein meal this week: ${meal}, ${formatGrams(grams)}.`,
    lunch_rhythm: (time: string) => `You usually log lunch around ${time}. Nice rhythm.`,
    swaps: (n: number) => `${n === 1 ? '1 craving' : `${formatNumber(n)} cravings`} flipped so far. Every one counted.`,
    streak: (n: number) => `${formatNumber(n)} days logged in a row. Keep it lit.`,
    protein_breakfast: (n: number) => `Breakfast with 25g+ protein showed up ${formatNumber(n)} times this week.`,
    total_meals: (n: number) => `You've logged ${formatNumber(n)} meals in total.`,
    top_protein_food: (food: string) => `Most of your protein comes from ${food}. Solid pick.`,
    sources: {
      protein_days: (d: number) => `From the ${formatNumber(d)} days before today.`,
      best_protein_meal: "From this week's meals.",
      lunch_rhythm: 'From your last 7 days.',
      swaps: 'From all your flips.',
      streak: 'From your logging streak.',
      protein_breakfast: "From this week's breakfasts.",
      total_meals: "From everything you've logged.",
      top_protein_food: 'From your last 30 days.',
    },
  },
  checkin: {
    eyebrow: 'Good morning',
    light: 'Yesterday ran light. A protein-rich breakfast would help.',
    protein: (grams: number) => `Yesterday: protein hit, ${formatGrams(grams)}.`,
    meals: (meals: number, streak: number) =>
      `Yesterday: ${meals === 1 ? '1 meal' : `${formatNumber(meals)} meals`} logged. Streak at ${formatNumber(streak)}.`,
    fresh: 'New day, fresh start.',
    today: 'Today',
    proteinLabel: 'protein',
    streakLabel: 'day streak',
    logBreakfast: 'Log breakfast',
    notNow: 'Not now',
  },
  pace: {
    sectionTitle: 'Target weight and pace',
    targetLabel: 'Target weight',
    placeholders: { imperial: '150', metric: '68' },
    pickBetween: (min: string, max: string, unit: string) => `Pick a target between ${min} and ${max} ${unit}.`,
    noTarget: "A target weight isn't available at your current weight and height.",
    enterTarget: 'Enter a target weight, then choose a pace.',
    paceLabel: 'Pace',
    names: { relaxed: 'Relaxed', steady: 'Steady', fast: 'Fast' },
    recommended: 'Recommended',
    calUnit: 'cal a day',
    arrives: (when: string) => `Arrives around ${when}`,
    estimate: 'Estimate. Real progress is rarely a straight line.',
    floorSetsPace: 'Your safe floor sets the pace here.',
    reached: "You're at your target weight. Your max now holds you here.",
    card: 'Set your target weight and pace.',
    cardAction: 'Set it',
    cardDismiss: 'Not now',
    summaryTarget: (weight: string, unit: string) => `Target weight: ${weight} ${unit}`,
    summaryPace: (name: string) => `Pace: ${name}`,
  },
  /** Talk to log (Stage 34). */
  voice: {
    heroTitle: 'Just say it',
    heroHint: 'Say everything you ate in one go.',
    tapToTalk: 'Tap and say what you ate',
    listening: 'Listening',
    tapWhenDone: 'Tap the mic when you are done',
    reading: 'Reading your plate',
    tryLines: [
      'Try "two eggs, toast and a latte"',
      'Try "a chicken burrito bowl and a Diet Coke"',
      'Try "Greek yogurt with granola and berries"',
      'Try "200 grams of salmon and a cup of rice"',
    ],
    micLabel: 'Talk',
    stopLabel: 'Done talking',
    noSpeech: "I didn't catch that. Tap and try again.",
    nothingFood: 'No food in that one. Try naming what you ate, like "a bowl of oatmeal".',
    problem: "The mic didn't work that time. Try again, or type it.",
    micOff: 'The mic is off for Net AI. Turn it on in Settings, or type it here.',
    openSettings: 'Open Settings',
    noMic: 'Talking needs the full app build. Type it here for now, or use your keyboard mic.',
    typeLabel: 'What did you eat?',
    typePlaceholder: 'Two eggs, toast and a latte',
    typeHint: 'Your keyboard mic works here too.',
    typeInstead: 'Type instead',
    useMic: 'Use the mic',
    readIt: 'Read it',
    found: (n: number) => (n === 1 ? 'Found 1 food' : `Found ${n} foods`),
    proteinPlus: (g: number) => `+${formatGrams(g)}`,
    proteinWord: 'protein',
    getsYouTo: (after: number, target: number) => `Gets you to ${formatGrams(after)} of ${formatGrams(target)}`,
    hitsTarget: (after: number, target: number) => `${formatGrams(after)} of ${formatGrams(target)}. Protein target hit!`,
    bonus: (after: number, target: number) => `${formatGrams(after)} today, past your ${formatGrams(target)} target. Bonus protein!`,
    calories: (kcal: number) => `${formatNumber(kcal)} cal`,
    estimate: 'Estimate',
    amount: (servings: string, portion: string) => `${servings} x ${portion}`,
    scaledAmount: (count: number, unit: string) => `${formatServings(count)} ${unit}`,
    less: 'Less',
    more: 'More',
    remove: (name: string) => `Remove ${name}`,
    missedTitle: 'Not in the food list',
    searchIt: 'Search for it',
    fromList: 'Matched from the food list.',
    fromListLimit: 'Out of AI reads for now, so these came from the food list.',
    logAll: (n: number) => (n === 1 ? 'Log it' : `Log all ${n}`),
    sayMore: 'Say more',
    addMore: 'Add more',
    startOver: 'Start over',
  },
  /** Stage 35: a meal reminder that names the next stop on the protein path, in the coach's vibe. */
  coachNudge: {
    slots: { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner', late: 'Late snack' } as Record<PathSlot, string>,
    title: (vibe: CoachVibe, slot: PathSlot, name: string | null) => {
      const meal = copy.coachNudge.slots[slot];
      if (vibe === 'chill') return `${meal} time`;
      if (vibe === 'science') return `${meal} window open`;
      return name ? `${meal} is up, ${name}!` : `${meal} is up!`;
    },
    /** A nudge's line: the dish, its protein, and where it gets today (afterG null: a day not started yet). */
    body: (vibe: CoachVibe, dish: string, plusG: number, afterG: number | null, targetG: number, planned: boolean) => {
      const plus = formatNumber(plusG);
      const target = formatNumber(targetG);
      const hit = afterG !== null && afterG >= targetG;
      const after = afterG === null ? '' : formatNumber(afterG);
      if (vibe === 'chill') {
        const lead = planned ? `${dish} is on your plan.` : `How about ${dish}?`;
        if (afterG === null) return `${lead} +${plus}g protein, nice and easy.`;
        return hit ? `${lead} That lands you at ${after}g, past ${target}g.` : `${lead} It gets you to ${after}g of ${target}g.`;
      }
      const name = planned ? `Planned: ${dish}` : dish;
      if (vibe === 'science') {
        const pct = Math.round((100 * (afterG ?? plusG)) / Math.max(targetG, 1));
        if (afterG === null) return `${name}: ${plus}g protein, ${pct}% of your ${target}g.`;
        return `${name}: ${plus}g protein, taking you to ${after}g (${pct}% of ${target}g).`;
      }
      if (afterG === null) return `${name}, +${plus}g protein. Let's go!`;
      return hit ? `${name}, +${plus}g and you hit ${target}g. Target day!` : `${name}, +${plus}g puts you at ${after}g of ${target}g. Let's go!`;
    },
  },
  /** Stage 35: the next stop on the protein path, opened from a nudge or the coach's plan. */
  stop: {
    heading: { breakfast: 'Breakfast is up', lunch: 'Lunch is up', snack: 'Snack time', dinner: 'Dinner is up', late: 'Late snack time' } as Record<PathSlot, string>,
    kicker: 'Next stop',
    plannedTag: 'From your week plan',
    minutes: (min: number) => `${formatNumber(min)} min`,
    proteinWord: 'protein',
    routeTitle: 'Your day',
    logged: 'Logged',
    grams: (g: number) => `${formatNumber(g)}g`,
    nowTag: 'Now',
    lands: (g: number, target: number) => (g >= target ? `Lands at ${formatNumber(g)}g. Target hit!` : `Lands at ${formatNumber(g)}g of ${formatNumber(target)}g`),
    logIt: 'Log it',
    cookIt: 'Cook it',
    swap: 'Swap dish',
    swapLabel: (dish: string) => `Swap ${dish} for another dish`,
    sayElse: 'Ate something else? Just say it',
    hitTitle: 'Protein target hit!',
    hitLine: (g: number, target: number) => `${formatNumber(g)}g of ${formatNumber(target)}g today. Anything more is a bonus.`,
    noneTitle: 'Your plan is clear for now',
    noneLine: 'Log what you eat and the coach maps the rest of your day.',
    backHome: 'Back to Home',
    nudgeMe: 'Nudge me at each stop',
    nudgesOn: 'Nudges on',
    nudgesOnToast: "I'll nudge you at your meal times with the next dish.",
    nudgesBlocked: 'Notifications are off for Net AI. Turn them on in Settings.',
    nudgesFailed: "Couldn't turn nudges on just now. Check your connection and tap again.",
  },
  /** Stage 36: Eating out. */
  eatingOut: {
    cuisines: {
      mexican: 'Mexican',
      burgers: 'Burgers',
      pizza: 'Pizza',
      japanese: 'Sushi',
      chinese: 'Chinese',
      indian: 'Indian',
      thai: 'Thai',
      korean: 'Korean',
      vietnamese: 'Pho',
      caribbean: 'Caribbean',
      latin: 'Latin',
      italian: 'Italian',
      steakhouse: 'Steak',
      breakfast: 'Breakfast',
      mediterranean: 'Greek',
      sandwiches: 'Subs',
      chicken: 'Chicken',
      coffee: 'Coffee',
      bowls: 'Bowls',
      bbq: 'BBQ',
    },
    /** Stage 53: a tile from a kitchen they love, for screen readers. */
    lovedCuisine: (name: string) => `${name}, a kitchen you love`,
    kicker: 'Eating out',
    title: 'Where are you eating?',
    snapTitle: 'Snap the menu',
    snapHint: 'I find the most protein on it and build your order.',
    typePlaceholder: 'Chipotle, the Thai place, a diner...',
    typeLabel: 'Where you are eating',
    go: 'Find my order',
    orPick: 'Or tap the kind of food',
    spotsTitle: 'Your spots',
    again: 'Order again',
    againLabel: (place: string, protein: number) => `Order again at ${place}, +${formatNumber(protein)}g protein`,
    spotProtein: (g: number) => `+${formatNumber(g)}g`,
    reading: ['Reading the menu', 'Hunting for protein', 'Stacking power-ups', 'Ranking your orders'],
    readingMenu: 'Reading the menu',
    resultKicker: 'Your power order',
    via: {
      ai: 'Picked for you by your coach',
      menu: 'Straight from this menu',
      guide: 'Top protein picks for this kind of place',
    },
    best: 'Most protein',
    rank: (n: number) => `#${n}`,
    add: 'Add',
    added: 'Added',
    addLabel: (dish: string) => `Add ${dish} to your order`,
    removeLabel: (dish: string) => `Take ${dish} out of your order`,
    protein: (g: number) => `+${formatNumber(g)}g protein`,
    powerUpsTitle: 'Power-ups',
    powerUp: (name: string, g: number) => `${name} +${formatNumber(g)}g`,
    calories: (kcal: number) => `${formatNumber(kcal)} cal`,
    orderEmpty: 'Tap Add on an order to build yours',
    orderLine: (count: number, g: number) => `${count === 1 ? '1 order' : `${formatNumber(count)} orders`}, +${formatNumber(g)}g protein`,
    logOrder: 'Log my order',
    snapInstead: 'Snap the menu instead',
    startOver: 'Somewhere else',
    unknownTitle: "I don't know that place yet",
    unknownLine: "Tap the kind of food it is and I'll build your order.",
    limitGuide: "Out of AI picks for now, so these are the top picks for this kind of place.",
    fewPicks: 'Not many picks here for how you eat. Snap the menu and I will look.',
    noPicks: 'Nothing here fits how you eat. Snap the menu and I will look.',
    /** A menu that was read, with nothing on it to suggest (while pregnant: all raw or cold). */
    noMenuPicks: 'I found nothing on this menu to suggest. Ask what they can cook through for you.',
    /** While pregnant. */
    careful: 'Raw fish, cold deli meat and runny eggs are out. Ask for meat and eggs cooked through.',
    notMenu: "That doesn't look like a menu. Try again with the whole menu in the frame.",
    menuFailed: "Couldn't read the menu just now. Tap the kind of food instead.",
    menuLimit: 'Out of AI picks for now. Tap the kind of food instead.',
    menuPlace: 'This menu',
    cameraHint: 'Fit the menu in the frame',
    shoot: 'Read this menu',
    back: 'Back',
    /** In the "+" menu. */
    quickTitle: 'Eating out',
    quickHint: 'Snap the menu. Get your top protein order.',
    /** On Log food. */
    logTitle: 'Eating out?',
    logHint: 'Your top protein order, wherever you are',
  },
  /** Stage 37: the home screen widget (its words live in widgetCopy.ts so the widget's first look can use them). */
  widget: widgetCopy,
  grab: grabCopy,
  /** Stage 39: what the coach remembers, and Sunday notes. */
  coachMemory: coachMemoryCopy,
  /** Stage 40: Chef mode on the Lock Screen (its words go to the phone as props). */
  cookAlong: cookAlongCopy,
  legal: legalCopy,
  garden: gardenCopy,
  feel: feelCopy,
  calm: calmCopy,
  glp1: glp1Copy,
  cycle: cycleCopy,
  feelGood: feelGoodCopy,
  kind: kindCopy,
  /** Better help 2: hot flashes and nights, and what goes with them. */
  perimenopause: perimenopauseCopy,
  /** Better help 3: pregnancy and a new baby by stage, and "Is it safe to eat?". */
  baby: babyCopy,
  safeFood: safeFoodCopy,
  /** Better help 4: the page she takes to her doctor. */
  visit: visitCopy,
  /** Why do I feel like this? */
  why: whyCopy,
  dinner: dinnerCopy,
  eat: eatCopy,
  scan: scanCopy,
  recovery: recoveryCopy,
  muscle: muscleCopy,
  /** Stage 49: protein per dollar. */
  value: valueCopy,
  photos: photosCopy,
  /** Stage 50: Net AI Plus. */
  plus: plusCopy,
  /** Stage 54: the first week. */
  firstWeek: firstWeekCopy,
  comeback: comebackCopy,
  freezes: freezeCopy,
  invites: inviteCopy,
  report: reportCopy,
  /** Stage 52: Siri, Apple Watch and the app icon's quick actions. */
  siri: siriCopy,
  kitchens: kitchensCopy,
  common: {
    tryAgain: 'Try again',
  },
  /** A link to a page that isn't there. */
  notFound: {
    title: 'Nothing on this plate',
    line: "This link doesn't lead anywhere in Net AI. It may be old, or missing a letter.",
    home: 'Go to Today',
  },
} as const;

export type Copy = typeof en;

/** Stage 53: the English copy itself, the frame every other language fills in. */
export const englishCopy: Copy = en;

/** A Spanish clock ("2 p. m.") that ends a sentence keeps one period, not two. */
export const tidySentence = (text: string) => text.replace(/([ap]\.\sm\.)\./g, '$1');

/** What's said over the English, by voice and language: sporty has it all, and warm changes some of it. */
const LAYERS: Record<Voice, Record<Language, readonly object[]>> = {
  sporty: { en: [], es: [spanishCopy] },
  warm: { en: [warmCopy], es: [warmCopyEs, spanishCopy] },
};

/** Every string the app shows, in the language and the voice in use. */
export const copy: Copy = liveCopy(en, () => LAYERS[currentVoice()][currentLanguage()], tidySentence);

export function calorieLine(state: CalorieState): string {
  switch (state.kind) {
    case 'under':
      return copy.calories.under(state.kcal);
    case 'at_max':
      return copy.calories.atMax;
    case 'over':
      return copy.calories.over(state.kcal);
    case 'to_target':
      return copy.calories.toTarget(state.kcal);
    case 'target_reached':
      return copy.calories.targetReached;
  }
}

export function proteinLine(state: ProteinState): string {
  return state.kind === 'hit' ? copy.protein.hit : copy.protein.toGo(state.grams);
}

export function reminderLine(messageIndex: number): string {
  return copy.reminders[messageIndex % copy.reminders.length];
}

/** "mid-March", "early April", "late January 2028" (the year only when it isn't this one). */
export function arrivalWhen(part: 'early' | 'mid' | 'late', month: number, year: number, thisYear: number): string {
  return copy.time.arrival(part, month, year, thisYear);
}

/** A quest's line, with its numbers where it has them (and none with numbers off). */
export function questTitle(q: Quest, numbersOff = false): string {
  const { titles, quiet } = copy.quests;
  switch (q.key) {
    case 'protein_target':
    case 'protein_half_by_2':
    case 'protein_30_meal':
      return numbersOff ? quiet[q.key] : titles[q.key](q.need);
    default:
      return titles[q.key];
  }
}

/** A quest's progress, or nothing for a one-step quest. */
export function questProgress(q: Quest, numbersOff = false): string | null {
  if (q.done) return copy.quests.done;
  if (q.key === 'protein_target' || q.key === 'protein_half_by_2' || q.key === 'protein_30_meal') return numbersOff ? null : copy.quests.grams(q.current, q.need);
  if (q.key === 'two_meals' || q.key === 'three_meals') return copy.quests.meals(q.current, q.need);
  return null;
}

/** A level's name; past the last name, Legend 2, Legend 3, and so on. */
export function levelName(level: number): string {
  const names = copy.levels.names;
  return level <= names.length ? names[level - 1] : `${names[names.length - 1]} ${level - names.length + 1}`;
}

/** "12:30pm", "1pm": wall-clock minutes after midnight. */
export function formatClock(minutes: number): string {
  return copy.time.clock(minutes);
}

/** A coach pick as its line and its source line. */
export function coachText(pick: CoachPick): { line: string; source: string } {
  const c = copy.coach;
  switch (pick.key) {
    case 'protein_days':
      return { line: c.protein_days(pick.n, pick.d), source: c.sources.protein_days(pick.d) };
    case 'best_protein_meal':
      return { line: c.best_protein_meal(pick.meal, pick.grams), source: c.sources.best_protein_meal };
    case 'lunch_rhythm':
      return { line: c.lunch_rhythm(formatClock(pick.minutes)), source: c.sources.lunch_rhythm };
    case 'swaps':
      return { line: c.swaps(pick.n), source: c.sources.swaps };
    case 'streak':
      return { line: c.streak(pick.n), source: c.sources.streak };
    case 'protein_breakfast':
      return { line: c.protein_breakfast(pick.n), source: c.sources.protein_breakfast };
    case 'total_meals':
      return { line: c.total_meals(pick.n), source: c.sources.total_meals };
    case 'top_protein_food':
      return { line: c.top_protein_food(pick.food), source: c.sources.top_protein_food };
  }
}

/** Stage 13: a pace, distance or speed best as it reads ("10 km", "8:57 /mi", "18.6 mph"). */
export function distanceBestValue(best: Pick<DistanceBest, 'activity' | 'kind' | 'value'>, imperial: boolean): string {
  if (best.kind === 'farthest') return copy.moves.distance(best.value, imperial);
  return bySpeed(best.activity) ? copy.moves.speed(best.value, imperial) : copy.moves.pace(best.value, imperial);
}

/** Stage 13: "Fastest run yet: 8:57 /mi." */
export function distanceBestLine(best: Pick<DistanceBest, 'activity' | 'kind' | 'value'>, imperial: boolean): string {
  return copy.moves.newDistanceBest[best.kind](copy.moves.distanceNoun[best.activity], distanceBestValue(best, imperial));
}
