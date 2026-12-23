// Stage 47: cycle-aware mode. Plain data and small functions, no imports.
// Every function takes plain numbers or strings (the copy guard calls them
// that way). Estimates from dates, never a diagnosis, and never for birth
// control or planning a pregnancy.

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const cycleCopy = {
  title: 'Cycle-aware mode',
  // ---------- Settings and the Health tab
  settingBody: 'Food and training tips that follow your cycle, with a phase ring on Home.',
  settingNote: 'Your dates stay on this phone and are never sent.',
  paused: 'Cycle-aware mode is paused while you are pregnant or breastfeeding.',
  entryOff: 'Eat and train with your cycle.',
  entrySetUp: 'Add the day your last period started',
  entryOn: (day: number, phase: string) => `Day ${day}: ${phase}`,
  open: 'Open cycle-aware mode',
  // ---------- the screen
  kicker: 'Cycle-aware',
  heroTitle: 'Eat and train with your cycle',
  heroBody: 'Energy, hunger and strength shift through the month. Net AI shifts with them, with foods and moves for each phase.',
  // ---------- phases
  phases: { period: 'Period', follicular: 'Follicular', ovulation: 'Ovulation', luteal: 'Luteal' },
  phaseWords: { period: 'period', follicular: 'follicular', ovulation: 'ovulation', luteal: 'luteal' },
  phaseWhat: {
    period: 'Energy can dip and cramps can show up. Be kind to yourself and keep fueling.',
    follicular: 'Energy usually climbs as your period ends. A great time to try something new.',
    ovulation: 'Energy and strength often peak around now.',
    luteal: 'Hunger can run higher before your period. That is normal, so eat to it.',
  },
  phaseFood: {
    period: 'Iron with vitamin C: leafy greens, beans, lentils or lean red meat, with citrus, peppers or tomatoes.',
    follicular: 'Protein and fresh produce: eggs, fish, yogurt, berries and greens.',
    ovulation: 'Fiber and color: berries, veggies, whole grains and healthy fats.',
    luteal: 'Magnesium and slow carbs: oats, sweet potato, beans, nuts, seeds and a square of dark chocolate.',
  },
  phaseMove: {
    period: 'Gentle movement like a walk or yoga can ease cramps, if you feel up to it.',
    follicular: 'Strength often climbs now. A good week to push a lift.',
    ovulation: 'Peak power for many people. Warm up well and go for it.',
    luteal: 'Steady workouts, extra protein and good sleep carry you through.',
  },
  focus: {
    period: ['Iron', 'Vitamin C'],
    follicular: ['Protein', 'Fresh produce'],
    ovulation: ['Fiber', 'Healthy fats'],
    luteal: ['Magnesium', 'Slow carbs'],
  },
  foodTitle: 'Eat for it',
  moveTitle: 'Move for it',
  dayLabel: (day: number) => `Day ${day}`,
  ringLabel: (day: number, phase: string) => `Cycle day ${day}, ${phase} phase`,
  // ---------- the next period
  nextIn: (days: number) => `Next period in about ${days} ${plural(days, 'day', 'days')}`,
  periodDay: (day: number) => `Period day ${day}`,
  due: 'Your period could start any day',
  late: 'A late period can happen for lots of reasons, like stress, travel or sleep. If it is very late, check in with your doctor.',
  // ---------- getting ready for it
  readyTitle: 'Nice to have at home',
  readyLine: 'Tap one to put it on your shopping list.',
  noteLabel: 'A quiet note before your period',
  noteDetail: 'Two days before it is likely, at 10am. It never says what it is about.',
  noteTitle: 'A little heads-up',
  noteBody: 'Have a look at Net AI when you have a minute.',
  // ---------- logging a start
  started: 'Period started today',
  startedSaved: 'Saved. A new cycle starts on your ring.',
  pickDay: 'Started on another day?',
  setUpTitle: 'Add your last period',
  setUpBody: 'Tap when it starts, or pick the day it started, and your ring comes to life.',
  calendarTitle: 'Your period days',
  calendarHint: 'Tap the day a period started. Tap it again to take it back.',
  calendarDay: (date: string, start: boolean) => (start ? `${date}, period started` : date),
  legendStart: 'Started',
  legendPeriod: 'Period',
  legendNext: 'Likely next',
  calendarSaved: (date: string) => `Saved: your period started ${date}`,
  calendarRemoved: (date: string) => `Took back ${date}`,
  // ---------- lengths
  lengthTitle: 'Cycle length',
  lengthHint: 'From the first day of one period to the first day of the next. 28 days is common.',
  periodLengthTitle: 'Period length',
  daysValue: (n: number) => `${n} ${plural(n, 'day', 'days')}`,
  learned: (n: number) => `Learned from your dates: about ${n} days`,
  fewer: 'One day fewer',
  more: 'One day more',
  // ---------- the next two weeks
  aheadTitle: 'Next two weeks',
  aheadDay: (weekday: string, phase: string) => `${weekday}: ${phase}`,
  aheadLate: 'Once your next period starts, tap it in and the next two weeks show up here.',
  // ---------- foods
  dishesTitle: 'Foods for this phase',
  dishLine: (grams: number, minutes: number) => `${grams}g protein, ${minutes} min`,
  dishCook: (name: string) => `Cook ${name}`,
  // ---------- symptoms
  symptomsTitle: 'How do you feel today?',
  symptoms: {
    heavy: 'Heavy flow',
    cramps: 'Cramps',
    bloating: 'Bloated',
    cravings: 'Cravings',
    low_mood: 'Low mood',
    headache: 'Headache',
    tired: 'Tired',
    tender: 'Tender',
  },
  symptomNouns: {
    heavy: 'A heavy flow',
    cramps: 'Cramps',
    bloating: 'Bloating',
    cravings: 'Cravings',
    low_mood: 'Low mood',
    headache: 'Headaches',
    tired: 'Feeling tired',
    tender: 'Tenderness',
  },
  allGood: 'All good',
  goodTip: 'Love that. Keep fueling well.',
  savedTip: 'Saved for today. Tap again to change it.',
  symptomsDone: (words: string) => `Today: ${words}`,
  change: 'Change',
  tips: {
    heavy: 'Iron foods with vitamin C, like beans with peppers, help your body make up for it. Soaking a pad or tampon every hour or two, or bleeding for more than 7 days, is worth a call to your doctor.',
    cramps: 'Warmth, water and a gentle walk can help. Magnesium and omega\u20113 foods, like leafy greens, nuts, seeds and salmon, may ease cramps too.',
    bloating: 'Go easy on salty foods, sip water through the day, and try potassium-rich picks like bananas, potatoes and yogurt.',
    cravings: 'Cravings are normal, especially before a period. Pair the treat with protein, like dark chocolate with nuts or yogurt with berries, so it holds you longer.',
    low_mood: 'Regular meals with protein and slow carbs keep energy steady. Daylight and a short walk help too.',
    headache: 'Water first, and try not to go too long without eating. Magnesium foods like nuts, seeds and greens may help.',
    tired: 'Iron foods with vitamin C, like beans with peppers or spinach with citrus, help your body use iron. Sleep counts too.',
    tender: 'Less salt and caffeine may help, along with a well-fitting bra and some gentle movement.',
  },
  care: 'Very heavy bleeding, pain that stops your day, or periods that stop or turn very irregular: check in with your doctor.',
  pattern: (word: string, phase: string, days: number) => `${word} came up on ${days} ${plural(days, 'day', 'days')}, mostly in your ${phase} phase`,
  // ---------- history
  historyTitle: 'Your last periods',
  historyNow: (date: string) => `${date}: this cycle`,
  historyRow: (date: string, days: number) => `${date}: ${days}-day cycle`,
  remove: (date: string) => `Take back ${date}`,
  // ---------- the note and turning it off
  note: 'Phases are estimates from your dates. They are not for birth control or for planning a pregnancy, and every body is different.',
  turnOn: 'Turn cycle-aware mode on',
  turnOff: 'Turn cycle-aware mode off',
  turnedOn: 'Cycle-aware mode is on. Your ring is on Home.',
  back: 'Back',
  // ---------- Home
  tapToOpen: 'See your phase, foods and the next two weeks',
  // ---------- Coach
  coachPill: (day: number) => `Cycle day ${day}`,
  coachSymptom: (tip: string) => `${tip} If it is severe or will not let up, check in with your doctor.`,
  coachHeavy: 'That is worth talking to your doctor about, above all if it is new, very heavy or stops your day. Marking your period days here helps, because they will ask.',
  coachCravingPhase: 'Cravings often rise before a period, and that is normal.',
} as const;
