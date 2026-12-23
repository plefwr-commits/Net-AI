// The words on the store pictures, in the order the stores show them. A slash
// is a line break. STORE.md lists the same headlines (tests/guards/store.test.ts
// keeps them equal). No prices, "free" or rankings: both stores can turn a
// picture down for those. They speak to women first, and never say who the app
// isn't for.

export const PICTURES = [
  {
    key: 'feel',
    en: ['Eat for how/you want to feel', 'Say how you are today. Get food that fits.'],
    es: ['Come para/sentirte bien', 'Di cómo estás hoy y recibe comida para ti.'],
  },
  {
    key: 'scan',
    en: ['Snap it./Logged.', 'Protein and calories from one photo.'],
    es: ['Una foto./Listo.', 'Proteína y calorías con una sola foto.'],
  },
  {
    key: 'phase',
    en: ['With you in/every phase', 'Your cycle, a new baby, perimenopause and after.'],
    es: ['Contigo en/cada etapa', 'Tu ciclo, un bebé en casa, la perimenopausia y después.'],
  },
  {
    key: 'coach',
    en: ["A coach that's/on your side", 'Say what you crave. It finds the tasty way.'],
    es: ['Un coach/de tu lado', 'Dile qué se te antoja y te da la versión rica.'],
  },
  {
    key: 'nutrients',
    en: ['Iron, calcium/and fiber', 'Many women run short on them. See yours at a glance.'],
    es: ['Hierro, calcio/y fibra', 'A muchas mujeres les faltan. Mira los tuyos de un vistazo.'],
  },
  {
    key: 'kind',
    en: ['A minute/just for you', 'Breathe with a flower. Do one kind thing. Fill a bouquet.'],
    es: ['Un minuto/solo para ti', 'Respira con una flor, ten un gesto contigo y llena tu ramo.'],
  },
  {
    key: 'shield',
    en: ['Made for GLP-1', 'Protein, water, fiber and small meals: one shield a day.'],
    es: ['Hecha para GLP-1', 'Proteína, agua, fibra y comidas pequeñas: un escudo al día.'],
  },
  {
    key: 'garden',
    en: ['Every plant/you eat blooms', '30 different plants in a week is a full bloom.'],
    es: ['Cada planta/que comes florece', '30 plantas distintas en una semana: floración completa.'],
  },
];

/** Google Play's wide picture. */
export const BANNER = { en: 'Eat for how/you want to feel.', es: 'Come para/sentirte bien.' };
