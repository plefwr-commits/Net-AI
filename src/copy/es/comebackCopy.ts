// Stage 55: welcome back in Spanish. Same keys as ../comebackCopy.ts.

import type { comebackCopy } from '../comebackCopy.ts';
import type { Widen } from '../types.ts';

export const comebackCopyEs: Widen<typeof comebackCopy> = {
  // ---------- The welcome
  welcomeEyebrow: 'De vuelta',
  welcomeTitle: '¡Qué bueno verte!',
  welcomeBody: 'Tu nivel, tus insignias, tu recetario y tu mejor racha siguen aquí.',
  welcomeRun: (days: number, xp: number) => `Registra una comida ${days} días esta semana para un reto de regreso que vale +${xp} XP.`,
  welcomeDayOne: (more: number, xp: number) => `El día 1 ya está. Una comida ${more} días más esta semana vale +${xp} XP.`,
  relight: 'Encender mi llama',
  lookAround: 'Primero quiero ver',
  flameLabel: 'Tu llama, encendiéndose otra vez',
  keptLevel: (level: number) => `Nivel ${level}`,
  keptBest: (days: number) => (days === 1 ? 'Mejor racha: 1 día' : `Mejor racha: ${days} días`),
  keptBadges: (n: number) => (n === 1 ? '1 insignia' : `${n} insignias`),

  // ---------- The Home card
  eyebrow: 'Reto de regreso',
  awayTitle: '¡Qué bueno verte!',
  awayBody: (days: number, xp: number) => `Registra una comida para encender tu llama y llenar el día 1. Una comida ${days} días esta semana vale +${xp} XP.`,
  dayTitle: (day: number, of: number) => `Día ${day} de ${of} de tu regreso`,
  runBody: (more: number, weekday: string, xp: number) =>
    more === 1
      ? `1 día más con una comida, hasta el ${weekday}, para +${xp} XP.`
      : `${more} días más con una comida, hasta el ${weekday}, para +${xp} XP.`,
  /** Mid-sentence, so lowercase as Spanish writes them. */
  weekdays: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'],
  runBodyToday: (xp: number) => `Registra una comida hoy para terminarlo y ganar +${xp} XP.`,
  todayCounts: 'Hoy ya cuenta. Nos vemos mañana.',
  doneTitle: '¡Regreso completo!',
  doneBody: (xp: number) => `+${xp} XP. Volviste y seguiste adelante.`,
  logButton: 'Registrar una comida',
  nodeDone: (day: number) => `Día ${day}, listo`,
  nodeToDo: (day: number) => `Día ${day}, por llenar`,

  // ---------- The come-back notes
  noteTitles: ['Tu llama está lista cuando tú lo estés', 'Todo lo que ganaste sigue aquí'],
  noteFirst: (xp: number) => `Una comida la enciende otra vez y empieza un reto de regreso que vale +${xp} XP.`,
  noteSecond: (best: number) =>
    best > 1
      ? `Tu nivel, tus insignias y tu mejor racha de ${best} días te esperan. Con una comida retomas el ritmo.`
      : 'Tu nivel y tus insignias te esperan. Con una comida retomas el ritmo.',
  notesLabel: 'Notas de regreso',
  notesDetail: 'Dos notas amables si te alejas un tiempo, cuando terminan los recordatorios de comidas. Y nada más.',

  // ---------- The finish
  toastTitle: '¡Regreso completo!',
  toastBody: (xp: number) => `+${xp} XP por volver y seguir adelante.`,
};
