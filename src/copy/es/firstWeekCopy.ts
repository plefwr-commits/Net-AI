// Stage 53: the first week in Spanish. Same keys as ../firstWeekCopy.ts.

import type { firstWeekCopy } from '../firstWeekCopy.ts';
import type { Widen } from '../types.ts';

export const firstWeekCopyEs: Widen<typeof firstWeekCopy> = {
  names: {
    quests: 'Misiones',
    coach: 'Pregúntale al Coach',
    power: 'Voltea el antojo y Power Up',
    cook: 'Cocina esto y tu jardín',
    feel: 'Comida y ánimo, y grupos',
    wrapped: 'Temporadas y Tu semana',
  },
  blurbs: {
    quests: 'Tres pequeñas victorias cada día y una más grande cada semana. Se marcan solas mientras registras.',
    coach: 'Un coach en tu bolsillo. Pregunta lo que quieras sobre comida, proteína o tu día, cuando quieras.',
    power: 'Convierte un antojo en algo que te encante, vuelve un entrenamiento un Power Up y conoce tu puntaje de salud.',
    cook: 'Recetas que van con tu día y un jardín que crece con cada planta nueva que comes esta semana.',
    feel: 'Descubre cómo te hace sentir la comida, arma un grupo con amigos y construye tu racha de músculo.',
    wrapped: 'Una temporada nueva que escalar cada mes y tu semana contada como historia cada domingo.',
  },
  tryIt: {
    quests: 'Ver mis misiones',
    coach: 'Preguntarle algo al Coach',
    power: 'Voltear un antojo',
    cook: 'Buscar algo para cocinar',
    feel: 'Abrir el laboratorio de comida y ánimo',
    wrapped: 'Ver mi temporada',
  },
  dayOneName: 'Registrar y el anillo de proteína',

  eyebrow: 'Tu primera semana',
  dayOf: (day: number) => `Día ${day} de 7`,
  dayOneTitle: 'Día 1: tu primera victoria',
  dayOneBody: 'Registra una comida y mira cómo se llena tu anillo de proteína. Esta semana se abre algo nuevo cada día.',
  newToday: (name: string) => `Nuevo hoy: ${name}`,
  newTodayBody: 'Toca para ver qué hace.',
  doneTitle: 'Terminaste tu primera semana',
  doneBody: 'Todo está abierto. Ahora todo es tuyo.',
  tomorrow: (name: string) => `Mañana: ${name}`,
  onDay: (day: number, name: string) => `Día ${day}: ${name}`,
  openNow: '¿No puedes esperar? Ábrelo ya',
  openedEarly: 'Abierto antes. El siguiente se abre mañana.',
  everything: 'Abrir todo ya',
  nodeOpen: (day: number, name: string) => `Día ${day}, ${name}, abierto`,
  nodeLocked: (day: number, name: string) => `Día ${day}, ${name}, se abre el día ${day}`,
  nodeToday: (day: number, name: string) => `Día ${day}, hoy, ${name}`,

  unlockedEyebrow: (day: number) => `Desbloqueo del día ${day}`,
  earlyEyebrow: 'Abierto antes',
  newTitle: (name: string) => `Nuevo: ${name}`,
  manyTitle: (n: number) => `Se acaban de abrir ${n} cosas nuevas`,
  manyBody: 'Estuviste fuera un rato, así que se abrieron todas juntas.',
  letsGo: '¡Vamos!',
  later: 'Después',
  gradEyebrow: 'Primera semana lista',
  gradTitle: 'Completaste tu primera semana',
  gradBody: 'Ya está todo abierto. Esta es toda la app, y es toda tuya.',
  gradDays: (days: number) => `Apareciste ${days} días esta semana.`,
  gradKeep: 'Sigue adelante',
  lockLabel: 'Algo nuevo se está abriendo',

  reminderTitle: (name: string) => `Nuevo hoy: ${name}`,
  reminderBodies: {
    quests: 'Tus primeras misiones te esperan. Registra una comida para marcar una.',
    coach: 'El Coach está listo para tu primera pregunta.',
    power: '¿Tienes un antojo? Voltéalo en algo que te encante.',
    cook: 'Recetas que van con tu día y un jardín para hacer crecer.',
    feel: 'Descubre cómo te hace sentir la comida y trae a un amigo.',
    wrapped: 'Día 7. Abre la app para terminar tu primera semana.',
  },
};
