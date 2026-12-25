// What Progress opens with, in Spanish. Same keys as ../weekStoryCopy.ts. With
// tú, and worded so it fits everyone.

import type { Widen } from '../types.ts';
import type { weekStoryCopy } from '../weekStoryCopy.ts';

const days = (n: number) => (n === 1 ? '1 día' : `${n} días`);
const ofWeek = (n: number, all: string) => (n >= 7 ? all : `${n} de los últimos 7 días`);

export const weekStoryCopyEs: Widen<typeof weekStoryCopy> = {
  kicker: 'Así fue tu semana',

  better: {
    sleep: 'Dormiste mejor que la semana anterior.',
    energy: 'Tuviste más energía que la semana anterior.',
    mood: 'Tuviste mejor ánimo que la semana anterior.',
    calm: 'Sentiste más calma que la semana anterior.',
    gut: 'Tu estómago estuvo mejor que la semana anterior.',
  },
  upFrom: (now: string, before: string) => `${now} de 5 en tus respuestas. Antes, ${before}.`,
  good: {
    sleep: (n: number) => (n >= 7 ? 'Dormiste bien todas las noches de esta semana.' : `Dormiste bien ${n} de las últimas 7 noches.`),
    energy: (n: number) => `Tuviste buena energía ${ofWeek(n, 'toda la semana')}.`,
    mood: (n: number) => `Tuviste buen ánimo ${ofWeek(n, 'toda la semana')}.`,
    calm: (n: number) => `Sentiste calma ${ofWeek(n, 'toda la semana')}.`,
    gut: (n: number) => `Tu estómago estuvo bien ${ofWeek(n, 'toda la semana')}.`,
  },
  heavy: (n: number) => `Fue una semana pesada, y aun así te cuidaste ${n >= 7 ? 'todos los días' : days(n)}.`,
  heavyPlain: 'Fue una semana pesada, y llegaste hasta aquí.',
  protein: (n: number) => `Lograste tu proteína ${ofWeek(n, 'todos los días de esta semana')}.`,
  moved: (n: number) => `Te moviste ${ofWeek(n, 'todos los días de esta semana')}.`,
  kind: (n: number) => `Te diste un momento ${ofWeek(n, 'todos los días de esta semana')}.`,
  logged: (n: number) => `Estuviste presente ${ofWeek(n, 'todos los días de esta semana')}.`,
  loggedFew: (n: number) => (n === 1 ? 'Registraste un día, y cuenta.' : `Registraste ${days(n)}, y cada uno cuenta.`),
  every: 'Registraste todos los días desde que empezaste.',
  first: 'Tu historia ya tiene su primer día.',
  back: 'Te tomaste una pausa, y volviste.',
  quiet: 'Fue una semana tranquila, y está bien.',
  more: (n: number) => `${n === 1 ? 'Un día' : `${n} días`} más que la semana anterior.`,
  stillHere: 'Todo lo que registraste sigue aquí.',
  strip: (list: string) => `Los días: ${list}`,

  stepKicker: 'Un siguiente paso',
  steps: {
    eat: { title: 'Come algo rico ahora.', button: '¿Qué como?' },
    why: { title: 'Mira qué puede haber detrás, y una cosa pequeña que puede ayudar.', button: '¿Por qué me siento así?' },
    tick: { title: 'Sigue con tus 7 días.', button: 'Ver mis 7 días' },
    change: { title: 'Prueba un cambio pequeño 7 días y mira si ayuda.', button: 'Elegir un cambio pequeño' },
    rest: { title: 'Regálate un minuto de calma.', button: 'Abrir Tiempo para ti' },
    protein: { title: 'Pon la proteína primero en tu próxima comida.', button: '¿Qué como?' },
    spread: { title: 'Apunta a 25g o más de proteína en tu próxima comida.', button: '¿Qué como?' },
    moving: { title: 'Haz un Power Up de 20 minutos.', button: 'Registrar un Power Up' },
    log: { title: 'Registra tu próxima comida.', button: 'Registrar una comida' },
    story: { title: 'Por hoy ya está todo. Mira tu semana como una historia.', button: 'Ver tu semana' },
  },
  hard: {
    sleep: 'Dormir fue lo difícil esta semana.',
    energy: 'La energía fue lo difícil esta semana.',
    mood: 'Tu ánimo tuvo una semana difícil.',
    calm: 'El estrés fue lo difícil esta semana.',
    gut: 'Tu estómago tuvo una semana difícil.',
  },
  foodsButton: 'Ver más alimentos',
  addFood: (food: string, name: string) => `Agrega ${food} a tu día, por su ${name}.`,
  addAny: (name: string) => `Agrega algo con ${name} a tu día.`,

  also: 'También esta semana',
  bestStreak: (n: number) => `Mejor racha: ${days(n)}`,
  newStreak: 'Una comida la reinicia.',
  longestStreak: 'La más larga hasta ahora.',
  youngStreak: 'Cualquier comida que registres la mantiene.',
  activeDays: 'Días activos',
  kindDays: 'Días para ti',
  shareLine: 'Una tarjeta con lo bueno, para tus amistades.',
};
