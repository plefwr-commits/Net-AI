// The words on the store pictures, in the order the stores show them. A slash
// is a line break. STORE.md lists the same headlines (tests/guards/store.test.ts
// keeps them equal). No prices, "free" or rankings: both stores can turn a
// picture down for those.

export const PICTURES = [
  {
    key: 'scan',
    en: ['Snap it./Logged.', 'Protein and calories from one photo.'],
    es: ['Una foto./Listo.', 'Proteína y calorías con una sola foto.'],
  },
  {
    key: 'ring',
    en: ['Protein first,/zero judgment', 'One gold ring to fill, every day.'],
    es: ['Primero la proteína,/sin juicios', 'Un anillo dorado por llenar, cada día.'],
  },
  {
    key: 'coach',
    en: ["A coach that's/on your side", 'Say what you crave. It finds the tasty way.'],
    es: ['Un coach/de tu lado', 'Dile qué se te antoja y te da la versión rica.'],
  },
  {
    key: 'shield',
    en: ['Made for GLP-1', 'Protein, water, fiber and small meals: one shield a day.'],
    es: ['Hecha para GLP-1', 'Proteína, agua, fibra y comidas pequeñas: un escudo al día.'],
  },
  {
    key: 'fun',
    en: ['Fun that keeps/you going', 'Daily quests, seasons and a streak that forgives.'],
    es: ['Diversión/que te impulsa', 'Misiones diarias, temporadas y una racha que perdona.'],
  },
  {
    key: 'garden',
    en: ['Every plant/you eat blooms', '30 different plants in a week is a full bloom.'],
    es: ['Cada planta/que comes florece', '30 plantas distintas en una semana: floración completa.'],
  },
];

/** Google Play's wide picture. */
export const BANNER = { en: 'Snap it./Logged.', es: 'Una foto./Listo.' };
