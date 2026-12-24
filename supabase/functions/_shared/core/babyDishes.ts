// Better help 3: dishes for a queasy day, for a day with heartburn, and for one
// free hand, picked by hand from the recipes. The number is how well each fits
// (3 best). Queasy: plain, cool or mild, with little smell. One hand: rolled,
// stacked, or a cup and a spoon, with nothing to cut at the table.

export const QUEASY_DISHES: Readonly<Record<string, number>> = {
  'protein-overnight-oats': 3,
  'banana-protein-shake': 3,
  'yogurt-power-bowl': 2,
  'chia-protein-pudding': 2,
  'cottage-cheese-pancakes': 2,
  'cottage-cheese-pineapple': 2,
  'berry-pea-smoothie': 2,
  'chickpea-salad-sandwich': 2,
  'peanut-tofu-noodles': 2,
  'sea-salt-edamame': 1,
  'greek-chicken-pita': 1,
};

export const EASY_ON_BURN: Readonly<Record<string, number>> = {
  'protein-overnight-oats': 3,
  'yogurt-power-bowl': 3,
  'chia-protein-pudding': 3,
  'banana-protein-shake': 3,
  'tofu-scramble': 2,
  'cottage-cheese-pancakes': 2,
  'shrimp-quinoa-bowl': 3,
  'egg-fried-rice-edamame': 2,
  'teriyaki-salmon-bowl': 3,
};

export const ONE_HAND_DISHES: Readonly<Record<string, number>> = {
  'breakfast-burrito': 3,
  'arepa-breakfast-stack': 3,
  'turkey-hummus-wrap': 3,
  'greek-chicken-pita': 3,
  'tandoori-chicken-wrap': 3,
  'chickpea-salad-sandwich': 3,
  'banana-protein-shake': 3,
  'berry-pea-smoothie': 3,
  'turkey-roll-ups': 3,
  'protein-overnight-oats': 2,
  'yogurt-power-bowl': 2,
  'chia-protein-pudding': 2,
  'smoked-salmon-bagel': 2,
  'beef-tacos': 2,
  'tuna-cucumber-bites': 2,
  'spicy-tuna-rice-cakes': 2,
  'cottage-cheese-pineapple': 2,
};
