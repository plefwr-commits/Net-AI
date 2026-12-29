// Her stage in Spanish. Same keys as ../moveCopy.ts.

import type { moveCopy } from '../moveCopy.ts';
import type { Widen } from '../types.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const moveCopyEs: Widen<typeof moveCopy> = {
  title: 'Ejercicios para ti',
  lines: {
    first: 'Cuida la fuerza que ya tienes y descansa cuando lo necesites.',
    second: 'Piernas fuertes, pecho abierto y un centro firme.',
    third: 'Piernas firmes, menos carga en la espalda y espacio para respirar.',
    unsure: 'Ejercicios suaves que van bien en el embarazo y en las primeras semanas con tu bebé.',
    early: 'Unos minutos tranquilos a la vez, mientras tu cuerpo sana.',
    mending: 'De vuelta poco a poco, de adentro hacia afuera.',
    stronger: 'Fuerza para levantar, cargar y todo lo que piden tus días.',
    changing: 'Fuerza, equilibrio y pasos firmes, para músculos y huesos mientras cambian tus hormonas.',
    after: 'Músculos fuertes, huesos fuertes y pies firmes.',
  },

  rowTitle: 'Tus ejercicios de hoy',
  rowLine: (minutes: number, name: string) => `${minutes} min. ${name}.`,
  rowDone: 'Hoy ya te moviste. Buen trabajo.',
  rowCall: 'Hoy descansa. Mira por qué.',
  rowRest: 'Un día para descansar. Algo suave, si se te antoja.',
  openLine: 'Entrenamientos hechos para el momento en que estás.',

  askTitle: 'Primero, una pregunta',
  askLine: '¿Tu médico o partera te dijo que puedes hacer ejercicio?',
  askYes: 'Sí',
  askNotYet: 'Todavía no',
  notYetTitle: 'Por ahora, ejercicios suaves',
  notYetLine: 'Soltar el cuerpo, respirar y caminar suave, hasta que tu médico o partera diga que sí. Una buena pregunta para tu próxima cita: "¿Qué ejercicio puedo hacer y qué debo evitar?"',
  nowYes: 'Ya me dijeron que sí',
  changeAnswer: 'Mi médico me pidió esperar',

  callTitle: 'Hoy descansa',
  callWhy: 'Hoy anotaste dolor de cabeza o hinchazón, así que no hay entrenamiento. Tus ejercicios te esperan mañana, si te sientes mejor.',
  callBreathe: 'Respira despacio',

  restTitle: 'Un día para descansar',
  restLine: 'Tu cuerpo se fortalece mientras descansa. Si te dan ganas de moverte, este es suave.',

  aimAsk: '¿Qué se te antoja?',
  paces: { easy: 'A un ritmo suave.', moderate: 'A un ritmo constante.', hard: 'A un ritmo fuerte.' },
  aims: { strong: 'Más fuerza', core: 'Centro y respiración', steady: 'Cardio suave', ease: 'Soltar el cuerpo', balance: 'Equilibrio y huesos' },
  warm: 'Calentamiento',
  main: (rounds: number) => (rounds === 1 ? 'La parte principal' : `La parte principal, ${rounds} veces`),
  cool: 'Para terminar',
  another: 'Muéstrame otro',
  tapHow: 'Toca un ejercicio para ver cómo se hace.',
  talk: 'Un buen ritmo es uno en el que todavía puedes hablar.',

  why: {
    first: 'Sin saltos y nada sobre el vientre.',
    second: 'Nada boca arriba, sin abdominales y sin saltos.',
    third: 'Nada boca arriba, sin abdominales y sin saltos.',
    unsure: 'Muy suave, hasta que nos cuentes en qué momento estás.',
    early: 'Sin cargar peso, sin saltos y sin abdominales mientras sanas.',
    mending: 'Todavía sin saltos y sin abdominales.',
    stronger: 'Todavía sin saltos y sin abdominales, para cuidar tu piso pélvico.',
    changing: 'La fuerza dos veces por semana te ayuda a conservar músculo y hueso.',
    after: 'La fuerza y los pasos firmes ayudan a mantener fuertes tus huesos.',
  },
  whyToday: {
    tired: 'Más suave, porque hoy es un día difícil.',
    queasy: 'Sin inclinarte hacia adelante, porque tienes náuseas.',
    heartburn: 'Nada en el piso, por la acidez.',
    sore: 'Todavía más suave, porque te duele el cuerpo.',
    hot: 'Nada muy intenso, por tus bochornos. Quédate cerca de un ventilador o una ventana abierta.',
    achy: 'Sin doblar mucho las piernas, porque te duelen las articulaciones.',
  },
  whyEasy: {
    knees: 'Sin arrodillarte ni doblar mucho las piernas, para cuidar tus rodillas.',
    back: 'Sin inclinarte ni girar, para cuidar tu espalda.',
    hips: 'Nada en una sola pierna, para cuidar tu cadera.',
    wrists: 'Sin peso en las muñecas.',
    leaks: 'Sin saltos y sin abdominales, para que nada empuje hacia abajo.',
    bones: 'Sin encorvarte ni girar, para cuidar tus huesos.',
    csection: 'Nada que jale tu cicatriz.',
  },
  whereLink: 'Cuéntanos en qué momento estás',

  fitTitle: 'Ajústalo a ti',
  fitLine: 'Lo que te duele y lo que tienes en casa.',
  easyAsk: 'Con cuidado en',
  easy: { knees: 'Mis rodillas', back: 'Mi espalda', hips: 'Mi cadera o pelvis', wrists: 'Mis muñecas', leaks: 'Escapes al moverme', bones: 'Huesos frágiles', csection: 'Mi cesárea' },
  gearAsk: 'Tengo',
  gear: { band: 'Una banda', weights: 'Mancuernas o botellas llenas' },

  aiTitle: '¿Quieres algo nuevo?',
  aiLine: 'Di qué se te antoja. Tu teléfono revisa cada ejercicio antes de que lo veas.',
  aiPlaceholder: 'Todo de pie, por favor...',
  aiMake: 'Hazme tres nuevos',
  aiMaking: 'Armando y revisando',
  aiChecked: 'Revisado en tu teléfono: todos los ejercicios te van bien.',
  aiSwapped: (n: number) => `Revisado en tu teléfono: cambiamos ${n} ${plural(n, 'ejercicio', 'ejercicios')} por algo mejor para ti.`,
  aiPrivate: 'La IA sabe qué ejercicios evitar, qué tienes en casa y lo que escribes. Tus fechas y cómo te sientes se guardan solo en este teléfono.',
  aiPlan: 'También sabe que tu plan dice embarazo o lactancia.',
  aiLimit: 'Esos son todos los entrenamientos de IA por ahora. Tus ejercicios de arriba siempre están aquí.',
  aiLimitGuest: 'Regístrate gratis para más entrenamientos de IA. Tus ejercicios de arriba siempre están aquí.',
  aiFallback: 'No funcionó en este momento. Tus ejercicios de arriba están listos cuando quieras.',

  stopTitle: 'Cuándo parar',
  stopLine: 'Para si algo te duele o se siente mal.',
  stopAsk: {
    expecting: 'Para y llama de inmediato a tu médico o partera si tienes algo de esto:',
    born: 'Para y llama de inmediato a tu médico o partera si tienes algo de esto:',
    change: 'Para y busca ayuda de inmediato si tienes algo de esto:',
  },
  stops: {
    expecting: [
      'Sangrado o salida de líquido',
      'Dolor de vientre, o contracciones que duelen y siguen',
      'Dolor de pecho, o falta de aire antes de empezar',
      'Mareo, dolor de cabeza, o debilidad que te hace perder el equilibrio',
      'Dolor o hinchazón en una pantorrilla',
    ],
    born: [
      'Un sangrado que aumenta',
      'Dolor en el vientre, la pelvis o una cicatriz',
      'Dolor de pecho, dificultad para respirar o sensación de desmayo',
      'Dolor o hinchazón en una pierna',
      'Fiebre, o un dolor de cabeza que no se quita',
    ],
    change: [
      'Dolor o presión en el pecho, o dolor en el brazo, la mandíbula o la parte alta de la espalda',
      'Dificultad para respirar, sensación de desmayo, o un latido que no se calma',
      'Un dolor fuerte y repentino en la espalda o en una articulación',
    ],
  },
  stopMore: {
    expecting: 'Toma agua y evita el calor.',
    born: '¿Escapes de orina o sensación de peso en la pelvis? Deja ese ejercicio y cuéntaselo a tu médico. Una terapia de piso pélvico puede ayudar.',
    change: '¿Empiezas a hacer ejercicio, o tienes un problema del corazón o huesos frágiles? Pregunta antes a tu médico qué te conviene.',
  },
  emergency: 'Si parece una emergencia, llama al 911.',
  notAdvice: 'Información general, no consejo médico. Tu médico o partera te conoce mejor.',
};
