// Stage 12: Craving Flip's built-in flips. The most common cravings each have
// three better versions (more protein or more fiber, same hit) with a quick
// recipe, so a flip is instant, works offline and needs no AI. Numbers are
// per serving and are estimates. Anything not here goes to the AI flip.

import type { RecipeResult, SwapOption, SwapOriginal } from './aiSchemas.ts';
import { english, speaking } from './contentLanguage.ts';
import { CRAVING_WORDS_ES, FLIPS_ES } from './es/flips.ts';
import { type Kitchen, lovedFirst } from './kitchens.ts';
import { type Avoid, type Diet, type Practice, suitsDiet, suitsPractices } from './personal.ts';

export interface LibraryFlip extends SwapOption {
  diet: Diet;
  contains: readonly Avoid[];
  recipe: RecipeResult;
}

export interface LibraryCraving {
  key: string;
  /** What the tile says, and its emoji. */
  label: string;
  emoji: string;
  words: RegExp;
  original: SwapOriginal;
  flips: readonly [LibraryFlip, LibraryFlip, LibraryFlip];
  /** Stage 53: the kitchens of the world the craving comes from (loved ones come first). */
  kitchens?: readonly Kitchen[];
}

const o = (name: string, portion: string, calories: number, protein_g: number, fiber_g: number): SwapOriginal => ({
  name,
  portion,
  calories,
  protein_g,
  fiber_g,
});

/** Stage 53: what shows in the app's language (the rest stays as written). */
const FLIP_TEXT: ReadonlySet<string> = new Set(['label', 'name', 'portion', 'gain_line', 'ingredients', 'steps']);

const WRITTEN: readonly LibraryCraving[] = [
  {
    key: 'pizza',
    kitchens: ['italian', 'american'],
    label: 'Pizza',
    emoji: '🍕',
    words: /\b(pizza|pepperoni|slice of pizza|pizzas)\b/,
    original: o('Pepperoni pizza', '2 slices', 600, 24, 4),
    flips: [
      {
        name: 'Chicken pesto flatbread pizza',
        portion: '1 flatbread',
        calories: 480,
        protein_g: 42,
        fiber_g: 6,
        gain_line: '+18g protein, same cheesy pull',
        diet: 'any',
        contains: ['dairy', 'gluten', 'nuts'],
        recipe: {
          ingredients: [
            '1 high-protein flatbread',
            '3 oz cooked chicken, sliced',
            '2 tbsp pesto',
            '1/3 cup part-skim mozzarella',
            'Cherry tomatoes, halved',
          ],
          steps: [
            'Heat the oven to 425°F (220°C).',
            'Spread pesto on the flatbread, then add chicken, tomatoes and mozzarella.',
            'Bake 8 to 10 minutes, until bubbling, and slice.',
          ],
        },
      },
      {
        name: 'Greek yogurt crust pepperoni pizza',
        portion: '1 personal pizza',
        calories: 520,
        protein_g: 38,
        fiber_g: 4,
        gain_line: '+14g protein, same pepperoni crunch',
        diet: 'any',
        contains: ['dairy', 'gluten'],
        recipe: {
          ingredients: [
            '1/2 cup self-rising flour',
            '1/2 cup nonfat Greek yogurt',
            '1/4 cup pizza sauce',
            '1/2 cup part-skim mozzarella',
            '12 slices turkey pepperoni',
          ],
          steps: [
            'Mix the flour and yogurt into a dough and press it into a thin round.',
            'Bake at 425°F (220°C) for 8 minutes.',
            'Add sauce, cheese and pepperoni, and bake 6 to 8 minutes more.',
          ],
        },
      },
      {
        name: 'Tofu ricotta veggie flatbread pizza',
        portion: '1 flatbread',
        calories: 460,
        protein_g: 33,
        fiber_g: 7,
        gain_line: '+9g protein and +3g fiber, same saucy slice',
        diet: 'vegan',
        contains: ['soy', 'gluten'],
        recipe: {
          ingredients: [
            '1 whole-wheat flatbread',
            '1/2 block (7 oz) firm tofu',
            '2 tbsp nutritional yeast',
            '1/2 lemon, juiced, and 1 clove garlic',
            '1/4 cup marinara',
            'Spinach and chili flakes',
          ],
          steps: [
            'Blend the tofu, nutritional yeast, lemon and garlic into a ricotta.',
            'Spread marinara on the flatbread, dot with the ricotta and add spinach.',
            'Bake at 425°F (220°C) for 8 to 10 minutes and add chili flakes.',
          ],
        },
      },
    ],
  },
  {
    key: 'burger',
    kitchens: ['american'],
    label: 'Burger',
    emoji: '🍔',
    words: /\b(burgers?|cheeseburgers?|big mac|whopper|smash ?burger)\b/,
    original: o('Cheeseburger', '1 burger', 650, 30, 2),
    flips: [
      {
        name: 'Lean turkey smash burger',
        portion: '1 burger',
        calories: 520,
        protein_g: 42,
        fiber_g: 4,
        gain_line: '+12g protein, same smashed crust',
        diet: 'any',
        contains: ['gluten', 'dairy'],
        recipe: {
          ingredients: ['5 oz 93% lean ground turkey', '1 whole-wheat bun', '1 slice cheddar', 'Pickles, onion, mustard'],
          steps: [
            'Smash the turkey thin in a very hot pan, 2 minutes a side.',
            'Melt the cheese on top.',
            'Stack on the toasted bun with pickles, onion and mustard.',
          ],
        },
      },
      {
        name: 'Protein-style double burger',
        portion: '1 lettuce-wrapped double',
        calories: 480,
        protein_g: 44,
        fiber_g: 3,
        gain_line: '+14g protein, same double stack',
        diet: 'any',
        contains: ['dairy'],
        recipe: {
          ingredients: ['2 x 3 oz 93% lean beef patties', '1 slice American cheese', 'Big lettuce leaves', 'Tomato, onion, burger sauce'],
          steps: ['Sear the patties 2 to 3 minutes a side, cheese on one.', 'Wrap both patties in crisp lettuce with tomato, onion and sauce.'],
        },
      },
      {
        name: 'Smoky tempeh burger',
        portion: '1 burger',
        calories: 500,
        protein_g: 34,
        fiber_g: 9,
        gain_line: '+4g protein and +7g fiber, same burger night',
        diet: 'vegan',
        contains: ['soy', 'gluten'],
        recipe: {
          ingredients: [
            '4 oz tempeh, sliced into a patty',
            '1 tbsp soy sauce',
            '1/2 tsp smoked paprika',
            '1 whole-wheat bun',
            'Lettuce, tomato, vegan mayo',
          ],
          steps: [
            'Marinate the tempeh in soy and paprika for 5 minutes.',
            'Sear 3 minutes a side until crisp.',
            'Build the burger on the toasted bun.',
          ],
        },
      },
    ],
  },
  {
    key: 'fries',
    kitchens: ['american'],
    label: 'Fries',
    emoji: '🍟',
    words: /\b(fries|french fries|chips and dip|tater tots?)\b/,
    original: o('French fries', '1 medium', 380, 4, 4),
    flips: [
      {
        name: 'Air-fried wedges with garlic yogurt dip',
        portion: '1 plate',
        calories: 330,
        protein_g: 18,
        fiber_g: 5,
        gain_line: '+14g protein, same salty crunch',
        diet: 'vegetarian',
        contains: ['dairy'],
        recipe: {
          ingredients: [
            '1 medium potato, cut into wedges',
            '1 tsp olive oil',
            '3/4 cup nonfat Greek yogurt',
            '1 clove garlic, grated',
            'Salt, paprika',
          ],
          steps: [
            'Toss the wedges with oil, salt and paprika.',
            'Air-fry at 400°F (200°C) for 18 minutes, shaking halfway.',
            'Stir garlic into the yogurt for dipping.',
          ],
        },
      },
      {
        name: 'Loaded chili turkey fries',
        portion: '1 plate',
        calories: 480,
        protein_g: 32,
        fiber_g: 6,
        gain_line: '+28g protein, same loaded fries',
        diet: 'any',
        contains: ['dairy'],
        recipe: {
          ingredients: [
            '1 medium potato, cut into fries',
            '3 oz lean ground turkey',
            '1/4 cup canned chili beans',
            '2 tbsp shredded cheddar',
            'Green onions',
          ],
          steps: [
            'Air-fry the fries at 400°F (200°C) for 18 minutes.',
            'Brown the turkey with the beans and a pinch of chili powder.',
            'Pile it on the fries and top with cheese and onions.',
          ],
        },
      },
      {
        name: 'Sweet potato fries with edamame',
        portion: '1 plate',
        calories: 360,
        protein_g: 16,
        fiber_g: 10,
        gain_line: '+12g protein, sweet and salty',
        diet: 'vegan',
        contains: ['soy'],
        recipe: {
          ingredients: ['1 medium sweet potato, cut into fries', '1 tsp olive oil', '1 cup shelled edamame', 'Flaky salt'],
          steps: ['Toss the fries with oil and air-fry at 400°F (200°C) for 15 minutes.', 'Warm the edamame and salt everything.'],
        },
      },
    ],
  },
  {
    key: 'ice-cream',
    label: 'Ice cream',
    emoji: '🍦',
    words: /\b(ice ?cream|gelato|froyo|frozen yogurt|sundae|blizzard|mcflurry)\b/,
    original: o('Ice cream', '1.5 cups', 410, 7, 1),
    flips: [
      {
        name: 'Protein nice cream',
        portion: '1 big bowl',
        calories: 290,
        protein_g: 26,
        fiber_g: 5,
        gain_line: '+19g protein, same creamy scoop',
        diet: 'vegan',
        contains: [],
        recipe: {
          ingredients: ['1 frozen banana', '1 scoop (30 g) vanilla pea protein', '1/4 cup oat milk', 'Toppings: berries or cacao nibs'],
          steps: ['Blend the banana, protein and oat milk until thick and smooth.', 'Scoop into a bowl and top.'],
        },
      },
      {
        name: 'High-protein ice cream',
        portion: '1/2 pint',
        calories: 280,
        protein_g: 20,
        fiber_g: 4,
        gain_line: '+13g protein, same pint vibes',
        diet: 'vegetarian',
        contains: ['dairy'],
        recipe: {
          ingredients: ['1/2 pint light high-protein ice cream', '1/2 cup berries'],
          steps: ['Let it soften for 5 minutes.', 'Scoop and top with berries.'],
        },
      },
      {
        name: 'Frozen yogurt bark',
        portion: '1/2 tray',
        calories: 300,
        protein_g: 24,
        fiber_g: 3,
        gain_line: '+17g protein, same cold sweet hit',
        diet: 'vegetarian',
        contains: ['dairy'],
        recipe: {
          ingredients: ['1 cup nonfat Greek yogurt', '1 tsp honey', '1/2 cup berries', '1 tbsp dark chocolate chips'],
          steps: ['Spread the sweetened yogurt on a lined tray.', 'Scatter berries and chocolate on top.', 'Freeze 2 hours and snap into pieces.'],
        },
      },
    ],
  },
  {
    key: 'chocolate',
    label: 'Chocolate',
    emoji: '🍫',
    words: /\b(chocolate|candy bar|snickers|kit ?kat|m&ms|reeses|twix)\b/,
    original: o('Chocolate bar', '1 king-size bar', 450, 6, 3),
    flips: [
      {
        name: 'Chocolate protein mug cake',
        portion: '1 mug',
        calories: 330,
        protein_g: 30,
        fiber_g: 4,
        gain_line: '+24g protein, same chocolate hit',
        diet: 'vegetarian',
        contains: ['dairy', 'eggs', 'gluten'],
        recipe: {
          ingredients: ['1 scoop (30 g) chocolate whey', '2 tbsp flour', '1 tbsp cocoa', '1 egg', '3 tbsp milk', '1 tbsp chocolate chips'],
          steps: ['Whisk everything in a big mug.', 'Microwave 60 to 75 seconds, until just set.'],
        },
      },
      {
        name: 'Dark chocolate yogurt pudding',
        portion: '1 bowl',
        calories: 300,
        protein_g: 26,
        fiber_g: 4,
        gain_line: '+20g protein, same rich chocolate',
        diet: 'vegetarian',
        contains: ['dairy'],
        recipe: {
          ingredients: ['1 cup nonfat Greek yogurt', '1 tbsp cocoa', '1 tbsp maple syrup', '1 square dark chocolate, grated'],
          steps: ['Stir the cocoa and syrup into the yogurt until silky.', 'Top with the grated chocolate.'],
        },
      },
      {
        name: 'Chocolate peanut protein bites',
        portion: '4 bites',
        calories: 340,
        protein_g: 22,
        fiber_g: 5,
        gain_line: '+16g protein, same chocolate and peanut',
        diet: 'vegan',
        contains: ['nuts'],
        recipe: {
          ingredients: ['1 scoop (30 g) chocolate pea protein', '2 tbsp peanut butter', '2 tbsp oats', '1 tbsp maple syrup'],
          steps: ['Mix into a dough, adding water a little at a time.', 'Roll into 4 bites and chill 10 minutes.'],
        },
      },
    ],
  },
  {
    key: 'cookies',
    label: 'Cookies',
    emoji: '🍪',
    words: /\b(cookies?|oreos?|chocolate chip)\b/,
    original: o('Chocolate chip cookies', '3 cookies', 480, 5, 2),
    flips: [
      {
        name: 'Protein cookie dough bowl',
        portion: '1 bowl',
        calories: 380,
        protein_g: 24,
        fiber_g: 7,
        gain_line: '+19g protein, same cookie dough spoon',
        diet: 'vegan',
        contains: ['nuts'],
        recipe: {
          ingredients: [
            '1/2 cup chickpeas, rinsed',
            '1/2 scoop (15 g) vanilla pea protein',
            '1 tbsp peanut butter',
            '1 tbsp maple syrup',
            '2 tsp dairy-free chocolate chips',
          ],
          steps: ['Blend the chickpeas, protein, peanut butter and syrup until smooth.', 'Fold in the chocolate chips and eat with a spoon.'],
        },
      },
      {
        name: 'Big oat protein cookies',
        portion: '2 cookies',
        calories: 350,
        protein_g: 26,
        fiber_g: 4,
        gain_line: '+21g protein, same warm cookie',
        diet: 'vegetarian',
        contains: ['dairy', 'gluten', 'eggs'],
        recipe: {
          ingredients: ['1/2 cup oats', '1 scoop (30 g) vanilla whey', '1 egg white', '1 tbsp butter, melted', '1 tbsp chocolate chips'],
          steps: ['Mix into a thick dough and shape 2 big cookies.', 'Bake at 350°F (175°C) for 9 to 11 minutes.'],
        },
      },
      {
        name: 'Cookies and cream yogurt bowl',
        portion: '1 bowl',
        calories: 330,
        protein_g: 28,
        fiber_g: 2,
        gain_line: '+23g protein, same cookies and cream',
        diet: 'vegetarian',
        contains: ['dairy', 'gluten'],
        recipe: {
          ingredients: ['1 cup nonfat vanilla Greek yogurt', '2 chocolate sandwich cookies, crushed', '1/2 scoop (15 g) whey'],
          steps: ['Stir the whey into the yogurt.', 'Top with the crushed cookies.'],
        },
      },
    ],
  },
  {
    key: 'chips',
    label: 'Chips',
    emoji: '🥔',
    words: /\b(chips|crisps|doritos|cheetos|pringles|lays)\b/,
    original: o('Potato chips', '1 bag (2 oz)', 310, 4, 2),
    flips: [
      {
        name: 'Protein chips and salsa',
        portion: '1 bag + salsa',
        calories: 190,
        protein_g: 20,
        fiber_g: 3,
        gain_line: '+16g protein, same crunch',
        diet: 'vegetarian',
        contains: ['dairy'],
        recipe: { ingredients: ['1 bag protein tortilla chips', '1/4 cup salsa'], steps: ['Pour the chips into a bowl and dip away.'] },
      },
      {
        name: 'Crispy roasted chickpeas',
        portion: '1 cup',
        calories: 260,
        protein_g: 13,
        fiber_g: 10,
        gain_line: '+9g protein and +8g fiber, same crunchy snack',
        diet: 'vegan',
        contains: [],
        recipe: {
          ingredients: ['1 can chickpeas, rinsed and dried', '1 tsp olive oil', 'Salt, smoked paprika, garlic powder'],
          steps: ['Toss the chickpeas with oil and spices.', 'Air-fry at 390°F (200°C) for 15 minutes, shaking twice.'],
        },
      },
      {
        name: 'Parmesan crisps with turkey',
        portion: '1 plate',
        calories: 240,
        protein_g: 26,
        fiber_g: 1,
        gain_line: '+22g protein, same salty crunch',
        diet: 'any',
        contains: ['dairy'],
        recipe: {
          ingredients: ['1/2 cup shredded parmesan', '3 oz sliced turkey breast'],
          steps: ['Bake small piles of parmesan at 400°F (200°C) for 5 to 6 minutes until golden.', 'Let them crisp and serve with rolled turkey.'],
        },
      },
    ],
  },
  {
    key: 'donut',
    kitchens: ['american'],
    label: 'Donut',
    emoji: '🍩',
    words: /\b(donuts?|doughnuts?|pastry|pastries|croissant|cinnamon roll)\b/,
    original: o('Glazed donuts', '2 donuts', 500, 6, 1),
    flips: [
      {
        name: 'Baked protein donuts',
        portion: '2 donuts',
        calories: 320,
        protein_g: 26,
        fiber_g: 3,
        gain_line: '+20g protein, same glazed ring',
        diet: 'vegetarian',
        contains: ['dairy', 'eggs', 'gluten'],
        recipe: {
          ingredients: [
            '1/3 cup flour',
            '1 scoop (30 g) vanilla whey',
            '1 egg',
            '1/4 cup Greek yogurt',
            '1/2 tsp baking powder',
            '2 tbsp powdered sugar + milk for glaze',
          ],
          steps: ['Mix the batter and fill a donut pan.', 'Bake at 350°F (175°C) for 10 minutes.', 'Dip in the quick glaze.'],
        },
      },
      {
        name: 'Cinnamon roll overnight oats',
        portion: '1 jar',
        calories: 390,
        protein_g: 35,
        fiber_g: 5,
        gain_line: '+29g protein, same cinnamon sugar',
        diet: 'vegan',
        contains: ['soy', 'gluten'],
        recipe: {
          ingredients: [
            '1/2 cup oats',
            '1 scoop (30 g) vanilla pea protein',
            '3/4 cup soy milk',
            '1/2 tsp cinnamon',
            '1 tbsp soy yogurt + 1 tsp maple for the icing',
          ],
          steps: ['Stir the oats, protein, soy milk and cinnamon in a jar and chill overnight.', 'Swirl the yogurt icing on top.'],
        },
      },
      {
        name: 'French toast protein sticks',
        portion: '6 sticks',
        calories: 400,
        protein_g: 30,
        fiber_g: 4,
        gain_line: '+24g protein, same sweet golden bite',
        diet: 'vegetarian',
        contains: ['eggs', 'dairy', 'gluten'],
        recipe: {
          ingredients: ['2 slices whole-grain bread, cut in sticks', '2 eggs', '1/2 scoop (15 g) vanilla whey', '1/4 cup milk', 'Cinnamon'],
          steps: ['Whisk the eggs, whey, milk and cinnamon.', 'Dip the sticks and cook in a hot pan until golden on all sides.'],
        },
      },
    ],
  },
  {
    key: 'mac',
    kitchens: ['american'],
    label: 'Mac and cheese',
    emoji: '🧀',
    words: /\b(mac (and|n|&) cheese|mac ?n ?cheese|macaroni|kraft dinner)\b/,
    original: o('Mac and cheese', '1.5 cups', 600, 20, 3),
    flips: [
      {
        name: 'Protein mac and cheese',
        portion: '1.5 cups',
        calories: 520,
        protein_g: 40,
        fiber_g: 8,
        gain_line: '+20g protein, same creamy cheese',
        diet: 'vegetarian',
        contains: ['dairy'],
        recipe: {
          ingredients: ['2 oz chickpea pasta', '1/2 cup cottage cheese', '1/3 cup shredded cheddar', '2 tbsp milk', 'Salt, mustard powder'],
          steps: ['Cook the pasta.', 'Blend the cottage cheese, cheddar and milk into a sauce and warm it.', 'Toss with the pasta and season.'],
        },
      },
      {
        name: 'Chicken broccoli mac',
        portion: '1 big bowl',
        calories: 560,
        protein_g: 46,
        fiber_g: 6,
        gain_line: '+26g protein, same cheesy comfort',
        diet: 'any',
        contains: ['dairy', 'gluten'],
        recipe: {
          ingredients: ['2 oz macaroni', '3 oz cooked chicken', '1 cup broccoli florets', '1/3 cup shredded cheddar', '1/4 cup Greek yogurt'],
          steps: ['Cook the macaroni with the broccoli for the last 3 minutes.', 'Drain and stir in cheddar, yogurt and chicken until creamy.'],
        },
      },
      {
        name: 'Chickpea pasta mac with edamame',
        portion: '1 big bowl',
        calories: 440,
        protein_g: 32,
        fiber_g: 12,
        gain_line: '+12g protein and +9g fiber, same cheesy bowl',
        diet: 'vegan',
        contains: ['soy'],
        recipe: {
          ingredients: [
            '2 oz chickpea pasta',
            '1/2 cup shelled edamame',
            '1/2 cup soy milk',
            '3 tbsp nutritional yeast',
            '1 tsp cornstarch, mustard powder, salt',
          ],
          steps: [
            'Cook the pasta with the edamame.',
            'Whisk the soy milk, nutritional yeast and cornstarch over medium heat until it thickens.',
            'Toss everything together and season.',
          ],
        },
      },
    ],
  },
  {
    key: 'fried-chicken',
    kitchens: ['american', 'korean'],
    label: 'Fried chicken',
    emoji: '🍗',
    words: /\b(fried chicken|chicken nuggets?|nuggets|tenders|wings|kfc|popeyes|chicken sandwich)\b/,
    original: o('Fried chicken', '3 pieces', 720, 48, 2),
    flips: [
      {
        name: 'Air-fryer crispy chicken tenders',
        portion: '6 tenders',
        calories: 480,
        protein_g: 52,
        fiber_g: 2,
        gain_line: '+4g protein, same crunch, air-fried',
        diet: 'any',
        contains: ['eggs', 'gluten'],
        recipe: {
          ingredients: ['6 oz chicken tenders', '1 egg, beaten', '1/2 cup panko', 'Salt, paprika, garlic powder'],
          steps: ['Dip the tenders in egg, then seasoned panko.', 'Air-fry at 400°F (200°C) for 10 to 12 minutes, flipping once.'],
        },
      },
      {
        name: 'Buffalo crispy chicken bowl',
        portion: '1 bowl',
        calories: 550,
        protein_g: 55,
        fiber_g: 6,
        gain_line: '+7g protein and +4g fiber, same buffalo kick',
        diet: 'any',
        contains: ['dairy', 'eggs', 'gluten'],
        recipe: {
          ingredients: ['6 oz air-fried chicken tenders', '2 tbsp buffalo sauce', '2 cups slaw mix', '1/4 cup Greek yogurt ranch'],
          steps: ['Toss the hot tenders in buffalo sauce.', 'Pile on the slaw and drizzle with ranch.'],
        },
      },
      {
        name: 'Crispy seitan tenders',
        portion: '6 tenders',
        calories: 430,
        protein_g: 53,
        fiber_g: 4,
        gain_line: '+5g protein, same crispy tenders',
        diet: 'vegan',
        contains: ['gluten', 'soy'],
        recipe: {
          ingredients: [
            '8 oz seitan, cut into strips',
            '1/4 cup soy milk',
            '1/2 cup panko',
            'Salt, paprika, garlic powder',
            '2 tbsp BBQ or buffalo sauce',
          ],
          steps: [
            'Dip the strips in soy milk, then seasoned panko.',
            'Air-fry at 400°F (200°C) for 8 to 10 minutes, flipping once.',
            'Dunk or drizzle with the sauce.',
          ],
        },
      },
    ],
  },
  {
    key: 'nachos',
    kitchens: ['mexican'],
    label: 'Nachos',
    emoji: '🌮',
    words: /\b(nachos|tacos?|quesadillas?|taco bell|burritos?)\b/,
    original: o('Loaded nachos', '1 plate', 800, 22, 8),
    flips: [
      {
        name: 'Sheet-pan chicken nachos',
        portion: '1 plate',
        calories: 560,
        protein_g: 48,
        fiber_g: 8,
        gain_line: '+26g protein, same loaded plate',
        diet: 'any',
        contains: ['dairy'],
        recipe: {
          ingredients: [
            '1 bag protein tortilla chips',
            '4 oz shredded chicken',
            '1/4 cup black beans',
            '1/3 cup shredded cheese',
            'Salsa, Greek yogurt',
          ],
          steps: [
            'Spread the chips on a sheet pan and top with chicken, beans and cheese.',
            'Bake at 400°F (200°C) for 6 to 8 minutes.',
            'Finish with salsa and a dollop of yogurt.',
          ],
        },
      },
      {
        name: 'Beef and bean taco bowl',
        portion: '1 bowl',
        calories: 560,
        protein_g: 42,
        fiber_g: 14,
        gain_line: '+20g protein and +6g fiber',
        diet: 'any',
        contains: ['dairy'],
        recipe: {
          ingredients: ['4 oz 93% lean ground beef', '1/2 cup pinto beans', '1/2 cup rice', 'Lettuce, pico, 2 tbsp cheese'],
          steps: ['Brown the beef with taco seasoning.', 'Build the bowl over rice and beans.', 'Top with lettuce, pico and cheese.'],
        },
      },
      {
        name: 'Black bean and tofu nachos',
        portion: '1 plate',
        calories: 600,
        protein_g: 30,
        fiber_g: 20,
        gain_line: '+8g protein and +12g fiber, same nacho night',
        diet: 'vegan',
        contains: ['soy'],
        recipe: {
          ingredients: ['2 oz tortilla chips', '1/2 block firm tofu, crumbled', '1/2 cup black beans', 'Taco seasoning, salsa, avocado'],
          steps: ['Brown the tofu with taco seasoning.', 'Pile chips, beans and tofu, and warm in the oven.', 'Top with salsa and avocado.'],
        },
      },
    ],
  },
  {
    key: 'milkshake',
    kitchens: ['american'],
    label: 'Milkshake',
    emoji: '🥤',
    words: /\b(milkshakes?|shakes?|frappuccinos?|frappe)\b/,
    original: o('Vanilla milkshake', '16 oz', 640, 13, 0),
    flips: [
      {
        name: 'Cookies and cream protein shake',
        portion: '16 oz',
        calories: 360,
        protein_g: 40,
        fiber_g: 1,
        gain_line: '+27g protein, same thick shake',
        diet: 'vegetarian',
        contains: ['dairy', 'gluten'],
        recipe: {
          ingredients: ['1 scoop (30 g) vanilla whey', '1 cup milk', '1 cup ice', '1 chocolate sandwich cookie'],
          steps: ['Blend the whey, milk and ice until thick.', 'Pulse in the cookie for 2 seconds.'],
        },
      },
      {
        name: 'Chocolate peanut butter protein shake',
        portion: '16 oz',
        calories: 420,
        protein_g: 38,
        fiber_g: 4,
        gain_line: '+25g protein, same chocolate PB',
        diet: 'vegetarian',
        contains: ['dairy', 'nuts'],
        recipe: {
          ingredients: ['1 scoop (30 g) chocolate whey', '1 cup milk', '1 tbsp peanut butter', '1/2 frozen banana'],
          steps: ['Blend everything until thick and smooth.'],
        },
      },
      {
        name: 'Strawberry soy protein shake',
        portion: '16 oz',
        calories: 330,
        protein_g: 30,
        fiber_g: 4,
        gain_line: '+17g protein, same creamy strawberry',
        diet: 'vegan',
        contains: ['soy'],
        recipe: {
          ingredients: ['1 scoop (30 g) soy protein', '1 cup soy milk', '1 cup frozen strawberries'],
          steps: ['Blend until thick and pink.'],
        },
      },
    ],
  },
  {
    key: 'cake',
    label: 'Cake',
    emoji: '🍰',
    words: /\b((?<!hot )cakes?|cheesecake|brownies?|cupcakes?)\b/,
    original: o('Chocolate cake', '1 slice', 520, 6, 2),
    flips: [
      {
        name: 'Protein cheesecake cup',
        portion: '1 cup',
        calories: 330,
        protein_g: 28,
        fiber_g: 1,
        gain_line: '+22g protein, same creamy cake',
        diet: 'vegetarian',
        contains: ['dairy', 'gluten'],
        recipe: {
          ingredients: [
            '3/4 cup nonfat Greek yogurt',
            '2 tbsp light cream cheese',
            '1/2 scoop (15 g) vanilla whey',
            '1 graham cracker, crushed',
            'Berries',
          ],
          steps: ['Beat the yogurt, cream cheese and whey until smooth.', 'Layer over the graham crumbs and top with berries.'],
        },
      },
      {
        name: 'Fudgy protein brownie',
        portion: '2 squares',
        calories: 300,
        protein_g: 22,
        fiber_g: 6,
        gain_line: '+16g protein, same fudgy bite',
        diet: 'vegetarian',
        contains: ['dairy', 'eggs'],
        recipe: {
          ingredients: ['1/2 cup black beans, rinsed', '1/2 scoop (15 g) chocolate whey', '1 egg', '1 tbsp cocoa', '1 tbsp maple syrup'],
          steps: ['Blend everything until smooth.', 'Bake in a small pan at 350°F (175°C) for 15 minutes.'],
        },
      },
      {
        name: 'Banana bread protein mug cake',
        portion: '1 mug',
        calories: 290,
        protein_g: 30,
        fiber_g: 4,
        gain_line: '+24g protein, same warm cake',
        diet: 'vegan',
        contains: ['soy', 'gluten'],
        recipe: {
          ingredients: [
            '1/4 cup oat flour',
            '1/2 banana, mashed',
            '1 scoop (30 g) vanilla pea protein',
            '3 tbsp soy milk',
            '1/4 tsp baking powder and a pinch of cinnamon',
          ],
          steps: ['Mix everything in a big mug.', 'Microwave 70 to 90 seconds, until just set.'],
        },
      },
    ],
  },
  {
    key: 'pancakes',
    kitchens: ['american'],
    label: 'Pancakes',
    emoji: '🥞',
    words: /\b(pancakes?|hot ?cakes?|waffles?|french toast|crepes?)\b/,
    original: o('Pancakes with syrup', '3 pancakes', 620, 12, 2),
    flips: [
      {
        name: 'Protein pancake stack',
        portion: '3 pancakes',
        calories: 450,
        protein_g: 38,
        fiber_g: 5,
        gain_line: '+26g protein, same fluffy stack',
        diet: 'vegetarian',
        contains: ['eggs', 'dairy', 'gluten'],
        recipe: {
          ingredients: ['1/2 cup oats', '1/2 cup egg whites', '1 scoop (30 g) vanilla whey', '1/2 banana', '1 tbsp maple syrup'],
          steps: [
            'Blend the oats, egg whites, whey and banana.',
            'Cook pancakes in a hot pan, about 2 minutes a side.',
            'Stack and drizzle with syrup.',
          ],
        },
      },
      {
        name: 'Cottage cheese waffles',
        portion: '2 waffles',
        calories: 420,
        protein_g: 32,
        fiber_g: 4,
        gain_line: '+20g protein, same crispy waffle',
        diet: 'vegetarian',
        contains: ['dairy', 'eggs', 'gluten'],
        recipe: {
          ingredients: ['1/2 cup cottage cheese', '2 eggs', '1/2 cup oats', '1/2 tsp baking powder', 'Berries'],
          steps: ['Blend into a batter.', 'Cook in a hot waffle iron until crisp.', 'Top with berries.'],
        },
      },
      {
        name: 'Banana oat pea protein pancakes',
        portion: '3 pancakes',
        calories: 430,
        protein_g: 28,
        fiber_g: 7,
        gain_line: '+16g protein, same pancake stack',
        diet: 'vegan',
        contains: ['gluten'],
        recipe: {
          ingredients: ['1/2 cup oats', '1 scoop (30 g) pea protein', '1 banana', '1/2 cup oat milk', '1/2 tsp baking powder'],
          steps: ['Blend into a batter.', 'Cook small pancakes in a lightly oiled pan.', 'Top with fruit.'],
        },
      },
    ],
  },
  // ---- Stage 53: cravings from the world's kitchens
  {
    key: 'ramen',
    kitchens: ['japanese'],
    label: 'Ramen',
    emoji: '🍜',
    words: /\b(ramen|tonkotsu|instant noodles|cup noodles?|cup of noodles|maruchan|pho|udon|miso soup|noodle soup)\b/,
    original: o('Tonkotsu ramen', '1 big bowl', 900, 26, 4),
    flips: [
      {
        name: 'Chicken miso ramen with a soft egg',
        portion: '1 big bowl',
        calories: 620,
        protein_g: 48,
        fiber_g: 6,
        gain_line: '+22g protein, same slurpable bowl',
        diet: 'any',
        contains: ['eggs', 'gluten', 'soy'],
        recipe: {
          ingredients: [
            '1 block (3 oz) ramen noodles',
            '4 oz cooked chicken breast, sliced',
            '2 cups low-sodium chicken broth',
            '1 tbsp white miso',
            '1 soft-boiled egg',
            'Spinach, green onions and a splash of soy sauce',
          ],
          steps: [
            'Simmer the broth, then whisk in the miso.',
            'Cook the noodles and spinach in the broth for 3 minutes.',
            'Top with the chicken, the halved egg, green onions and soy sauce.',
          ],
        },
      },
      {
        name: 'Shrimp and edamame soba bowl',
        portion: '1 bowl',
        calories: 560,
        protein_g: 40,
        fiber_g: 9,
        gain_line: '+14g protein and +5g fiber, same noodle night',
        diet: 'pescatarian',
        contains: ['shellfish', 'soy', 'gluten'],
        recipe: {
          ingredients: [
            '3 oz dry soba noodles',
            '4 oz shrimp, peeled',
            '1/2 cup shelled edamame',
            '1 tbsp soy sauce and 1 tsp sesame oil',
            'Cucumber, green onions and sesame seeds',
          ],
          steps: [
            'Boil the soba and edamame for 4 minutes, then rinse in cold water.',
            'Sear the shrimp 2 minutes a side.',
            'Toss everything with the soy sauce and sesame oil, and top with cucumber, green onions and sesame seeds.',
          ],
        },
      },
      {
        name: 'Tofu miso ramen with bok choy',
        portion: '1 big bowl',
        calories: 580,
        protein_g: 32,
        fiber_g: 8,
        gain_line: '+6g protein and +4g fiber, same cozy broth',
        diet: 'vegan',
        contains: ['soy', 'gluten'],
        recipe: {
          ingredients: [
            '1 block (3 oz) ramen noodles',
            '1/2 block (7 oz) firm tofu, cubed',
            '2 cups vegetable broth',
            '1 tbsp white miso',
            '1/2 cup shelled edamame',
            'Bok choy, mushrooms and green onions',
          ],
          steps: [
            'Simmer the broth with the mushrooms, then whisk in the miso.',
            'Cook the noodles, edamame and bok choy in the broth for 3 minutes.',
            'Add the tofu, warm it through and top with green onions.',
          ],
        },
      },
    ],
  },
  {
    key: 'orange-chicken',
    kitchens: ['chinese'],
    label: 'Orange chicken',
    emoji: '🥡',
    words: /\b(orange chicken|general tsos?|sesame chicken|sweet and sour|fried rice|chow mein|lo mein|kung pao|egg rolls?|chinese food|chinese takeout|panda express)\b/,
    original: o('Orange chicken with fried rice', '1 takeout plate', 1000, 32, 3),
    flips: [
      {
        name: 'Sticky orange chicken and rice',
        portion: '1 plate',
        calories: 600,
        protein_g: 48,
        fiber_g: 4,
        gain_line: '+16g protein, same sticky orange glaze',
        diet: 'any',
        contains: ['soy'],
        recipe: {
          ingredients: [
            '5 oz chicken breast, cubed',
            '1 tbsp cornstarch',
            '1 orange, juiced and zested',
            '1 tbsp soy sauce and 1 tsp honey',
            '3/4 cup cooked rice',
            'Broccoli and green onions',
          ],
          steps: [
            'Toss the chicken in the cornstarch and air-fry at 400°F (200°C) for 12 minutes.',
            'Simmer the orange juice, zest, soy sauce and honey for 3 minutes, until glossy.',
            'Toss the chicken in the glaze and serve over rice with broccoli and green onions.',
          ],
        },
      },
      {
        name: 'Shrimp fried rice with extra egg',
        portion: '1 big bowl',
        calories: 560,
        protein_g: 42,
        fiber_g: 5,
        gain_line: '+10g protein and +2g fiber, same wok-fried rice',
        diet: 'pescatarian',
        contains: ['shellfish', 'eggs', 'soy'],
        recipe: {
          ingredients: [
            '4 oz shrimp, peeled',
            '2 eggs and 2 egg whites',
            '3/4 cup cooked rice, chilled',
            '1/2 cup peas and carrots',
            '1 tbsp soy sauce and 1 tsp sesame oil',
            'Green onions',
          ],
          steps: [
            'Sear the shrimp 2 minutes a side and set them aside.',
            'Scramble the eggs, then add the rice and veggies and fry for 4 minutes.',
            'Stir in the shrimp, soy sauce and sesame oil, and top with green onions.',
          ],
        },
      },
      {
        name: 'Orange tofu with edamame and rice',
        portion: '1 plate',
        calories: 580,
        protein_g: 36,
        fiber_g: 8,
        gain_line: '+4g protein and +5g fiber, same sweet orange crunch',
        diet: 'vegan',
        contains: ['soy'],
        recipe: {
          ingredients: [
            '8 oz extra-firm tofu, cubed',
            '1 tbsp cornstarch',
            '1 orange, juiced and zested',
            '1 tbsp soy sauce and 1 tsp maple syrup',
            '1/2 cup shelled edamame',
            '1/2 cup cooked rice',
          ],
          steps: [
            'Toss the tofu in the cornstarch and air-fry at 400°F (200°C) for 15 minutes.',
            'Simmer the orange juice, zest, soy sauce and maple syrup for 3 minutes, until glossy.',
            'Toss the tofu and edamame in the glaze and serve over rice.',
          ],
        },
      },
    ],
  },
  {
    key: 'curry',
    kitchens: ['indian'],
    label: 'Curry',
    emoji: '🍛',
    words: /\b(curry|curries|butter chicken|tikka masala|tikka|biryani|naan|korma|vindaloo|dal|daal|dhal|saag|palak paneer|indian food|indian takeout)\b/,
    original: o('Butter chicken with rice and naan', '1 takeout plate', 1150, 36, 4),
    flips: [
      {
        name: 'Yogurt butter chicken with rice',
        portion: '1 plate',
        calories: 620,
        protein_g: 52,
        fiber_g: 4,
        gain_line: '+16g protein, same creamy tomato sauce',
        diet: 'any',
        contains: ['dairy'],
        recipe: {
          ingredients: [
            '5 oz chicken breast, cubed',
            '1/2 cup nonfat Greek yogurt',
            '1/2 cup tomato sauce',
            '2 tsp garam masala and 1 tsp butter',
            '3/4 cup cooked basmati rice',
            'Garlic, ginger and cilantro',
          ],
          steps: [
            'Coat the chicken in half the yogurt with the garam masala, garlic and ginger.',
            'Sear it in the butter for 6 minutes, then add the tomato sauce and simmer for 10 minutes.',
            'Stir in the rest of the yogurt off the heat and serve over rice with cilantro.',
          ],
        },
      },
      {
        name: 'Chickpea and paneer tikka masala',
        portion: '1 plate',
        calories: 700,
        protein_g: 42,
        fiber_g: 13,
        gain_line: '+6g protein and +9g fiber, same rich masala',
        diet: 'vegetarian',
        contains: ['dairy'],
        recipe: {
          ingredients: [
            '3 oz paneer, cubed',
            '3/4 cup chickpeas',
            '1/2 cup nonfat Greek yogurt',
            '1/2 cup tomato sauce',
            '2 tsp garam masala',
            '1/2 cup cooked basmati rice',
          ],
          steps: [
            'Brown the paneer in a hot pan for 4 minutes.',
            'Add the chickpeas, tomato sauce and garam masala and simmer for 8 minutes.',
            'Stir in the yogurt off the heat and serve over rice.',
          ],
        },
      },
      {
        name: 'Red lentil and tofu dal',
        portion: '1 big bowl',
        calories: 680,
        protein_g: 40,
        fiber_g: 13,
        gain_line: '+4g protein and +9g fiber, same warm spice',
        diet: 'vegan',
        contains: ['soy'],
        recipe: {
          ingredients: [
            '1/2 cup dry red lentils',
            '1/2 block (7 oz) firm tofu, cubed',
            '1/2 cup light coconut milk',
            '1 tsp each turmeric, cumin and garam masala',
            'Garlic, ginger and spinach',
            '1/2 cup cooked basmati rice',
          ],
          steps: [
            'Simmer the lentils in 2 cups of water with the spices for 15 minutes.',
            'Stir in the coconut milk, tofu and spinach and simmer 5 minutes more.',
            'Serve over rice.',
          ],
        },
      },
    ],
  },
  {
    key: 'empanadas',
    kitchens: ['latin'],
    label: 'Empanadas',
    emoji: '🥟',
    words: /\b(empanadas?|empanaditas?|samosas?|hot pockets?|meat pies?)\b/,
    original: o('Fried beef empanadas', '3 empanadas', 900, 27, 3),
    flips: [
      {
        name: 'Baked chicken and cheese empanadas',
        portion: '3 empanadas',
        calories: 560,
        protein_g: 44,
        fiber_g: 4,
        gain_line: '+17g protein, same golden crunch',
        diet: 'any',
        contains: ['dairy', 'gluten'],
        recipe: {
          ingredients: ['3 small flour tortillas', '3 oz cooked chicken, shredded', '1/3 cup part-skim mozzarella', '2 tbsp salsa verde', 'Cooking spray'],
          steps: [
            'Mix the chicken, cheese and salsa verde.',
            'Fill half of each tortilla, fold it over and press the edges with a fork.',
            'Spray and bake at 425°F (220°C) for 10 minutes, until golden.',
          ],
        },
      },
      {
        name: 'Turkey picadillo empanadas',
        portion: '3 empanadas',
        calories: 580,
        protein_g: 40,
        fiber_g: 8,
        gain_line: '+13g protein and +5g fiber, same savory filling',
        diet: 'any',
        contains: ['gluten'],
        recipe: {
          ingredients: [
            '3 small whole-wheat tortillas',
            '5 oz 93% lean ground turkey',
            '1/4 cup black beans',
            '2 tbsp tomato sauce',
            'Onion, cumin and a few olives',
            'Cooking spray',
          ],
          steps: [
            'Brown the turkey with the onion and cumin, then stir in the beans, tomato sauce and olives.',
            'Fill half of each tortilla, fold it over and press the edges with a fork.',
            'Spray and bake at 425°F (220°C) for 10 minutes, until golden.',
          ],
        },
      },
      {
        name: 'Lentil and tofu empanadas',
        portion: '3 empanadas',
        calories: 560,
        protein_g: 34,
        fiber_g: 11,
        gain_line: '+7g protein and +8g fiber, same hand-held fun',
        diet: 'vegan',
        contains: ['soy', 'gluten'],
        recipe: {
          ingredients: [
            '3 small whole-wheat tortillas',
            '1/2 cup cooked lentils',
            '5 oz firm tofu, crumbled',
            'Onion, cumin and smoked paprika',
            '2 tbsp salsa',
            'Cooking spray',
          ],
          steps: [
            'Brown the tofu with the onion and spices, then stir in the lentils and salsa.',
            'Fill half of each tortilla, fold it over and press the edges with a fork.',
            'Spray and bake at 425°F (220°C) for 10 minutes, until golden.',
          ],
        },
      },
    ],
  },
  {
    key: 'pad-thai',
    kitchens: ['southeast_asian'],
    label: 'Pad thai',
    emoji: '🥢',
    words: /\b(pad thai|pad see ew|pad kee mao|drunken noodles|peanut noodles|thai food|thai takeout)\b/,
    original: o('Shrimp pad thai', '1 takeout plate', 1000, 32, 4),
    flips: [
      {
        name: 'Chicken pad thai with extra egg',
        portion: '1 plate',
        calories: 700,
        protein_g: 48,
        fiber_g: 4,
        gain_line: '+16g protein, same tangy peanut noodles',
        diet: 'any',
        contains: ['eggs', 'nuts', 'soy'],
        recipe: {
          ingredients: [
            '3 oz dry rice noodles',
            '4 oz chicken breast, sliced',
            '1 egg and 2 egg whites',
            '1 tbsp peanut butter, 1 tbsp soy sauce and 1 lime',
            '1 cup bean sprouts and green onions',
            '1 tbsp chopped peanuts',
          ],
          steps: [
            'Soak the noodles in hot water for 8 minutes and drain.',
            'Sear the chicken for 5 minutes, push it to the side and scramble the eggs.',
            'Toss in the noodles, sprouts, peanut butter, soy sauce and lime juice for 2 minutes, until the sprouts are steaming hot, and top with green onions and peanuts.',
          ],
        },
      },
      {
        name: 'Shrimp and edamame pad thai',
        portion: '1 plate',
        calories: 680,
        protein_g: 46,
        fiber_g: 8,
        gain_line: '+14g protein and +4g fiber, same sweet-sour sauce',
        diet: 'pescatarian',
        contains: ['shellfish', 'eggs', 'nuts', 'soy'],
        recipe: {
          ingredients: [
            '3 oz dry rice noodles',
            '5 oz shrimp, peeled',
            '1/2 cup shelled edamame',
            '1 egg',
            '1 tbsp peanut butter, 1 tbsp soy sauce and 1 lime',
            '1 cup bean sprouts and green onions',
          ],
          steps: [
            'Soak the noodles in hot water for 8 minutes and drain.',
            'Sear the shrimp 2 minutes a side, then scramble the egg in the same pan.',
            'Toss in the noodles, edamame, sprouts, peanut butter, soy sauce and lime juice for 2 minutes, until the sprouts are steaming hot, and top with green onions.',
          ],
        },
      },
      {
        name: 'Tofu pad thai with peanuts',
        portion: '1 plate',
        calories: 700,
        protein_g: 38,
        fiber_g: 8,
        gain_line: '+6g protein and +4g fiber, same peanut crunch',
        diet: 'vegan',
        contains: ['soy', 'nuts'],
        recipe: {
          ingredients: [
            '3 oz dry rice noodles',
            '1/2 block (7 oz) firm tofu, cubed',
            '1/2 cup shelled edamame',
            '1 tbsp peanut butter, 1 tbsp soy sauce and 1 lime',
            '1 cup bean sprouts and green onions',
            '1 tbsp chopped peanuts',
          ],
          steps: [
            'Soak the noodles in hot water for 8 minutes and drain.',
            'Sear the tofu until golden, about 6 minutes.',
            'Toss in the noodles, edamame, sprouts, peanut butter, soy sauce and lime juice for 2 minutes, until the sprouts are steaming hot, and top with green onions and peanuts.',
          ],
        },
      },
    ],
  },
  {
    key: 'gyro',
    kitchens: ['mediterranean', 'middle_eastern'],
    label: 'Gyro',
    emoji: '🥙',
    words: /\b(gyros?|shawarma|doner|kebabs?|kebap|halal cart|chicken over rice|lamb over rice)\b/,
    original: o('Lamb gyro with fries', '1 gyro and fries', 1100, 34, 5),
    flips: [
      {
        name: 'Chicken shawarma pita with tzatziki',
        portion: '1 stuffed pita',
        calories: 500,
        protein_g: 44,
        fiber_g: 7,
        gain_line: '+10g protein and +2g fiber, same garlicky wrap',
        diet: 'any',
        contains: ['dairy', 'gluten'],
        recipe: {
          ingredients: [
            '1 whole-wheat pita',
            '5 oz chicken breast, sliced',
            '1 tsp shawarma seasoning',
            '1/3 cup tzatziki',
            'Tomato, red onion and lettuce',
          ],
          steps: [
            'Toss the chicken with the shawarma seasoning and a little oil.',
            'Sear it for 6 minutes, until charred at the edges.',
            'Stuff the warm pita with the chicken, tzatziki, tomato, onion and lettuce.',
          ],
        },
      },
      {
        name: 'Turkey kofta with hummus and salad',
        portion: '1 plate',
        calories: 520,
        protein_g: 40,
        fiber_g: 8,
        gain_line: '+6g protein and +3g fiber, same smoky grill',
        diet: 'any',
        contains: ['gluten'],
        recipe: {
          ingredients: [
            '6 oz 93% lean ground turkey',
            '1 tsp cumin and 1 tsp smoked paprika',
            'Parsley and garlic',
            '1/4 cup hummus',
            '1/2 whole-wheat pita',
            'Cucumber, tomato and red onion salad',
          ],
          steps: [
            'Mix the turkey with the spices, parsley and garlic, and shape it into 4 logs.',
            'Grill or pan-sear them for 10 minutes, turning, until cooked through.',
            'Serve with the hummus, the pita and the salad.',
          ],
        },
      },
      {
        name: 'Seitan shawarma pita with hummus',
        portion: '1 stuffed pita',
        calories: 500,
        protein_g: 38,
        fiber_g: 10,
        gain_line: '+4g protein and +5g fiber, same spiced wrap',
        diet: 'vegan',
        contains: ['gluten'],
        recipe: {
          ingredients: ['4 oz seitan, sliced', '1 tsp shawarma seasoning', '1 whole-wheat pita', '1/4 cup hummus', 'Tomato, red onion and lettuce'],
          steps: [
            'Toss the seitan with the shawarma seasoning and a little oil.',
            'Sear it for 5 minutes, until crisp at the edges.',
            'Spread the pita with hummus and stuff it with the seitan, tomato, onion and lettuce.',
          ],
        },
      },
    ],
  },
];

/** The built-in cravings and their flips, reading in the app's language. */
export const CRAVINGS: readonly LibraryCraving[] = WRITTEN.map((c) => speaking(c, FLIP_TEXT, FLIPS_ES));

/** The craving tiles, the ones from a kitchen they love first. */
export function cravingsInOrder(loved: readonly Kitchen[]): LibraryCraving[] {
  return lovedFirst(CRAVINGS, (c) => c.kitchens ?? [], loved);
}

/** The built-in craving a typed craving matches, in English or Spanish, if any. */
export function matchCraving(typed: string): LibraryCraving | null {
  const text = typed.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim();
  if (text.length < 2) return null;
  return CRAVINGS.find((c) => c.words.test(text)) ?? CRAVINGS.find((c) => CRAVING_WORDS_ES[c.key]?.test(text)) ?? null;
}

/** Better help 3: not suggested while pregnant (US food safety advice): a soft egg, and cold sliced turkey. By craving, then index. */
export const NOT_EXPECTING_FLIPS: Readonly<Record<string, readonly number[]>> = { ramen: [0], chips: [2] };

/** Which of a craving's three flips suit the eating style (by their index, which logging keeps). `expecting` leaves out what isn't safe while pregnant. */
export function suitableFlips(craving: LibraryCraving, diet: Diet, avoid: readonly Avoid[], practices: readonly Practice[] = [], expecting = false): number[] {
  return craving.flips.flatMap((f, i) =>
    !(expecting && NOT_EXPECTING_FLIPS[craving.key]?.includes(i)) && suitsDiet(f.diet, diet) && !f.contains.some((c) => avoid.includes(c)) && suitsPractices(english(f).name, english(f).recipe.ingredients, practices) ? [i] : [],
  );
}

/** The emoji for a craving that isn't built in (its flips come from the AI). */
export const ANY_CRAVING_EMOJI = '✨';

/** Stage 13: how much of a craving's flips (the ones that suit the eating style) have been made. */
export interface CravingProgress {
  made: number;
  total: number;
  mastered: boolean;
}

export function cravingProgress(
  craving: LibraryCraving,
  made: ReadonlySet<number> | undefined,
  diet: Diet,
  avoid: readonly Avoid[],
  practices: readonly Practice[] = [],
  expecting = false,
): CravingProgress {
  const suitable = suitableFlips(craving, diet, avoid, practices, expecting);
  const count = suitable.filter((i) => made?.has(i) ?? false).length;
  return { made: count, total: suitable.length, mastered: suitable.length > 0 && count === suitable.length };
}

/** The whole collection: flips made and flips there are, over every built-in craving, plus cravings mastered. */
export function collectionTotals(
  made: ReadonlyMap<string, ReadonlySet<number>>,
  diet: Diet,
  avoid: readonly Avoid[],
  practices: readonly Practice[] = [],
  expecting = false,
): { made: number; total: number; mastered: number } {
  return CRAVINGS.reduce(
    (sum, c) => {
      const p = cravingProgress(c, made.get(c.key), diet, avoid, practices, expecting);
      return { made: sum.made + p.made, total: sum.total + p.total, mastered: sum.mastered + (p.mastered ? 1 : 0) };
    },
    { made: 0, total: 0, mastered: 0 },
  );
}
