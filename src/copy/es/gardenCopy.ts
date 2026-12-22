// Stage 53: the plant garden and fiber in Spanish. Same keys as ../gardenCopy.ts.

import type { gardenCopy } from '../gardenCopy.ts';
import type { Widen } from '../types.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const gardenCopyEs: Widen<typeof gardenCopy> = {
  title: 'Jardín de plantas',
  kicker: 'Esta semana',
  open: 'Abrir tu jardín de plantas',
  fiberPill: 'Fibra',
  fiberOf: (grams: number, target: number) => `${grams}g de ${target}g`,
  fiberHit: (grams: number) => `${grams}g, ¡logrado!`,
  plantsPill: 'Plantas',
  plantsCount: (n: number) => plural(n, 'planta', 'plantas'),
  fiberLabel: (grams: number, target: number) => `Fibra de hoy: ${grams} gramos de ${target}`,
  plantsLabel: (n: number) => `${n} ${plural(n, 'planta distinta', 'plantas distintas')} esta semana`,
  newPlants: (n: number) => `+${n} ${plural(n, 'planta nueva', 'plantas nuevas')}`,
  cardTitle: 'Tu jardín de plantas',
  cardLine: (n: number) =>
    n === 0
      ? 'Cada planta distinta que comes esta semana hace crecer una flor aquí.'
      : n < 10
        ? `${n} ${plural(n, 'plantada', 'plantadas')}. Cada planta nueva hace crecer otra flor.`
        : n < 20
          ? `¡Brotando! ${n} plantas esta semana.`
          : n < 30
            ? `¡En capullo! ${n} plantas. ${30 - n} más para la floración completa.`
            : `¡Floración completa! ${n} plantas distintas esta semana.`,
  tryNext: (idea: string) => {
    const text = String(idea);
    return `Prueba después: ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  },
  stageTitle: (stage: number) => (stage >= 30 ? '¡Floración completa!' : `${stage} plantas esta semana`),
  stageBody: (stage: number) =>
    stage >= 30
      ? '30 plantas distintas en una semana. Esa es la grande.'
      : stage >= 20
        ? 'Tu jardín tiene botones. Diez más para la floración completa.'
        : 'Tu jardín está brotando. Sigue con la variedad.',
  count: (n: number) => `${n} ${plural(n, 'planta', 'plantas')}`,
  unit: (n: number) => plural(n, 'planta', 'plantas'),
  stageLine: (n: number) =>
    n === 0
      ? 'Nada plantado todavía esta semana. Tu primera planta hace crecer la primera flor.'
      : n >= 30
        ? 'Floración completa. Cada planta desde aquí es una flor extra.'
        : `${30 - n} más para la floración completa.`,
  stages: ['Semillas', 'Brotando', 'En capullo', 'Floración completa'],
  groups: {
    veg: 'Verduras',
    fruit: 'Frutas',
    beans: 'Frijoles y lentejas',
    grains: 'Granos',
    nuts: 'Nueces y semillas',
    herbs: 'Hierbas y especias',
  },
  groupCount: (name: string, n: number) => `${name}, ${n}`,
  flowerLabel: (name: string) => `${name}. Toca para ver cuándo la comiste`,
  emptyPlot: 'Una parcela vacía',
  firstHad: (weekday: string, food: string) => `Primera vez esta semana: ${weekday}, en ${food}`,
  timesHad: (n: number) => `En ${n} ${plural(n, 'comida', 'comidas')} esta semana`,
  close: 'Cerrar',
  fiberTitle: 'Fibra de hoy',
  fiberLine: (grams: number, target: number) => (grams >= target ? `Objetivo logrado: ${grams}g de ${target}g` : `${grams}g de ${target}g`),
  fiberFrom: 'De dónde vino',
  fiberNone: 'Los frijoles, la avena, las moras, las peras y los granos integrales aportan más.',
  fiberGrams: (grams: number) => `${grams}g`,
  addsTitle: 'Fáciles de sumar',
  addsBody: 'Plantas que todavía no has comido esta semana.',
  addToList: 'Agregar a la lista',
  onList: 'En tu lista',
  pastTitle: 'Semanas pasadas',
  weekOf: (date: string) => `Semana del ${date}`,
  best: (n: number) => `Lo mejor reciente: ${n} ${plural(n, 'planta', 'plantas')}`,
  bestBadge: 'Mejor',
  whyTitle: '¿Por qué plantas?',
  why:
    'Las investigaciones relacionan comer 30 o más plantas distintas por semana con una microbiota intestinal más variada. Verduras, frutas, frijoles, granos, nueces, semillas, hierbas y especias cuentan, y cada una distinta cuenta una vez por semana.',
  howTitle: 'Cómo se cuenta',
  how:
    'Las plantas se encuentran en lo que registras: el nombre o los ingredientes de una receta. La fibra viene del cálculo de la IA cuando lo da, y si no, de las plantas de la comida. Ambos son aproximados.',
};
