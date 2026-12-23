// Better help 2 in Spanish. Same keys as ../perimenopauseCopy.ts. It says what
// went together, never what caused it or what to stop eating.

import type { perimenopauseCopy } from '../perimenopauseCopy.ts';
import type { Widen } from '../types.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const perimenopauseCopyEs: Widen<typeof perimenopauseCopy> = {
  signs: { flashes: 'Bochornos', sweats: 'Sudores nocturnos', achy: 'Dolor articular', foggy: 'Mente nublada' },
  howMany: '¿Cuántos llevas hoy?',
  fewer: 'Uno menos',
  more: 'Uno más',
  hadTitle: '¿Algo de esto desde anoche?',
  hadSpotted: 'Marcado según las comidas que registraste. Toca para cambiarlo.',
  triggers: { caffeine: 'Cafeína', alcohol: 'Alcohol', spicy: 'Picante' },
  hadNone: 'Nada de esto',

  todayCount: (n: number) => (n === 0 ? 'Sin bochornos anotados hoy' : `${n} ${plural(n, 'bochorno', 'bochornos')} hoy`),
  weekHot: (n: number) => `Bochornos o sudores: ${n} de los últimos 7 días.`,
  add: 'Tuve un bochorno',
  undo: 'Quitar uno',
  kind: [
    'Anotado. La mayoría pasa en unos minutos.',
    'Anotado. Algo fresco de tomar o una capa menos puede sentirse bien ahora.',
    'Anotado. No es tu culpa, y va a pasar.',
  ],
  breathe: 'Respirar mientras pasa',
  openPage: 'Abrir tu página de perimenopausia',

  signsTitle: '¿Algo más hoy?',
  daysTitle: 'Tus últimos 14 días',
  daysEmpty: 'Cada día que nos cuentas aparece aquí, con tus bochornos, sudores nocturnos y sueño.',
  rows: { flashes: 'Bochornos', sweats: 'Sudores nocturnos', sleep: 'Sueño' },
  sleepKey: 'Un punto más grande es una mejor noche.',
  tapDay: 'Toca un día para verlo.',
  dayNone: 'Nada anotado',
  dayFlashes: (n: number) => (n === 0 ? 'Sin bochornos' : `${n} ${plural(n, 'bochorno', 'bochornos')}`),
  daySweats: 'sudores nocturnos',
  daySleep: (word: string) => `sueño: ${word}`,
  dayHad: (list: string) => `Hubo: ${list}`,
  weekNow: (now: string) => `Bochornos esta semana: ${now} al día en promedio.`,
  weekBoth: (now: string, before: string) => `Bochornos esta semana: ${now} al día en promedio. La semana anterior: ${before}.`,

  linksTitle: 'Qué los acompaña',
  learning: (n: number, of: number) => `${n} de ${of} días`,
  learningLine: 'Después de 14 días de respuestas, comparamos tus días con y sin cafeína, alcohol y picante.',
  quiet: 'Sin bochornos ni sudores nocturnos en estos días, así que no hay nada que comparar.',
  verdicts: {
    goes: {
      caffeine: 'Tienes más en los días con cafeína.',
      alcohol: 'Tienes más en los días con alcohol.',
      spicy: 'Tienes más en los días con picante.',
    },
    none: {
      caffeine: 'Sin relación clara hasta ahora. Tu café se ve bien aquí.',
      alcohol: 'Sin relación clara hasta ahora.',
      spicy: 'Sin relación clara hasta ahora. Disfruta tu salsa.',
    },
    unclear: 'Nada claro todavía. Más días van a ayudar.',
    most: 'Está en casi todos tus días, así que hay poco que comparar.',
    few: 'Casi nunca aparece, así que hay poco que comparar.',
  },
  withIt: 'Con',
  without: 'Sin',
  aDay: (n: string) => `${n} al día`,
  chance: 'Aquí una noche con sudores cuenta como uno. Esto es lo que coincidió en tus últimas 5 semanas, no lo que lo causó. Una parte puede ser casualidad.',

  oftenTitle: 'No tienes por qué aguantarlo',
  oftenLine: (n: number) => `Hubo bochornos o sudores nocturnos en ${n} de los últimos 7 días. Si te agotan, cuéntale a tu médico. Hay tratamientos que ayudan, con hormonas y sin ellas.`,

  periodsTitle: 'Tus periodos',
  periodLast: (date: string, days: number) => `El último empezó el ${date}, hace ${days} ${plural(days, 'día', 'días')}.`,
  periodToday: 'Uno empezó hoy.',
  periodChanging: 'En estos años pueden llegar antes o después, o parar un tiempo. Doce meses seguidos sin periodo significan menopausia.',
  periodYear: 'Si no has tenido otro desde entonces, son 12 meses o más, y eso suele significar menopausia. Cualquier sangrado a partir de ahora es razón para llamar a tu médico.',
  periodUnknown: 'Anota el día en que empiece uno, y esta página lleva la cuenta por ti. Doce meses seguidos sin periodo significan menopausia.',
  periodSince: (days: number) => `${days} días desde tu último periodo`,
  bledAfterYear: 'Pasaste un año o más sin periodo, y ahora hay sangrado. Llama a tu médico y cuéntale, aunque haya sido poco.',
  late: 'En estos años el periodo puede llegar antes o después. Si los tuyos llegan con menos de 21 días entre uno y otro, o son mucho más abundantes, cuéntale a tu médico.',

  periodDoctor: [
    'Sangrado muy abundante, sangrado entre periodos, o periodos con menos de 21 días entre uno y otro.',
    'Cualquier sangrado después de 12 meses sin periodo.',
  ],

  offerTitle: 'Descubre qué acompaña a los tuyos',
  offerLine: 'Anota un bochorno con un toque. Después de dos semanas, esta página compara tus días con y sin cafeína, alcohol y picante.',
};
