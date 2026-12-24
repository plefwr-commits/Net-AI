// Dinner is handled: six plain family dinners that sit beside the built-in
// recipes. They only turn up when dinner is decided for a table, so Cook this
// and the coach keep picking from their own library. Numbers are for one plate
// and are estimates, worked out from the USDA's figures for each ingredient.

import { speaking } from './contentLanguage.ts';
import { FAMILY_DINNERS_ES } from './es/familyDinners.ts';
import type { Recipe } from './recipes.ts';

const TEXT: ReadonlySet<string> = new Set(['name', 'hook', 'ingredients', 'steps']);

const WRITTEN: readonly Recipe[] = [
  {
    key: 'turkey-meatball-spaghetti',
    kitchens: ['italian', 'american'],
    diet: 'any',
    contains: ['gluten', 'dairy'],
    meal: 'dinner',
    name: 'Spaghetti and turkey meatballs',
    hook: 'The one everybody says yes to.',
    minutes: 30,
    calories: 560,
    proteinG: 39,
    ingredients: ['2 oz whole-wheat spaghetti', '5 oz lean ground turkey', '1 tbsp breadcrumbs', '1/2 cup marinara sauce', '1 tbsp grated parmesan', '1 tsp olive oil'],
    steps: [
      'Mix the turkey, breadcrumbs and half the parmesan with a pinch of salt, and roll into small meatballs.',
      'Brown the meatballs in the oil, turning them, about 6 minutes.',
      'Boil the spaghetti.',
      'Pour the marinara over the meatballs and simmer 10 minutes, until cooked through.',
      'Toss with the spaghetti and finish with the rest of the parmesan.',
    ],
  },
  {
    key: 'chicken-quesadillas',
    kitchens: ['mexican', 'american'],
    diet: 'any',
    contains: ['gluten', 'dairy'],
    meal: 'dinner',
    name: 'Chicken and bean quesadillas',
    hook: 'Crisp outside, melty inside, on the table fast.',
    minutes: 15,
    calories: 570,
    proteinG: 45,
    ingredients: ['1 large whole-wheat tortilla', '3 oz cooked chicken breast, shredded', '1/3 cup shredded cheddar', '1/4 cup black beans', '2 tbsp salsa'],
    steps: [
      'Warm the chicken and beans together.',
      'Scatter the cheese over half of each tortilla, add the chicken and beans, and fold.',
      'Cook in a dry pan until golden and melted, about 3 minutes a side.',
      'Cut into wedges and serve with the salsa.',
    ],
  },
  {
    key: 'sheet-pan-fajitas',
    kitchens: ['mexican', 'american'],
    diet: 'any',
    contains: [],
    meal: 'dinner',
    name: 'Sheet-pan chicken fajitas',
    hook: 'One pan in the oven, everyone builds their own.',
    minutes: 30,
    calories: 535,
    proteinG: 38,
    ingredients: ['5 oz chicken breast, sliced', '1/2 bell pepper, sliced', '1/2 onion, sliced', '3 corn tortillas', '1/4 avocado, sliced', '2 tsp olive oil', '1 tsp chili powder', '1/2 lime'],
    steps: [
      'Heat the oven to 425°F (220°C).',
      'Toss the chicken, pepper and onion with the oil, chili powder and a pinch of salt on a sheet pan.',
      'Roast 18 to 20 minutes, until the chicken is cooked through.',
      'Warm the tortillas, then fill them and add the avocado and a squeeze of lime.',
    ],
  },
  {
    key: 'black-bean-sweet-potatoes',
    kitchens: ['latin', 'american'],
    diet: 'vegan',
    contains: [],
    meal: 'dinner',
    name: 'Black bean stuffed sweet potatoes',
    hook: 'The microwave does most of it.',
    minutes: 15,
    calories: 535,
    proteinG: 22,
    ingredients: ['1 large sweet potato', '3/4 cup black beans', '1/4 avocado, sliced', '3 tbsp salsa', '2 tbsp pumpkin seeds', '1/2 lime'],
    steps: [
      'Prick the sweet potatoes with a fork and microwave until soft, 6 to 10 minutes, turning them once.',
      'Warm the beans.',
      'Split the potatoes and pile in the beans.',
      'Top with the salsa, avocado, pumpkin seeds and a squeeze of lime.',
    ],
  },
  {
    key: 'breakfast-for-dinner',
    kitchens: ['american'],
    diet: 'vegetarian',
    contains: ['eggs', 'gluten'],
    meal: 'dinner',
    name: 'Breakfast for dinner',
    hook: 'Eggs, toast and fruit. Nobody complains.',
    minutes: 10,
    calories: 540,
    proteinG: 29,
    ingredients: ['3 eggs', '2 slices whole-grain bread', '1 cup fruit, cut up', '1 tsp olive oil'],
    steps: ['Whisk the eggs with a pinch of salt.', 'Scramble them in the oil over medium heat until fully set.', 'Toast the bread.', 'Serve the eggs with the toast and the fruit.'],
  },
  {
    key: 'chicken-noodle-soup',
    kitchens: ['american'],
    diet: 'any',
    contains: ['gluten', 'eggs'],
    meal: 'dinner',
    name: 'Chicken noodle soup',
    hook: 'One pot, and the whole house smells like home.',
    minutes: 25,
    calories: 460,
    proteinG: 45,
    ingredients: ['4 oz cooked chicken breast, shredded', '1.5 oz egg noodles', '1 carrot, sliced', '1 stalk celery, sliced', '1/4 onion, diced', '2 cups low-sodium chicken broth', '1 tsp olive oil'],
    steps: ['Soften the onion, carrot and celery in the oil, about 5 minutes.', 'Add the broth and bring to a boil.', 'Add the noodles and cook until tender, about 8 minutes.', 'Stir in the chicken until hot, season and serve.'],
  },
];

export const FAMILY_DINNERS: readonly Recipe[] = WRITTEN.map((r) => speaking(r, TEXT, FAMILY_DINNERS_ES));
