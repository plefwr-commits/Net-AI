// Stage 10: Cook this. A built-in library of quick, high-protein recipes, so
// Home always has something to cook (no AI call, works offline). Numbers are
// per serving and are estimates, so a cooked recipe logs as one. The Meal ideas
// deck (Claude) stays on the Ideas tab for more.

import { mentionsFood } from './coachMemory.ts';
import { english, inSpanish, speaking } from './contentLanguage.ts';
import { FAMILY_DINNERS_ES } from './es/familyDinners.ts';
import { RECIPES_ES } from './es/recipes.ts';
import { STAGE_DISHES_ES } from './es/stageDishes.ts';
import { mentionsProtein, type ProteinKey } from './taste.ts';
import type { MealKind } from './aiSchemas.ts';
import { dayNumber } from './days.ts';
import { fromLovedKitchen, type Kitchen } from './kitchens.ts';
import { isSpicyDish } from './perimenopause.ts';
import { type Avoid, type Diet, type Focus, type Practice, suitsDiet, suitsPractices } from './personal.ts';
import { STAGE_DISHES } from './stageDishes.ts';
import type { LocalDate } from './types.ts';

export interface Recipe {
  key: string;
  /** Stage 53: the kitchens of the world it comes from (loved ones come first). */
  kitchens?: readonly Kitchen[];
  /** The strictest diet it suits (Stage 11), and the common allergens in it. */
  diet: Diet;
  contains: readonly Avoid[];
  meal: MealKind;
  name: string;
  /** One line that sells it. */
  hook: string;
  minutes: number;
  calories: number;
  proteinG: number;
  ingredients: readonly string[];
  steps: readonly string[];
}

/** Stage 53: what shows in the app's language (the rest stays as written). */
const RECIPE_TEXT: ReadonlySet<string> = new Set(['name', 'hook', 'ingredients', 'steps']);

const WRITTEN: readonly Recipe[] = [
  // ---- Breakfast
  {
    key: 'yogurt-power-bowl',
    diet: 'vegetarian',
    contains: ['dairy', 'gluten'],
    meal: 'breakfast',
    name: 'Greek yogurt power bowl',
    hook: 'Creamy, crunchy, done before the kettle boils.',
    minutes: 5,
    calories: 360,
    proteinG: 28,
    ingredients: ['1 cup (225 g) nonfat Greek yogurt', '1/2 cup berries', '2 tbsp granola', '1 tbsp chia seeds', '1 tsp honey'],
    steps: ['Spoon the yogurt into a bowl.', 'Top with the berries, granola and chia.', 'Drizzle with honey and dig in.'],
  },
  {
    key: 'spinach-feta-scramble',
    kitchens: ['mediterranean'],
    diet: 'vegetarian',
    contains: ['eggs', 'dairy', 'gluten'],
    meal: 'breakfast',
    name: 'Spinach and feta scramble',
    hook: 'Fluffy eggs, salty feta, a slice of toast on the side.',
    minutes: 10,
    calories: 420,
    proteinG: 32,
    ingredients: ['3 eggs', '1/4 cup egg whites', '1 handful spinach', '2 tbsp crumbled feta', '1 slice whole-grain toast', '1 tsp olive oil'],
    steps: [
      'Whisk the eggs and egg whites with a pinch of salt.',
      'Wilt the spinach in the oil over medium heat.',
      'Pour in the eggs and stir gently until just set.',
      'Fold in the feta and serve with the toast.',
    ],
  },
  {
    key: 'protein-overnight-oats',
    diet: 'vegetarian',
    contains: ['dairy', 'gluten'],
    meal: 'breakfast',
    name: 'Protein overnight oats',
    hook: 'Make it tonight, grab it tomorrow.',
    minutes: 5,
    calories: 480,
    proteinG: 38,
    ingredients: ['1/2 cup rolled oats', '1 scoop (30 g) whey protein', '3/4 cup milk', '1/4 cup Greek yogurt', '1/2 banana, sliced'],
    steps: ['Stir the oats, protein, milk and yogurt in a jar.', 'Cover and chill overnight.', 'Top with the banana in the morning.'],
  },
  {
    key: 'cottage-cheese-pancakes',
    kitchens: ['american'],
    diet: 'vegetarian',
    contains: ['dairy', 'eggs', 'gluten'],
    meal: 'breakfast',
    name: 'Cottage cheese pancakes',
    hook: 'Golden, tender, and secretly packed with protein.',
    minutes: 15,
    calories: 400,
    proteinG: 30,
    ingredients: ['1/2 cup cottage cheese', '2 eggs', '1/3 cup rolled oats', '1/2 tsp baking powder', '1/2 cup berries'],
    steps: [
      'Blend the cottage cheese, eggs, oats and baking powder until smooth.',
      'Pour small pancakes into a hot, lightly oiled pan.',
      'Flip when bubbles form, about 2 minutes a side.',
      'Stack them up and top with the berries.',
    ],
  },
  {
    key: 'breakfast-burrito',
    kitchens: ['mexican', 'american'],
    diet: 'any',
    contains: ['eggs', 'dairy', 'gluten'],
    meal: 'breakfast',
    name: 'Turkey sausage breakfast burrito',
    hook: 'Handheld, hearty, and ready in 15.',
    minutes: 15,
    calories: 520,
    proteinG: 36,
    ingredients: ['1 large whole-wheat tortilla', '2 eggs', '2 turkey sausage links, sliced', '2 tbsp shredded cheddar', '2 tbsp salsa'],
    steps: ['Brown the sausage in a pan.', 'Add the eggs and scramble until set.', 'Pile onto the warm tortilla with the cheese and salsa.', 'Roll it up tight.'],
  },
  {
    key: 'smoked-salmon-bagel',
    kitchens: ['american'],
    diet: 'pescatarian',
    contains: ['fish', 'dairy', 'gluten'],
    meal: 'breakfast',
    name: 'Smoked salmon bagel thin',
    hook: 'Deli-style, no line.',
    minutes: 5,
    calories: 340,
    proteinG: 26,
    ingredients: ['1 whole-wheat bagel thin', '3 oz smoked salmon', '2 tbsp light cream cheese', 'Sliced cucumber', '1 tsp capers'],
    steps: ['Toast the bagel thin.', 'Spread with the cream cheese.', 'Layer the salmon and cucumber, then scatter the capers.'],
  },
  // ---- Lunch
  {
    key: 'chicken-burrito-bowl',
    kitchens: ['mexican'],
    diet: 'any',
    contains: ['dairy'],
    meal: 'lunch',
    name: 'Chicken burrito bowl',
    hook: 'Everything you love about a burrito, in a bowl.',
    minutes: 20,
    calories: 560,
    proteinG: 50,
    ingredients: ['5 oz chicken breast', '1/2 cup cooked rice', '1/2 cup black beans', '2 tbsp salsa', 'Shredded lettuce', '2 tbsp Greek yogurt'],
    steps: [
      'Season the chicken with cumin, chili powder and salt.',
      'Cook in a hot pan, 5 to 6 minutes a side, then slice.',
      'Warm the rice and beans.',
      'Build the bowl and top with salsa and yogurt.',
    ],
  },
  {
    key: 'tuna-white-bean-salad',
    kitchens: ['italian', 'mediterranean'],
    diet: 'pescatarian',
    contains: ['fish'],
    meal: 'lunch',
    name: 'Tuna and white bean salad',
    hook: 'No cooking. Big protein. Bright and lemony.',
    minutes: 10,
    calories: 380,
    proteinG: 40,
    ingredients: ['1 can (5 oz) tuna, drained', '1/2 cup white beans', '1 cup cherry tomatoes, halved', '1/4 red onion, diced', '1 tsp olive oil', '1/2 lemon'],
    steps: ['Flake the tuna into a bowl.', 'Add the beans, tomatoes and onion.', 'Dress with the oil, lemon, salt and pepper, and toss.'],
  },
  {
    key: 'turkey-hummus-wrap',
    kitchens: ['middle_eastern'],
    diet: 'any',
    contains: ['gluten'],
    meal: 'lunch',
    name: 'Turkey hummus wrap',
    hook: 'Five minutes, zero dishes.',
    minutes: 5,
    calories: 420,
    proteinG: 35,
    ingredients: ['1 whole-wheat wrap', '4 oz sliced turkey breast', '2 tbsp hummus', '1 handful spinach', 'Sliced cucumber'],
    steps: ['Spread the hummus over the wrap.', 'Layer the turkey, spinach and cucumber.', 'Roll tight and slice in half.'],
  },
  {
    key: 'shrimp-quinoa-bowl',
    diet: 'pescatarian',
    contains: ['shellfish', 'soy', 'gluten'],
    meal: 'lunch',
    name: 'Ginger shrimp quinoa bowl',
    hook: 'Zingy, fresh, and full of good stuff.',
    minutes: 20,
    calories: 480,
    proteinG: 42,
    ingredients: ['5 oz shrimp', '3/4 cup cooked quinoa', '1/3 cup shelled edamame', 'Sliced cucumber', '1 tbsp soy sauce', '1 tsp grated ginger'],
    steps: ['Sear the shrimp 2 minutes a side.', 'Toss with the soy sauce and ginger.', 'Pile over the quinoa with the edamame and cucumber.'],
  },
  {
    key: 'greek-chicken-pita',
    kitchens: ['mediterranean'],
    diet: 'any',
    contains: ['dairy', 'gluten'],
    meal: 'lunch',
    name: 'Greek chicken pita',
    hook: 'Tzatziki, crunch, and a whole lot of chicken.',
    minutes: 15,
    calories: 450,
    proteinG: 38,
    ingredients: ['1 whole-wheat pita', '4 oz cooked chicken breast', '3 tbsp tzatziki', 'Sliced tomato', 'Sliced red onion'],
    steps: ['Warm the pita.', 'Slice the chicken.', 'Fill the pita with chicken, tomato and onion, and spoon in the tzatziki.'],
  },
  {
    key: 'lentil-egg-salad',
    diet: 'vegetarian',
    contains: ['eggs', 'dairy'],
    meal: 'lunch',
    name: 'Lentil and egg power salad',
    hook: 'Plant protein plus eggs: a salad that keeps you going.',
    minutes: 10,
    calories: 450,
    proteinG: 30,
    ingredients: ['3/4 cup cooked lentils', '2 hard-boiled eggs', '2 cups mixed greens', '2 tbsp crumbled feta', '1 tbsp vinaigrette'],
    steps: ['Halve the eggs.', 'Toss the greens and lentils with the vinaigrette.', 'Top with the eggs and feta.'],
  },
  // ---- Dinner
  {
    key: 'sheet-pan-salmon',
    kitchens: ['american'],
    diet: 'pescatarian',
    contains: ['fish'],
    meal: 'dinner',
    name: 'Sheet-pan salmon and broccoli',
    hook: 'One pan, crispy edges, 25 minutes.',
    minutes: 25,
    calories: 550,
    proteinG: 40,
    ingredients: ['5 oz salmon fillet', '2 cups broccoli florets', '1/2 cup cooked rice', '1 tsp olive oil', '1/2 lemon', 'Garlic powder'],
    steps: [
      'Heat the oven to 425°F (220°C).',
      'Toss the broccoli with the oil, salt and garlic powder on a sheet pan.',
      'Add the salmon and roast 12 to 15 minutes.',
      'Squeeze over the lemon and serve with the rice.',
    ],
  },
  {
    key: 'turkey-chili',
    kitchens: ['american'],
    diet: 'any',
    contains: [],
    meal: 'dinner',
    name: 'Quick turkey chili',
    hook: 'Cozy, spiced, and better the next day.',
    minutes: 30,
    calories: 450,
    proteinG: 42,
    ingredients: ['5 oz lean ground turkey', '1/2 cup kidney beans', '1 cup crushed tomatoes', '1/2 onion, diced', '1 tsp chili powder', '1/2 tsp cumin'],
    steps: [
      'Soften the onion in a pot.',
      'Brown the turkey with the spices.',
      'Add the tomatoes and beans and simmer 15 minutes.',
      'Season to taste and serve.',
    ],
  },
  {
    key: 'chicken-stir-fry',
    kitchens: ['chinese'],
    diet: 'any',
    contains: ['soy', 'gluten'],
    meal: 'dinner',
    name: 'Chicken veggie stir-fry',
    hook: 'Faster than takeout, and you pick the veggies.',
    minutes: 20,
    calories: 560,
    proteinG: 46,
    ingredients: ['5 oz chicken breast, sliced', '2 cups mixed stir-fry vegetables', '3/4 cup cooked rice', '1 tbsp soy sauce', '1 tsp sesame oil', '1 clove garlic'],
    steps: [
      'Heat the sesame oil in a hot pan or wok.',
      'Stir-fry the chicken until golden, about 5 minutes.',
      'Add the garlic and vegetables and cook 3 minutes more.',
      'Toss with the soy sauce and serve over the rice.',
    ],
  },
  {
    key: 'beef-tacos',
    kitchens: ['mexican'],
    diet: 'any',
    contains: ['dairy'],
    meal: 'dinner',
    name: 'Lean beef tacos',
    hook: 'Taco night, protein-style.',
    minutes: 20,
    calories: 520,
    proteinG: 36,
    ingredients: ['4 oz 93% lean ground beef', '3 corn tortillas', '1/4 cup pico de gallo', 'Shredded lettuce', '2 tbsp Greek yogurt', 'Taco seasoning'],
    steps: ['Brown the beef with the seasoning.', 'Warm the tortillas.', 'Fill with beef, lettuce and pico, and top with the yogurt.'],
  },
  {
    key: 'garlic-shrimp-pasta',
    kitchens: ['italian'],
    diet: 'pescatarian',
    contains: ['shellfish', 'gluten', 'dairy'],
    meal: 'dinner',
    name: 'Lemon garlic shrimp pasta',
    hook: 'Restaurant vibes in 20 minutes.',
    minutes: 20,
    calories: 480,
    proteinG: 42,
    ingredients: ['2 oz whole-wheat pasta', '5 oz shrimp', '1 handful spinach', '2 cloves garlic', '1/2 lemon', '1 tbsp grated parmesan', '1 tsp olive oil'],
    steps: [
      'Boil the pasta.',
      'Sauté the garlic in the oil, then the shrimp, 2 minutes a side.',
      'Toss in the spinach, the drained pasta and the lemon.',
      'Finish with the parmesan.',
    ],
  },
  {
    key: 'peanut-tofu-noodles',
    kitchens: ['southeast_asian'],
    diet: 'vegan',
    contains: ['soy', 'nuts', 'gluten'],
    meal: 'dinner',
    name: 'Peanut tofu noodles',
    hook: 'Saucy, nutty, plant-powered.',
    minutes: 20,
    calories: 580,
    proteinG: 32,
    ingredients: ['7 oz extra-firm tofu, cubed', '2 oz rice noodles', '1.5 tbsp peanut butter', '1 tbsp soy sauce', '1 tsp lime juice', '1 cup shredded vegetables'],
    steps: [
      'Crisp the tofu in a hot pan, 8 to 10 minutes.',
      'Cook the noodles.',
      'Whisk the peanut butter, soy, lime and a splash of hot water.',
      'Toss everything together.',
    ],
  },
  // ---- Snacks
  {
    key: 'cottage-cheese-pineapple',
    diet: 'vegetarian',
    contains: ['dairy'],
    meal: 'snack',
    name: 'Cottage cheese and pineapple',
    hook: 'Sweet, cool, and 2 minutes flat.',
    minutes: 2,
    calories: 240,
    proteinG: 28,
    ingredients: ['1 cup low-fat cottage cheese', '1/2 cup pineapple chunks'],
    steps: ['Spoon the cottage cheese into a bowl.', 'Top with the pineapple.'],
  },
  {
    key: 'banana-protein-shake',
    diet: 'vegetarian',
    contains: ['dairy'],
    meal: 'snack',
    name: 'Banana protein shake',
    hook: 'Blend, sip, go.',
    minutes: 3,
    calories: 300,
    proteinG: 33,
    ingredients: ['1 scoop (30 g) whey protein', '1 cup milk', '1/2 banana', 'A handful of ice'],
    steps: ['Add everything to the blender.', 'Blend until smooth.'],
  },
  {
    key: 'sea-salt-edamame',
    kitchens: ['japanese'],
    diet: 'vegan',
    contains: ['soy'],
    meal: 'snack',
    name: 'Sea salt edamame',
    hook: 'Poppable plant protein.',
    minutes: 5,
    calories: 190,
    proteinG: 18,
    ingredients: ['1 cup shelled edamame', 'Flaky sea salt'],
    steps: ['Steam or microwave the edamame until hot.', 'Sprinkle with sea salt.'],
  },
  {
    key: 'turkey-roll-ups',
    kitchens: ['american'],
    diet: 'any',
    contains: ['dairy'],
    meal: 'snack',
    name: 'Turkey cheese roll-ups',
    hook: 'Snack-board energy, zero effort.',
    minutes: 3,
    calories: 180,
    proteinG: 25,
    ingredients: ['3 oz sliced turkey breast', '1 string cheese', '1 tsp mustard', 'Cucumber spears'],
    steps: ['Lay out the turkey slices and brush with mustard.', 'Roll each around a piece of string cheese or cucumber.'],
  },
  {
    key: 'yogurt-ranch-dip',
    kitchens: ['american'],
    diet: 'vegetarian',
    contains: ['dairy'],
    meal: 'snack',
    name: 'Greek yogurt ranch dip',
    hook: 'Crunchy veggies, creamy dip.',
    minutes: 5,
    calories: 150,
    proteinG: 18,
    ingredients: ['3/4 cup nonfat Greek yogurt', '1 tsp ranch seasoning', 'Carrot and celery sticks'],
    steps: ['Stir the seasoning into the yogurt.', 'Dip away.'],
  },
  {
    key: 'tuna-cucumber-bites',
    diet: 'pescatarian',
    contains: ['fish', 'eggs'],
    meal: 'snack',
    name: 'Tuna cucumber bites',
    hook: 'Fresh, crunchy, two-bite snacks.',
    minutes: 5,
    calories: 160,
    proteinG: 22,
    ingredients: ['1 small can (3 oz) tuna, drained', '1 tbsp light mayo', '1 cucumber, sliced into rounds', 'Black pepper'],
    steps: ['Mix the tuna with the mayo and pepper.', 'Spoon onto the cucumber rounds.'],
  },
  // ---- Stage 11: plant-based picks, so every meal has vegan options
  {
    key: 'tofu-scramble',
    diet: 'vegan',
    contains: ['soy', 'gluten'],
    meal: 'breakfast',
    name: 'Turmeric tofu scramble',
    hook: 'Golden, savory, egg-free and protein-packed.',
    minutes: 10,
    calories: 360,
    proteinG: 30,
    ingredients: ['7 oz firm tofu', '1 handful spinach', '2 tbsp nutritional yeast', '1/4 tsp turmeric', '1 tsp olive oil', '1 slice whole-grain toast'],
    steps: ['Crumble the tofu into a hot, oiled pan.', 'Stir in the turmeric, nutritional yeast and a pinch of salt.', 'Wilt in the spinach and serve with the toast.'],
  },
  {
    key: 'chia-protein-pudding',
    diet: 'vegan',
    contains: ['soy'],
    meal: 'breakfast',
    name: 'Chia protein pudding',
    hook: 'Spoonable, creamy, made the night before.',
    minutes: 5,
    calories: 420,
    proteinG: 36,
    ingredients: ['3 tbsp chia seeds', '1 cup soy milk', '1 scoop (30 g) pea protein', '1/2 cup berries'],
    steps: ['Whisk the chia, soy milk and protein in a jar.', 'Chill overnight (or at least 2 hours).', 'Top with the berries.'],
  },
  {
    key: 'black-bean-quinoa-bowl',
    kitchens: ['latin'],
    diet: 'vegan',
    contains: ['soy'],
    meal: 'lunch',
    name: 'Black bean quinoa power bowl',
    hook: 'Plant protein, bright salsa, creamy avocado.',
    minutes: 15,
    calories: 500,
    proteinG: 27,
    ingredients: ['3/4 cup cooked quinoa', '3/4 cup black beans', '1/2 cup shelled edamame', '1/4 avocado', '3 tbsp salsa', '1/2 lime'],
    steps: ['Warm the quinoa, beans and edamame.', 'Pile into a bowl.', 'Top with the avocado and salsa, and squeeze over the lime.'],
  },
  {
    key: 'chickpea-salad-sandwich',
    diet: 'vegan',
    contains: ['gluten'],
    meal: 'lunch',
    name: 'Smashed chickpea sandwich',
    hook: 'Like a deli salad sandwich, all plants.',
    minutes: 10,
    calories: 520,
    proteinG: 23,
    ingredients: ['1 cup chickpeas', '1 tbsp vegan mayo', '1 tsp mustard', '1 stalk celery, diced', '2 slices whole-grain bread'],
    steps: ['Smash the chickpeas with a fork.', 'Mix in the mayo, mustard, celery, salt and pepper.', 'Pile onto the bread.'],
  },
  {
    key: 'lentil-bolognese',
    kitchens: ['italian'],
    diet: 'vegan',
    contains: ['gluten'],
    meal: 'dinner',
    name: 'Lentil bolognese',
    hook: 'Rich, hearty, weeknight-easy.',
    minutes: 25,
    calories: 505,
    proteinG: 32,
    ingredients: ['2 oz whole-wheat pasta', '3/4 cup cooked lentils', '1 cup marinara sauce', '2 tbsp nutritional yeast', '1 clove garlic'],
    steps: ['Boil the pasta.', 'Simmer the lentils, garlic and marinara for 10 minutes.', 'Toss with the pasta and top with the nutritional yeast.'],
  },
  {
    key: 'berry-pea-smoothie',
    diet: 'vegan',
    contains: [],
    meal: 'snack',
    name: 'Berry pea protein smoothie',
    hook: 'Thick, fruity, plant-powered.',
    minutes: 3,
    calories: 280,
    proteinG: 26,
    ingredients: ['1 scoop (30 g) pea protein', '1 cup water', '1 cup frozen berries', '1/2 banana'],
    steps: ['Add everything to the blender.', 'Blend until thick and smooth.'],
  },
  // ---- Stage 53: from the world's kitchens
  {
    key: 'huevos-rancheros-bowl',
    kitchens: ['mexican'],
    diet: 'vegetarian',
    contains: ['eggs', 'dairy'],
    meal: 'breakfast',
    name: 'Huevos rancheros bowl',
    hook: 'Soft eggs, smoky beans and salsa: breakfast with a kick.',
    minutes: 12,
    calories: 500,
    proteinG: 31,
    ingredients: ['3 eggs', '1/2 cup black beans, rinsed', '2 corn tortillas', '1/4 cup salsa', '2 tbsp queso fresco, crumbled'],
    steps: [
      'Warm the beans and the tortillas.',
      'Fry the eggs in a lightly oiled pan until the whites set.',
      'Lay the tortillas in a bowl and top with the beans and eggs.',
      'Spoon over the salsa and scatter the queso fresco.',
    ],
  },
  {
    key: 'arepa-breakfast-stack',
    kitchens: ['latin'],
    diet: 'vegetarian',
    contains: ['eggs', 'dairy'],
    meal: 'breakfast',
    name: 'Arepa breakfast stack',
    hook: 'A crisp corn arepa with melty cheese and eggs inside.',
    minutes: 15,
    calories: 530,
    proteinG: 27,
    ingredients: ['1 arepa', '2 eggs', '1/4 cup black beans', '1/4 cup shredded mozzarella', '1/4 avocado, sliced'],
    steps: [
      'Toast the arepa in a dry pan until crisp, about 4 minutes a side.',
      'Scramble the eggs.',
      'Split the arepa and fill it with the cheese, beans and eggs.',
      'Add the avocado and eat it warm.',
    ],
  },
  {
    key: 'shakshuka-feta',
    kitchens: ['middle_eastern', 'african'],
    diet: 'vegetarian',
    contains: ['eggs', 'dairy', 'gluten'],
    meal: 'breakfast',
    name: 'Shakshuka with feta',
    hook: 'Eggs simmered in a spiced tomato sauce. Scoop, dip, repeat.',
    minutes: 20,
    calories: 460,
    proteinG: 28,
    ingredients: ['3 eggs', '1 cup crushed tomatoes', '1/2 bell pepper, diced', '1/2 onion, diced', '2 tbsp crumbled feta', '1 slice whole-grain toast', '1/2 tsp cumin'],
    steps: [
      'Soften the onion and pepper in a pan with a splash of water.',
      'Stir in the tomatoes and cumin and simmer 5 minutes.',
      'Make 3 wells, crack in the eggs, then cover and cook until just set.',
      'Top with the feta and scoop it up with the toast.',
    ],
  },
  {
    key: 'chicken-shawarma-bowl',
    kitchens: ['middle_eastern'],
    diet: 'any',
    contains: ['dairy'],
    meal: 'lunch',
    name: 'Chicken shawarma bowl',
    hook: 'Spiced, charred chicken with a cool yogurt sauce.',
    minutes: 25,
    calories: 480,
    proteinG: 38,
    ingredients: ['5 oz chicken thighs, sliced', '1 tsp shawarma seasoning', '3/4 cup cooked rice', '1 cup cucumber and tomato, chopped', '1/4 cup Greek yogurt', '2 tbsp hummus'],
    steps: [
      'Toss the chicken with the shawarma seasoning and a pinch of salt.',
      'Sear in a hot pan until charred and cooked through, about 8 minutes.',
      'Stir a pinch of salt into the yogurt for a quick sauce.',
      'Pile the rice, chicken and salad in a bowl, then add the sauce and hummus.',
    ],
  },
  {
    key: 'lemongrass-chicken-noodles',
    kitchens: ['southeast_asian'],
    diet: 'any',
    contains: ['fish'],
    meal: 'lunch',
    name: 'Lemongrass chicken noodle bowl',
    hook: 'Bright, herby and crunchy, like your favorite Vietnamese spot.',
    minutes: 20,
    calories: 420,
    proteinG: 36,
    ingredients: [
      '5 oz chicken breast, sliced',
      '1 cup cooked rice noodles',
      '1 cup shredded lettuce',
      '1/2 cucumber, sliced',
      '1 tbsp fish sauce',
      '1 lime',
      '1 tsp minced lemongrass',
      'Fresh mint and cilantro',
    ],
    steps: [
      'Toss the chicken with the lemongrass and half the fish sauce.',
      'Sear in a hot pan until golden and cooked through, about 6 minutes.',
      'Mix the rest of the fish sauce with the lime juice and a splash of water.',
      'Pile the noodles, lettuce, cucumber and herbs in a bowl, add the chicken and pour over the sauce.',
    ],
  },
  {
    key: 'shrimp-ceviche-tostadas',
    kitchens: ['mexican', 'latin'],
    diet: 'pescatarian',
    contains: ['shellfish'],
    meal: 'lunch',
    name: 'Shrimp ceviche tostadas',
    hook: 'Zesty, crunchy and ready in 15 minutes.',
    minutes: 15,
    calories: 430,
    proteinG: 36,
    ingredients: ['6 oz cooked shrimp, chopped', '3 tostadas', '1/2 cup pico de gallo', '1/4 avocado, sliced', '2 limes'],
    steps: [
      'Toss the shrimp with the pico de gallo and the juice of the limes.',
      'Let it sit 5 minutes so the flavors soak in.',
      'Pile onto the tostadas and top with the avocado.',
    ],
  },
  {
    key: 'tandoori-chicken-wrap',
    kitchens: ['indian'],
    diet: 'any',
    contains: ['dairy', 'gluten'],
    meal: 'lunch',
    name: 'Tandoori chicken naan wrap',
    hook: 'Smoky spiced chicken, cool yogurt, warm naan.',
    minutes: 20,
    calories: 440,
    proteinG: 42,
    ingredients: ['5 oz chicken breast, sliced', '1/4 cup Greek yogurt', '1 tsp garam masala', '1 naan', '1 cup shredded cabbage', '1/2 lemon'],
    steps: [
      'Coat the chicken in half the yogurt and the garam masala.',
      'Sear in a hot pan until charred and cooked through, about 7 minutes.',
      'Warm the naan.',
      'Fill with the cabbage and chicken, then add the rest of the yogurt and a squeeze of lemon.',
    ],
  },
  {
    key: 'egg-fried-rice-edamame',
    kitchens: ['chinese'],
    diet: 'vegetarian',
    contains: ['eggs', 'soy', 'gluten'],
    meal: 'lunch',
    name: 'Egg fried rice with edamame',
    hook: 'Takeout-style fried rice, loaded with protein.',
    minutes: 15,
    calories: 570,
    proteinG: 31,
    ingredients: ['3/4 cup cooked rice', '3 eggs', '1/2 cup shelled edamame', '1/2 cup frozen peas', '2 green onions, sliced', '1 tbsp soy sauce', '1 tsp sesame oil'],
    steps: [
      'Scramble the eggs in the sesame oil, then push them to the side.',
      'Add the rice, edamame and peas and fry until hot, about 4 minutes.',
      'Toss with the soy sauce and green onions.',
    ],
  },
  {
    key: 'korean-beef-bibimbap',
    kitchens: ['korean'],
    diet: 'any',
    contains: ['eggs', 'soy', 'gluten'],
    meal: 'dinner',
    name: 'Korean beef bibimbap',
    hook: 'Sweet-spicy beef and a crispy egg, all mixed together.',
    minutes: 25,
    calories: 520,
    proteinG: 34,
    ingredients: ['4 oz 93% lean ground beef', '3/4 cup cooked rice', '1 cup spinach', '1 carrot, cut into matchsticks', '1 egg', '1 tbsp gochujang', '1 tsp sesame oil', '1 tsp soy sauce'],
    steps: [
      'Brown the beef with the soy sauce.',
      'Wilt the spinach and soften the carrot in the sesame oil.',
      'Fry the egg until the edges crisp.',
      'Pile everything over the rice, top with the egg and stir in the gochujang.',
    ],
  },
  {
    key: 'teriyaki-salmon-bowl',
    kitchens: ['japanese'],
    diet: 'pescatarian',
    contains: ['fish', 'soy', 'gluten'],
    meal: 'dinner',
    name: 'Teriyaki salmon bowl',
    hook: 'Glossy salmon, edamame and rice, no takeout needed.',
    minutes: 20,
    calories: 580,
    proteinG: 40,
    ingredients: ['5 oz salmon fillet', '3/4 cup cooked rice', '1/2 cup shelled edamame', '1/2 cucumber, sliced', '1 tbsp teriyaki sauce', '1 tsp sesame seeds'],
    steps: [
      'Brush the salmon with the teriyaki sauce.',
      'Roast at 425°F (220°C) for 12 minutes, until it flakes.',
      'Warm the edamame.',
      'Serve over the rice with the cucumber, and sprinkle with the sesame seeds.',
    ],
  },
  {
    key: 'jerk-chicken-rice-peas',
    kitchens: ['caribbean'],
    diet: 'any',
    contains: [],
    meal: 'dinner',
    name: 'Jerk chicken with rice and peas',
    hook: 'Smoky heat and creamy coconut rice. Island dinner in 30.',
    minutes: 30,
    calories: 560,
    proteinG: 37,
    ingredients: ['5 oz chicken thighs', '1 tbsp jerk seasoning', '3/4 cup cooked rice', '1/2 cup kidney beans', '1/4 cup coconut milk', '1 cup shredded cabbage'],
    steps: [
      'Rub the chicken with the jerk seasoning.',
      'Roast at 425°F (220°C) for 20 to 25 minutes, until charred and cooked through.',
      'Warm the rice with the beans and coconut milk until creamy.',
      'Serve the chicken over the rice and peas, with the cabbage on the side.',
    ],
  },
  {
    key: 'peruvian-chicken-green-sauce',
    kitchens: ['latin'],
    diet: 'any',
    contains: ['dairy'],
    meal: 'dinner',
    name: 'Peruvian roast chicken with green sauce',
    hook: 'Crispy spiced chicken and a green sauce you will want on everything.',
    minutes: 30,
    calories: 460,
    proteinG: 40,
    ingredients: ['6 oz chicken thighs', '1 tsp cumin', '1 tsp paprika', '1 potato, cut into wedges', '1/4 cup Greek yogurt', '1 handful cilantro', '1 jalapeno'],
    steps: [
      'Rub the chicken with the cumin, paprika and a pinch of salt.',
      'Roast it with the potato wedges at 425°F (220°C) for 25 minutes.',
      'Blend the yogurt, cilantro and jalapeno into a green sauce.',
      'Serve the chicken and potatoes with the sauce for dipping.',
    ],
  },
  {
    key: 'filipino-chicken-adobo',
    kitchens: ['southeast_asian'],
    diet: 'any',
    contains: ['soy', 'gluten'],
    meal: 'dinner',
    name: 'Filipino chicken adobo',
    hook: 'Tangy, garlicky and glossy. Comfort food in one pot.',
    minutes: 35,
    calories: 420,
    proteinG: 35,
    ingredients: ['6 oz chicken thighs', '2 tbsp soy sauce', '2 tbsp vinegar', '3 cloves garlic, smashed', '1 bay leaf', '3/4 cup cooked rice'],
    steps: [
      'Brown the chicken in a pot.',
      'Add the soy sauce, vinegar, garlic, bay leaf and 1/2 cup water.',
      'Cover and simmer 25 minutes, until tender.',
      'Spoon the glossy sauce over the chicken and rice.',
    ],
  },
  {
    key: 'chicken-jollof-rice',
    kitchens: ['african'],
    diet: 'any',
    contains: [],
    meal: 'dinner',
    name: 'Chicken jollof rice',
    hook: 'Smoky tomato rice, West African style, all in one pot.',
    minutes: 35,
    calories: 620,
    proteinG: 40,
    ingredients: ['5 oz chicken breast, diced', '1/2 cup rice', '1 cup crushed tomatoes', '1/2 onion, diced', '1/2 bell pepper, diced', '1 tsp curry powder', '1 cup chicken broth'],
    steps: [
      'Brown the chicken in a pot, then set it aside.',
      'Soften the onion and pepper, then stir in the tomatoes and curry powder.',
      'Add the rice and broth, cover and simmer 20 minutes.',
      'Fold the chicken back in and cook 5 minutes more.',
    ],
  },
  {
    key: 'chickpea-tofu-masala',
    kitchens: ['indian'],
    diet: 'vegan',
    contains: ['soy'],
    meal: 'dinner',
    name: 'Chickpea and tofu masala',
    hook: 'A cozy, spiced curry that happens to be vegan.',
    minutes: 25,
    calories: 540,
    proteinG: 30,
    ingredients: ['1 cup chickpeas, drained', '4 oz extra-firm tofu, cubed', '1 cup crushed tomatoes', '1/2 onion, diced', '1 tsp garam masala', '1 tsp grated ginger', '1/2 cup cooked rice'],
    steps: [
      'Soften the onion with the ginger in a little oil.',
      'Stir in the garam masala, then the tomatoes.',
      'Add the chickpeas and tofu and simmer 10 minutes.',
      'Serve over the rice.',
    ],
  },
  {
    key: 'street-corn-yogurt-cup',
    kitchens: ['mexican'],
    diet: 'vegetarian',
    contains: ['dairy'],
    meal: 'snack',
    name: 'Street corn protein cup',
    hook: 'Elote flavor, spooned over creamy yogurt.',
    minutes: 5,
    calories: 220,
    proteinG: 21,
    ingredients: ['3/4 cup Greek yogurt', '1/2 cup corn', '1 tbsp cotija', '1/2 lime', 'Chili powder'],
    steps: ['Warm the corn in a pan until it starts to char.', 'Spoon it over the yogurt.', 'Top with the cotija, a squeeze of lime and a pinch of chili powder.'],
  },
  {
    key: 'spicy-tuna-rice-cakes',
    kitchens: ['japanese'],
    diet: 'pescatarian',
    contains: ['fish', 'eggs'],
    meal: 'snack',
    name: 'Spicy tuna rice cakes',
    hook: 'Sushi-bar flavor with a crunch, in 5 minutes.',
    minutes: 5,
    calories: 240,
    proteinG: 24,
    ingredients: ['1 can (5 oz) tuna, drained', '1 tbsp light mayo', '1 tsp sriracha', '2 rice cakes', '1/4 cucumber, sliced'],
    steps: ['Mix the tuna with the mayo and sriracha.', 'Layer the cucumber on the rice cakes.', 'Pile the spicy tuna on top.'],
  },
  {
    key: 'mangu-breakfast-plate',
    kitchens: ['caribbean'],
    diet: 'vegetarian',
    contains: ['eggs', 'dairy'],
    meal: 'breakfast',
    name: 'Mangú breakfast plate',
    hook: 'Silky mashed plantain, tangy pink onions and fluffy eggs.',
    minutes: 20,
    calories: 520,
    proteinG: 32,
    ingredients: ['1 green plantain', '2 eggs', '1/2 cup liquid egg whites', '1 oz queso fresco, crumbled', '1/2 red onion, sliced', '1 tbsp vinegar'],
    steps: [
      'Boil the plantain in salted water until very soft, about 15 minutes.',
      'Toss the onion with the vinegar and a pinch of salt while the plantain cooks.',
      'Mash the plantain with a splash of the cooking water until smooth.',
      'Scramble the eggs and egg whites and serve them on the mash with the onions and queso fresco.',
    ],
  },
  {
    key: 'gochujang-chicken-lettuce-wraps',
    kitchens: ['korean'],
    diet: 'any',
    contains: ['soy', 'gluten'],
    meal: 'lunch',
    name: 'Gochujang chicken lettuce wraps',
    hook: 'Sweet heat in cool, crunchy lettuce cups.',
    minutes: 15,
    calories: 470,
    proteinG: 38,
    ingredients: ['5 oz ground chicken', '1 tbsp gochujang', '1 tsp soy sauce', '1/2 cup shelled edamame', '1/2 cup cooked rice', '1 head butter lettuce', '1/2 cucumber, cut into sticks'],
    steps: [
      'Brown the chicken in a hot pan, breaking it up, about 6 minutes.',
      'Stir in the gochujang, soy sauce and edamame and cook 2 minutes more.',
      'Spoon the chicken and rice into the lettuce leaves.',
      'Top with the cucumber sticks and eat with your hands.',
    ],
  },
];

/** The built-in recipes, reading in the app's language. */
export const RECIPES: readonly Recipe[] = WRITTEN.map((r) => speaking(r, RECIPE_TEXT, RECIPES_ES));

/** With the dishes made for her stage (stageDishes.ts), for finding any of them again by name or key. */
export const HOUSE_DISHES: readonly Recipe[] = [...RECIPES, ...STAGE_DISHES];

/** Spanish for any built-in dish's line, whichever list it's from. */
export const dishInSpanish = (line: string): string => inSpanish(inSpanish(inSpanish(line, RECIPES_ES), FAMILY_DINNERS_ES), STAGE_DISHES_ES);

/** A dish's name and ingredients as written (English), for matching food words. */
export function recipeEnglish(recipe: Pick<Recipe, 'name' | 'ingredients'>): string {
  const en = english(recipe);
  return `${en.name} ${en.ingredients.join(' ')}`;
}

const COOKED = /\b(cook|heat|hot|bake|baking|simmer|fry|sear|brown the|boil|roast|toast|microwave|oven|skillet|grill|warm|broil|steam|saut|scramble|wilt|soften|crisp the|poach|griddle|pan\b|pot\b)/i;

/** Whether a dish comes together cold, with nothing to heat (for a day a hot kitchen is the last thing someone wants). */
export function needsNoHeat(recipe: Pick<Recipe, 'steps'>): boolean {
  return !english(recipe).steps.some((step) => COOKED.test(step));
}

/** The same in English and Spanish, for foods someone named in either ("sin camarón", "love salmon"). */
export function recipeWords(recipe: Pick<Recipe, 'name' | 'ingredients'>): string {
  const en = english(recipe);
  const spanish = [en.name, ...en.ingredients].map(dishInSpanish).join(' ');
  return `${recipeEnglish(en)} ${spanish}`;
}

// ---------- her stage: what she can't face right now

export const LEAVE_OUTS = ['smells', 'hotFood', 'meat', 'chicken', 'eggs', 'fish', 'dairy', 'spicy', 'longCook'] as const;
export type LeaveOut = (typeof LEAVE_OUTS)[number];

/** What fills a kitchen when it's cooked or opened. */
const SMELLS = /\b(salmon|tuna|sardines?|cod|shrimp|fish sauce|garlic|onions?|curry|masala|cumin|chili|jerk|gochujang|shawarma|kale|cabbage|broccoli|sausage|ground beef|eggs?)\b/;
const MEAT = /\b(beef|turkey|sausage|pork|ham|bacon)\b/;
/** Up to here a dish isn't a project. */
export const LONG_COOK_MIN = 12;

const LEFT_OUT: Record<LeaveOut, (r: Recipe, words: string) => boolean> = {
  smells: (_r, words) => SMELLS.test(words),
  hotFood: (r) => !needsNoHeat(r),
  meat: (_r, words) => MEAT.test(words),
  chicken: (_r, words) => /\bchicken\b/.test(words),
  eggs: (r) => r.contains.includes('eggs'),
  fish: (r) => r.contains.includes('fish') || r.contains.includes('shellfish'),
  dairy: (r) => r.contains.includes('dairy'),
  spicy: (_r, words) => isSpicyDish(words),
  longCook: (r) => r.minutes > LONG_COOK_MIN,
};

/** Whether a dish has something she's leaving out for now. */
export function leftOutNow(recipe: Recipe, notNow: readonly LeaveOut[]): boolean {
  if (notNow.length === 0) return false;
  const words = recipeEnglish(recipe).toLowerCase();
  return notNow.some((l) => LEFT_OUT[l](recipe, words));
}

export interface RecipePrefs {
  diet: Diet;
  avoid: readonly Avoid[];
  focus: Focus | null;
  /** Stage 21: proteins they log most; recipes with them come first. */
  likes?: readonly ProteinKey[];
  /** Stage 24: kosher, halal, keto and the rest. */
  practices?: readonly Practice[];
  /** Stage 39: foods they told the coach to leave out (never picked), and foods they love (first). */
  leaveOut?: readonly string[];
  loves?: readonly string[];
  /** Stage 53: the kitchens of the world they love (their recipes first). */
  kitchens?: readonly Kitchen[];
  /** Pregnant: dishes that aren't safe then stay out (NOT_EXPECTING). */
  expecting?: boolean;
  /** Her stage (a pregnancy, a new baby, perimenopause and after): the dishes made for it are in too. */
  hers?: boolean;
  /** What she can't face for now (Meals for you): out of every suggestion until she takes it off again. */
  notNow?: readonly LeaveOut[];
}

/**
 * Not suggested while pregnant (US food safety advice): refrigerated smoked
 * fish, sliced deli meat eaten cold, ceviche, which is so often raw, fresh
 * cheeses that aren't heated, and eggs whose yolk can stay runny.
 */
export const NOT_EXPECTING: ReadonlySet<string> = new Set([
  'smoked-salmon-bagel',
  'turkey-hummus-wrap',
  'turkey-roll-ups',
  'shrimp-ceviche-tostadas',
  'huevos-rancheros-bowl',
  'mangu-breakfast-plate',
  'street-corn-yogurt-cup',
  'shakshuka-feta',
  'korean-beef-bibimbap',
]);

const NO_PREFS: RecipePrefs = { diet: 'any', avoid: [], focus: null };

/** What a focus puts first: the most protein for strength, quickest for energy, the most fuel for performance. */
const ORDER: Record<Focus, (a: Recipe, b: Recipe) => number> = {
  strength: (a, b) => b.proteinG - a.proteinG,
  energy: (a, b) => a.minutes - b.minutes,
  performance: (a, b) => b.calories - a.calories,
  health: () => 0,
  confidence: () => 0,
};

/** Whether a dish fits the eating style, allergies, foods left out and a pregnancy. */
export function suitsEater(r: Recipe, prefs: RecipePrefs): boolean {
  return (
    !(prefs.expecting && NOT_EXPECTING.has(r.key)) &&
    suitsDiet(r.diet, prefs.diet) &&
    !r.contains.some((c) => prefs.avoid.includes(c)) &&
    suitsPractices(english(r).name, english(r).ingredients, prefs.practices ?? []) &&
    !(prefs.leaveOut ?? []).some((food) => mentionsFood(recipeWords(r), food)) &&
    !leftOutNow(r, prefs.notNow ?? [])
  );
}

/** The recipes for a meal that suit the eating style, in the focus's order. */
export function recipesFor(meal: MealKind, prefs: RecipePrefs = NO_PREFS): Recipe[] {
  const fit = (prefs.hers ? HOUSE_DISHES : RECIPES).filter((r) => r.meal === meal && suitsEater(r, prefs));
  const ordered = prefs.focus ? [...fit].sort(ORDER[prefs.focus]) : fit;
  if ((prefs.likes ?? []).length === 0 && (prefs.loves ?? []).length === 0 && (prefs.kitchens ?? []).length === 0) return ordered;
  // What they love first. The sort is stable, so the focus order holds within each.
  return [...ordered].sort((a, b) => loveScore(b, prefs) - loveScore(a, prefs));
}

/** A loved food and a loved kitchen count one each, so a recipe with both leads. */
export function loveScore(r: Recipe, prefs: RecipePrefs): number {
  const words = recipeWords(r);
  const lovedFood = mentionsProtein(words, prefs.likes ?? []) !== null || (prefs.loves ?? []).some((food) => mentionsFood(words, food));
  return (lovedFood ? 1 : 0) + (fromLovedKitchen(r.kitchens, prefs.kitchens ?? []) ? 1 : 0);
}

/**
 * Today's first pick: a different one each day, the same all day. With a focus,
 * it rotates among the top three for that focus, so the first pick fits it.
 */
export function startIndex(meal: MealKind, today: LocalDate, prefs: RecipePrefs = NO_PREFS): number {
  return firstPick(recipesFor(meal, prefs), today, prefs);
}

/** The same, in a list already picked with recipesFor (and maybe narrowed since). */
export function firstPick(list: readonly Recipe[], today: LocalDate, prefs: RecipePrefs = NO_PREFS): number {
  const count = list.length;
  if (count === 0) return 0;
  const focused = prefs.focus && prefs.focus !== 'health' && prefs.focus !== 'confidence' ? Math.min(3, count) : count;
  // Stage 53: with loved kitchens, the day's first pick is one of the loved ones at the front.
  const loved = (prefs.kitchens ?? []).length > 0 ? list.filter((r) => loveScore(r, prefs) > 0).length : 0;
  const pool = loved > 0 ? Math.min(focused, loved) : focused;
  return ((dayNumber(today) % pool) + pool) % pool;
}

/** Why this one was picked for them, when there's a reason worth saying. */
export type PickReason =
  | { kind: 'protein'; grams: number }
  | { kind: 'quick'; minutes: number }
  | { kind: 'fuel'; calories: number }
  | { kind: 'loved'; protein: ProteinKey }
  | { kind: 'kitchen'; kitchen: Kitchen }
  | null;

export function pickReason(recipe: Recipe, prefs: RecipePrefs): PickReason {
  const loved = prefs.likes?.length ? mentionsProtein(recipeWords(recipe), prefs.likes) : null;
  if (loved) return { kind: 'loved', protein: loved };
  const kitchen = (recipe.kitchens ?? []).find((k) => (prefs.kitchens ?? []).includes(k));
  if (kitchen) return { kind: 'kitchen', kitchen };
  if (prefs.focus === 'strength') return { kind: 'protein', grams: recipe.proteinG };
  if (prefs.focus === 'energy') return { kind: 'quick', minutes: recipe.minutes };
  if (prefs.focus === 'performance') return { kind: 'fuel', calories: recipe.calories };
  return null;
}

/** How many of these foods a dish has (by name or ingredient). */
export function foodScore(recipe: Pick<Recipe, 'name' | 'ingredients'>, foods: readonly string[]): number {
  const words = recipeEnglish(recipe).toLowerCase();
  return foods.filter((food) => words.includes(food)).length;
}

/**
 * Dishes for a meal that suit them, with the most of these foods first
 * (protein breaks ties). With none of the foods in any of them, the
 * highest-protein dishes lead.
 */
export function dishesWithFoods(foods: readonly string[], meal: MealKind, prefs: RecipePrefs | undefined, count: number): Recipe[] {
  const fit = recipesFor(meal, prefs);
  const scored = fit.map((r) => ({ r, score: foodScore(r, foods) })).filter((x) => x.score > 0);
  const order = scored.length > 0 ? scored.sort((a, b) => b.score - a.score || b.r.proteinG - a.r.proteinG).map((x) => x.r) : [...fit].sort((a, b) => b.proteinG - a.proteinG);
  return order.slice(0, count);
}
