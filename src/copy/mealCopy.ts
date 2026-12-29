// Her stage: a day of plates for a pregnancy, the first year with a baby, and
// perimenopause and after. Every function takes plain numbers or strings (the
// copy guard calls them that way).
//
// The amounts behind the bars are the National Institutes of Health's for her
// age and stage, and what each dish brings comes from the USDA. Nothing here is
// about eating less, and nothing replaces a prenatal vitamin or her own doctor.

import { formatNumber } from './format.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const mealCopy = {
  title: 'Meals for you',
  /** After "22 weeks pregnant." or "Your baby is 5 weeks old.", or on its own. */
  lines: {
    first: 'On a hard day, whatever stays down is a good meal.',
    second: 'Four plates a day, made for this stretch.',
    third: 'Easy plates for the last stretch.',
    unsure: 'Plates that suit a pregnancy and breastfeeding.',
    early: 'Quick plates, many of them for one hand, while you heal.',
    mending: 'Real food in little time, to build you back up.',
    stronger: 'Real food in little time, for days that ask a lot.',
    changing: 'Protein through the day, for a body that is shifting.',
    after: 'Strong bones and steady days, plate by plate.',
  },

  // ---------- the ways in
  rowTitle: 'Your meals for today',
  rowLine: (first: string, second: string) => `Four plates with plenty of ${first} and ${second}.`,
  rowDone: 'A good day of plates. Tomorrow is ready too.',

  // ---------- the day
  when: { today: 'Today', tomorrow: 'Tomorrow' },
  had: 'Had',
  swap: 'Another',
  another: (meal: string) => `Another idea for ${meal}`,
  mealNames: { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner', snack: 'a snack' },
  only: 'That is the only one of ours that fits right now.',
  /** Why a plate is there. */
  why: {
    iron: 'Rich in iron.',
    calcium: 'Plenty of calcium.',
    folate: 'Full of folate.',
    choline: 'High in choline.',
    fiber: 'Lots of fiber.',
    protein: 'Strong on protein.',
    fish: 'A fish day, for the omega-3.',
    planned: 'From your week.',
    strong: 'Strong on protein, for after your moves.',
    rest: 'Quick to make, for a day of rest.',
  },
  few: 'Not much of ours fits everything you leave out. Net AI can make something new for you, just below.',
  none: 'Nothing of ours fits everything you leave out right now. Take one off, or have Net AI make something new, just below.',
  start: 'A start, not a limit. Eat more whenever you are hungry.',

  /** The gold button: the plate that's next. */
  make: { breakfast: 'Make breakfast', lunch: 'Make lunch', dinner: 'Make dinner', snack: 'Make the snack' },
  seeTomorrow: 'See tomorrow',
  shop: 'Put it all on my shopping list',
  shopped: (n: number) => (n === 0 ? 'It is all on your list already.' : `Added ${n} ${plural(n, 'thing', 'things')} to your list. These plates are saved.`),

  // ---------- what it brings
  barsTitle: 'What these plates bring you',
  nutrients: { iron: 'Iron', calcium: 'Calcium', folate: 'Folate', choline: 'Choline', fiber: 'Fiber', protein: 'Protein' },
  inLine: { iron: 'iron', calcium: 'calcium', folate: 'folate', choline: 'choline', fiber: 'fiber', protein: 'protein' },
  /** Where a nutrient's whole day is covered. */
  allOf: (amount: string) => `All ${amount}.`,
  amount: { all: 'All of your day', most: 'Most of your day', half: 'About half your day', some: 'A start on your day' },
  of: (amount: string, all: string) => `${amount} of ${all}.`,
  units: { mg: (n: number) => `${formatNumber(n)} mg`, mcg: (n: number) => `${formatNumber(n)} mcg`, g: (n: number) => `${formatNumber(n)} g` },
  because: {
    expecting: {
      iron: 'Your body is making a lot of extra blood.',
      calcium: "For your baby's bones, and for yours.",
      folate: "For your baby's brain and spine, most of all in the first weeks.",
      choline: "For your baby's brain. Many prenatal vitamins have little of it.",
      fiber: 'Keeps things moving when everything slows down.',
      protein: 'For you and your baby.',
    },
    born: {
      iron: 'Building back after the birth.',
      calcium: 'Takes care of your bones while you breastfeed.',
      folate: 'For all the new cells you are making.',
      choline: 'You pass it on to your baby in your milk.',
      fiber: 'Keeps things moving, gently.',
      protein: 'For healing, and for arms that carry all day.',
    },
    change: {
      iron: 'For steady energy.',
      calcium: 'Your bones need more care now.',
      folate: 'For all the new cells you make.',
      choline: 'For your brain and your nerves.',
      fiber: 'Good for your heart and your tummy.',
      protein: 'Some at every meal helps you keep muscle.',
    },
  },
  vitamin: {
    expecting: 'A prenatal vitamin comes on top. If you take one, keep taking it, whatever you eat.',
    born: 'If your doctor gave you a vitamin, that comes on top.',
    change: 'Your doctor can tell you whether you need a vitamin on top.',
  },
  own: 'What your own dish brings comes on top of this.',

  // ---------- not right now
  outTitle: 'Leave out for now',
  outAsk: 'Tap what you want nothing to do with. The whole app leaves it out until you tap it again.',
  outLine: { expecting: 'Strong smells, meat, whatever you cannot face.', other: 'Eggs, fish, whatever you would rather not have now.' },
  outOn: (n: number) => `${n} ${plural(n, 'thing', 'things')} out for now.`,
  out: {
    smells: 'Strong smells',
    hotFood: 'Hot food',
    meat: 'Red meat and turkey',
    chicken: 'Chicken',
    eggs: 'Eggs',
    fish: 'Fish',
    dairy: 'Dairy',
    spicy: 'Spicy food',
    longCook: 'Standing at the stove',
  },

  // ---------- the AI's turn
  aiTitle: 'Want something new?',
  aiLine: 'Pick a meal and what you feel like. Your phone checks every dish before you see it.',
  aiMeal: 'For',
  aiBase: 'Made with',
  aiBaseHint: 'Pick up to three, or none and we choose what suits you.',
  bases: {
    chicken: 'Chicken',
    beef: 'Beef',
    turkey: 'Turkey',
    pork: 'Pork',
    salmon: 'Salmon',
    tuna: 'Tuna',
    shrimp: 'Shrimp',
    fish: 'White fish',
    eggs: 'Eggs',
    greek_yogurt: 'Greek yogurt',
    cottage_cheese: 'Cottage cheese',
    tofu: 'Tofu',
    beans: 'Beans and lentils',
    protein_shake: 'Protein shake',
  },
  aiMake: 'Make me something new',
  aiMaking: 'Making and checking them',
  aiChecked: {
    expecting: 'Checked on your phone against how you eat, and for foods to skip while pregnant.',
    other: 'Checked on your phone against how you eat.',
  },
  brings: {
    one: (a: string) => `Brings ${a}.`,
    two: (a: string, b: string) => `Brings ${a} and ${b}.`,
    three: (a: string, b: string, c: string) => `Brings ${a}, ${b} and ${c}.`,
  },
  omega: 'omega-3',
  aiPrivate: 'The AI hears the meal, the kind of food and how you eat. Your dates, how you feel and what you leave out for now stay on this phone.',
  aiLimit: 'Those are all the AI dishes for now. Your plates above are always here.',
  aiLimitGuest: 'Sign up free for more AI dishes. Your plates above are always here.',
  aiNone: 'None of those fit what you leave out. Pick other foods and try again.',
  aiFallback: 'That did not work right now. Your plates above are ready when you are.',

  notAdvice: 'Estimates from USDA food data and NIH amounts for your age and stage. General guidance, not medical advice. Your doctor, midwife or dietitian knows you best.',
};
