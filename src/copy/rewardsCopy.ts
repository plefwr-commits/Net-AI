// Rewards: today's gift, the food cards inside the gifts, and the page that
// keeps everything earned. The Spanish is in es/rewardsCopy.ts, and the warm
// voice says the lines with points and workouts its own way.
//
// Every card's fact is true, useful and free of promises. Where they come from:
// iron, vitamin C, vitamin D, folate, iodine, zinc and calcium amounts from the
// NIH Office of Dietary Supplements' fact sheets; potassium and fiber from USDA
// FoodData Central; water from food from the National Academies; corn tortillas
// and lime from J. Nutr. 2005 (PMID 16251614); tea between meals from Am. J.
// Clin. Nutr. 2017 (PMID 29046302); cooled pasta from Ohio State University.
// REWARDS.md has the list.

import type { CardKey } from '@core/foodCards.ts';

import { formatNumber } from './format.ts';

const cards: Record<CardKey, { name: string; fact: string }> = {
  lentils: { name: 'Lentils', fact: 'A squeeze of lemon helps your body take in the iron in lentils.' },
  banana: { name: 'Banana', fact: 'As a banana ripens, its starch turns into sugar. That is why the spotty ones taste sweetest.' },
  salmon: { name: 'Salmon', fact: 'One of the few foods with plenty of vitamin D, and it brings omega-3 fats too.' },
  popcorn: { name: 'Popcorn', fact: 'Popcorn is a whole grain. Every piece still has its fiber.' },
  yogurt: { name: 'Yogurt', fact: "A cup of plain yogurt brings about a third of a day's calcium." },
  redPepper: { name: 'Red peppers', fact: 'Half a cup has more vitamin C than a whole orange.' },
  peanuts: { name: 'Peanuts', fact: 'Not a nut at all. Peanuts are family with beans and lentils.' },
  egg: { name: 'Eggs', fact: 'Few foods have vitamin D on their own. Egg yolks are one of them.' },
  darkGreens: { name: 'Dark greens', fact: 'Spinach is one of the best places to find folate, which your body uses to make new cells.' },
  pasta: { name: 'Pasta', fact: 'Cook it, cool it, warm it again. Some of its starch turns into a kind your good gut bacteria feed on.' },
  pineapple: { name: 'Pineapple', fact: 'Fresh pineapple keeps gelatin from setting. An enzyme in it takes protein apart.' },
  chicken: { name: 'Chicken', fact: 'The dark meat has more iron and zinc than the white meat.' },
  tea: { name: 'Tea', fact: 'Tea with a meal makes the iron in plants harder to take in. Between meals is a good time for it.' },
  potato: { name: 'Potatoes', fact: 'A baked potato with its skin has more potassium than a banana.' },
  edamame: { name: 'Edamame', fact: "Young soybeans, with all nine of the amino acids your body can't make." },
  water: { name: 'Water', fact: 'About a fifth of the water you take in comes from food. Soup and fruit count.' },
  agedCheese: { name: 'Aged cheese', fact: 'Parmesan and aged cheddar have very little lactose. The aging uses it up.' },
  carrots: { name: 'Carrots', fact: 'A little oil helps your body take in what makes them orange.' },
  beef: { name: 'Beef', fact: 'The iron in meat is easier for your body to use than the iron in plants.' },
  beans: { name: 'Beans', fact: 'Protein and fiber in the same bite. Few foods have plenty of both.' },
  apple: { name: 'Apples', fact: 'Keep the peel on. A good part of the fiber is in it.' },
  darkChocolate: { name: 'Dark chocolate', fact: 'There is real iron in it, and the darker the bar, the more there is.' },
  cornTortillas: { name: 'Corn tortillas', fact: 'The corn is cooked with mineral lime, and that adds calcium to every tortilla.' },
  smoothie: { name: 'Smoothies', fact: 'Blending keeps the fiber in the fruit. Juicing leaves most of it behind.' },
  brownRice: { name: 'Brown rice', fact: 'It keeps its outer layer, and that is where most of the fiber is.' },
  tomatoes: { name: 'Tomatoes', fact: 'Cooked ones give you more lycopene, the color that makes them red.' },
  wholeGrainBread: { name: 'Whole grain bread', fact: 'Look at the first ingredient. If it starts with "whole", that is the one.' },
  seaweed: { name: 'Seaweed', fact: 'One of the richest foods in iodine, which your thyroid needs to do its job.' },
};

export const rewardsCopy = {
  title: 'Rewards',
  open: 'See your rewards',
  back: 'Back',

  gift: {
    title: "Today's gift",
    line: 'Do this and it opens.',
    /** The day's one thing. */
    things: {
      log_meal: 'Log a meal',
      two_meals: 'Log two meals',
      three_meals: 'Log three meals',
      log_early: 'Log something before 11am',
      protein_target: (need: number) => `Get to ${need}g of protein`,
      protein_half_by_2: (need: number) => `Get ${need}g of protein by 2pm`,
      protein_30_meal: (need: number) => `Have one meal with ${need}g of protein`,
      swap: 'Flip a craving',
      workout: 'Do a Power Up',
      idea: 'Cook one of the recipes and log it',
      plant: 'Eat one plant you have not had yet this week',
      water: 'Drink four glasses of water',
      dinner: "Choose tonight's dinner",
    },
    /** The same with numbers off. */
    quiet: {
      protein_target: 'Fill up on protein today',
      protein_half_by_2: 'Eat something with protein before 2pm',
      protein_30_meal: 'Have one meal with lots of protein',
    },
    /** The button that goes to where it's done. */
    go: {
      log_meal: 'Log a meal',
      two_meals: 'Log a meal',
      three_meals: 'Log a meal',
      log_early: 'Log it now',
      protein_target: 'Find protein ideas',
      protein_half_by_2: 'Find protein ideas',
      protein_30_meal: 'Find protein ideas',
      swap: 'Pick a craving',
      workout: 'Start a Power Up',
      idea: 'Find a recipe',
      plant: "See this week's plants",
      water: 'I had a glass',
      dinner: 'Decide dinner',
    },
    grams: (current: number, need: number) => `${current} of ${need}g`,
    count: (current: number, need: number) => `${Math.min(current, need)} of ${need}`,
    other: 'Something else',
    readyTitle: 'Your gift is ready',
    readyLine: "You did it. See what's inside.",
    more: (n: number) => (n === 1 ? 'And one more after it.' : `And ${n} more after it.`),
    openIt: 'Open it',
    openedTitle: (name: string) => `You found: ${name}`,
    tomorrow: 'Your next gift is tomorrow.',
    arrived: 'A gift is ready',
    /** Said by the week's dots, and by the badge on Today. */
    dayDot: 'Gift opened',
    boxLabel: 'A gift with a gold bow',
  },

  moment: {
    inside: "Inside today's gift",
    insideEarlier: 'Inside your gift',
    newCard: 'A new food card',
    again: 'A card you know, back again',
    of: (held: number, total: number) => `${held} of ${total} cards found`,
    complete: 'You found every card. What a set.',
    keep: 'Keep it',
    next: 'Open the next one',
    seeCards: 'See my cards',
  },

  cards: {
    title: 'Your food cards',
    count: (held: number, total: number) => `${held} of ${total}`,
    empty: 'Every gift has a food card inside, with one good thing to know.',
    hidden: 'Not found yet',
    hint: 'Tap a card to read it.',
    seeAll: (n: number) => `See all ${n}`,
    less: 'Show less',
    list: cards,
  },

  season: {
    /** Under the season's bar. */
    toTrophy: (points: number, trophy: string) => `${formatNumber(points)} points to the ${trophy}`,
    allWon: 'All three trophies. What a season.',
    start: 'Log a meal and the bar starts to fill.',
    points: (n: number) => `${formatNumber(n)} points`,
    trophyAt: (trophy: string, points: number, won: boolean) => `${trophy}, ${won ? 'won' : `at ${formatNumber(points)} points`}`,
    extra: 'Extra points this season',
    note: 'The same things that raise your level fill this bar. A new season starts every four weeks.',
    shelfTitle: 'Trophies you keep',
  },

  nextLook: (level: number, look: string) => `Level ${level} opens a new look: ${look}`,

  /** Progress's way in. */
  entry: (level: string, cards: number) => (cards === 0 ? level : `${level}, ${cards === 1 ? '1 food card' : `${cards} food cards`}`),
} as const;
