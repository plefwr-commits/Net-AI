// Rewards in Spanish. Same keys as ../rewardsCopy.ts.

import type { CardKey } from '@core/foodCards.ts';

import { formatNumber } from '../format.ts';
import type { rewardsCopy } from '../rewardsCopy.ts';
import type { Widen } from '../types.ts';

const cards: Record<CardKey, { name: string; fact: string }> = {
  lentils: { name: 'Lentejas', fact: 'Unas gotas de limón ayudan a tu cuerpo a aprovechar el hierro de las lentejas.' },
  banana: { name: 'Plátano', fact: 'Mientras madura, su almidón se vuelve azúcar. Por eso los que tienen pintitas saben más dulces.' },
  salmon: { name: 'Salmón', fact: 'Uno de los pocos alimentos con mucha vitamina D, y además trae grasas omega-3.' },
  popcorn: { name: 'Palomitas', fact: 'Las palomitas son un grano integral. Cada una conserva su fibra.' },
  yogurt: { name: 'Yogur', fact: 'Una taza de yogur natural trae cerca de un tercio del calcio del día.' },
  redPepper: { name: 'Pimiento rojo', fact: 'Media taza tiene más vitamina C que una naranja entera.' },
  peanuts: { name: 'Cacahuates', fact: 'No son nueces. Son familia de los frijoles y las lentejas.' },
  egg: { name: 'Huevos', fact: 'Pocos alimentos traen vitamina D por sí solos. La yema es uno de ellos.' },
  darkGreens: { name: 'Hojas verdes', fact: 'La espinaca es de lo mejor para encontrar folato, que tu cuerpo usa para crear células nuevas.' },
  pasta: { name: 'Pasta', fact: 'Cocínala, enfríala y caliéntala otra vez. Parte de su almidón se vuelve alimento para tus bacterias buenas.' },
  pineapple: { name: 'Piña', fact: 'La piña fresca no deja cuajar la gelatina. Tiene una enzima que deshace la proteína.' },
  chicken: { name: 'Pollo', fact: 'La carne oscura tiene más hierro y zinc que la pechuga.' },
  tea: { name: 'Té', fact: 'Con la comida, el té hace más difícil aprovechar el hierro de las plantas. Entre comidas es buen momento.' },
  potato: { name: 'Papas', fact: 'Una papa al horno con cáscara tiene más potasio que un plátano.' },
  edamame: { name: 'Edamame', fact: 'Soya tierna, con los nueve aminoácidos que tu cuerpo no puede crear.' },
  water: { name: 'Agua', fact: 'Cerca de una quinta parte del agua que tomas viene de la comida. La sopa y la fruta cuentan.' },
  agedCheese: { name: 'Queso curado', fact: 'El parmesano y el cheddar curado tienen muy poca lactosa. Se va mientras maduran.' },
  carrots: { name: 'Zanahorias', fact: 'Un poco de aceite ayuda a tu cuerpo a aprovechar lo que las hace anaranjadas.' },
  beef: { name: 'Carne de res', fact: 'Tu cuerpo usa mejor el hierro de la carne que el de las plantas.' },
  beans: { name: 'Frijoles', fact: 'Proteína y fibra en el mismo bocado. Pocos alimentos tienen mucho de las dos.' },
  apple: { name: 'Manzanas', fact: 'Déjale la cáscara. Ahí está buena parte de la fibra.' },
  darkChocolate: { name: 'Chocolate oscuro', fact: 'Tiene hierro de verdad, y entre más oscura la barra, más hierro trae.' },
  cornTortillas: { name: 'Tortillas de maíz', fact: 'El maíz se cocina con cal, y eso le suma calcio a cada tortilla.' },
  smoothie: { name: 'Licuados', fact: 'Al licuar, la fruta conserva su fibra. Al exprimirla, casi toda se pierde.' },
  brownRice: { name: 'Arroz integral', fact: 'Conserva su capa de afuera, y ahí está casi toda la fibra.' },
  tomatoes: { name: 'Tomates', fact: 'Cocidos te dan más licopeno, el color que los hace rojos.' },
  wholeGrainBread: { name: 'Pan integral', fact: 'Mira el primer ingrediente. Si dice "integral", ese es.' },
  seaweed: { name: 'Algas', fact: 'De los alimentos con más yodo, que tu tiroides necesita para trabajar.' },
};

export const rewardsCopyEs: Widen<typeof rewardsCopy> = {
  title: 'Recompensas',
  open: 'Ver tus recompensas',
  back: 'Atrás',

  gift: {
    title: 'Tu regalo de hoy',
    line: 'Haz esto y se abre.',
    things: {
      log_meal: 'Registra una comida',
      two_meals: 'Registra dos comidas',
      three_meals: 'Registra tres comidas',
      log_early: 'Registra algo antes de las 11\u00A0a.\u00A0m.',
      protein_target: (need: number) => `Llega a ${need}g de proteína`,
      protein_half_by_2: (need: number) => `Come ${need}g de proteína antes de las 2\u00A0p.\u00A0m.`,
      protein_30_meal: (need: number) => `Haz una comida con ${need}g de proteína`,
      swap: 'Voltea un antojo',
      workout: 'Haz un Power Up',
      idea: 'Cocina una de las recetas y regístrala',
      plant: 'Come una planta que no hayas comido esta semana',
      water: 'Toma cuatro vasos de agua',
      dinner: 'Elige la cena de hoy',
    },
    quiet: {
      protein_target: 'Llénate de proteína hoy',
      protein_half_by_2: 'Come algo con proteína antes de las 2\u00A0p.\u00A0m.',
      protein_30_meal: 'Haz una comida con mucha proteína',
    },
    go: {
      log_meal: 'Registrar una comida',
      two_meals: 'Registrar una comida',
      three_meals: 'Registrar una comida',
      log_early: 'Registrar ahora',
      protein_target: 'Ver ideas con proteína',
      protein_half_by_2: 'Ver ideas con proteína',
      protein_30_meal: 'Ver ideas con proteína',
      swap: 'Elegir un antojo',
      workout: 'Empezar un Power Up',
      idea: 'Buscar una receta',
      plant: 'Ver las plantas de la semana',
      water: 'Tomé un vaso',
      dinner: 'Decidir la cena',
    },
    grams: (current: number, need: number) => `${current} de ${need}g`,
    count: (current: number, need: number) => `${Math.min(current, need)} de ${need}`,
    other: 'Otra opción',
    readyTitle: 'Tu regalo está listo',
    readyLine: 'Lo lograste. Mira qué hay dentro.',
    more: (n: number) => (n === 1 ? 'Y hay uno más después.' : `Y hay ${n} más después.`),
    openIt: 'Abrirlo',
    openedTitle: (name: string) => `Encontraste: ${name}`,
    tomorrow: 'Tu próximo regalo llega mañana.',
    arrived: 'Hay un regalo listo',
    dayDot: 'Regalo abierto',
    boxLabel: 'Un regalo con moño dorado',
  },

  moment: {
    inside: 'Dentro de tu regalo de hoy',
    insideEarlier: 'Dentro de tu regalo',
    newCard: 'Una tarjeta nueva',
    again: 'Una tarjeta que ya conoces, de vuelta',
    of: (held: number, total: number) => `${held} de ${total} tarjetas encontradas`,
    complete: 'Encontraste todas las tarjetas. Qué colección.',
    keep: 'Guardarla',
    next: 'Abrir el siguiente',
    seeCards: 'Ver mis tarjetas',
  },

  cards: {
    title: 'Tus tarjetas de comida',
    count: (held: number, total: number) => `${held} de ${total}`,
    empty: 'Cada regalo trae una tarjeta de comida, con algo bueno que saber.',
    hidden: 'Todavía no la encuentras',
    hint: 'Toca una tarjeta para leerla.',
    seeAll: (n: number) => `Ver las ${n}`,
    less: 'Ver menos',
    list: cards,
  },

  season: {
    toTrophy: (points: number, trophy: string) => `${formatNumber(points)} puntos para el ${trophy}`,
    allWon: 'Los tres trofeos. Qué temporada.',
    start: 'Registra una comida y la barra se empieza a llenar.',
    points: (n: number) => `${formatNumber(n)} puntos`,
    trophyAt: (trophy: string, points: number, won: boolean) => `${trophy}, ${won ? 'ganado' : `a los ${formatNumber(points)} puntos`}`,
    extra: 'Puntos extra esta temporada',
    note: 'Lo mismo que sube tu nivel llena esta barra. Una temporada nueva empieza cada cuatro semanas.',
    shelfTitle: 'Trofeos que son tuyos',
  },

  nextLook: (level: number, look: string) => `El nivel ${level} abre un estilo nuevo: ${look}`,

  entry: (level: string, held: number) => (held === 0 ? level : `${level}, ${held === 1 ? '1 tarjeta' : `${held} tarjetas`}`),
};
