// Stage 43: the plant garden and fiber. Plain data and small functions, no imports.
// Every function takes plain numbers or strings (the copy guard calls them that way).

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const gardenCopy = {
  title: 'Plant garden',
  kicker: 'This week',
  open: 'Open your plant garden',
  // ---------- Home
  fiberPill: 'Fiber',
  fiberOf: (grams: number, target: number) => `${grams}g of ${target}g`,
  fiberHit: (grams: number) => `${grams}g, hit`,
  plantsPill: 'Plants',
  plantsCount: (n: number) => plural(n, 'plant', 'plants'),
  fiberLabel: (grams: number, target: number) => `Fiber today: ${grams} grams of ${target}`,
  plantsLabel: (n: number) => `${n} different ${plural(n, 'plant', 'plants')} this week`,
  newPlants: (n: number) => `+${n} new ${plural(n, 'plant', 'plants')}`,
  cardTitle: 'Your plant garden',
  cardLine: (n: number) =>
    n === 0
      ? 'Every different plant you eat this week grows a flower here.'
      : n < 10
        ? `${n} planted. Every new plant grows another flower.`
        : n < 20
          ? `Sprouting! ${n} plants this week.`
          : n < 30
            ? `Budding! ${n} plants. ${30 - n} more for a full bloom.`
            : `Full bloom! ${n} different plants this week.`,
  tryNext: (idea: string) => {
    const text = String(idea);
    return `Try next: ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  },
  // ---------- celebrations
  stageTitle: (stage: number) => (stage >= 30 ? 'Full bloom!' : `${stage} plants this week`),
  stageBody: (stage: number) =>
    stage >= 30
      ? '30 different plants in one week. That is the big one.'
      : stage >= 20
        ? 'Your garden is budding. Ten more for a full bloom.'
        : 'Your garden is sprouting. Keep the variety coming.',
  // ---------- the garden screen
  count: (n: number) => `${n} ${plural(n, 'plant', 'plants')}`,
  unit: (n: number) => plural(n, 'plant', 'plants'),
  stageLine: (n: number) =>
    n === 0
      ? 'Nothing planted yet this week. Your first plant grows the first flower.'
      : n >= 30
        ? 'Full bloom. Every plant from here is a bonus flower.'
        : `${30 - n} more for a full bloom.`,
  stages: ['Seeds', 'Sprouting', 'Budding', 'Full bloom'] as const,
  groups: {
    veg: 'Veg',
    fruit: 'Fruit',
    beans: 'Beans and lentils',
    grains: 'Grains',
    nuts: 'Nuts and seeds',
    herbs: 'Herbs and spices',
  },
  groupCount: (name: string, n: number) => `${name}, ${n}`,
  flowerLabel: (name: string) => `${name}. Tap for when you had it`,
  emptyPlot: 'An empty plot',
  firstHad: (weekday: string, food: string) => `First this week: ${weekday}, in ${food}`,
  timesHad: (n: number) => `In ${n} ${plural(n, 'meal', 'meals')} this week`,
  close: 'Close',
  fiberTitle: 'Fiber today',
  fiberLine: (grams: number, target: number) => (grams >= target ? `Target hit: ${grams}g of ${target}g` : `${grams}g of ${target}g`),
  fiberFrom: 'Where it came from',
  fiberNone: 'Beans, oats, berries, pears and whole grains bring the most.',
  fiberGrams: (grams: number) => `${grams}g`,
  addsTitle: 'Easy adds',
  addsBody: 'Plants you haven’t had yet this week.',
  addToList: 'Add to list',
  onList: 'On your list',
  pastTitle: 'Past weeks',
  weekOf: (date: string) => `Week of ${date}`,
  best: (n: number) => `Best lately: ${n} ${plural(n, 'plant', 'plants')}`,
  bestBadge: 'Best',
  whyTitle: 'Why plants?',
  why:
    'Research has linked eating 30 or more different plants a week to a more varied gut microbiome. Vegetables, fruit, beans, grains, nuts, seeds, herbs and spices all count, and each different one counts once a week.',
  howTitle: 'How it counts',
  how:
    'Plants are found in what you log: the name, or a recipe’s ingredients. Fiber comes from the AI’s estimate when it gives one, otherwise from the plants in the meal. Both are estimates.',
} as const;
