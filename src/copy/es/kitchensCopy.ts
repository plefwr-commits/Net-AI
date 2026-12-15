// Stage 53: Cocinas que te encantan, in Spanish. Same keys as ../kitchensCopy.ts.

import type { kitchensCopy } from '../kitchensCopy.ts';
import type { Widen } from '../types.ts';

export const kitchensCopyEs: Widen<typeof kitchensCopy> = {
  label: 'Cocinas que te encantan',
  hint: 'Toca las que te dan hambre. Sus platillos salen primero, y nada queda fuera.',
  names: {
    mexican: 'Mexicana',
    latin: 'Latinoamericana',
    caribbean: 'Caribeña',
    italian: 'Italiana',
    mediterranean: 'Griega y mediterránea',
    middle_eastern: 'Del Medio Oriente',
    african: 'Africana',
    indian: 'India',
    chinese: 'China',
    japanese: 'Japonesa',
    korean: 'Coreana',
    southeast_asian: 'Tailandesa, vietnamita y filipina',
    american: 'Clásicos americanos',
  },
  dishes: {
    mexican: 'Tacos, pozole, chilaquiles',
    latin: 'Arepas, pupusas, lomo saltado',
    caribbean: 'Pollo jerk, mofongo, arroz con gandules',
    italian: 'Pasta, risotto, minestrone',
    mediterranean: 'Souvlaki, ensalada griega, pescado a la parrilla',
    middle_eastern: 'Shawarma, falafel, hummus',
    african: 'Arroz jollof, injera, suya',
    indian: 'Pollo a la mantequilla, dal, tikka',
    chinese: 'Salteados, dumplings, arroz frito',
    japanese: 'Sushi, ramen, teriyaki',
    korean: 'Bibimbap, bulgogi, kimchi',
    southeast_asian: 'Pho, pad thai, adobo',
    american: 'Hamburguesas, BBQ, macarrones con queso',
  },
  passportEmpty: 'Tu pasaporte de comida está vacío',
  passport: (n: number) => (n === 1 ? '1 sello en tu pasaporte de comida' : `${n} sellos en tu pasaporte de comida`),
  /** "y" turns into "e" before an "i" sound: "Coreana e India". */
  andLast: (name: string) => (/^h?[iíIÍ](?![aeouáéóú])/i.test(name) ? ` e ${name}` : ` y ${name}`),
  firstUp: (list: string) => `${list}: salen primero en recetas, antojos e ideas.`,
  tileLabel: (name: string, dishes: string) => `${name}: ${dishes}`,
  summary: (n: number) => (n === 1 ? '1 cocina que te encanta' : `${n} cocinas que te encantan`),
  saved: 'Tus cocinas salen primero ahora.',
};
