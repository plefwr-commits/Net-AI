// Stage 53: Coach memory and Sunday notes in Spanish. Same keys as
// ../coachMemoryCopy.ts. The starters match the Spanish patterns in
// supabase/functions/_shared/core/coachMemory.ts.

import type { coachMemoryCopy } from '../coachMemoryCopy.ts';
import type { Widen } from '../types.ts';

export const coachMemoryCopyEs: Widen<typeof coachMemoryCopy> = {
  saved: 'Guardado en la memoria',
  undo: 'Deshacer',
  undone: 'Olvidado',
  ack: {
    love: '¡Anotado! Las comidas que te encantan van primero cuando elijo.',
    nope: 'Entendido. Todo lo que elija para ti lo deja fuera.',
    routine: 'Entendido. Planeo según tu rutina.',
    aim: 'Me encanta. Lo tengo en cuenta en cada elección.',
    win: '¡Eso funcionó! Lo vuelvo a traer.',
    note: 'Entendido, lo voy a recordar.',
  },
  ackShort: '¡Anotado!',
  open: (n: number) => (n === 1 ? 'Lo que recuerdo: 1 cosa' : `Lo que recuerdo: ${n} cosas`),
  winBack: (name: string, g: number) => `La última vez, ${name} te dio +${g}g. ¿Lo repetimos?`,
  loveLine: (fact: string) => `${fact}, así que va primero cuando elijo.`,
  aimLine: (fact: string) => `${fact}, y las elecciones de hoy van por ahí.`,
  experimentLine: (title: string, done: number, target: number) => `${title}: ${done} de ${target} hasta ahora esta semana.`,
  experimentDone: (title: string) => `${title}: ¡listo! Experimento logrado.`,
  title: 'Lo que recuerdo',
  subtitle: 'Las cositas que me cuentas, para que cada respuesta sea para ti.',
  count: (n: number) => (n === 0 ? 'Nada todavía' : n === 1 ? 'Sé 1 cosa de ti' : `Sé ${n} cosas de ti`),
  empty: 'Cuéntame qué te encanta, qué dejar fuera o cuándo entrenas, aquí o en el chat, y lo recuerdo.',
  groups: {
    love: 'Te encanta',
    nope: 'Dejar fuera',
    routine: 'Tu rutina',
    aim: 'Hacia dónde vas',
    win: 'Lo que funcionó',
    note: 'Notas',
  },
  sources: { ai: 'De nuestro chat', built_in: 'De nuestro chat', you: 'Lo agregaste tú', cooked: 'Lo cocinaste' },
  forget: (fact: string) => `Olvidar: ${fact}`,
  teachTitle: 'Enséñame algo',
  teachPlaceholder: 'Me encanta el salmón, sin champiñones...',
  teachLabel: 'Algo para que el Coach recuerde',
  starters: [
    { label: 'Me encanta...', text: 'Me encanta ' },
    { label: 'Sin...', text: 'Sin ' },
    { label: 'Entreno...', text: 'Entreno ' },
    { label: 'Quiero...', text: 'Quiero ' },
  ],
  add: 'Recuerda esto',
  added: '¡Entendido!',
  cantKeep: 'Guardo comida, rutinas y hacia dónde vas. El peso y la salud no entran en mi memoria.',
  switchTitle: 'Deja que el Coach recuerde',
  switchOn: 'Lo nuevo que me cuentas se guarda, y cada respuesta lo usa.',
  switchOff: 'La memoria está apagada. No guardo ni uso nada hasta que la vuelvas a encender.',
  forgetAll: (n: number) => `Olvidar las ${n}`,
  forgetAllSure: (n: number) => `Toca otra vez para olvidar las ${n}`,
  forgotAll: 'Todo olvidado. Empezamos de cero.',
  privacy: 'Se guarda solo en este teléfono. Borrar tu cuenta lo elimina.',
  back: 'Volver al chat',
  notesTitle: 'Notas del domingo',
  soFarTitle: 'Tu semana hasta ahora',
  range: (fromMonth: string, fromDay: number, toMonth: string, toDay: number) =>
    fromMonth === toMonth ? `${fromDay} al ${toDay} de ${fromMonth}` : `${fromDay} de ${fromMonth} al ${toDay} de ${toMonth}`,
  introDue: '¡Llegaron las notas del domingo! Así te fue esta semana.',
  introLast: 'Aquí están mis notas de la semana pasada.',
  introSoFar: 'Así va tu semana hasta ahora.',
  bestDay: 'Mejor día',
  grams: (g: number) => `${g}g de proteína`,
  mvp: 'Comida estrella',
  mvpValue: (g: number, times: number) => (times === 1 ? `+${g}g` : `+${g}g en ${times} registros`),
  proteinDays: 'Días de proteína',
  proteinDaysValue: (n: number, of: number) => `${n} de ${of}`,
  weekTotal: (g: number) => `${g}g en la semana`,
  notYet: 'Todavía no',
  worked: 'Lo que funcionó',
  workedWin: (name: string, g: number) => `${name}, +${g}g`,
  workedStarts: (n: number) => `${n} ${n === 1 ? 'inicio fuerte' : 'inicios fuertes'} (25g+ en la primera comida)`,
  workedDays: (n: number) => (n === 1 ? '1 día registrado' : `${n} días registrados`),
  quiet: 'Una semana tranquila es un nuevo comienzo.',
  tried: 'Tu experimento',
  triedHit: (title: string) => `${title}: ¡lo lograste!`,
  triedGoing: (title: string, done: number, target: number) => `${title}: ${done} de ${target} hasta ahora.`,
  triedPart: (title: string, done: number, target: number) => `${title}: ${done} de ${target}. Buen empuje.`,
  tryTitle: 'Algo para probar',
  tryNextWeek: 'La próxima semana',
  tryThisWeek: 'Esta semana',
  start: 'Me apunto',
  started: '¡Te apuntaste! Yo llevo la cuenta.',
  pill: (title: string, done: number, target: number) => `${title} ${done}/${target}`,
  notesReady: 'Las notas del domingo están listas',
  experiments: {
    steady: {
      title: 'Aparece 5 días',
      why: (days: number) => (days === 0 ? 'Semana nueva, nuevo comienzo.' : days === 1 ? 'Registraste 1 día.' : `Registraste ${days} días.`),
      how: 'Registra algo 5 días, aunque sea solo el desayuno. Los patrones aparecen rápido.',
      goal: (n: number) => `${n} días registrados`,
    },
    strong_start: {
      title: 'Inicios fuertes',
      why: (days: number) =>
        days === 0
          ? 'El desayuno son los 25g más fáciles del día.'
          : days === 1
            ? '1 día empezó con 25g+ de proteína.'
            : `${days} días empezaron con 25g+ de proteína.`,
      how: 'Empieza 3 días con 25g+ de proteína: huevos y yogur griego, o un batido de proteína.',
      goal: (n: number) => `${n} mañanas con 25g+`,
    },
    front_load: {
      title: 'Cárgala temprano',
      why: (pct: number) => `El ${pct}% de tu proteína llegó después de las 5\u00A0p.\u00A0m.`,
      how: 'Llega a la mitad de tu objetivo antes de las 5\u00A0p.\u00A0m. en 3 días. Un almuerzo más grande lo logra.',
      goal: (n: number) => `${n} días con la mitad antes de las 5\u00A0p.\u00A0m.`,
    },
    protein_days: {
      title: 'Lógralo 4 veces',
      why: (days: number) =>
        days === 0
          ? 'Tu primer día de proteína está más cerca de lo que parece.'
          : days === 1
            ? 'Lograste tu objetivo 1 día.'
            : `Lograste tu objetivo ${days} días.`,
      how: 'Logra tu objetivo de proteína 4 días. Planea mi día te marca el camino.',
      goal: (n: number) => `${n} días de proteína`,
    },
    train_refuel: {
      title: 'Entrena y recarga',
      why: (days: number) =>
        days === 0
          ? 'Los entrenamientos cuentan doble cuando recargas.'
          : days === 1
            ? 'Entrenaste 1 día. Los días de recarga cuentan doble.'
            : `Entrenaste ${days} días. Los días de recarga cuentan doble.`,
      how: 'En 2 días de entrenamiento, logra también tu objetivo de proteína.',
      goal: (n: number) => `${n} días de entrenamiento con recarga`,
    },
    chef_week: {
      title: 'Semana de chef',
      why: (dishes: number) =>
        dishes === 0
          ? 'El Modo chef convierte cualquier receta en una cocina guiada.'
          : dishes === 1
            ? 'Cocinaste 1 plato en Modo chef.'
            : `Cocinaste ${dishes} platos en Modo chef.`,
      how: 'Cocina 2 platos distintos en Modo chef. Tu propia cocina trae la mayor proteína.',
      goal: (n: number) => `${n} platos cocinados`,
    },
  },
};
