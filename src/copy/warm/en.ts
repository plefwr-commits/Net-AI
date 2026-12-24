// The warm voice in English: what it says differently from en-US.ts. Anything
// not here is said the same way in both voices. es.ts is its Spanish twin, key
// for key.
//
// How it sounds: a friend who knows food. Calm, plain and specific, and always
// on her side.
// - Small wins, points, movement and meals. Never quests, XP, Power Ups,
//   missions, hits, fuel or crushing it.
// - She fed herself, she didn't perform. Eating enough is the good news.
// - One kind word is plenty. No pet names, no "you've got this", no slogans.
// - It never says who the app is for. Men can pick this voice too.
// The rules for the rest of the copy hold here as well, and
// tests/guards/warmCopy.test.ts checks them on everything the voice says.

import type { CoachVibe } from '@core/coachChat.ts';
import type { PathSlot } from '@core/coachMoves.ts';

import type { Copy } from '../en-US.ts';
import { formatGrams, formatNumber } from '../format.ts';
import { kitchensCopy } from '../kitchensCopy.ts';
import { PROTEIN_NAMES } from '../proteinNames.ts';
import type { Part } from '../types.ts';

const n = formatNumber;
const g = formatGrams;
const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

const SLOTS: Record<PathSlot, string> = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner', late: 'Late snack' };

export const warmCopy: Part<Copy> = {
  protein: {
    hit: 'Protein done',
    winLine: "That's your protein for today. You ate well.",
    centerHit: 'Protein done',
    centerHitLine: (targetG: number) => `All ${g(targetG)}. You ate well today.`,
  },
  nudge: {
    today: 'Today was light on food. Something with protein tonight would do you good.',
    yesterday: 'Yesterday was light on food. A good breakfast will help today feel better.',
  },
  milestones: {
    first_meal: { title: 'Your first meal', body: "That's the start. It's good to have you here." },
    first_protein_hit: { title: 'Your first full protein day', body: 'Your body got what it needed today.' },
    protein_3_in_week: { title: 'Three full protein days this week', body: 'Three days of feeding yourself well.' },
    first_swap: { body: 'You had what you wanted, and it will last you longer.' },
    swaps_10: { body: 'You know what you like, and how to make it last.' },
    meals_50: { body: 'Fifty times you stopped to look after yourself.' },
    streak_7: { title: '7 days in a row', body: 'A whole week of making a little time for you.' },
    streak_30: { title: '30 days in a row', body: 'A month of looking after yourself.' },
  },
  recap: { proteinDays: 'Full protein days' },
  moments: { milestoneEyebrow: 'Worth celebrating' },
  reminders: ['Meal time? Snap it before the first bite.', "Have you eaten? One photo and it's logged.", 'Two taps and your meal is saved.'],
  streakSaver: [
    (days: number) => `${days} days of looking after yourself. One log tonight makes it ${days + 1}.`,
    (days: number) => `Your ${days}-day streak is still lit. Anything you log tonight counts.`,
  ],
  setup: {
    goalTitle: 'Where would you like to start?',
    goalSubtitle: 'You can change your mind any time.',
    goals: {
      lose: { detail: 'Slowly, with enough to eat every day.' },
      maintain: { detail: 'Stay where you are and feel good there.' },
      gain: { detail: 'A little more each day to build on.' },
    },
    ageLine: (age: number) => `${age}. A good age.`,
    cards: {
      name: { detail: 'Just a first name, so it feels like yours. Only you see it.' },
      focus: { detail: 'The app shapes itself around it.' },
      you: { title: 'First, a little about you' },
      weight: { detail: 'It helps work out what your body needs. Only you ever see it.' },
      activity: { title: 'How active is a normal day?', detail: 'Not counting workouts. You can add those on the day.' },
    },
    cardDone: ['Nice.', 'Got it.', 'Noted.', 'Perfect.', 'Done.'],
    built: (pct: number) => `Your plan is ${n(pct)}% ready`,
    reactions: {
      name: (name: string) => `Hi ${name}. Let's make this yours.`,
      height: 'Got it.',
      weight: 'Thank you. Only you see this.',
      activity: 'Nice. Every step counts here.',
      focus: {
        energy: 'Energy, then. Meals that last you all day.',
        strength: 'Strength, then. Good protein, every day.',
        health: 'Health, then. Fiber, plants and lots of color.',
        confidence: 'Feeling good, then. One small win at a time.',
        performance: 'Performance, then. Plenty of food for big days.',
      },
      kitchens: 'Yum. Your menu just got a lot bigger.',
    },
    startLogging: 'Start with a meal',
  },
  days: {
    orb: (weekday: string, grams: number, hit: boolean, future: boolean) => (future ? `${weekday}, still to come` : `${weekday}: ${g(grams)} protein${hit ? ', all of it' : ''}`),
    lines: {
      hit: 'All your protein. You ate well that day.',
      logged: 'You took a moment for yourself. That counts.',
    },
  },
  quests: {
    title: "Today's small wins",
    allDone: 'All three. What a good day.',
    fresh: 'Three new ones every day.',
    weekDot: 'All small wins done',
    titles: {
      protein_target: (need: number) => `Have ${need}g of protein today`,
      protein_half_by_2: (need: number) => `Have ${need}g of protein by 2pm`,
      workout: 'Move a little, and log it',
    },
  },
  quickAdd: { workout: 'Log a workout' },
  share: { tagline: 'Looking after me, one meal at a time.' },
  badges: {
    names: {
      logger: 'Here for you',
      meals: 'Well fed',
      protein: 'Protein days',
      peak: 'Big protein day',
      swapper: 'Craving whisperer',
      streak: 'Day after day',
      early: 'Early bird',
      mover: 'On the move',
      comeback: 'Welcome back',
    },
    about: {
      protein: (count: number) => `Get all your protein on ${count} days`,
      mover: (count: number) => `Log ${count} workouts or walks`,
      comeback: (count: number) => (count === 1 ? 'Finish a welcome-back week' : `Finish ${count} welcome-back weeks`),
    },
    top: 'All earned',
    unlocked: (themeName: string) => `New colors for Home: ${themeName}. Find them in Settings.`,
    newTitle: (tier: string, name: string) => `${name}, ${tier.toLowerCase()}`,
    newBody: 'A new badge, for all the days you kept coming back.',
  },
  weekChallenge: {
    title: 'One thing for this week',
    titles: {
      protein_days: (count: number) => `Get all your protein on ${count} days`,
      quests: (count: number) => `Finish ${count} small wins`,
      workouts: (count: number) => `Log ${count} workouts or walks`,
    },
    done: 'Done. That was a good week.',
    toastTitle: 'You did your one thing this week',
  },
  levels: {
    names: ['Seed', 'Sprout', 'Leaf', 'Bud', 'Petal', 'Blossom', 'Rose', 'Peony', 'Evergreen'],
    badgeLabel: (level: number, name: string, into: number, forNext: number) => `Level ${level}, ${name}. ${into} of ${forNext} points to the next level.`,
    xpGain: (points: number) => `+${points} points`,
    toNext: (into: number, forNext: number, next: number) => `${into} of ${forNext} points to Level ${next}`,
    total: (points: number) => `${n(points)} points in all`,
    levelUpBody: (name: string) => `You've reached ${name}. It all came from small things.`,
    howTitle: 'How you earn points',
    how: ['Each day you log: +20', 'Each meal: +10 (up to 6 a day)', 'Every 5g of protein: +1 (up to 200g a day)', 'Each flip: +25', 'Each workout or walk: +15 (up to 2 a day)'],
  },
  progress: {
    subtitle: 'Everything you did for yourself.',
    startThings: {
      wins: { line: 'Every meal, plant and walk adds to them.' },
    },
    bar: (weekday: string, grams: number, hit: boolean) => `${weekday}: ${g(grams)} protein${hit ? ', all of it' : ''}`,
    legendProtein: 'Protein done',
    cell: (day: string, state: 'none' | 'logged' | 'protein') => `${day}: ${state === 'protein' ? 'all your protein' : state === 'logged' ? 'logged' : 'nothing logged yet'}`,
  },
  ideas: {
    subtitle: 'Five ideas that fit your day. Swipe right to log one, or skip to the next.',
    deal: 'Show me 5 ideas',
    dealing: 'Choosing five for you',
    done: "That's all five.",
    doneDetail: 'Want to see five more?',
    dealAgain: 'Show me 5 more',
    noneRightNow: "Couldn't find ideas right now.",
  },
  home: {
    focusLine: {
      energy: 'Regular meals keep your energy even through the day.',
      strength: 'A little protein at every meal keeps you strong.',
      health: 'Small habits today, a healthier you later.',
      confidence: "However today goes, you're doing fine.",
      performance: 'Eat well today, and tomorrow will feel easier.',
    },
  },
  flip: { tagline: 'The food you want, made to keep you full.', xp: '+25 points' },
  power: { name: 'Movement', tagline: 'A walk counts. So does dancing in the kitchen.', xp: '+15 points' },
  health: {
    subtitle: 'Worked out for your body, from what you log. Tap any to see more.',
    status: { great: 'Going well', building: 'Building' },
    proteinOlder: (floor: number, unit: string) => `After 65, at least ${floor} g per ${unit} helps you hold on to muscle.`,
    activeLine: (minutes: number, aim: number) =>
      minutes >= aim
        ? "That's the weekly amount health experts suggest, and you did it."
        : minutes === 0
          ? 'Log a walk or a workout to start. Every minute counts.'
          : `${aim - minutes} more minutes reaches the weekly amount health experts suggest.`,
    activeHow:
      'Health experts (the WHO) suggest at least 150 minutes of moderate activity a week for adults. Hard sessions count double. Worked out from the workouts and walks you logged in the last 7 days.',
    scoreStartLine: 'Eat, get your protein, move a little. How much you eat never counts.',
    scoreLabels: { building: 'Building', strong: 'Going well', thriving: 'Thriving' },
    parts: { showingUp: 'Logging' },
    wins: {
      showingUp: 'log one meal today.',
      protein: 'add a protein-rich food to your next meal.',
      moving: 'a 20-minute walk moves your score the most.',
      spread: 'aim for 25g+ protein in your next meal.',
    },
    quickestWin: (win: string) => `One small thing: ${win}`,
    hydrated: "That's your water for today.",
  },
  personal: {
    focus: {
      energy: { detail: 'Meals that last you all day.' },
      confidence: { detail: 'In your body, and about food.' },
      performance: { detail: 'Food for training and sport.' },
    },
  },
  cook: {
    reason: (r) =>
      r.kind === 'loved'
        ? `Picked because you love ${PROTEIN_NAMES[r.protein]}`
        : r.kind === 'kitchen'
          ? `From a kitchen you love: ${kitchensCopy.names[r.kitchen]}`
          : r.kind === 'protein'
            ? `Picked to keep you strong: ${r.grams}g protein`
            : r.kind === 'quick'
              ? `Picked for your energy: ready in ${r.minutes} min`
              : `Picked for a big day: ${n(r.calories)} cal`,
    cooked: (count: number) => (count === 1 ? "You've cooked 1 lately. Look at you." : `You've cooked ${count} lately. Look at you.`),
    allDone: "It's ready. Enjoy it.",
  },
  feed: {
    lines: {
      morning: 'Three small things to start with.',
      midday: 'Three small things for this afternoon.',
      evening: 'Three small things for tonight.',
      night: 'Three small things before bed.',
    },
  },
  dayRecap: {
    tiers: { warm: 'A gentle day', solid: 'A good day', strong: 'A very good day', fire: 'A beautiful day', legendary: 'A day to remember' },
    tierLines: {
      fresh: 'Log a meal and this starts to fill.',
      warm: 'You made a little time for yourself. That counts.',
      solid: 'You looked after yourself today.',
      strong: 'You did a lot for yourself today.',
      fire: 'Look at everything you did for yourself.',
      legendary: 'You looked after yourself all day long.',
    },
    parts: { fuel: 'Fed well', quests: 'Wins' },
    breakdown: 'Where it came from',
    moved: (minutes: number) => `${n(minutes)} min of movement`,
    quests: (done: number, total: number) => `${n(done)} of ${n(total)} small wins`,
    newBest: 'Your best day yet',
    boostTitle: (isToday: boolean) => (isToday ? "If you'd like more today" : 'For tomorrow'),
    boosts: {
      protein: (points: number) => `All your protein adds up to +${n(points)} points.`,
      logging: (points: number) => `Logging every meal adds +${n(points)} points.`,
      fuel: (points: number) => `Eating enough adds +${n(points)} points.`,
      move: (points: number) => `A 30-minute walk adds up to +${n(points)} points.`,
      quests: (points: number) => `The day's small wins add +${n(points)} points.`,
    },
  },
  goodMorning: {
    moodLines: [
      "Rough nights happen. We'll go easy today.",
      'Not your best night. Take today slowly.',
      "That'll do. Let's make today a kind one.",
      'Good sleep makes everything easier.',
      'Wonderful. Enjoy how that feels.',
    ],
    stepsTap: "Tap when you've walked them",
    checkinStreak: (count: number) => (count <= 1 ? 'Your first morning check-in' : `${n(count)} mornings in a row`),
    sweetSpotHit: 'Well rested',
    verdicts: {
      short: "Short night. Today's plan will go easy on you.",
      little: 'A little short. Tonight can make up for it.',
      sweet: "That's a good night's sleep.",
      long: 'A long one. You must have needed it.',
    },
    chargeTitle: 'Your energy today',
    chargeTiers: { full: 'Full of energy', high: 'Plenty of energy', half: 'About half', low: 'Running low' },
    chargeLines: {
      full: 'Whatever today brings, you have plenty for it.',
      high: 'More than enough for today.',
      half: 'Enough for today, at an easy pace.',
      low: 'Today is for resting. That counts too.',
    },
    pickSubtitle: 'Your food stays the same. This is about moving and resting.',
    days: {
      full: { line: "You feel good, so there's room for more." },
      light: { line: 'A walk, and nothing hard.' },
      rest: { line: 'A stretch and an early night.' },
    },
    move: (minutes: number, kind: 'any' | 'easy' | 'stretch') =>
      kind === 'stretch' ? `${n(minutes)} min stretch` : kind === 'easy' ? `${n(minutes)} min easy movement` : `${n(minutes)} min of movement`,
    lockIn: "That's my day",
    setLines: { full: 'A full day. Enjoy it.', light: 'A light day. Nice and easy.', rest: "A rest day. You don't have to earn it." },
    letsGo: 'Start my day',
    missionTitle: (day: string) => `Your plan today: ${day.toLowerCase()}`,
    missionComplete: 'You did your whole plan',
    missionCompleteLine: 'Everything you set out to do today is done.',
  },
  crews: {
    perks: ['See who checked in today', 'Send a high five, a fire or a flex', 'Fill a protein week together'],
    namePlaceholder: 'Sunday Brunch Club',
    full: "Your crew is full. All 6 of you are here.",
    challengeTitle: 'Together this week',
    challengeLine: (target: number) => `${n(target)} protein days between you this week`,
    challengeDone: 'You did it together!',
    showedUp: (count: number, total: number) => `${n(count)} of ${n(total)} checked in today`,
    logged: 'Checked in today',
    proteinHit: 'Protein done',
    homeLine: (count: number, total: number) => `${n(count)} of ${n(total)} checked in today`,
    cheerFrom: { fire: (name: string) => `${name} sent you a fire` },
    homeInviteLine: 'Cheer each other on, with friends you pick.',
    toastBody: "Your crew sees how you're doing. Enjoy it.",
  },
  seasons: {
    themes: {
      protein: { name: 'Well Fed', line: 'Get your protein, and watch the season fill up.' },
      move: { name: 'On the Move', bonus: 'Every workout or walk earns +25 (2 a day)', line: 'Walks, yoga, dancing. All of it counts.' },
      chef: { name: 'In the Kitchen', line: 'Cook something you love.' },
      flip: { name: 'Sweet and Salty', line: 'Have what you want. Flips count double.' },
      early: { name: 'Good Mornings', line: 'Breakfast first, everything else after.' },
      streak: { name: 'Day by Day', line: 'A little every day adds up.' },
    },
    notStarted: 'Log a meal to begin',
    top: 'The whole season, finished. Beautiful.',
    ranks: { start: 'Ready to begin', rookie: 'Settling in', contender: 'In your rhythm', pro: 'Nearly there', champion: 'All the way' },
    trackTitle: 'Your path',
    reached: 'Yours',
    earn: ['Log a day: +20', 'Each meal: +10 (up to 6 a day)', 'Every 5g of protein: +1', 'Each craving flipped: +25', 'Each workout or walk: +15 (up to 2 a day)'],
    tierUpBody: (sticker: string) => `The ${sticker} sticker is yours.`,
    trophyBody: (trophy: string) => `The ${trophy} is yours to keep.`,
  },
  wrapped: {
    showedUp: 'You were here',
    showedUpLines: {
      all: 'Every single day. Look at you.',
      most: 'Most of the week, with everything else going on.',
    },
    proteinDays: (count: number) =>
      count === 0 ? 'Next week, try for one full protein day' : count === 1 ? 'You got all your protein on 1 day' : `You got all your protein on ${n(count)} days`,
    heroTitle: 'Your best plate for protein',
    movesTitle: 'You made time to move',
    minutesLabel: 'of movement',
    quests: (count: number) => (count === 1 ? 'small win' : 'small wins'),
    personaTeaser: 'This week, you were...',
    personas: {
      protein_machine: { name: 'The Well-Fed One', line: 'All your protein, day after day. You fed yourself well.' },
      mover: { name: 'The One Who Moved', line: 'You kept finding time to move, all week.' },
      chef: { name: 'The Home Cook', line: 'Real food, made by you.' },
      flipper: { name: 'The Craving Whisperer', line: 'Cravings came, and you knew just what to make.' },
      early_bird: { name: 'The Early Riser', line: 'Good starts, morning after morning.' },
      dreamer: { name: 'The Good Sleeper', line: 'Good nights make everything else easier.' },
      steady: { name: 'The Steady One', line: 'Every single day, in your own way.' },
      fresh_start: { name: 'The Fresh Start' },
    },
    cardQuests: 'small wins',
    homeLine: (persona: string) => `This week you were ${persona}. Tap to see your story.`,
  },
  healthSync: {
    connectLine: "Your steps fill in as you walk, and last night's sleep fills in your check-in. Read only, and it stays on your phone.",
    stepsCounted: 'Counted for you. All your steps!',
  },
  weekPlan: { allCooked: 'Every dish cooked. What a week.', allCookedDetail: 'Plan the next one whenever you like.' },
  workoutPlay: {
    timeUp: 'Done. Nice work.',
    cheers: ['Easy does it.', 'Nice.', 'Shoulders down.', 'Keep breathing.', 'Halfway there.', 'Nearly done.'],
    doneTitle: 'You did it',
    logIt: 'Log this workout',
    dayPoints: 'It counts toward your day, too.',
  },
  coachChat: {
    subtitle: 'Knows your day. Ask about food, energy, cravings or movement.',
    suggestions: {
      protein: 'How do I get enough protein?',
      snack: 'A quick snack that fills me up?',
    },
    actions: { workout: 'Log a workout', outAt: (place: string) => `My order at ${place}` },
    reply: {
      hello: (name: string | null) => `${name === null ? 'Hi!' : `Hi ${name}!`} I know your day so far. Ask me what to eat next, what to do with a craving, or what helps when you're tired.`,
      proteinStart: (target: number, dish: string, grams: number) => `Nothing logged yet today. ${dish} is a good place to begin, with ${n(grams)}g of protein toward your ${n(target)}g.`,
      proteinThere: (grams: number, target: number, toGo: number, dish: string, has: number) =>
        `You've had ${n(grams)}g of ${n(target)}g protein, so ${n(toGo)}g to go. ${dish} has ${n(has)}g, and that covers it.`,
      proteinPart: (grams: number, target: number, toGo: number, dish: string, has: number) =>
        `You've had ${n(grams)}g of ${n(target)}g protein, so ${n(toGo)}g to go. ${dish} has ${n(has)}g, a good part of it.`,
      proteinHit: (grams: number) => `That's all your protein for today, ${n(grams)}g. Anything from here is extra.`,
      mealNone: (meal: string) => `Meal ideas has ${meal} ideas that fit how you eat. Have a look.`,
      snack: (dish: string, grams: number, minutes: number) => `Try ${dish}: ${n(grams)}g of protein in ${n(minutes)} minutes.`,
      craving: (craving: string, flip: string, grams: number) => `Craving ${craving}? Try ${flip}. It has ${n(grams)}g of protein, so it lasts you longer.`,
      out: (place: string) => `Eating at ${place}? I'll help you find something good there that keeps you full.`,
      outAny: "Eating out? Tell me where, or snap the menu, and I'll find you something good that keeps you full.",
      cravingAny: 'Tell Craving Flip what you want, and it finds one that still tastes like it and keeps you full longer.',
      week: (logged: number, proteinDays: number, moves: number) => {
        if (logged === 0) return 'This week is just getting started.';
        const parts = [
          `${n(logged)} ${plural(logged, 'day', 'days')} logged`,
          ...(proteinDays > 0 ? [`${n(proteinDays)} full protein ${plural(proteinDays, 'day', 'days')}`] : []),
          ...(moves > 0 ? [`${n(moves)} ${plural(moves, 'workout', 'workouts')}`] : []),
        ];
        const last = parts.pop();
        return `This week so far: ${parts.length > 0 ? `${parts.join(', ')} and ${last}` : last}.`;
      },
      weekStrong: "That's a good week. I hope you can feel it.",
      weekBuilding: 'Every day counts on its own. Today is a good one to add.',
      streak: (days: number) => `${n(days)} ${plural(days, 'day', 'days in a row')}, and today already counts.`,
      streakToday: (days: number) => `${n(days)} ${plural(days, 'day', 'days in a row')}. Log anything today to keep it going.`,
      streakNone: 'Log one meal today and a new streak starts. Small steps add up.',
      sleep: 'Good sleep makes hunger, cravings and energy easier to handle. The morning check-in keeps track of it, and plans a gentler day when you need one.',
      weight:
        'Slow and steady is kindest to your body. Eat enough, get your protein, and move most days. Progress shows your trend, and the Pace Dial on You sets the pace.',
      weightGentle: "Right now your plan is about feeling good and well fed. Get your protein, eat when you're hungry, and ask your doctor or midwife about anything specific.",
      care: "Your body needs food every day, and going without usually backfires. If food has been feeling hard lately, a doctor or a registered dietitian can really help. I'm here for easy ideas whenever you want one.",
      thanks: "Any time. You're doing well.",
      other: 'Not sure what to ask? I can plan your day, cook from what you have, or play a quick quiz.',
    },
    vibes: { hype: 'Upbeat', chill: 'Calm' },
    vibeLabel: (vibe: string) => `How Coach talks: ${vibe}. Tap to change`,
    greet: {
      hype: {
        morning: (name: string | null) => `Good morning${name === null ? '' : `, ${name}`}!`,
        midday: (name: string | null) => `Hi${name === null ? '' : ` ${name}`}! How's it going?`,
        evening: (name: string | null) => `Good evening${name === null ? '' : `, ${name}`}!`,
        night: (name: string | null) => `Still up${name === null ? '' : `, ${name}`}? Me too.`,
      },
      science: { evening: (name: string | null) => `Good evening${name === null ? '' : `, ${name}`}. Here's your day.` },
    },
    read: {
      facts: [
        'Good to know: protein is the part of a meal that keeps you full the longest.',
        'Good to know: lemon, tomato or peppers next to beans and greens help your body take in their iron.',
        'Good to know: a short walk after a meal can help keep your blood sugar steady.',
        'Good to know: beans and grains through the day cover every building block your body needs.',
      ],
      nothing: (pct: number) => `Nothing logged yet. One meal with 30g of protein is ${n(pct)}% of your day.`,
      going: (grams: number, toGo: number) => `${n(grams)}g of protein so far, ${n(toGo)}g to go.`,
      plan: 'Want me to plan the rest with you?',
      hit: (grams: number) => `That's your protein for today, ${n(grams)}g. Anything more is extra.`,
      noticed: 'I noticed something in your logs too.',
    },
    moves: {
      fridge: { title: "What's in my fridge" },
      plate: { title: 'My last meal', ask: 'How was my last meal?' },
    },
    moveHints: {
      plan: () => 'What to eat, meal by meal',
      quiz: (best: number) => (best > 0 ? `Your best: ${n(best)} of 5` : 'Five quick rounds'),
      surprise: 'A dish you might like',
      plate: 'What it gave you',
    },
    path: {
      title: () => 'Your day, meal by meal',
      intro: (lands: number, target: number) =>
        lands >= target ? `Here's your day. It comes to ${n(lands)}g of protein, all you need.` : `Here's your day. It comes to ${n(lands)}g of protein, a good part of your ${n(target)}g.`,
      done: (grams: number) => `You've already had ${n(grams)}g. That's your protein for today, and anything more is extra.`,
      none: "I couldn't find dishes for the rest of today that fit how you eat. Meal ideas has more.",
      lands: (grams: number) => `Comes to ${n(grams)}g`,
      reroll: 'Change it',
      openStop: (meal: string, dish: string) => `${meal}: ${dish}. Open it`,
    },
    surprise: { none: "I couldn't find a dish that fits how you eat. Meal ideas has more." },
    quiz: {
      intro: 'Which has more protein? Five quick rounds.',
      tiers: {
        perfect: 'All five! You really know your food.',
        pro: 'So close to all five.',
        rising: 'Nice. You know your food.',
        rookie: 'Every round teaches you something. Again?',
      },
      newBest: 'Your best yet!',
    },
    noticed: {
      early: (days: number) =>
        days === 0 ? 'Log for 3 days and I can start noticing things.' : `${n(days)} of 3 days logged. A little more and I can start noticing things.`,
      mvp: { title: 'Your best food for protein' },
      bestDay: { title: 'Your best day for protein', detail: (avg: number) => `${n(avg)}g of protein on average.` },
      firstMeal: {
        title: 'A good first meal helps',
        detail: (sh: number, sd: number, wh: number, wd: number) =>
          `When you start with 25g+ of protein, you get all of it ${n(sh)} of ${n(sd)} times. Other days: ${n(wh)} of ${n(wd)}.`,
      },
      firstMealAvg: {
        detail: (grams: number) =>
          grams >= 25 ? 'of protein on average. That makes the rest of the day easier.' : 'of protein on average. Try 25g+ first thing and the rest of the day gets easier.',
      },
      timing: {
        title: 'When it comes',
        detail: (pct: number) =>
          pct >= 55
            ? 'of your protein comes after 5pm. A little more earlier would even it out.'
            : pct <= 35
              ? 'of your protein comes after 5pm. Most of it is earlier, which is a good way round.'
              : 'of your protein comes after 5pm. Nicely spread across the day.',
      },
      workout: {
        title: 'Days you move',
        detail: (w: number, r: number) =>
          w >= r ? `on workout days, and ${n(r)}g on the others. Your body gets what it needs.` : `on workout days, and ${n(r)}g on the others. Something with protein after a workout would even it out.`,
      },
      consistency: {
        detail: (days: number, full: number) =>
          `days logged, with ${n(full)} full protein ${plural(full, 'day', 'days')}. ${days >= 10 ? "That's a lot of care." : 'Every logged day helps me help you.'}`,
      },
    },
    plate: {
      none: "Log a meal today and I'll tell you about it.",
      tiers: { power: 'Full of protein', solid: 'A good plate', boost: 'Room for a little more' },
      lines: {
        power: '30g+ in one meal. That will keep you full for a while.',
        solid: (toAim: number) => `${n(toAim)}g more would bring it to 30g.`,
        boost: (toAim: number) => `Add ${n(toAim)}g and it reaches 30g.`,
      },
      boostsTitle: 'Easy things to add, one tap to log',
    },
  },
  grocery: {
    entryDetail: (count: number, store: string | null) => `${store === null ? 'Pick a store and get' : `Get`} ${count === 1 ? '1 thing' : `${n(count)} things`}${store === null ? '' : ` on ${store}`}`,
    entryBest: (seconds: number) => `About ${n(seconds)}s an item`,
    kicker: 'Your shopping',
    readyHint: (store: string) => `One card at a time: find it on ${store}, add it, tap In my cart. No rush.`,
    readyBest: (seconds: number) => `Your quickest so far: ${n(seconds)}s an item.`,
    readyFirst: 'One thing at a time, and the list is done.',
    start: 'Start shopping',
    doneTitle: 'All in your cart',
    doneTime: (time: string) => `Done in ${time}`,
    newBest: 'Your quickest yet',
    best: (seconds: number) => `Your quickest: ${n(seconds)}s an item`,
  },
  chef: {
    cheers: ['Nice.', 'Smells good already.', 'Look at you.', 'You make it look easy.', 'Almost there.', 'Taste as you go.'],
    halfway: 'Halfway there.',
    doneTitle: "It's ready. Enjoy it.",
    rank: { rookie: 'New cook', home_cook: 'Home cook', line_cook: 'Line cook', head_chef: 'Head chef' },
    topRank: 'Every dish still counts.',
    rankUp: (rank: string) => `You're a ${rank.toLowerCase()} now`,
  },
  moves: {
    weekStreakStart: 'Move once this week to start a streak',
    total: (count: number) => `${n(count)} ${plural(count, 'workout', 'workouts')}`,
    bestsTitle: 'Your bests',
    noBest: 'Nothing here yet',
    distanceTitle: 'Your pace and distance',
    empty: 'Log a walk or a workout and it shows up here.',
    powerUp: 'Log a workout',
    powerUpDetail: 'A walk counts too',
    newBestTitle: 'Your best yet!',
    newBest: {
      longest: (minutes: number) => `Your longest yet: ${minutes} min.`,
      bestDayMinutes: (minutes: number) => `Your biggest day yet: ${minutes} min.`,
      bestWeekCount: (count: number) => `Your most workouts in a week: ${count}.`,
    },
    distanceHint: 'Describe a walk or run with a distance, like "walked 3 km in 40 min", to set these.',
  },
  workout: {
    title: 'Log a workout',
    describePlaceholder: 'Like "30 min walk with the stroller"',
    examples: ['30 min brisk walk', '45 min Pilates', '1 hour of dancing', 'Ran 5k in 28 min'],
    readAsParts: (count: number) => `Read as ${n(count)} workouts`,
    log: 'Log it',
  },
  workouts: {
    title: 'How you moved today',
    addLabel: 'Log a workout',
    emptyShare: "Moved today? A walk counts, and it adds to today's max.",
    emptyOff: 'Moved today? A walk counts.',
  },
  swap: {
    tagline: 'The food you want, made to keep you full. Tap one, or type your own.',
    xpChip: (points: number) => `+${n(points)} points a flip`,
    shuffleHint: 'Finding one that keeps you full',
    flipsHeader: (count: number) => (count === 1 ? '1 way to have it' : `${n(count)} ways to have it`),
    doneXp: (points: number) => `+${n(points)} points`,
    collectionChip: (made: number, total: number) => `${n(made)} of ${n(total)} flips made`,
    tileLabel: (label: string, made: number, total: number) => (total > 0 && made === total ? `${label}, all made` : `${label}, ${n(made)} of ${n(total)} flips made`),
    collectedNew: (made: number, total: number, craving: string) => `A new one! ${n(made)} of ${n(total)} ${craving} flips made`,
    collectedAgain: (made: number, total: number, craving: string) => `Made again. ${n(made)} of ${n(total)} ${craving} flips made`,
    mastered: (label: string) => `${label}: all made!`,
    masteredLine: "You've tried every one. Which was your favorite?",
  },
  settings: {
    soundsDetail: 'Soft sounds when you log, finish a small win and level up. Quiet when your phone is on silent.',
    coachNudgesLabel: 'Ideas from Coach',
    coachNudgesDetail: 'Meal reminders come with an idea for what to eat next, in the way your coach talks.',
    nextNudge: (time: string, title: string, body: string) => `Next one, ${time}: ${title} ${body}`,
  },
  coach: {
    protein_days: (hit: number, days: number) => `You got all your protein on ${n(hit)} of ${n(days)} days.`,
    best_protein_meal: (meal: string, grams: number) => `Your best meal for protein this week: ${meal}, ${g(grams)}.`,
    swaps: (count: number) => `${count === 1 ? '1 craving' : `${n(count)} cravings`} flipped so far. You had what you wanted every time.`,
    streak: (days: number) => `${n(days)} days in a row of looking after yourself.`,
    top_protein_food: (food: string) => `Most of your protein comes from ${food}. A good one.`,
  },
  checkin: {
    light: 'Yesterday was light on food. A good breakfast would help.',
    protein: (grams: number) => `Yesterday you got all your protein, ${g(grams)}.`,
    meals: (meals: number, streak: number) => `Yesterday: ${n(meals)} ${plural(meals, 'meal', 'meals')} logged. ${n(streak)} ${plural(streak, 'day', 'days in a row')}.`,
  },
  voice: {
    hitsTarget: (after: number, target: number) => `${g(after)} of ${g(target)}. That's your protein for today.`,
    bonus: (after: number, target: number) => `${g(after)} today, a little past your ${g(target)}. All good.`,
  },
  coachNudge: {
    title: (vibe: CoachVibe, slot: PathSlot, name: string | null) => {
      const meal = SLOTS[slot];
      if (vibe === 'science') return `${meal} window open`;
      return vibe === 'hype' && name ? `${meal} time, ${name}!` : `${meal} time`;
    },
    body: (vibe: CoachVibe, dish: string, plusG: number, afterG: number | null, targetG: number, planned: boolean) => {
      const plus = n(plusG);
      const target = n(targetG);
      if (vibe === 'science') {
        const name = planned ? `Planned: ${dish}` : dish;
        const pct = Math.round((100 * (afterG ?? plusG)) / Math.max(targetG, 1));
        return afterG === null ? `${name}: ${plus}g protein, ${pct}% of your ${target}g.` : `${name}: ${plus}g protein, taking you to ${n(afterG)}g (${pct}% of ${target}g).`;
      }
      const lead = planned ? `${dish} is on your plan.` : `How about ${dish}?`;
      if (afterG === null) return `${lead} It has ${plus}g of protein.`;
      return afterG >= targetG ? `${lead} It rounds off your protein for today.` : `${lead} It brings you to ${n(afterG)}g of ${target}g.`;
    },
  },
  stop: {
    heading: { breakfast: 'Breakfast time', lunch: 'Lunch time', dinner: 'Dinner time' },
    kicker: 'Next up',
    lands: (grams: number, target: number) => (grams >= target ? `Brings you to ${n(grams)}g, all your protein` : `Brings you to ${n(grams)}g of ${n(target)}g`),
    hitTitle: "That's your protein for today",
    hitLine: (grams: number, target: number) => `${n(grams)}g of ${n(target)}g. Anything more is extra.`,
    noneLine: 'Log what you eat and Coach plans the rest of your day.',
    nudgeMe: 'Remind me at each meal',
    nudgesOn: 'Reminders on',
    nudgesOnToast: "I'll remind you at your meal times, with an idea for what to eat.",
    nudgesFailed: "Couldn't turn reminders on just now. Check your connection and tap again.",
  },
  eatingOut: {
    snapHint: "I'll find you something good on it, with plenty of protein.",
    reading: ['Reading the menu', 'Looking for protein', 'Finding easy extras', 'Choosing your order'],
    resultKicker: 'Your order',
    powerUpsTitle: 'Easy extras',
    quickHint: "Snap the menu, and I'll find you something good.",
    logHint: 'Something good, wherever you are',
  },
  grab: {
    reading: ['Opening the link', 'Finding the recipe', 'Counting the protein', 'Looking for easy extras'],
    limitPage: "Out of AI reads for today, so this is the page's own recipe. Easy extras are back tomorrow.",
    packed: 'Full of protein',
    powerTitle: 'Make it more filling',
    powerUpStep: (how: string) => `Extra: ${how}`,
    powerAdded: (grams: number) => `+${grams}g protein from extras`,
    powered: 'Extra',
    coachLink: "That looks like a recipe link! Want me to grab it? I'll count the protein and find easy extras.",
  },
  coachMemory: {
    ack: {
      win: "I'm glad that worked. I'll bring it back.",
    },
    winBack: (name: string, grams: number) => `Last time, ${name} gave you +${grams}g. Want it again?`,
    experimentDone: (title: string) => `${title}: done!`,
    empty: "Tell me what you love, what to leave out or when you move, here or in the chat, and I'll remember it.",
    mvp: 'Food of the week',
    proteinDays: 'Full protein days',
    workedStarts: (count: number) => `${count} good first meals (25g+ protein)`,
    triedHit: (title: string) => `${title}: you did it!`,
    triedPart: (title: string, done: number, target: number) => `${title}: ${done} of ${target}. A good try.`,
    start: "I'll try it",
    started: "I'll keep track for you.",
    experiments: {
      steady: {
        title: '5 days this week',
        why: (days: number) => (days === 0 ? 'Fresh week, fresh start.' : `You logged ${days} ${plural(days, 'day', 'days')}.`),
      },
      strong_start: {
        title: 'Good first meals',
        why: (days: number) => (days === 0 ? 'Breakfast is the easiest 25g of the day.' : `${days} ${plural(days, 'day', 'days')} started with 25g+ protein.`),
        how: 'Start 3 days with 25g+ protein: eggs and Greek yogurt, or a smoothie.',
      },
      front_load: {
        title: 'A bigger lunch',
        why: (pct: number) => `${pct}% of your protein came after 5pm.`,
        how: 'Get half your protein in before 5pm on 3 days. A bigger lunch does it.',
      },
      protein_days: {
        title: 'Enough protein, more often',
        why: (days: number) => (days === 0 ? 'Your first one is closer than it looks.' : `You got all your protein on ${days} ${plural(days, 'day', 'days')}.`),
        how: 'Get all your protein on 4 days. Plan my day shows you how.',
        goal: (count: number) => `${count} full protein days`,
      },
      train_refuel: {
        title: 'Move, then eat well',
        why: (days: number) => (days === 0 ? 'A good meal after a workout is half of it.' : `You moved on ${days} ${plural(days, 'day', 'days')}.`),
        how: 'On 2 workout days, get all your protein too.',
        goal: (count: number) => `${count} workout days, well fed`,
      },
      chef_week: {
        title: 'Cook two new dishes',
        why: (dishes: number) => (dishes === 0 ? 'Chef mode takes you through any recipe, step by step.' : `You cooked ${dishes} ${plural(dishes, 'dish', 'dishes')} in Chef mode.`),
        how: 'Cook 2 different dishes in Chef mode. Pick ones you really want to eat.',
      },
    },
  },
  feel: {
    saved: 'Noted. Every check makes the picture clearer.',
    experiments: {
      strong_start: {
        name: 'A good first meal',
      },
      fiber_up: { name: 'More fiber', what: 'All your fiber for the day', why: 'Fiber feeds your gut and keeps you full for longer.' },
      protein_days: { what: 'All your protein for the day' },
      move_daily: { what: 'A walk or a workout each day' },
    },
    patternNames: {
      strong_start: 'A good first meal',
      fiber_up: 'All your fiber',
      protein_days: 'All your protein',
      move_daily: 'Days you move',
    },
    patternOn: {
      strong_start: 'On days with a good first meal',
      fiber_up: 'On days with all your fiber',
      protein_days: 'On days with all your protein',
      move_daily: 'On days you move',
    },
  },
  calm: {
    calmLine: (meals: number) =>
      meals <= 0 ? 'Eat whenever you are ready.' : meals === 1 ? 'Off to a good start.' : meals === 2 ? 'Two meals in. Nice and steady.' : 'You fed yourself well today.',
  },
  glp1: {
    heroBody: 'When appetite runs low, every bite counts. Protein protects your muscle, water and fiber keep things moving, and little and often keeps you going.',
    tips: { tired: 'Low energy can mean not enough food. A small meal with protein and some carbs, plus water, often helps.' },
    strengthDone: 'Strength done for the week. Your muscles will hold on to that.',
  },
  cycle: {
    title: 'Your cycle',
    settingBody: 'Food and movement tips that follow your cycle, with a phase ring on Today.',
    paused: 'Your cycle page is paused while you are pregnant or breastfeeding.',
    entryOff: 'Your next period, and food for each phase.',
    open: 'Open your cycle',
    kicker: 'Your cycle',
    turnOn: 'Follow my cycle',
    turnOff: 'Stop following my cycle',
    turnedOn: 'Your cycle is on. Your ring is on Today.',
    heroTitle: 'Eat well all month long',
    goodTip: 'Love that. Keep eating well.',
    phaseWhat: { period: 'Energy can dip and cramps can show up. Be kind to yourself and keep eating well.' },
    phaseMove: {
      follicular: 'Strength often climbs now. A good week to lift a little heavier, if you like to.',
      ovulation: 'Many people feel their strongest now. Warm up well and enjoy it.',
    },
  },
  recovery: {
    titles: { short_night: 'Short night. Take it easy today.', hard_workout: 'Big workout. Eat well today.' },
    rechargeTitle: 'Three things that help',
    parts: { protein: 'A meal with protein' },
    batteryLabel: (done: number) => `${done} of 3 done`,
    recharged: 'All three. That should help the rest of today.',
    rechargedShort: 'All three done',
  },
  muscle: {
    kicker: 'Staying strong',
    rule: 'Strength work and all your protein on the same day make a muscle day. Two of those fill a week.',
    locked: (count: number) => (count > 2 ? `Week filled, with ${count} muscle days` : 'Week filled'),
    todayMuscle: 'A muscle day. Strength work plus protein is how you keep muscle.',
    todayLifted: (grams: number) => `You did your strength work. ${grams}g more protein makes it a muscle day.`,
    todayLiftedCalm: 'You did your strength work. All your protein makes it a muscle day.',
    todayProtein: 'Your protein is done. Strength work today makes it a muscle day.',
    todayNeither: 'Strength work and all your protein on one day make a muscle day.',
    muscleUpLocked: (weeks: number) => `Muscle day! Week filled: ${weeks}-week streak.`,
    dayStates: { lift: 'strength work', protein: 'all your protein' },
    inviteBody: 'Two strength workouts a week, each on a day you get all your protein, help you build and keep muscle. It matters more with every year after 40.',
    progressTitle: 'Staying strong',
    progressWeek: (date: string, locked: boolean) => `Week of ${date}: ${locked ? 'filled' : 'not filled'}`,
    coachPill: (weeks: number) => `Staying strong: ${weeks} ${plural(weeks, 'week', 'weeks')}`,
    coachLifted: 'You did your strength work today, so protein is the other half of a muscle day.',
  },
  plus: {
    lockedIn: 'Yours now',
    dropKicker: 'Your lower price is ready',
    homeLabel: (from: string, to: string) => `Your lower price is ready: ${from} down to ${to} a month. Tap to claim it.`,
    settingsClaim: (price: string) => `Your lower price is ready: claim ${price}`,
  },
  firstWeek: {
    names: {
      quests: 'Small wins',
    },
    blurbs: {
      coach: 'Someone to ask about food, energy or cravings, any time of day.',
      quests: 'Three small wins every day, and one bigger thing each week. They tick off on their own as you log.',
      power: 'Name a craving and get a version of it that lasts you longer.',
      wrapped: 'A new season every four weeks, friends to cheer you on, and your week told as a story every Sunday.',
    },
    tryIt: {
      quests: 'See my small wins',
    },
    dayOneTitle: 'Your first meal',
    dayOneBody: 'Log a meal and see what it gives you. The whole app is open, and each day brings one small thing to try.',
    dayOneDoneTitle: 'Your first meal is in',
    dayOneDoneBody: 'The whole app is open, so look around as much as you like. Tap a day to see what it brings.',
    unlockedEyebrow: (day: number) => `New on day ${day}`,
    letsGo: 'Show me',
    gradBody: 'That was the tour, and your first season is here too. From now on, keep doing what works for you.',
    gradDays: (days: number) => `You were here on ${days} days this week.`,
    reminderBodies: {
      quests: 'Three small wins are waiting. Log a meal to tick one off.',
      power: 'Got a craving? Flip it into something that lasts you longer.',
    },
  },
  comeback: {
    welcomeRun: (days: number, points: number) => `Log a meal on ${days} days this week for a gentle way back in, and +${points} points.`,
    welcomeDayOne: (more: number, points: number) => `Day 1 is done. A meal on ${more} more days this week adds +${points} points.`,
    eyebrow: 'Welcome-back week',
    awayBody: (days: number, points: number) => `Log one meal to light your flame and fill day 1. A meal on ${days} days this week adds +${points} points.`,
    dayTitle: (day: number, of: number) => `Welcome back: day ${day} of ${of}`,
    runBody: (more: number, weekday: string, points: number) => `${more} more ${plural(more, 'day', 'days')} with a meal by ${weekday} for +${points} points.`,
    runBodyToday: (points: number) => `Log a meal today to finish it, for +${points} points.`,
    doneTitle: "You're back",
    doneBody: (points: number) => `+${points} points. Coming back is the hard part, and you did it.`,
    noteFirst: () => 'One meal lights it again. No catching up to do.',
    noteSecond: (best: number) =>
      best > 1 ? `Your level, badges and ${best}-day best streak are waiting. One meal is all it takes.` : 'Your level and badges are waiting. One meal is all it takes.',
    toastTitle: "You're back",
    toastBody: (points: number) => `+${points} points for coming back and keeping at it.`,
  },
  freezes: { earnedTitle: 'You earned a freeze', nice: 'Nice' },
  invites: { friendGoing: '+1 month for you both', friendGoingFull: 'Settled in', openedGo: 'Start using it' },
  widget: {
    hit: 'All done!',
    hitLines: ['All your protein. You ate well.', 'All your protein today.', 'Protein done for today.', 'You fed yourself well today.'],
    inlineHit: (grams: number) => `${Math.round(grams)}g protein, all done`,
  },
  garden: {
    fiberHit: (grams: number) => `${grams}g, done`,
    fiberLine: (grams: number, target: number) => (grams >= target ? `All your fiber: ${grams}g of ${target}g` : `${grams}g of ${target}g`),
  },
  siri: {
    say: {
      protein: (grams: number, targetG: number) => `You're at ${grams} grams of protein. ${targetG - grams} more gets you to ${targetG}.`,
      proteinHit: (grams: number) => `That's all your protein for today, ${grams} grams. You ate well.`,
      nextHit: 'You already got all your protein today. Eat what feels right.',
      nextNone: 'Open Net AI, and Plan my day has an idea for you.',
      waterExtra: (glass: number) => `Glass ${glass}. A little extra.`,
    },
    settings: { watchBody: 'Your ring, your streak and what to eat next, on your wrist. Tap a usual to log it, or add a glass of water.' },
  },
};
