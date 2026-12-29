// Her stage: workouts for a pregnancy, the first year with a baby, and
// perimenopause and after. Plain data and small functions, no imports. Every
// function takes plain numbers or strings (the copy guard calls them that way).
//
// Nothing here talks about losing weight, "bouncing back" or how she should look.
// The stop signs follow ACOG (pregnancy) and the 2025 Canadian guideline (after a birth).

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const moveCopy = {
  title: 'Moves for you',
  /** After "22 weeks pregnant." or "Your baby is 5 weeks old.", or on its own. */
  lines: {
    first: 'Keep the strength you have, and rest when you need to.',
    second: 'Strong legs, an open chest and a steady middle.',
    third: 'Steady legs, an easier back and room to breathe.',
    unsure: 'Gentle moves that suit a pregnancy and the first weeks with a baby.',
    early: 'A few quiet minutes at a time, while your body heals.',
    mending: 'Building back slowly, from the inside out.',
    stronger: 'Strength for lifting, carrying and everything your days ask.',
    changing: 'Strength, balance and firm steps, for muscles and bones as your hormones shift.',
    after: 'Strong muscles, strong bones and steady feet.',
  },

  // ---------- the ways in
  rowTitle: 'Your moves for today',
  rowLine: (minutes: number, name: string) => `${minutes} min. ${name}.`,
  rowDone: 'You moved today. Nice work.',
  rowCall: 'Rest today, and see why.',
  rowRest: 'A day to rest. Something soft, if you like.',
  openLine: 'Workouts made for where you are right now.',

  // ---------- one question first
  askTitle: 'One question first',
  askLine: 'Has your doctor or midwife said exercise is fine for you?',
  askYes: 'Yes',
  askNotYet: 'Not yet',
  notYetTitle: 'Gentle moves for now',
  notYetLine: 'Loosening up, breathing and easy walks, until your doctor or midwife says yes. A good question for your next visit: "Which exercise is fine for me, and what should I stay away from?"',
  nowYes: 'I have a yes now',
  changeAnswer: 'My doctor said to wait',

  // ---------- not today
  callTitle: 'Rest today',
  callWhy: 'You noted a headache or swelling today, so there is no workout. Your moves will be here tomorrow, if you feel better.',
  callBreathe: 'Take a slow breath',

  // ---------- a day to rest
  restTitle: 'A day to rest',
  restLine: 'Rest is when your body builds. If you feel like moving, this one is soft.',

  // ---------- today's workout
  aimAsk: 'What sounds good?',
  paces: { easy: 'An easy pace.', moderate: 'A steady pace.', hard: 'A strong pace.' },
  aims: { strong: 'Get stronger', core: 'Core and breath', steady: 'Easy cardio', ease: 'Loosen up', balance: 'Balance and bones' },
  warm: 'Warm up',
  main: (rounds: number) => (rounds === 1 ? 'The main part' : `The main part, ${rounds} times`),
  cool: 'Cool down',
  another: 'Show me another one',
  tapHow: 'Tap a move to see how it is done.',
  talk: 'A good pace is one where you can still talk.',

  why: {
    first: 'No jumping, and nothing on your belly.',
    second: 'Nothing flat on your back, no crunches and no jumping.',
    third: 'Nothing flat on your back, no crunches and no jumping.',
    unsure: 'Extra gentle, until you tell us where you are.',
    early: 'No lifting, no jumping and no crunches while you heal.',
    mending: 'No jumping and no crunches yet.',
    stronger: 'No jumping and no crunches yet, for your pelvic floor.',
    changing: 'Strength work twice a week helps you keep muscle and bone.',
    after: 'Strength and firm steps help keep your bones strong.',
  },
  whyToday: {
    tired: 'Softer, because today is a low one.',
    queasy: 'No bending over, because you feel queasy.',
    heartburn: 'Nothing lying down, because of the heartburn.',
    sore: 'Extra soft, because you are sore.',
    hot: 'Nothing too hard, because of your hot flashes. Stay near a fan or an open window.',
    achy: 'No deep bends, because your joints ache.',
  },
  whyEasy: {
    knees: 'No kneeling and no deep bends, for your knees.',
    back: 'No bending over and no twisting, for your back.',
    hips: 'No one-leg moves, for your hips.',
    wrists: 'No weight on your wrists.',
    leaks: 'No jumping and no crunches, so less pushes down.',
    bones: 'No rounding and no twisting, for your bones.',
    csection: 'Nothing that pulls on your scar.',
  },
  whereLink: 'Tell us where you are',

  // ---------- making it hers
  fitTitle: 'Make it fit you',
  fitLine: 'Sore spots, and what you have at home.',
  easyAsk: 'Go easy on',
  easy: { knees: 'My knees', back: 'My back', hips: 'My hips or pelvis', wrists: 'My wrists', leaks: 'Leaks when I move', bones: 'Thin bones', csection: 'My C-section' },
  gearAsk: 'I have',
  gear: { band: 'A band', weights: 'Dumbbells or full bottles' },

  // ---------- the AI's turn
  aiTitle: 'Want something new?',
  aiLine: 'Say what you feel like. Your phone checks every move before you see it.',
  aiPlaceholder: 'All standing up, please...',
  aiMake: 'Make me three new ones',
  aiMaking: 'Making and checking them',
  aiChecked: 'Checked on your phone: every move suits you.',
  aiSwapped: (n: number) => `Checked on your phone: we changed ${n} ${plural(n, 'move', 'moves')} to suit you better.`,
  aiPrivate: 'The AI hears which moves to leave out, what you have at home and your own words. Your dates and how you feel stay on this phone.',
  aiPlan: 'It also knows that your plan says pregnant or breastfeeding.',
  aiLimit: 'Those are all the AI workouts for now. Your moves above are always here.',
  aiLimitGuest: 'Sign up free for more AI workouts. Your moves above are always here.',
  aiFallback: 'That did not work right now. Your moves above are ready when you are.',

  // ---------- when to stop
  stopTitle: 'When to stop',
  stopLine: 'Stop if anything hurts or feels wrong.',
  stopAsk: {
    expecting: 'Stop, and call your doctor or midwife right away, for any of these:',
    born: 'Stop, and call your doctor or midwife right away, for any of these:',
    change: 'Stop, and get help right away, for any of these:',
  },
  stops: {
    expecting: [
      'Bleeding, or fluid leaking',
      'Belly pain, or tightenings that hurt and keep coming',
      'Chest pain, or out of breath before you even start',
      'Dizziness, a headache, or weak muscles that throw you off balance',
      'Pain or swelling in one calf',
    ],
    born: [
      'Bleeding that gets heavier',
      'Pain in your belly, your pelvis or a scar',
      'Chest pain, trouble breathing, or feeling faint',
      'Pain or swelling in one leg',
      'A fever, or a headache that will not go away',
    ],
    change: [
      'Chest pain or pressure, or pain in your arm, jaw or upper back',
      'Trouble breathing, feeling faint, or a heartbeat that will not settle',
      'Sudden sharp pain in your back or a joint',
    ],
  },
  stopMore: {
    expecting: 'Drink water, and stay out of the heat.',
    born: 'Leaking, or a heavy feeling in your pelvis? Leave that move out and tell your doctor. A pelvic floor therapist can help.',
    change: 'New to exercise, or living with a heart condition or thin bones? Ask your doctor first what suits you.',
  },
  emergency: 'If it feels like an emergency, call 911.',
  notAdvice: 'General guidance, not medical advice. Your doctor or midwife knows you best.',
};
