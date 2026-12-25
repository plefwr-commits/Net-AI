// Stage 53: the main copy in Spanish, part 7 (Plan through Eating out).

import type { CoachVibe } from '@core/coachChat.ts';
import type { PathSlot } from '@core/coachMoves.ts';
import type { Copy } from '../en-US.ts';
import { formatGrams, formatNumber, formatServings } from '../format.ts';
import type { Widen } from '../types.ts';

type Part7 = Pick<
  Widen<Copy>,
  'plan' | 'signIn' | 'coach' | 'checkin' | 'pace' | 'voice' | 'coachNudge' | 'stop' | 'eatingOut' | 'common' | 'notFound'
>;

const NUDGE_SLOTS = { breakfast: 'Desayuno', lunch: 'Almuerzo', snack: 'Snack', dinner: 'Cena', late: 'Snack nocturno' } as const;
/** The meal with its article, for "Hora del desayuno". */
const NUDGE_SLOTS_OF = {
  breakfast: 'del desayuno',
  lunch: 'del almuerzo',
  snack: 'del snack',
  dinner: 'de la cena',
  late: 'del snack nocturno',
} as const;

export const esPart7: Part7 = {
  plan: {
    title: 'Plan',
    subtitle: 'Cambia lo que quieras aquí y tus números se actualizan.',
    whatToDo: '¿Qué quieres lograr?',
    save: 'Guardar mi plan',
    saving: 'Guardando',
    savedTitle: 'Tus números nuevos',
    was: (kcal: number, protein: number) => `Antes: ${formatNumber(kcal)} cal y ${formatGrams(protein)} de proteína al día.`,
    done: 'Listo',
  },
  signIn: {
    signUpTitle: 'Regístrate gratis',
    signUpSubtitle: 'Guarda tus comidas y tu racha, y ten 40 acciones de IA al día.',
    returningTitle: 'Qué bueno verte',
    returningSubtitle: 'Inicia sesión en la cuenta que hiciste en Net AI.',
    google: 'Continuar con Google',
    orEmail: 'O usa tu correo',
    emailLabel: 'Correo',
    emailPlaceholder: 'tu@ejemplo.com',
    sendLink: 'Envíame un enlace',
    sending: 'Enviando',
    working: 'Iniciando tu sesión',
    checkEmailTitle: 'Revisa tu correo',
    checkEmailBody: (email: string) => `Toca el enlace que enviamos a ${email}. Ábrelo en este teléfono.`,
    differentEmail: 'Usar otro correo',
    failed: 'No pudimos iniciar tu sesión. Inténtalo de nuevo.',
    noAccount: 'Ninguna cuenta de Net AI usa ese inicio de sesión. Primero configura la app y luego regístrate desde Ajustes.',
    setUp: 'Configurar Net AI',
    back: 'Atrás',
    haveAccount: 'Ya tengo una cuenta',
    signUpLink: 'Regístrate gratis',
  },
  coach: {
    eyebrow: 'Coach',
    protein_days: (hit: number, days: number) => `Lograste tu proteína en ${formatNumber(hit)} de ${formatNumber(days)} días.`,
    best_protein_meal: (meal: string, grams: number) => `Tu comida con más proteína esta semana: ${meal}, ${formatGrams(grams)}.`,
    lunch_rhythm: (time: string) => `Casi siempre registras el almuerzo cerca de las ${time}. Buen ritmo.`,
    swaps: (count: number) => `${count === 1 ? '1 antojo volteado' : `${formatNumber(count)} antojos volteados`} hasta ahora. Cada uno contó.`,
    streak: (days: number) => `${formatNumber(days)} días registrados seguidos. Mantenla encendida.`,
    protein_breakfast: (count: number) => `El desayuno con 25g+ de proteína apareció ${formatNumber(count)} veces esta semana.`,
    total_meals: (count: number) => `Has registrado ${formatNumber(count)} comidas en total.`,
    top_protein_food: (food: string) => `La mayor parte de tu proteína viene de ${food}. Buena elección.`,
    sources: {
      protein_days: (days: number) => `De los ${formatNumber(days)} días antes de hoy.`,
      best_protein_meal: 'De las comidas de esta semana.',
      lunch_rhythm: 'De tus últimos 7 días.',
      swaps: 'De todos tus antojos volteados.',
      streak: 'De tu racha de registros.',
      protein_breakfast: 'De los desayunos de esta semana.',
      total_meals: 'De todo lo que has registrado.',
      top_protein_food: 'De tus últimos 30 días.',
    },
  },
  checkin: {
    eyebrow: 'Buenos días',
    light: 'Ayer fue ligero. Un desayuno con proteína te ayudaría.',
    protein: (grams: number) => `Ayer: proteína lograda, ${formatGrams(grams)}.`,
    meals: (meals: number, streak: number) =>
      `Ayer: ${meals === 1 ? '1 comida registrada' : `${formatNumber(meals)} comidas registradas`}. Racha en ${formatNumber(streak)}.`,
    fresh: 'Día nuevo, nuevo comienzo.',
    today: 'Hoy',
    proteinLabel: 'proteína',
    streakLabel: 'días de racha',
    logBreakfast: 'Registrar el desayuno',
    notNow: 'Ahora no',
  },
  pace: {
    sectionTitle: 'Peso objetivo y ritmo',
    targetLabel: 'Peso objetivo',
    placeholders: { imperial: '150', metric: '68' },
    pickBetween: (min: string, max: string, unit: string) => `Elige un objetivo entre ${min} y ${max} ${unit}.`,
    noTarget: 'Un peso objetivo no está disponible con tu peso y estatura actuales.',
    enterTarget: 'Escribe un peso objetivo y luego elige un ritmo.',
    paceLabel: 'Ritmo',
    names: { relaxed: 'Tranquilo', steady: 'Constante', fast: 'Rápido' },
    recommended: 'Recomendado',
    calUnit: 'cal al día',
    arrives: (when: string) => `Llegas cerca de ${when}`,
    estimate: 'Aproximado. El progreso real casi nunca es una línea recta.',
    floorSetsPace: 'Tu mínimo seguro marca el ritmo aquí.',
    reached: 'Estás en tu peso objetivo. Tu máximo ahora te mantiene aquí.',
    card: 'Pon tu peso objetivo y tu ritmo.',
    cardAction: 'Ponerlo',
    cardDismiss: 'Ahora no',
    summaryTarget: (weight: string, unit: string) => `Peso objetivo: ${weight} ${unit}`,
    summaryPace: (name: string) => `Ritmo: ${name}`,
  },
  voice: {
    heroTitle: 'Solo dilo',
    heroHint: 'Di todo lo que comiste de una vez',
    tapToTalk: 'Toca y di lo que comiste',
    listening: 'Escuchando',
    tapWhenDone: 'Toca el micrófono cuando termines',
    reading: 'Leyendo tu plato',
    tryLines: [
      'Prueba "dos huevos, pan tostado y un latte"',
      'Prueba "un burrito bowl de pollo y una Coca Light"',
      'Prueba "yogur griego con granola y moras"',
      'Prueba "200 gramos de salmón y una taza de arroz"',
    ],
    micLabel: 'Hablar',
    stopLabel: 'Terminé de hablar',
    noSpeech: 'No te escuché. Toca e inténtalo de nuevo.',
    nothingFood: 'No hubo comida en eso. Prueba nombrando lo que comiste, como "un plato de avena".',
    problem: 'El micrófono no funcionó esta vez. Inténtalo de nuevo, o escríbelo.',
    micOff: 'El micrófono está apagado para Net AI. Actívalo en Ajustes, o escríbelo aquí.',
    openSettings: 'Abrir Ajustes',
    noMic: 'Hablar necesita la versión completa de la app. Por ahora escríbelo aquí, o usa el micrófono de tu teclado.',
    typeLabel: '¿Qué comiste?',
    typePlaceholder: 'Dos huevos, pan tostado y un latte',
    typeHint: 'El micrófono de tu teclado también funciona aquí.',
    typeInstead: 'Mejor escribirlo',
    useMic: 'Usar el micrófono',
    readIt: 'Leerlo',
    found: (count: number) => (count === 1 ? 'Encontramos 1 comida' : `Encontramos ${count} comidas`),
    proteinPlus: (g: number) => `+${formatGrams(g)}`,
    proteinWord: 'proteína',
    getsYouTo: (after: number, target: number) => `Te lleva a ${formatGrams(after)} de ${formatGrams(target)}`,
    hitsTarget: (after: number, target: number) => `${formatGrams(after)} de ${formatGrams(target)}. ¡Objetivo de proteína logrado!`,
    bonus: (after: number, target: number) => `${formatGrams(after)} hoy, más allá de tu objetivo de ${formatGrams(target)}. ¡Proteína extra!`,
    calories: (kcal: number) => `${formatNumber(kcal)} cal`,
    estimate: 'Aproximado',
    amount: (servings: string, portion: string) => `${servings} x ${portion}`,
    scaledAmount: (count: number, unit: string) => `${formatServings(count)} ${unit}`,
    less: 'Menos',
    more: 'Más',
    remove: (name: string) => `Quitar ${name}`,
    missedTitle: 'No está en la lista de comidas',
    searchIt: 'Buscarlo',
    fromList: 'Encontrado en la lista de comidas.',
    fromListLimit: 'Se acabaron las lecturas de IA por ahora, así que estas vienen de la lista de comidas.',
    logAll: (count: number) => (count === 1 ? 'Registrarlo' : `Registrar las ${count}`),
    sayMore: 'Decir más',
    addMore: 'Agregar más',
    startOver: 'Empezar de nuevo',
  },
  coachNudge: {
    slots: NUDGE_SLOTS,
    title: (vibe: CoachVibe, slot: PathSlot, name: string | null) => {
      const meal = NUDGE_SLOTS[slot] ?? NUDGE_SLOTS.snack;
      if (vibe === 'chill') return `Hora ${NUDGE_SLOTS_OF[slot] ?? NUDGE_SLOTS_OF.snack}`;
      if (vibe === 'science') return `Ventana ${NUDGE_SLOTS_OF[slot] ?? NUDGE_SLOTS_OF.snack} abierta`;
      return name ? `¡${meal}, ${name}!` : `¡${meal}!`;
    },
    body: (vibe: CoachVibe, dish: string, plusG: number, afterG: number | null, targetG: number, planned: boolean) => {
      const plus = formatNumber(plusG);
      const target = formatNumber(targetG);
      const hit = afterG !== null && afterG >= targetG;
      const after = afterG === null ? '' : formatNumber(afterG);
      if (vibe === 'chill') {
        const lead = planned ? `${dish} está en tu plan.` : `¿Qué tal ${dish}?`;
        if (afterG === null) return `${lead} +${plus}g de proteína, suave y fácil.`;
        return hit ? `${lead} Te deja en ${after}g, pasando los ${target}g.` : `${lead} Te lleva a ${after}g de ${target}g.`;
      }
      const name = planned ? `Planeado: ${dish}` : dish;
      if (vibe === 'science') {
        const pct = Math.round((100 * (afterG ?? plusG)) / Math.max(targetG, 1));
        if (afterG === null) return `${name}: ${plus}g de proteína, el ${pct}% de tus ${target}g.`;
        return `${name}: ${plus}g de proteína, te lleva a ${after}g (${pct}% de ${target}g).`;
      }
      if (afterG === null) return `${name}, +${plus}g de proteína. ¡Vamos!`;
      return hit
        ? `${name}, +${plus}g y llegas a ${target}g. ¡Día de objetivo!`
        : `${name}, +${plus}g te pone en ${after}g de ${target}g. ¡Vamos!`;
    },
  },
  stop: {
    heading: {
      breakfast: 'Hora del desayuno',
      lunch: 'Hora del almuerzo',
      snack: 'Hora del snack',
      dinner: 'Hora de la cena',
      late: 'Hora del snack nocturno',
    },
    kicker: 'Próxima parada',
    plannedTag: 'De tu plan de la semana',
    minutes: (min: number) => `${formatNumber(min)} min`,
    proteinWord: 'proteína',
    routeTitle: 'Tu día',
    logged: (meal: string) => `${meal}, en tu registro`,
    later: (meal: string, time: string) => `${meal}, cerca de las ${time}`,
    grams: (g: number) => `${formatNumber(g)}g`,
    now: (meal: string) => `Ahora: ${String(meal).toLowerCase()}`,
    lands: (g: number, target: number) =>
      g >= target ? `Llegas a ${formatNumber(g)}g. ¡Objetivo logrado!` : `Llegas a ${formatNumber(g)}g de ${formatNumber(target)}g`,
    logIt: 'Registrarlo',
    cookIt: 'Cocinarlo',
    swap: 'Cambiar plato',
    swapLabel: (dish: string) => `Cambiar ${dish} por otro plato`,
    sayElse: '¿Comiste otra cosa? Solo dilo',
    hitTitle: '¡Objetivo de proteína logrado!',
    hitLine: (g: number, target: number) => `${formatNumber(g)}g de ${formatNumber(target)}g hoy. Lo que sigue es extra.`,
    noneTitle: 'Tu plan está libre por ahora',
    noneLine: 'Registra lo que comes y el Coach traza el resto de tu día.',
    backHome: 'Volver a Inicio',
    nudgeMe: 'Avísame en cada parada',
    nudgesOn: 'Avisos activados',
    nudgesOnToast: 'Te aviso a tus horas de comida con el siguiente plato.',
    nudgesBlocked: 'Las notificaciones están apagadas para Net AI. Actívalas en Ajustes.',
    nudgesFailed: 'No pudimos activar los avisos ahora. Revisa tu conexión y toca otra vez.',
  },
  eatingOut: {
    cuisines: {
      mexican: 'Mexicana',
      burgers: 'Hamburguesas',
      pizza: 'Pizza',
      japanese: 'Sushi',
      chinese: 'China',
      indian: 'India',
      thai: 'Tailandesa',
      korean: 'Coreana',
      vietnamese: 'Vietnamita',
      caribbean: 'Caribeña',
      latin: 'Latina',
      italian: 'Italiana',
      steakhouse: 'Cortes',
      breakfast: 'Desayunos',
      mediterranean: 'Griega',
      sandwiches: 'Sándwiches',
      chicken: 'Pollo',
      coffee: 'Café',
      bowls: 'Bowls',
      bbq: 'BBQ',
    },
    lovedCuisine: (name: string) => `${name}, una cocina que te encanta`,
    kicker: 'Comer fuera',
    title: '¿Dónde vas a comer?',
    snapTitle: 'Tómale foto al menú',
    snapHint: 'Encuentro lo que más proteína tiene y armo tu pedido.',
    typePlaceholder: 'Chipotle, la taquería, una cafetería...',
    typeLabel: 'Dónde vas a comer',
    go: 'Buscar mi pedido',
    orPick: 'O toca el tipo de comida',
    spotsTitle: 'Tus lugares',
    again: 'Pedir otra vez',
    againLabel: (place: string, protein: number) => `Pedir otra vez en ${place}, +${formatNumber(protein)}g de proteína`,
    spotProtein: (g: number) => `+${formatNumber(g)}g`,
    reading: ['Leyendo el menú', 'Buscando proteína', 'Sumando power-ups', 'Ordenando tus pedidos'],
    readingMenu: 'Leyendo el menú',
    resultKicker: 'Tu pedido power',
    via: {
      ai: 'Elegido para ti por tu Coach',
      menu: 'Directo de este menú',
      guide: 'Lo que más proteína tiene en este tipo de lugar',
    },
    best: 'Más proteína',
    rank: (r: number) => `#${r}`,
    add: 'Agregar',
    added: 'Agregado',
    addLabel: (dish: string) => `Agregar ${dish} a tu pedido`,
    removeLabel: (dish: string) => `Quitar ${dish} de tu pedido`,
    protein: (g: number) => `+${formatNumber(g)}g de proteína`,
    powerUpsTitle: 'Power-ups',
    powerUp: (name: string, g: number) => `${name} +${formatNumber(g)}g`,
    calories: (kcal: number) => `${formatNumber(kcal)} cal`,
    orderEmpty: 'Toca Agregar en un pedido para armar el tuyo',
    orderLine: (count: number, g: number) =>
      `${count === 1 ? '1 pedido' : `${formatNumber(count)} pedidos`}, +${formatNumber(g)}g de proteína`,
    logOrder: 'Registrar mi pedido',
    snapInstead: 'Mejor tómale foto al menú',
    startOver: 'Otro lugar',
    unknownTitle: 'Todavía no conozco ese lugar',
    unknownLine: 'Toca el tipo de comida que es y armo tu pedido.',
    limitGuide: 'Se acabaron las elecciones de IA por ahora, así que esto es lo que más proteína tiene en este tipo de lugar.',
    fewPicks: 'No hay muchas opciones aquí para cómo comes. Tómale foto al menú y lo reviso.',
    noPicks: 'Nada aquí va con cómo comes. Tómale foto al menú y lo reviso.',
    noMenuPicks: 'No encontré nada en este menú para sugerirte. Pregunta qué te pueden cocinar bien.',
    careful: 'Aquí no hay pescado crudo, embutidos fríos ni huevo tierno. Pide la carne y el huevo bien cocidos.',
    notMenu: 'Eso no parece un menú. Inténtalo de nuevo con todo el menú en el cuadro.',
    menuFailed: 'No pudimos leer el menú ahora. Mejor toca el tipo de comida.',
    menuLimit: 'Se acabaron las elecciones de IA por ahora. Mejor toca el tipo de comida.',
    menuPlace: 'Este menú',
    cameraHint: 'Mete el menú en el cuadro',
    shoot: 'Leer este menú',
    back: 'Atrás',
    quickTitle: 'Comer fuera',
    quickHint: 'Tómale foto al menú. Recibe tu pedido con más proteína.',
    logTitle: '¿Vas a comer fuera?',
    logHint: 'Tu pedido con más proteína, estés donde estés',
  },
  common: {
    tryAgain: 'Intentar de nuevo',
  },
  notFound: {
    title: 'Este plato está vacío',
    line: 'Este enlace no lleva a ninguna parte de Net AI. Puede ser viejo o faltarle una letra.',
    home: 'Ir a Hoy',
  },
};
