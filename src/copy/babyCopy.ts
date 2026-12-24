// Better help 3: pregnancy and a new baby, stage by stage. Plain data and small
// functions, no imports. Every function takes plain numbers or strings (the copy
// guard calls them that way).
//
// Nothing here talks about her weight, compares the baby to anything, or guesses
// that a birth went well. The amounts follow the NIH (iron, folic acid),
// MedlinePlus and the NIDDK (extra food), and the CDC's Hear Her page (when to call).

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const babyCopy = {
  // ---------- where she is
  askTitle: 'Where are you right now?',
  askLine: 'Each stage asks for something different. Tell us yours, and this page follows it.',
  /** On Today, where a row has two short lines. */
  askRow: 'Tell us, and the help follows each stage.',
  pregnant: 'I am pregnant',
  pregnantLine: 'Help for each stage, and food that is safe.',
  born: 'My baby is here',
  bornLine: 'Easy food and care for you in the first year.',
  dueAsk: 'When is your baby due?',
  bornAsk: 'When was your baby born?',
  month: 'month',
  day: 'day',
  noDate: 'I do not have a date yet',
  tooFar: 'That is not within 40 weeks. Check the month.',
  feedingAsk: 'Are you breastfeeding or pumping?',
  feedingYes: 'Yes',
  feedingNo: 'No',
  save: 'Save',
  cancel: 'Not now',
  dateStays: 'The date stays on this phone.',
  planOn: 'Saving also sets your plan to pregnant or breastfeeding, so your day makes room for more food.',
  planOnMaintain: 'Saving also sets your plan to Maintain and to pregnant or breastfeeding, so your day makes room for more food.',
  planOff: 'Saving also changes your plan, so it no longer says pregnant or breastfeeding.',

  weeks: (n: number) => (n < 1 ? 'The very first days' : `${n} ${plural(n, 'week', 'weeks')} pregnant`),
  noDateTitle: 'You are pregnant',
  noDateLine: 'Add your due date when you have it, and this page follows each stage.',
  due: (date: string) => `Due around ${date}`,
  stages: { first: 'First trimester', second: 'Second trimester', third: 'Third trimester', newborn: 'The first 12 weeks', later: 'The first year' },
  dueNowTitle: 'Any day now',
  dueNowLine: 'A due date is a guess, and many babies take their time.',
  dueNowRow: 'Many babies take their time.',
  longPastTitle: 'How are you doing?',
  longPastLine: 'Your due date was a few weeks ago. Tell us when you are ready, and this page changes with you.',
  babyNew: 'Your baby is brand new',
  babyWeeks: (n: number) => `Your baby is ${n} ${plural(n, 'week', 'weeks')} old`,
  babyMonths: (n: number) => `Your baby is ${n} ${plural(n, 'month', 'months')} old`,
  babyYear: 'Your baby is over a year old',
  change: 'Change this',

  // ---------- a pregnancy that ended
  endedLink: 'My pregnancy ended',
  endedAskTitle: 'We will put this page away',
  endedAskLine: 'The weeks stop, your date is erased, and the app will not bring it up again. Your plan will no longer say you are pregnant.',
  endedYes: 'Put it away',
  endedBack: 'Go back',
  endedTitle: 'We are thinking of you',
  endedLine: 'However this happened and however you feel, you do not have to carry it alone. Eat what you can, rest, and let someone help.',
  endedDoctor: 'Call your doctor or midwife right away for heavy bleeding, a fever, or pain that gets worse.',
  endedSupport: 'Find someone to talk to',
  endedAgain: 'Set this page up again',

  // ---------- her plan
  planWrong: 'Your plan does not match this yet, so your numbers have not changed.',
  planFix: 'Update my plan',
  planFailed: 'That did not save. Check your connection and try again.',
  extraTitle: 'Your day has more room',
  extra: (kcal: number) => `About ${kcal} more calories a day at this stage. It is an estimate for most women, and your doctor may give you a different number.`,
  extraQuiet: 'Your body needs more food at this stage, so your day makes room for it.',
  extraFirst: 'Most women need no extra food in the first trimester. Eating what stays down is enough.',

  // ---------- today
  todayLine: (stage: string) => `${stage}. See what helps now.`,
  signs: { queasy: 'Queasy', heartburn: 'Heartburn', backedUp: 'Backed up', headache: 'Headache', swelling: 'Swelling', sore: 'Sore', hungry: 'Very hungry', oneHand: 'Only one hand free' },
  callTitle: 'This one is worth a call',
  callLine: 'If a headache is strong or will not go away, your sight changes, or your face or hands swell up fast, call your doctor or midwife right away. For mild swollen feet, mention it at your next visit.',

  /** Coach, when it's more than a queasy day. */
  callSick: 'If you throw up several times a day, or cannot keep water down, call your doctor or midwife today. There are safe ways to help. Until then, take tiny sips and plain food.',

  // ---------- the page, stage by stage
  tipsTitle: 'What helps now',
  tips: {
    first: [
      { title: 'Eat before you get up', body: 'Keep crackers or dry toast by the bed. A few bites before you stand up help with queasy mornings.' },
      { title: 'Small, plain and often', body: 'Toast, rice, bananas and ginger tea are easy on a queasy stomach. Cold food smells less than hot food.' },
      { title: 'Sip between meals', body: 'Small sips through the day stay down better than a big glass with your food.' },
      { title: 'Folic acid every day', body: 'A prenatal vitamin with at least 400 micrograms helps protect your baby. Ask your doctor which one suits you.' },
    ],
    second: [
      { title: 'Iron matters more now', body: 'Pregnancy needs 27\u00a0mg a day. Beef, beans, lentils and spinach bring a lot, and a prenatal vitamin covers much of it for many women.' },
      { title: 'Water and fiber', body: 'Feeling backed up is common. Water, oats, beans, fruit and a walk help things along.' },
      { title: 'Fish two or three times a week', body: 'Salmon, shrimp, cod and light tuna are low in mercury and good for your baby.' },
      { title: 'Move if it feels good', body: 'Walking and swimming are fine for most pregnancies. Ask your doctor what suits yours.' },
    ],
    third: [
      { title: 'Small meals fit better', body: 'There is not much room in there now. Five or six small meals are easier than three big ones.' },
      { title: 'Stay up after you eat', body: 'Lying down right after a meal brings on heartburn. So can fried, spicy and sour food.' },
      { title: 'Iron and calcium', body: 'You need 27\u00a0mg of iron and about 1,000\u00a0mg of calcium a day. Yogurt, beans, tofu and greens bring some of each.' },
      { title: 'Cook once, freeze half', body: 'Make double of a dinner you like. In the first weeks with your baby, you will be glad you did.' },
    ],
    newborn: [
      { title: 'One hand is enough', body: 'Wraps, sandwiches, yogurt and shakes work while you hold a baby. Keep something to eat where you sit.' },
      { title: 'Eat enough to heal', body: 'Your body did something huge. Meals and snacks all day, with protein and iron, help you get your strength back.' },
      { title: 'Let easy be enough', body: 'Sleep comes in pieces for a while. Easy food, short walks and saying yes to help all count.' },
      { title: 'When someone asks how to help', body: 'Ask for dinner. A meal in the fridge is worth more than flowers.' },
    ],
    later: [
      { title: 'Feed yourself first sometimes', body: 'It is easy to feed everyone else and forget lunch. Put your own plate on the table too.' },
      { title: 'Still tired?', body: 'Short nights explain a lot of it. If it goes on for weeks, ask your doctor to check your iron and your thyroid.' },
      { title: 'Eating together', body: 'From about 6 months, babies can try many of the foods you eat. No honey before 12 months, for them.' },
    ],
  },
  feedingTip: { title: 'Drink when the baby drinks', body: 'Breastfeeding makes you thirsty. Keep a glass of water in the spot where you feed. You need more food too, and less iron than while pregnant: 9\u00a0mg a day.' },
  doctorPregnant: [
    'Bleeding, leaking fluid, strong belly pain, chest pain, trouble breathing, or a fever of 100.4°F (38°C) or more. Call right away. If it feels like an emergency, call 911.',
    'A headache that will not go away, changes in your sight, or fast swelling of your face or hands. Call right away.',
    'You throw up several times a day, or you cannot keep water down.',
    'Thoughts of hurting yourself. Call or text 988 right away, day or night.',
  ],
  doctorMoves: 'Your baby moves less than usual. Call right away, also at night.',
};
