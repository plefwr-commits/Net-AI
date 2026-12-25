// Stage 53: numbers off, hunger and fullness, and the gentle safety net, in
// Spanish. Same keys as ../calmCopy.ts.

import type { calmCopy } from '../calmCopy.ts';
import type { Widen } from '../types.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const calmCopyEs: Widen<typeof calmCopy> = {
  numbersOffTitle: 'Sin números',
  numbersOffBody: 'Registra sin calorías ni gramos. Hoy muestra tus comidas, plantas, saciedad y cómo te sientes.',
  numbersOffOn: 'Los números están apagados',
  numbersOffNote: 'Las recetas siguen diciendo cuánta proteína tiene un plato, para que elijas uno que te llene.',
  turnOff: 'Apagar los números',
  turnOn: 'Mostrar los números otra vez',
  turnedOff: 'Números apagados. Come, nota, disfruta.',
  turnedOn: 'Los números volvieron.',
  supportLink: '¿La comida se siente difícil? Busca apoyo',
  mealsWord: (n: number) => plural(n, 'comida', 'comidas'),
  plantsToday: (n: number) => `${n} ${plural(n, 'planta', 'plantas')} hoy`,
  legendMeals: 'Comidas',
  legendPlants: 'Plantas',
  calmLabel: (meals: number, plants: number) =>
    `${meals} ${plural(meals, 'comida', 'comidas')} y ${plants} ${plural(plants, 'planta', 'plantas')} hoy`,
  calmLine: (meals: number) =>
    meals <= 0
      ? 'Come cuando quieras.'
      : meals === 1
        ? 'Buen comienzo.'
        : meals === 2
          ? 'Dos comidas. Vas con calma y constancia.'
          : 'Energía constante hoy. Tu cuerpo te lo agradece.',
  numbersOffChip: 'Sin números',
  logQuiet: 'Los números están apagados. Regístralo y nota cómo te sienta.',
  sayQuiet: (n: number) => `${n} ${plural(n, 'alimento escuchado', 'alimentos escuchados')}. Los números están apagados, así que solo revisa que se vean bien.`,
  fullnessTitle: 'Hambre y saciedad',
  fullnessAsk: (name: string) => `¿Qué tal ${name}?`,
  before: 'Antes',
  after: 'Después',
  beforeLevels: ['Muchísima hambre', 'Con hambre', 'Con un poco de hambre', 'Sin hambre', 'Nada de hambre'],
  afterLevels: ['Todavía con hambre', 'Ligereza', 'Satisfacción', 'Llenura', 'Mucha llenura'],
  levelLabel: (side: string, word: string, n: number) => `${side}: ${word}, ${n} de 5`,
  fullnessSaved: 'Anotado. Escuchar a tu cuerpo es una habilidad.',
  fullnessHint: 'No hay respuesta correcta. Solo nota.',
  fullnessChip: (word: string) => `Sentiste: ${word}`,
  fullnessWeek: (comfy: number, rated: number) =>
    `${comfy} de ${rated} ${plural(rated, 'comida calificada', 'comidas calificadas')} esta semana terminaron cómodas`,
  careTitle: 'Sé amable contigo',
  careBody: (days: number) => `${days} de los últimos 4 días tuvieron poca comida. Tu cuerpo funciona mejor con comidas regulares, y te las mereces.`,
  careQuiet: 'Guardamos las calorías por ahora.',
  careNumbersOff: 'Apagar los números',
  careSupport: 'Buscar apoyo',
  careOkay: 'Estoy bien',
  careOkayNote: 'Entendido. Aquí estamos si nos necesitas.',
  supportTitle: 'Mereces apoyo',
  supportIntro: 'La comida y el comer a veces se sienten difíciles. No tienes que resolverlo a solas.',
  supportDoctorTitle: 'Habla con tu médico o tu nutriólogo',
  supportDoctorBody: 'Pueden ayudarte a encontrar una forma de comer que te haga sentir bien y cuide tu salud.',
  supportTextTitle: 'Escribe y te responden en español',
  supportTextBody: 'En EE. UU., envía AYUDA al 988 y te responde alguien con capacitación. Es gratis, de día y de noche.',
  supportTextAction: 'Enviar AYUDA al 988',
  supportTextNumber: '988',
  supportTextWord: 'AYUDA',
  supportCallTitle: 'Llama al 988 y oprime 2',
  supportCallBody:
    'En EE. UU., si estás en crisis o sientes peligro, la Línea 988 de Prevención del Suicidio y Crisis es gratis y está abierta día y noche. El 2 es para español.',
  supportCallAction: 'Llamar al 988',
  supportAbroadTitle: 'Fuera de EE. UU.',
  supportAbroadBody: 'findahelpline.com tiene líneas de ayuda gratuitas en muchos países.',
  supportAbroadAction: 'Abrir findahelpline.com',
  supportNumbersTitle: 'Quita los números',
  supportNumbersBody: 'Sin números oculta las calorías y los gramos en todo lo que registras, y el Coach deja de hablar de números.',
  supportNote: 'Net AI no es un servicio médico. Si estás en peligro ahora mismo, llama al número de emergencias de tu zona.',
  back: 'Atrás',
  coachRead: (meals: number) =>
    meals <= 0
      ? 'Los números están apagados, así que hoy se trata de cómo te sientes. Empieza con algo que llene cuando tengas hambre.'
      : `${meals} ${plural(meals, 'comida', 'comidas')} hasta ahora. Los números están apagados, así que solo nota cómo están tu hambre y tu energía.`,
  coachProtein: (dish: string) => `Los números están apagados, así que nada de contar. ${dish} es una buena opción que llena ahora, con proteína para mantenerte estable.`,
  coachProteinAny: 'Los números están apagados, así que nada de contar. Algo que llene como huevos, frijoles, yogur o pollo te mantiene estable.',
  progressNote: 'Los números están apagados, así que la gráfica de proteína está guardada. Tu racha, tus insignias y tus movimientos siguen aquí.',
};
