// Stage 53: Kitchens you love, in Make it yours and on the last setup card.
// Each kitchen's tile names three dishes it is known for.

import type { Kitchen } from '@core/kitchens.ts';

export const kitchensCopy = {
  label: 'Kitchens you love',
  hint: 'Tap the ones that make you hungry. Their dishes come first, and nothing is ruled out.',
  names: {
    mexican: 'Mexican',
    latin: 'Latin American',
    caribbean: 'Caribbean',
    italian: 'Italian',
    mediterranean: 'Greek and Mediterranean',
    middle_eastern: 'Middle Eastern',
    african: 'African',
    indian: 'Indian',
    chinese: 'Chinese',
    japanese: 'Japanese',
    korean: 'Korean',
    southeast_asian: 'Thai, Viet and Filipino',
    american: 'American classics',
  } as Record<Kitchen, string>,
  dishes: {
    mexican: 'Tacos, pozole, chilaquiles',
    latin: 'Arepas, pupusas, lomo saltado',
    caribbean: 'Jerk chicken, mofongo, rice and peas',
    italian: 'Pasta, risotto, minestrone',
    mediterranean: 'Souvlaki, Greek salad, grilled fish',
    middle_eastern: 'Shawarma, falafel, hummus',
    african: 'Jollof rice, injera, suya',
    indian: 'Butter chicken, dal, tikka',
    chinese: 'Stir-fry, dumplings, fried rice',
    japanese: 'Sushi, ramen, teriyaki',
    korean: 'Bibimbap, bulgogi, kimchi',
    southeast_asian: 'Pho, pad thai, adobo',
    american: 'Burgers, BBQ, mac and cheese',
  } as Record<Kitchen, string>,
  /** The food passport above the tiles. */
  passportEmpty: 'Your food passport is empty',
  passport: (n: number) => (n === 1 ? '1 stamp in your food passport' : `${n} stamps in your food passport`),
  /** The last name in a list: "Mexican, Korean and Italian" (names as the tiles say them). */
  andLast: (name: string) => ` and ${name}`,
  firstUp: (list: string) => `${list} come first in recipes, flips and ideas.`,
  /** For screen readers on a tile. */
  tileLabel: (name: string, dishes: string) => `${name}: ${dishes}`,
  /** The Make it yours summary line in Settings, when some are picked. */
  summary: (n: number) => (n === 1 ? '1 kitchen you love' : `${n} kitchens you love`),
  /** Coming back from Settings with the menu re-ordered. */
  saved: 'Your kitchens come first now.',
};
