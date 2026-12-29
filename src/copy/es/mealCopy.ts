// Her stage in Spanish: a day of plates. Same keys as ../mealCopy.ts.

import type { mealCopy } from '../mealCopy.ts';
import type { Widen } from '../types.ts';

import { formatNumber } from '../format.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const mealCopyEs: Widen<typeof mealCopy> = {
  title: 'Comidas para ti',
  lines: {
    first: 'En un día difícil, lo que te caiga bien ya es una buena comida.',
    second: 'Cuatro platos al día, pensados para este momento.',
    third: 'Platos fáciles para la recta final.',
    unsure: 'Platos que van bien en el embarazo y la lactancia.',
    early: 'Platos rápidos, muchos para comer con una mano, mientras sanas.',
    mending: 'Comida de verdad en poco tiempo, para recuperar fuerzas.',
    stronger: 'Comida de verdad en poco tiempo, para días que piden mucho.',
    changing: 'Proteína a lo largo del día, para un cuerpo que está cambiando.',
    after: 'Huesos fuertes y días estables, plato a plato.',
  },

  rowTitle: 'Tus comidas de hoy',
  rowLine: (first: string, second: string) => `Cuatro platos ricos en ${first} y ${second}.`,
  rowDone: 'Un buen día de platos. Mañana también está listo.',

  when: { today: 'Hoy', tomorrow: 'Mañana' },
  had: 'Listo',
  swap: 'Otra idea',
  another: (meal: string) => `Otra idea para ${meal}`,
  mealNames: { breakfast: 'el desayuno', lunch: 'el almuerzo', dinner: 'la cena', snack: 'un snack' },
  only: 'Es el único de los nuestros que va bien ahora.',
  why: {
    iron: 'Rico en hierro.',
    calcium: 'Mucho calcio.',
    folate: 'Lleno de folato.',
    choline: 'Alto en colina.',
    fiber: 'Mucha fibra.',
    protein: 'Fuerte en proteína.',
    fish: 'Día de pescado, por el omega-3.',
    planned: 'De tu semana.',
  },
  few: 'Pocos de nuestros platos van con todo lo que dejas fuera. Net AI puede crear algo nuevo para ti, aquí abajo.',
  none: 'Ninguno de nuestros platos va con todo lo que dejas fuera ahora. Quita algo de la lista, o pídele a Net AI algo nuevo, aquí abajo.',
  start: 'Es un comienzo, no un límite. Come más siempre que tengas hambre.',

  make: { breakfast: 'Preparar el desayuno', lunch: 'Preparar el almuerzo', dinner: 'Preparar la cena', snack: 'Preparar el snack' },
  seeTomorrow: 'Ver mañana',
  shop: 'Poner todo en mi lista',
  shopped: (n: number) => (n === 0 ? 'Ya está todo en tu lista.' : `${plural(n, 'Se agregó 1 cosa', `Se agregaron ${n} cosas`)} a tu lista. Guardamos estos platos para ti.`),

  barsTitle: 'Lo que te traen estos platos',
  nutrients: { iron: 'Hierro', calcium: 'Calcio', folate: 'Folato', choline: 'Colina', fiber: 'Fibra', protein: 'Proteína' },
  inLine: { iron: 'hierro', calcium: 'calcio', folate: 'folato', choline: 'colina', fiber: 'fibra', protein: 'proteína' },
  allOf: (amount: string) => `Los ${amount} completos.`,
  amount: { all: 'Todo tu día', most: 'La mayor parte de tu día', half: 'Como la mitad de tu día', some: 'Un comienzo para tu día' },
  of: (amount: string, all: string) => `${amount} de ${all}.`,
  units: { mg: (n: number) => `${formatNumber(n)} mg`, mcg: (n: number) => `${formatNumber(n)} mcg`, g: (n: number) => `${formatNumber(n)} g` },
  because: {
    expecting: {
      iron: 'Tu cuerpo está produciendo mucha más sangre.',
      calcium: 'Para los huesos de tu bebé, y para los tuyos.',
      folate: 'Para el cerebro y la columna de tu bebé, sobre todo en las primeras semanas.',
      choline: 'Para el cerebro de tu bebé. Muchas vitaminas prenatales traen poca.',
      fiber: 'Ayuda a que todo se mueva cuando todo va más lento.',
      protein: 'Para ti y para tu bebé.',
    },
    born: {
      iron: 'Para recuperarte después del parto.',
      calcium: 'Cuida tus huesos mientras das pecho.',
      folate: 'Para todas las células nuevas que estás formando.',
      choline: 'Se la pasas a tu bebé en la leche.',
      fiber: 'Ayuda a que todo se mueva, con suavidad.',
      protein: 'Para sanar, y para brazos que cargan todo el día.',
    },
    change: {
      iron: 'Para una energía estable.',
      calcium: 'Tus huesos necesitan más cuidado ahora.',
      folate: 'Para todas las células nuevas que formas.',
      choline: 'Para tu cerebro y tus nervios.',
      fiber: 'Buena para tu corazón y tu panza.',
      protein: 'Un poco en cada comida te ayuda a conservar músculo.',
    },
  },
  vitamin: {
    expecting: 'Una vitamina prenatal suma aparte. Si tomas una, sigue tomándola, comas lo que comas.',
    born: 'Si tu médico te dio una vitamina, eso suma aparte.',
    change: 'Tu médico puede decirte si necesitas una vitamina además.',
  },
  own: 'Lo que trae tu propio plato suma aparte.',

  outTitle: 'Dejar fuera por ahora',
  outAsk: 'Toca lo que no quieres ni ver. Toda la app lo deja fuera hasta que lo toques otra vez.',
  outLine: { expecting: 'Olores fuertes, carne, lo que ahora no soportas.', other: 'Huevos, pescado, lo que prefieras no comer ahora.' },
  outOn: (n: number) => `${n} ${plural(n, 'cosa fuera', 'cosas fuera')} por ahora.`,
  out: {
    smells: 'Olores fuertes',
    hotFood: 'Comida caliente',
    meat: 'Carnes rojas y pavo',
    chicken: 'Pollo',
    eggs: 'Huevos',
    fish: 'Pescado',
    dairy: 'Lácteos',
    spicy: 'Comida picante',
    longCook: 'Estar de pie en la estufa',
  },

  aiTitle: '¿Quieres algo nuevo?',
  aiLine: 'Elige una comida y lo que se te antoja. Tu teléfono revisa cada platillo antes de que lo veas.',
  aiMeal: 'Para',
  aiBase: 'Hecho con',
  aiBaseHint: 'Elige hasta tres, o ninguno y buscamos lo que te va bien.',
  bases: {
    chicken: 'Pollo',
    beef: 'Res',
    turkey: 'Pavo',
    pork: 'Cerdo',
    salmon: 'Salmón',
    tuna: 'Atún',
    shrimp: 'Camarones',
    fish: 'Pescado blanco',
    eggs: 'Huevos',
    greek_yogurt: 'Yogur griego',
    cottage_cheese: 'Queso cottage',
    tofu: 'Tofu',
    beans: 'Frijoles y lentejas',
    protein_shake: 'Batido de proteína',
  },
  aiMake: 'Crea algo nuevo para mí',
  aiMaking: 'Creando y revisando',
  aiChecked: {
    expecting: 'Revisado en tu teléfono según cómo comes, y por lo que conviene evitar en el embarazo.',
    other: 'Revisado en tu teléfono según cómo comes.',
  },
  brings: {
    one: (a: string) => `Trae ${a}.`,
    two: (a: string, b: string) => `Trae ${a} y ${b}.`,
    three: (a: string, b: string, c: string) => `Trae ${a}, ${b} y ${c}.`,
  },
  omega: 'omega-3',
  aiPrivate: 'La IA oye la comida, el tipo de platillo y cómo comes. Tus fechas, cómo te sientes y lo que dejas fuera por ahora no salen de este teléfono.',
  aiLimit: 'Esos son todos los platillos de la IA por ahora. Tus platos de arriba siempre están aquí.',
  aiLimitGuest: 'Regístrate gratis para más platillos de la IA. Tus platos de arriba siempre están aquí.',
  aiNone: 'Ninguno va con lo que dejas fuera. Elige otros alimentos e inténtalo de nuevo.',
  aiFallback: 'Eso no funcionó ahora. Tus platos de arriba te esperan.',

  notAdvice: 'Cálculos con datos de alimentos del USDA y las cantidades de los NIH para tu edad y etapa. Orientación general, no consejo médico. Tu médico, partera o nutriólogo te conoce mejor.',
};
