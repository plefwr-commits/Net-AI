// The words on the website's home page, in English and Spanish. The same rules as
// the store listing (STORE.md): it speaks to women first, says everyone is
// welcome, promises ideas and never a cure or a body, and names no price. A slash
// in a headline is a line break.

export const SITE_LANGUAGES = ['en', 'es'] as const;
export type SiteLanguage = (typeof SITE_LANGUAGES)[number];

/** The app screens on the page, in the order they come. */
export const SITE_SCREENS = ['today', 'cycle', 'dinner', 'coach', 'kind'] as const;
export type SiteScreen = (typeof SITE_SCREENS)[number];

interface Part {
  title: string;
  line: string;
}
export interface SiteWords {
  locale: string;
  /** The tab, and what a link to the page says when it's shared. */
  pageTitle: string;
  pageLine: string;
  open: string;
  /** To the page in the other language, in that language. */
  other: string;
  hero: Part & { note: string };
  attempt: Part & { ask: string };
  feelings: Record<'tired' | 'stressed' | 'craving' | 'good', string>;
  parts: Record<Exclude<SiteScreen, 'today'>, Part>;
  moreTitle: string;
  more: readonly Part[];
  privacy: Part;
  close: Part;
  /** What each picture shows, for anyone who can't see it. */
  pictures: Record<SiteScreen, string>;
  fine: string;
  privacyLink: string;
  termsLink: string;
}

export const SITE_WORDS: Record<SiteLanguage, SiteWords> = {
  en: {
    locale: 'en-US',
    pageTitle: 'Net AI: eat for how you want to feel',
    pageLine: 'Say how you are today and get food that fits. With help for your cycle, a new baby, perimenopause and after.',
    open: 'Open Net AI',
    other: 'Español',
    hero: {
      title: 'Eat for how/you want to feel',
      line: 'Say how you are today and get food that fits. With help for your cycle, a new baby, perimenopause and after.',
      note: 'It opens in your browser. Nothing to install, and you can start without an account.',
    },
    attempt: { title: 'Go on, try it', line: 'Tap how you feel. The food changes to fit.', ask: 'How are you today?' },
    feelings: { tired: 'Tired', stressed: 'Stressed', craving: 'Craving', good: 'Good' },
    parts: {
      cycle: { title: 'With you in every phase', line: 'Food and movement for each part of your cycle. Help for each stage of pregnancy and a new baby. Cool foods for a hot day in perimenopause.' },
      dinner: { title: 'Dinner is handled', line: "One tap picks tonight's dinner for everyone at your table, with amounts for grown-ups and kids. The shopping list comes with it." },
      coach: { title: "A coach that's on your side", line: 'Say you are worn out, or craving ice cream. Coach finds something good to make, and never shames a single bite.' },
      kind: { title: 'A minute just for you', line: 'Breathe with a flower. Do one kind thing for yourself. Each day you do adds a flower to your bouquet, and days off are fine.' },
    },
    moreTitle: 'Also in the app',
    more: [
      { title: 'Log it with one photo', line: 'Snap your plate for an estimate of its protein, calories and fiber.' },
      { title: 'Why do I feel like this?', line: 'On a rough day, one tap shows what may be behind it.' },
      { title: 'Is it safe to eat?', line: 'Pregnant? Look up a food and get a quick answer.' },
      { title: 'Iron, calcium and fiber', line: 'See how often yours show up, and what is easy to add.' },
      { title: 'Craving Flip', line: 'Name a craving and get three ways to have it, with more protein.' },
      { title: 'Numbers off', line: 'Rather not see calories? Turn the numbers off.' },
    ],
    privacy: { title: 'Private things stay private', line: 'Your check-ins, your cycle, your due date and your notes stay on your phone. Nothing is sold, and there are no ads.' },
    close: { title: 'So, how are you today?', line: 'It takes about ten seconds to say. Everyone is welcome here.' },
    pictures: {
      today: 'The Today screen, with three dishes picked for a low-energy day',
      cycle: 'The cycle screen on day 10, with food and movement for that phase',
      dinner: "Tonight's dinner, picked for two grown-ups and one kid",
      coach: 'A chat with Coach about protein and an ice cream craving',
      kind: "This week's bouquet, a kind thing to do and a breathing flower",
    },
    fine: 'Net AI gives estimates and ideas, not medical advice. Cycle dates are estimates too: they are not for birth control or for planning a pregnancy. For adults 18 and older.',
    privacyLink: 'Privacy',
    termsLink: 'Terms',
  },
  es: {
    locale: 'es-US',
    pageTitle: 'Net AI: come para sentirte bien',
    pageLine: 'Di cómo estás hoy y recibe comida para tu día. Con ayuda para tu ciclo, un bebé en casa, la perimenopausia y después.',
    open: 'Abrir Net AI',
    other: 'English',
    hero: {
      title: 'Come para/sentirte bien',
      line: 'Di cómo estás hoy y recibe comida para tu día. Con ayuda para tu ciclo, un bebé en casa, la perimenopausia y después.',
      note: 'Se abre en tu navegador. No hay que instalar nada y puedes empezar sin una cuenta.',
    },
    attempt: { title: 'Pruébalo aquí', line: 'Toca cómo te sientes y la comida cambia contigo.', ask: '¿Cómo estás hoy?' },
    feelings: { tired: 'Cansancio', stressed: 'Estrés', craving: 'Antojo', good: 'Bien' },
    parts: {
      cycle: { title: 'Contigo en cada etapa', line: 'Comida y movimiento para cada parte de tu ciclo. Ayuda en cada etapa del embarazo y con un bebé en casa. Platos frescos para un día de calor en la perimenopausia.' },
      dinner: { title: 'La cena está resuelta', line: 'Con un toque se elige la cena de hoy para toda tu mesa, con cantidades para adultos y niños. La lista de compras ya viene incluida.' },
      coach: { title: 'Un coach de tu lado', line: 'Dile que no puedes más, o que se te antoja un helado. Coach encuentra algo rico que preparar y nunca te juzga por un bocado.' },
      kind: { title: 'Un minuto solo para ti', line: 'Respira con una flor. Ten un gesto contigo. Cada día que lo haces suma una flor a tu ramo, y los días libres están bien.' },
    },
    moreTitle: 'También en la app',
    more: [
      { title: 'Regístralo con una foto', line: 'Toma una foto de tu plato y recibe un estimado de su proteína, calorías y fibra.' },
      { title: '¿Por qué me siento así?', line: 'En un día difícil, un toque te muestra qué puede haber detrás.' },
      { title: '¿Se puede comer?', line: '¿Hay un embarazo? Busca un alimento y recibe una respuesta rápida.' },
      { title: 'Hierro, calcio y fibra', line: 'Mira qué tan seguido aparecen y qué es fácil de agregar.' },
      { title: 'Voltea el antojo', line: 'Di qué se te antoja y recibe tres formas de prepararlo, con más proteína.' },
      { title: 'Sin números', line: '¿Prefieres no ver calorías? Apaga los números.' },
    ],
    privacy: { title: 'Lo privado se queda en privado', line: 'Tus respuestas, tu ciclo, tu fecha de parto y tus notas se guardan solo en tu teléfono. No se vende nada y no hay anuncios.' },
    close: { title: 'Entonces, ¿cómo estás hoy?', line: 'Decirlo toma unos diez segundos. Aquí cabe todo el mundo.' },
    pictures: {
      today: 'La pantalla de Hoy, con tres platos para un día de poca energía',
      cycle: 'La pantalla del ciclo en el día 10, con comida y movimiento para esa fase',
      dinner: 'La cena de hoy, elegida para dos adultos y un niño',
      coach: 'Una charla con Coach sobre proteína y un antojo de helado',
      kind: 'El ramo de la semana, un gesto para ti y una flor para respirar',
    },
    fine: 'Net AI da estimaciones e ideas, no consejo médico. Las fechas del ciclo también son estimaciones: no sirven como método anticonceptivo ni para planear un embarazo. Para personas adultas de 18 años o más.',
    privacyLink: 'Privacidad (en inglés)',
    termsLink: 'Términos (en inglés)',
  },
};
