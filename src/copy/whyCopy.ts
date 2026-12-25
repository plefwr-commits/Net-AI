// Why do I feel like this?: what may be behind a rough day. Plain data and small
// functions, no imports. Every function takes plain numbers or strings (the copy
// guard calls them that way).
//
// Each clue says something she noted, then what's common, and stops there: no
// condition is named, no food fixes anything, and "may" and "often" are meant.
// The health lines follow womenshealth.gov (sleep and hormones, pregnancy), ACOG
// (before a period), the NHS and MedlinePlus (tiredness, iron, tummy), the NIMH
// (low mood for two weeks) and the Sleep Foundation (caffeine, alcohol).

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const whyCopy = {
  /** On Today and in Foods for today, after a low answer. */
  open: 'Why do I feel like this?',
  /** On the pages of help for feeling tired, and for stress and sleep. */
  rowLine: 'What may be behind today, from your own days',

  title: 'Why do I feel like this?',
  line: 'What you noted lately, next to how you feel today.',
  lineAsk: 'First, how is today going?',
  lineGood: 'You said today feels fine. If something is off, tap it.',

  offTitle: 'What feels off?',
  off: { energy: 'Tired', mood: 'Low', calm: 'Stressed', gut: 'Tummy trouble', sleep: 'Slept badly' },

  cluesTitle: 'What may be behind it',
  /** The back of a card that hasn't been turned over: the next one, and the one after it. */
  card: { next: 'Another clue', last: 'And one more', tap: 'Tap to turn it over' },
  clues: {
    nights: { title: 'A few rough nights', line: 'Tiredness adds up, and it makes everything else heavier too.' },
    night: { title: 'A rough night', line: 'One bad night is enough to make the next day feel heavier.' },
    hot: { title: 'Hot flashes or night sweats', line: 'They can break up your sleep, even on nights you do not remember waking.' },
    newborn: { title: 'A baby at home', line: 'Short nights, and very little time for yourself. Anyone would feel this.' },
    first: { title: 'The first trimester', line: 'Your body is building a lot. Feeling tired and queasy is very common now.' },
    second: { title: 'The second trimester', line: 'Your body is working for two. Heartburn, aches and light sleep can all show up.' },
    third: { title: 'The third trimester', line: 'Sleep gets harder and everything weighs more. Rest is part of the work now.' },
    either: { title: 'Growing or feeding a baby', line: 'It takes more out of you than anyone can see.' },
    heavy: { title: 'A heavy day', line: 'Losing more blood uses up iron, and that can leave you tired.' },
    period: { title: 'Your period', line: 'Cramps and broken sleep often come with these days.' },
    before: { title: 'The days before your period', line: 'Hormones shift this week. Many people feel it in their mood, sleep and energy.' },
    stress: { title: 'A lot of stress', line: 'Being tense all day is tiring, even when you sit still.' },
    dayBefore: { title: 'A stressful day before', line: 'A full head often follows you to bed.' },
    noFood: { title: 'Nothing logged yet today', line: 'If you have not eaten, that alone can leave you tired and short on patience.' },
    longGap: { title: 'A long time since you ate', line: 'Running on empty can feel just like this.' },
    lateCaffeine: { title: 'Caffeine late yesterday', line: 'It can stay with you for eight hours or more. Try having the last cup before 2pm.' },
    alcohol: { title: 'A drink yesterday', line: 'Alcohol can help you fall asleep, then wake you up in the second half of the night.' },
    caffeine: { title: 'Caffeine today', line: 'It can make a tense day feel a little tenser.' },
    spicy: { title: 'Something spicy', line: 'Spice bothers some tummies and not others. Your own days will tell.' },
    moved: { title: 'You moved a lot yesterday', line: 'Being tired after that is your body doing its job. Rest is part of it.' },
    dose: { title: 'Your weekly shot', line: 'An unsettled tummy is common in the first days after it.' },
    water: { title: 'Not much water yet', line: 'Being even a little short on water can make you feel tired and off.' },
    iron: { title: 'Not much iron lately', line: 'Iron helps your blood carry oxygen. It builds up over weeks, one meal at a time.' },
    fiber: { title: 'Not much fiber lately', line: 'Fiber keeps things moving. Add it bit by bit, with plenty of water.' },
  },
  /** What to say instead, when it's about her mood. */
  moodLines: {
    stress: 'Carrying a lot, for a long time, wears anyone down.',
    first: 'Hormones change fast now. Feeling up one hour and down the next is common.',
  },
  /** The same, when it's the tummy that's off. */
  gutLines: {
    period: 'Cramps, gas and an unsettled tummy often come with these days.',
    before: 'Bloating and a slower tummy are common this week.',
    stress: 'Your head and your gut talk all day. A tense day often lands in the tummy.',
    alcohol: 'It can leave a tummy unsettled the next day.',
    first: 'Feeling queasy is very common now. Small, plain meals often help.',
    second: 'Heartburn and a slower tummy are common now.',
    third: 'There is less room in there now. Heartburn and small meals go with it.',
  },
  facts: {
    nights: (n: number, of: number) => `${n} of your last ${of} nights were rough.`,
    longGap: (hours: number) => `Your last logged meal was about ${hours} hours ago.`,
    water: (glasses: number) => `${glasses} ${plural(glasses, 'glass', 'glasses')} so far today.`,
    iron: (days: number, of: number) => `Iron-rich food showed up on ${days} of the ${of} days you logged.`,
  },

  ownTitle: 'From your own days',
  /** What the two bars count. */
  own: {
    energy: 'How often your energy was low',
    mood: 'How often your mood was low',
    calm: 'How often stress was high',
    gut: 'How often your tummy was off',
    sleep: 'How often you slept badly',
  },
  ownWith: 'Days like this',
  ownOthers: 'Other days',
  ownDays: (n: number, of: number) => `${n} of ${of}`,
  learning: (need: number, have: number) => `After ${need} check-ins, this page also looks at what your own days say. You have ${have} so far.`,

  yes: 'Sounds right',
  no: 'Not this time',
  bringBack: 'Bring back what I put away',
  ruledOutTitle: 'Less likely today',
  ruledOut: 'It is there today, but on your own days it made no clear difference.',

  noneTitle: 'Nothing stands out',
  /** Nothing she noted fits: what it often is, so the page is never a shrug. */
  noneLines: {
    energy: 'You did nothing wrong. It is often a mix: sleep, stress, food and water.',
    mood: 'You did nothing wrong. It is often a mix: sleep, stress, hormones and too much to carry.',
    calm: 'You did nothing wrong. Some days simply ask for more than one person has.',
    gut: 'You did nothing wrong. It is often a mix: what you ate, how fast you ate it, and stress.',
    sleep: 'You did nothing wrong. It is often a full head, a late screen or a warm room.',
  },
  cycleRow: 'Could it be your cycle?',
  cycleLine: 'Follow it, and this page looks at that too',
  noneLeftTitle: 'None of those, then',
  noneLeftLine: 'You know yourself best. Some days have no reason we can see.',

  smallTitle: 'One small thing',
  eat: {
    any: { title: 'Have something to eat', line: 'Real food, soon. These are picked for how you feel today.' },
    iron: { title: 'Have something with iron', line: 'Beans, tofu, greens, or meat if you eat it. These are picked for how you feel today.' },
    fiber: { title: 'Have something with fiber', line: 'Oats, beans, berries or pears. These are picked for how you feel today.' },
  },

  doctor: {
    energy: ['You have been tired most days for two weeks or more. Ask if your iron should be checked.', 'You feel dizzy, faint or out of breath. That one is for today.'],
    mood: ['You have felt low most days for two weeks or more, or nothing feels good anymore.', 'It comes back before every period and gets in the way of your life. There are treatments that help.'],
    moodBaby: ['You have felt low for more than two weeks since the birth, or before it. It is common, it is not your fault, and it can be treated.'],
    calm: ['Worry gets in the way of your sleep, your work or the people you love, most days for two weeks or more.'],
    gut: ['It lasts more than a few days, or keeps coming back.', 'There is blood, a fever or strong pain. That one is for today.'],
    sleep: ['Bad nights keep coming for more than two weeks, or you snore and wake up tired.'],
  },
  babyRow: 'Pregnancy and new baby',
  babyLine: 'Help for this time, and people to call day and night',
  coachTitle: 'Ask Coach about it',

  /** Coach, when someone asks why they feel this way. */
  coach: 'It is hard to say from one day alone. This page puts what you noted next to how you feel, and shows what may be behind it.',

  note: 'Two things that go together are not always cause and effect. This is a place to start, not medical advice.',
  privateNote: 'This page is made on your phone. We never see it.',
};
