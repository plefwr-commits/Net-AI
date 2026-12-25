// Stage 45: numbers off, hunger and fullness, and the gentle safety net.
// Plain data and small functions, no imports. Every function takes plain
// numbers or strings (the copy guard calls them that way).

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const calmCopy = {
  // ---------- the setting
  numbersOffTitle: 'Numbers off',
  numbersOffBody: 'Log with no calories or grams. Home shows your meals, plants, fullness and how you feel.',
  numbersOffOn: 'Numbers are off',
  numbersOffNote: 'Recipes still say how much protein a dish has, so you can pick a filling one.',
  turnOff: 'Turn numbers off',
  turnOn: 'Show numbers again',
  turnedOff: 'Numbers are off. Eat, notice, enjoy.',
  turnedOn: 'Numbers are back.',
  supportLink: 'Food feeling hard? Find support',
  // ---------- Home with numbers off
  mealsWord: (n: number) => plural(n, 'meal', 'meals'),
  plantsToday: (n: number) => `${n} ${plural(n, 'plant', 'plants')} today`,
  legendMeals: 'Meals',
  legendPlants: 'Plants',
  calmLabel: (meals: number, plants: number) => `${meals} ${plural(meals, 'meal', 'meals')} and ${plants} ${plural(plants, 'plant', 'plants')} today`,
  calmLine: (meals: number) =>
    meals <= 0
      ? 'Fuel up whenever you are ready.'
      : meals === 1
        ? 'Off to a good start.'
        : meals === 2
          ? 'Two meals in. Nice and steady.'
          : 'Steady fuel today. Your body thanks you.',
  numbersOffChip: 'Numbers off',
  logQuiet: 'Numbers are off. Log it and notice how it feels.',
  sayQuiet: (n: number) => `${n} ${plural(n, 'food', 'foods')} heard. Numbers are off, so just check they look right.`,
  // ---------- hunger and fullness
  fullnessTitle: 'Hunger and fullness',
  fullnessAsk: (name: string) => `How was ${name}?`,
  before: 'Before',
  after: 'After',
  beforeLevels: ['Starving', 'Hungry', 'A bit hungry', 'Not hungry', 'Not at all hungry'],
  afterLevels: ['Still hungry', 'Light', 'Satisfied', 'Full', 'Stuffed'],
  levelLabel: (side: string, word: string, n: number) => `${side}: ${word}, ${n} of 5`,
  fullnessSaved: 'Noted. Listening to your body is a skill.',
  fullnessHint: 'No right answer. Just notice.',
  fullnessChip: (word: string) => `Felt: ${word}`,
  fullnessWeek: (comfy: number, rated: number) => `${comfy} of ${rated} rated ${plural(rated, 'meal', 'meals')} this week ended comfortable`,
  // ---------- the safety net
  careTitle: 'Go easy on yourself',
  careBody: (days: number) => `${days} of the last 4 days ran light on food. Your body works best with regular meals, and you deserve that.`,
  careQuiet: 'Calories are tucked away for now.',
  careNumbersOff: 'Turn numbers off',
  careSupport: 'Find support',
  careOkay: "I'm okay",
  careOkayNote: 'Got it. We are here if you need us.',
  // ---------- the support screen
  supportTitle: 'You deserve support',
  supportIntro: 'Food and eating can feel hard sometimes. You do not have to work it out alone.',
  supportDoctorTitle: 'Talk to your doctor or a registered dietitian',
  supportDoctorBody: 'They can help you find a way of eating that feels good and keeps you well.',
  supportTextTitle: 'Text a trained counselor',
  supportTextBody: 'In the US, text HOME to 741741 to reach Crisis Text Line. It is free and open any time.',
  supportTextAction: 'Text HOME to 741741',
  /** Where that text goes and the word already typed in it. Spanish has its own: HOME reaches someone who writes in English. */
  supportTextNumber: '741741',
  supportTextWord: 'HOME',
  supportCallTitle: 'Call or text 988',
  supportCallBody: 'In the US, if you feel in crisis or unsafe, the 988 Suicide and Crisis Lifeline is free and open day and night.',
  supportCallAction: 'Call 988',
  supportAbroadTitle: 'Outside the US',
  supportAbroadBody: 'findahelpline.com lists free helplines in many countries.',
  supportAbroadAction: 'Open findahelpline.com',
  supportNumbersTitle: 'Take the numbers away',
  supportNumbersBody: 'Numbers off hides calories and grams everywhere you log, and Coach stops talking numbers.',
  supportNote: 'Net AI is not a medical service. If you are in danger right now, call your local emergency number.',
  back: 'Back',
  // ---------- Coach with numbers off
  coachRead: (meals: number) =>
    meals <= 0
      ? 'Numbers are off, so today is about how you feel. Start with something filling when you are hungry.'
      : `${meals} ${plural(meals, 'meal', 'meals')} in so far. Numbers are off, so just notice how full and steady you feel.`,
  coachProtein: (dish: string) => `Numbers are off, so no counting. ${dish} is a filling pick right now, with protein to keep you steady.`,
  coachProteinAny: 'Numbers are off, so no counting. Something filling like eggs, beans, yogurt or chicken keeps you steady.',
  // ---------- Progress with numbers off
  progressNote: 'Numbers are off, so the protein chart is tucked away. Your streak, badges and moves are all here.',
} as const;
