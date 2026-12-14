// Stage 53: recovery days and the muscle streak in Spanish. Same keys as
// ../recoveryCopy.ts. Hunger on a recovery day is normal and fed, never fought.

import type { muscleCopy, recoveryCopy } from '../recoveryCopy.ts';
import type { Widen } from '../types.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const recoveryCopyEs: Widen<typeof recoveryCopy> = {
  kicker: 'Día de recuperación',
  titles: {
    short_night: 'Noche corta. Hora de recargar.',
    rough_night: 'Noche difícil. Con calma.',
    hard_workout: 'Gran entrenamiento. Día de recargar energía.',
  },
  sleepChip: (hours: number) => `${hours} ${plural(hours, 'hora', 'horas')} de sueño`,
  roughChip: 'Una noche difícil',
  workoutChip: (minutes: number, activity: string, when: string) => `${activity} de ${minutes} min, ${when}`,
  activityNouns: {
    walk: 'Caminata',
    run: 'Carrera',
    bike: 'Paseo en bici',
    strength: 'Entrenamiento de fuerza',
    swim: 'Nado',
    yoga: 'Yoga',
    hiit: 'HIIT',
    sports: 'Partido',
    dance: 'Baile',
    hike: 'Excursión',
    other: 'Entrenamiento',
  },
  whenToday: 'hoy',
  whenYesterday: 'ayer',
  normalSleep: 'El hambre y los antojos suelen subir después de una noche corta o difícil. Hoy es normal, no un error.',
  normalWorkout: 'El hambre suele subir después de un entrenamiento duro. Tus músculos se están reconstruyendo, así que aliméntalos bien.',
  rechargeTitle: 'Recarga',
  rechargeCount: (done: number) => `${done} de 3`,
  parts: { protein: 'Comida llena de proteína', fiber: 'Fibra con una comida', water: 'La mitad de tu agua' },
  partLabel: (part: string, done: boolean) => `${part}: ${done ? 'listo' : 'todavía no'}`,
  batteryLabel: (done: number) => `Recarga: ${done} de 3 listos`,
  recharged: '¡Recargado! Energía estable para el resto del día.',
  rechargedShort: '¡Recargado!',
  addWater: 'Agregar un vaso de agua',
  dishesTitle: 'Energía estable para ahora',
  dishLine: (grams: number, minutes: number) => `${grams}g de proteína, ${minutes} min`,
  dishLineCalm: (minutes: number) => `${minutes} min`,
  dishCook: (name: string) => `Cocinar ${name}`,
  tipSleep: 'Esta noche, relajarte un poco antes prepara un mejor mañana.',
  tipWorkout: 'Repartir la proteína en el día ayuda a que tus músculos se reconstruyan.',
  coachPill: 'Día de recuperación',
  coachCravings: 'Los antojos suben en los días de recuperación, y es normal.',
  coachSleep:
    'Después de una noche corta o difícil, el hambre y los antojos suben, y es normal. Comidas regulares con proteína, fibra y carbohidratos lentos mantienen tu energía pareja hoy, y el agua también ayuda.',
};

export const muscleCopyEs: Widen<typeof muscleCopy> = {
  kicker: 'Racha de músculo',
  streak: (weeks: number) => `Racha de ${weeks} ${plural(weeks, 'semana', 'semanas')}`,
  streakNone: 'Empieza tu racha',
  rule: 'Un entrenamiento de fuerza y tu proteína el mismo día hacen un día de músculo. Dos por semana aseguran la semana.',
  thisWeek: (count: number) => `${count} de 2 días de músculo esta semana`,
  locked: (count: number) => (count > 2 ? `Semana asegurada, con ${count} días de músculo` : 'Semana asegurada'),
  best: (weeks: number) => `Mejor: ${weeks} ${plural(weeks, 'semana', 'semanas')}`,
  todayMuscle: '¡Día de músculo! Levantar más proteína es como crece el músculo.',
  todayLifted: (grams: number) => `Hoy levantaste. ${grams}g más de proteína lo hacen un día de músculo.`,
  todayLiftedCalm: 'Hoy levantaste. Logra tu proteína para hacerlo un día de músculo.',
  todayProtein: 'Proteína lograda. Un entrenamiento de fuerza hoy lo hace un día de músculo.',
  todayNeither: 'Levanta y logra tu proteína el mismo día para un día de músculo.',
  muscleUp: '¡Día de músculo!',
  muscleUpLocked: (weeks: number) => `¡Día de músculo! Semana asegurada: racha de ${weeks} ${plural(weeks, 'semana', 'semanas')}.`,
  logLift: 'Registrar un entrenamiento de fuerza',
  dayLabel: (weekday: string, state: string) => `${weekday}: ${state}`,
  dayStates: { muscle: 'día de músculo', lift: 'levantaste', protein: 'proteína lograda', none: 'todavía no' },
  inviteTitle: 'Mantén tu músculo fuerte',
  inviteBody:
    'Dos entrenamientos de fuerza por semana, cada uno en un día en que logras tu proteína, construyen y mantienen el músculo. Importa más con cada año después de los 40.',
  inviteBodyGlp1: 'Con un medicamento GLP-1, los entrenamientos de fuerza y la proteína son lo que protege tu músculo. La idea es tener dos días de músculo por semana.',
  progressTitle: 'Racha de músculo',
  progressWeek: (date: string, locked: boolean) => `Semana del ${date}: ${locked ? 'asegurada' : 'sin asegurar'}`,
  coachPill: (weeks: number) => `Racha de músculo: ${weeks} ${plural(weeks, 'semana', 'semanas')}`,
  coachLifted: 'Hoy levantaste, así que la proteína es la otra mitad de un día de músculo.',
};
