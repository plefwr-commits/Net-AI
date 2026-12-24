// "What should I eat?" in Spanish. Same keys as ../eatCopy.ts.

import type { eatCopy } from '../eatCopy.ts';
import type { Widen } from '../types.ts';

export const eatCopyEs: Widen<typeof eatCopy> = {
  title: '¿Qué como?',
  tabs: { now: 'Ahora', tonight: 'Cena', week: 'Semana', out: 'Fuera' },

  bites: {
    morning: 'Para esta mañana',
    afternoon: 'Para esta tarde',
    before: 'Algo antes de la cena',
    evening: 'Para esta noche',
    late: 'Para más tarde',
  },
  start: 'Un buen comienzo para tu proteína de hoy.',
  lands: (grams: number) => `Con esto llegas a ${grams}g de proteína hoy.`,
  landsDone: 'Con esto completas tu proteína de hoy.',
  speedLabel: 'Qué tipo de plato',
  make: 'Preparar esto',

  libraryLine: 'Todas nuestras recetas, para cualquier comida',
  ideasLine: 'Cinco ideas nuevas para deslizar',
  bookLine: 'Todo lo que guardaste o cocinaste',
};
