// "Test this for 7 days", inside "Why do I feel like this?". Plain data and small
// functions, no imports. Every function takes plain numbers or strings (the copy
// guard calls them that way).
//
// "Looks like" and "may" are meant: a week can show what went together, not what
// caused it. Every change adds something or is kind, and none is about eating less.
// They follow the NHS, the Sleep Foundation and the National Institute on Aging
// (sleep, caffeine, warm nights), ACOG (small meals while pregnant) and the APA
// (stress).

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const weekTestCopy = {
  /** On a guess, and when nothing fits. */
  button: 'Test this for 7 days',
  buttonAny: 'Try something for 7 days',
  testing: 'You are testing this now',
  /** Under a guess she has tested before. */
  tested: (change: string, verdict: string) => `You tested this: ${change}. ${verdict}.`,

  title: 'Test this for 7 days',
  line: 'One small change. Then your own days tell you if it helped.',
  titleOn: 'Your 7 days',
  guess: (clue: string) => `Your guess: ${clue}`,
  feeling: (off: string) => `What feels off: ${off}`,
  pickTitle: 'Pick one small change',
  oneTitle: 'One small change',

  changes: {
    bedEarly: { title: 'In bed 30 minutes earlier', line: 'Not asleep, just in bed. The rest tends to follow.' },
    phoneAway: { title: 'No phone in the last half hour', line: 'Leave it to charge in another room, and do anything quiet instead.' },
    coolRoom: { title: 'A cooler bedroom', line: 'A fan, an open window or a lighter blanket.' },
    noAlcohol: { title: 'Evenings without alcohol', line: 'Something cold and nice in the same glass. If you drink a lot every day, talk to a doctor before you stop.' },
    lastCoffee: { title: 'Last caffeine before 2pm', line: 'Coffee, black tea, cola and energy drinks all count.' },
    rest: { title: 'Ten minutes lying down', line: 'Once a day, whenever there is a gap. You do not have to sleep.' },
    steady: { title: 'Something to eat every four hours', line: 'Three meals, and a snack when the wait gets long.' },
    proteinFirst: { title: 'Protein in your first meal', line: 'Eggs, yogurt, beans, tofu or fish. Whatever you like best.' },
    smallMeals: { title: 'Small meals, more often', line: 'Something small every two or three hours. The same food, spread out.' },
    sitDown: { title: 'Every meal sitting down', line: 'At a table, without a screen, as slowly as the day allows.' },
    water: { title: 'A glass of water with every meal', line: 'And one when you wake up.' },
    fiber: { title: 'Something with fiber every day', line: 'Oats, beans, berries or pears, and a little more water.' },
    mild: { title: 'A week without spicy food', line: 'The same meals, without the heat.' },
    breathe: { title: 'Two minutes of slow breathing', line: 'Once a day. The flower in Time for you keeps the pace.' },
    walk: { title: 'A ten-minute walk', line: 'Outside if you can, at any speed.' },
    askHelp: { title: 'Ask someone for one thing', line: 'One thing a day: a meal, an errand, twenty minutes.' },
    decaf: { title: 'One cup swapped for decaf', line: 'Make the last coffee a decaf, or a tea without caffeine.' },
  },

  howTitle: 'How it works',
  how: [
    'Do it each day. Some days will not go to plan, and that is fine.',
    'Answer the check-in on Today, like always.',
    'After 7 days, see how you felt next to the 2 weeks before.',
  ],
  normalFirst: (n: number) => `You start with ${n} normal ${plural(n, 'day', 'days')} of check-ins, so there is something to compare with.`,
  monthSoon: 'Your period may come during these 7 days, and that changes how you feel. Starting after it gives a clearer answer.',
  start: 'Start my 7 days',

  // ---------- while it's going
  /** By when the change is done: at night, by the afternoon before, or on the day. */
  starts: { lastNight: 'Starts tonight', yesterday: 'Starts with your next coffee', today: 'Starts tomorrow' },
  normalTitle: 'First, a few normal days',
  normalLine: (n: number) => `${n} more ${plural(n, 'check-in', 'check-ins')} like always, and nothing to change yet. Then your 7 days start by themselves.`,
  dayOf: (day: number, of: number) => `Day ${day} of ${of}`,
  did: { lastNight: 'I did this last night', yesterday: 'I did this yesterday', today: 'I did this today' },
  logged: 'Ticked for you, from what you logged.',
  answerToday: 'Answer the check-in on Today',
  open: 'See my 7 days',
  weekLabel: 'Your 7 days so far',
  dayWords: { done: 'done', not: 'not done', ahead: 'still to come', noAnswer: 'no check-in' },
  dayLabel: (weekday: string, felt: string, did: string) => `${weekday}: ${felt}, ${did}`,
  fix: 'Forgot one? Tap that day.',
  stop: 'Stop this test',
  stopAsk: 'Stop this test? Your ticks for it go too.',
  stopYes: 'Yes, stop it',
  stopNo: 'Keep going',
  stopped: 'Stopped. You can try another one whenever you like.',

  // ---------- the answer
  ready: 'Your 7 days are done',
  readyLine: 'See how they felt, next to the days before.',
  see: 'See my answer',
  verdicts: {
    helped: 'Looks like it helped',
    maybe: 'A little better',
    same: 'No clear difference',
    worse: 'It did not help this time',
    few: 'Too soon to say',
  },
  better: {
    energy: 'You had more energy',
    mood: 'Your mood was better',
    calm: 'You felt calmer',
    gut: 'Your tummy felt better',
    sleep: 'You slept better',
  },
  helped: (better: string) => `${better} on these days than on the days before. Worth keeping.`,
  maybe: (better: string) => `${better}, but only by a little, and a week can do that on its own.`,
  same: 'These days felt much like the ones before. That is an answer too: you can let this one go, or keep it because you like it.',
  worse: 'These days felt harder than the ones before. It may not be this change at all. Some weeks are simply heavier.',
  fewFelt: (n: number, need: number) => `There were ${n} ${plural(n, 'check-in', 'check-ins')} to go by, and it takes at least ${need} on each side to compare.`,
  fewDone: (n: number) => `It fit into ${n} of these days, so there is not much to compare. Another change may suit your life better.`,
  alsoTitle: 'Also on these days',
  also: (better: string) => `${better}.`,
  monthDuring: 'Your period was closer on these days, and that can change how you feel. Testing it again another week would tell you more.',
  monthBefore: 'The days before were closer to your period, so part of the change may be your cycle.',
  before: 'The days before',
  during: (days: number) => `Your ${days} days`,
  average: (n: string) => `${n} out of 5`,
  noAverage: 'No check-ins',
  chartLabel: (name: string, before: string, during: string) => `${name}. The days before: ${before} on average. During the test: ${during} on average.`,
  chartNote: 'Each dot is one of your check-ins. The line is the average.',
  doneDays: (n: number, of: number) => `Done on ${n} of ${of} days`,
  more: '7 more days',
  another: 'Test something else',

  // ---------- the page with nothing going
  idleTitle: 'What helps you',
  idleLine: 'Start from a day that felt off. Pick a guess, try one small change, and see.',
  /** The way in from "Why do I feel like this?". */
  pastRow: 'What you have tested, and what your days say',
  pastTitle: 'What you have tested',
  pastLine: (verdict: string, date: string) => `${verdict}, ${date}`,

  // ---------- the Health tab
  rowLine: 'What may be behind it, and 7 days to find out',

  // ---------- one quiet note a day
  remind: 'Remind me once a day',
  remindLine: 'It never says what you are testing.',
  noteTitle: 'Your 7 days',
  notes: { today: 'Your small change for today is waiting.', tonight: 'Your small change for tonight is waiting.', answer: 'Your answer is ready when you are.' },
};
