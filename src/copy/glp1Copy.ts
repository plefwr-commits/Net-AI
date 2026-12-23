// Stage 46: the GLP-1 companion. Plain data and small functions, no imports.
// Every function takes plain numbers or strings (the copy guard calls them
// that way). Never dose, timing or medicine advice.

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const glp1Copy = {
  title: 'GLP-1 companion',
  // ---------- Settings and the Health tab
  settingBody: 'For anyone taking a GLP-1 medicine, like semaglutide or tirzepatide. Protein first, water, fiber and small meals, with a daily shield.',
  settingNote: 'It stays on this phone, and Net AI never gives dose or medicine advice.',
  entryOff: 'On a GLP-1 medicine? Protein first, made easy.',
  entryOn: (done: number) => `Shield: ${done} of 4 today`,
  entryFull: 'Shield up today',
  open: 'Open the GLP-1 companion',
  // ---------- the companion screen
  /** The hidden character keeps "GLP-1" on one line. */
  heroTitle: 'Your GLP-\u20601 companion',
  heroBody: 'When appetite runs low, every bite counts. Protein protects your muscle, water and fiber keep things moving, and little and often keeps you fueled.',
  howTitle: 'How do you take it?',
  forms: { weekly: 'Weekly shot', daily: 'Daily pill' },
  shotDayTitle: 'Shot day',
  shotDayHint: 'So the app knows where you are in your week. Change it any time.',
  shotToday: 'Shot day is today',
  nextShot: (weekday: string) => `Next shot day: ${weekday}`,
  setUpFirst: 'Pick how you take it to start your shield.',
  // ---------- the shield
  shieldTitle: "Today's shield",
  parts: { protein: 'Protein', water: 'Water', fiber: 'Fiber', meals: '3 meals' },
  partWhy: {
    protein: 'Protects your muscle when appetite is low.',
    water: 'Sip through the day for energy and an easy gut.',
    fiber: 'Plants and whole grains keep things moving.',
    meals: 'Little and often beats one big meal.',
  },
  partLabel: (part: string, done: boolean) => (done ? `${part}: done` : `${part}: not yet`),
  shieldCount: (done: number) => (done >= 4 ? 'Shield up!' : `${done} of 4`),
  shieldLabel: (done: number) => (done >= 4 ? 'Shield up: protein, water, fiber and meals all done' : `Shield: ${done} of 4 parts done`),
  shieldUp: 'Protein, water, fiber and meals, all done.',
  addWater: 'Add a glass of water',
  glasses: (n: number, of: number) => `${n} of ${of} ${plural(of, 'glass', 'glasses')}`,
  partGrams: (n: number, of: number) => `${n}/${of}g`,
  partCount: (n: number, of: number) => `${n}/${of}`,
  // ---------- where you are in the week
  notes: {
    shot: 'Shot day. Small, protein-first meals tend to sit best.',
    after: 'Appetite often dips a day or two after your shot. Little and often still counts.',
    later: 'A good day to cook a protein batch for the days after your shot.',
    daily: 'Same routine each day. Start with protein when you can.',
  },
  dayAfter: (n: number) => (n === 1 ? '1 day after your shot' : `${n} days after your shot`),
  // ---------- the tummy check
  tummyTitle: 'Tummy check',
  tummyAsk: 'How is your tummy today?',
  tummyKinds: {
    nausea: 'Queasy',
    full_fast: 'Full fast',
    heartburn: 'Heartburn',
    constipation: 'Backed up',
    low_appetite: 'No appetite',
    tired: 'Low energy',
  },
  allGood: 'All good',
  tummyGood: 'Love that. Keep the protein coming.',
  tummySaved: 'Saved for today. Tap again to change it.',
  tummyDone: (words: string) => `Tummy today: ${words}`,
  change: 'Change',
  tips: {
    nausea: 'Try small, plain bites like crackers, toast or rice, or sip ginger tea. Eat slowly and stop at satisfied. Greasy and fried foods can make it worse.',
    full_fast: 'Eat the protein on your plate first. Smaller plates and slower bites help, and drinks go best between meals rather than with them.',
    heartburn: 'Stay upright for a while after eating, go easy on spicy, fatty and fizzy foods, and have dinner a little earlier.',
    constipation: 'Water and fiber work as a team: add a glass of water and a plant like berries, beans, oats or veggies. A short walk helps too.',
    low_appetite: 'A small snack still counts. Try Greek yogurt, cottage cheese, an egg or a protein shake, and set a gentle time to eat.',
    tired: 'Low energy can mean low fuel. A small meal with protein and some carbs, plus water, often helps.',
  },
  tummyCare: 'Strong belly pain that will not go away, vomiting, or not keeping fluids down: call your doctor or get care now.',
  tummyWeek: (good: number, checked: number) => `${good} of ${checked} ${plural(checked, 'check', 'checks')} this week were all good`,
  tummyMost: (word: string, days: number) => `Came up most: ${word}, ${days} ${plural(days, 'day', 'days')}`,
  // ---------- the week
  weekTitle: 'This week',
  weekShields: (n: number) => `${n} ${plural(n, 'shield', 'shields')} up this week`,
  weekDay: (weekday: string, up: boolean) => (up ? `${weekday}: shield up` : `${weekday}: not yet`),
  // ---------- small plates
  platesTitle: 'Small plate, big protein',
  platesBody: 'Dishes that pack the most protein into a small plate.',
  plateLine: (grams: number, minutes: number) => `${grams}g protein, ${minutes} min`,
  plateCook: (name: string) => `Cook ${name}`,
  // ---------- strength
  strengthTitle: 'Strength keeps muscle',
  strengthBody: 'Two strength sessions a week, with protein, help you keep muscle as your body changes.',
  strengthCount: (n: number, of: number) => `${n} of ${of} this week`,
  strengthDone: 'Strength done for the week. Strong work!',
  strengthLog: 'Log a strength workout',
  // ---------- the note and turning it off
  note: 'Net AI never gives dose, timing or medicine advice. Your prescriber decides that. If side effects are strong or will not let up, call them.',
  turnOff: 'Turn the companion off',
  turnedOn: 'Companion on. Your shield is on Home.',
  back: 'Back',
  // ---------- Home
  shotDayChip: 'Shot day',
  tapToOpen: 'See your shield, tummy check and small plates',
  // ---------- Coach
  coachPill: 'GLP-1',
  coachDose: "Dose and timing questions are for your prescriber, since they know your health. I can help with what's on your plate: protein first, small meals, water and fiber.",
  coachTummy: (tip: string) => `${tip} If it gets strong or will not let up, check in with your doctor.`,
  coachGlp1: 'On a GLP-1 medicine, small protein-first meals, water through the day, fiber and two strength sessions a week help most. Dose and timing questions are for your prescriber.',
  coachTummyAny: 'Small, protein-first meals, eaten slowly, with water through the day and some fiber, are kind to a GLP-1 tummy. If it gets strong or will not let up, check in with your doctor.',
} as const;
