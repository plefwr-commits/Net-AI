// Stage 53: the main copy in Spanish, part 4 (Steps and sleep through the
// shopping list).

import type { Copy } from '../en-US.ts';
import { formatGrams, formatNumber } from '../format.ts';
import type { Widen } from '../types.ts';
import { PROTEIN_NAMES_ES } from './main3.ts';

type Part4 = Pick<Widen<Copy>, 'healthSync' | 'weekPlan' | 'learned' | 'workoutIdeas' | 'workoutPlay' | 'shopping'>;

const STYLE_NAMES_ES = {
  mexican: 'la comida mexicana',
  asian: 'la comida asiática',
  italian: 'la comida italiana',
  mediterranean: 'la comida mediterránea',
  american: 'los clásicos americanos',
  breakfast: 'los desayunos',
  bowls: 'los bowls',
  salads: 'las ensaladas',
  smoothies: 'los smoothies',
} as const;

/** 432 -> "7 h 12 min". */
function sleepTime(minutes: number): string {
  const h = Math.floor(Math.max(0, minutes) / 60);
  const m = Math.round(Math.max(0, minutes) - h * 60);
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

function clockTime(appMinutes: number): string {
  const m = ((appMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const min = m % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${min ? `:${String(min).padStart(2, '0')}` : ''}\u00A0${h < 12 ? 'a.\u00A0m.' : 'p.\u00A0m.'}`;
}

export const esPart4: Part4 = {
  healthSync: {
    sources: { apple: 'Apple Salud', google: 'Health Connect' },
    connectTitle: 'Deja que tu teléfono cuente',
    connectLine: 'Tus pasos llenan tu misión en vivo y el sueño de anoche llena tu check-in. Solo lectura, y se queda en tu teléfono.',
    connect: (source: string) => `Conectar ${source}`,
    connecting: 'Sincronizando...',
    synced: '¡Sincronizado!',
    syncedSteps: (n: number) => `${formatNumber(n)} pasos hoy`,
    syncedSleep: (minutes: number) => `${sleepTime(minutes)} de sueño`,
    syncedEmpty: '¡Conectado! Tus números aparecen aquí a medida que llegan.',
    notAllowed: (source: string) => `Todavía no llega nada. Puedes permitirlo en ${source} e intentarlo de nuevo.`,
    tryAgain: 'Intentar de nuevo',
    from: (source: string) => `De ${source}`,
    slept: (minutes: number) => `Dormiste ${sleepTime(minutes)}`,
    fillIn: 'Llenarlo desde mi teléfono',
    live: 'En vivo',
    stepsOf: (n: number, target: number) => `${formatNumber(n)} de ${formatNumber(target)} pasos`,
    stepsToGo: (n: number) => `${formatNumber(n)} más para terminar`,
    stepsCounted: 'Contados por ti. ¡Pasos listos!',
    stepsBoost: (pct: number) => `${formatNumber(pct)}% del camino`,
    settingsTitle: 'Pasos y sueño',
    settingsLine: (source: string) => `Leído de ${source}. Nada sale de tu teléfono.`,
    settingsOff: 'Dejar de leer',
    settingsHint: (source: string) => `Para quitar también el permiso, abre ${source} en tu teléfono.`,
  },
  weekPlan: {
    title: 'Tu semana',
    subtitle: 'Planéala una vez, cocina toda la semana. Cada plato cocinado cuenta.',
    slots: { breakfast: 'Desayuno', lunch: 'Almuerzo', dinner: 'Cena' },
    status: (planned: number, cooked: number, days: number) =>
      planned === 0
        ? `Nada planeado todavía para los próximos ${formatNumber(days)} días`
        : `${formatNumber(planned)} de ${formatNumber(days)} planeados, ${formatNumber(cooked)} cocinados`,
    today: 'Hoy',
    tomorrow: 'Mañana',
    day: (weekday: string, month: string, day: number) => `${weekday} ${day} ${month}`,
    fill: 'Llenar mi semana',
    filled: (n: number) => (n === 1 ? '1 plato planeado' : `${formatNumber(n)} platos planeados`),
    shop: 'Comprar para la semana',
    shopped: (n: number) =>
      n === 0 ? 'Todo ya está en tu lista' : n === 1 ? 'Agregamos 1 a tu lista' : `Agregamos ${formatNumber(n)} a tu lista`,
    add: 'Agregar un plato',
    pickTitle: (day: string) => `Elige un plato para el ${day}`,
    fromCookbook: 'De tu recetario',
    fromRecipes: 'Recetas rápidas',
    cook: 'Cocinarlo',
    swap: 'Cambiar',
    remove: (name: string) => `Quitar ${name}`,
    cooked: '¡Cocinado!',
    protein: (grams: number) => `${formatGrams(grams)} de proteína`,
    allCooked: 'Todos los platos cocinados. ¡Qué semana!',
    allCookedDetail: 'Planea la siguiente y sigue con todo.',
    empty: 'Toca Llenar mi semana y la planeo con tus favoritos y lo que te encanta.',
    open: 'Planea tu semana',
    openDetail: (planned: number) =>
      planned === 0 ? 'Un plato para cada día, en un toque' : planned === 1 ? '1 plato planeado' : `${formatNumber(planned)} platos planeados`,
    tonight: (slot: 'breakfast' | 'lunch' | 'dinner') =>
      slot === 'dinner' ? 'Esta noche' : slot === 'lunch' ? 'El almuerzo de hoy' : 'El desayuno de hoy',
    tonightCook: 'Cocinarlo ahora',
    planLink: 'Planea tu semana',
    back: 'Atrás',
    cancel: 'Cancelar',
  },
  learned: {
    title: 'Lo que aprendí',
    subtitle: 'De lo que registras, cocinas y haces. Hace que cada sugerencia sea más tuya.',
    knowYou: (pct: number) => (pct >= 100 ? 'Conozco bien tus gustos' : pct >= 50 ? 'Conozco tus favoritos' : pct >= 10 ? 'Te estoy conociendo' : 'Acabamos de conocernos'),
    knowYouHint: (meals: number) =>
      meals === 1 ? 'Aprendido de 1 comida. Cada registro me enseña más.' : `Aprendido de ${formatNumber(meals)} comidas. Cada registro me enseña más.`,
    notYet: (more: number) =>
      more === 1
        ? 'Registra 1 comida más y empiezo a aprender lo que te encanta.'
        : `Registra ${formatNumber(more)} comidas más y empiezo a aprender lo que te encanta.`,
    newBadge: 'Nuevo',
    proteinsTitle: 'Tus proteínas favoritas',
    proteins: (list: string) => `Siempre regresas por ${list}.`,
    proteinName: (key) => PROTEIN_NAMES_ES[key],
    stylesTitle: 'Tu tipo de comida',
    // One kind ("la comida mexicana") takes the singular; "los bowls" and two kinds, the plural.
    styles: (list: string) => `${/^la (?!.* y )/.test(list) ? 'Te encanta' : 'Te encantan'} ${list}.`,
    and: ' y ',
    comma: ', ',
    styleName: (key) => STYLE_NAMES_ES[key],
    favoritesTitle: 'Tus favoritos',
    favorite: (name: string, n: number) => `${name}, ${formatNumber(n)} veces`,
    timesTitle: 'Tu ritmo',
    times: (first: number, last: number | null) =>
      last === null
        ? `Tu primera comida casi siempre es cerca de las ${clockTime(first)}.`
        : `Casi siempre comes entre las ${clockTime(first)} y las ${clockTime(last)}.`,
    peakTitle: 'De dónde viene tu proteína',
    peak: (part: 'morning' | 'midday' | 'evening', pct: number) =>
      `El ${formatNumber(pct)}% de tu proteína llega ${part === 'morning' ? 'en la mañana' : part === 'midday' ? 'a mediodía' : 'en la noche'}.`,
    peakTip: (part: 'morning' | 'midday' | 'evening') =>
      part === 'evening' ? 'Un desayuno con proteína la reparte y te mantiene lleno por más tiempo.' : 'Buen reparto. Sigue así.',
    moveTitle: 'Cómo te mueves',
    move: (activity: string, minutes: number) => `Lo tuyo es ${activity}, casi siempre ${formatNumber(minutes)} min.`,
    cookedTitle: 'Tu plato estrella',
    cooked: (name: string, n: number) => `${name}: cocinado ${formatNumber(n)} veces.`,
    usingIt: 'Lo uso en tus ideas de comida, las recetas y las ideas de entrenamiento.',
    useSwitch: 'Usar lo que aprendo',
    useSwitchDetail: 'Las sugerencias se inclinan hacia lo que te encanta, y las fotos recuerdan lo que corriges. Nada nuevo sale de tu teléfono más que algunos tipos de comida y entrenamiento.',
    off: 'El aprendizaje está apagado. Actívalo y vuelvo a ajustar tus sugerencias.',
    open: 'Lo que aprendí',
    noticedTitle: 'Noté algo',
    noticedSee: 'Ver lo que aprendí',
    back: 'Atrás',
  },
  workoutIdeas: {
    title: 'Ideas de entrenamiento',
    subtitle: 'Elige tu tiempo, lugar y enfoque. Empieza en un toque.',
    time: 'Tiempo',
    place: 'Dónde',
    focus: 'Enfoque',
    minutes: (n: number) => `${formatNumber(n)} min`,
    places: { home: 'Casa', gym: 'Gimnasio', outside: 'Afuera' },
    focuses: { full: 'Cuerpo completo', strength: 'Fuerza', cardio: 'Cardio', core: 'Abdomen', mobility: 'Estiramiento' },
    intensities: { easy: 'Suave', moderate: 'Constante', hard: 'Intenso' },
    noteLabel: '¿Algo más? (opcional)',
    notePlaceholder: 'Solo mancuernas, cuida mis rodillas...',
    make: 'Hazme un entrenamiento',
    making: 'Armando tus entrenamientos',
    madeForYou: 'Hecho para ti',
    ready: 'Listos para empezar',
    limit: 'Esos son todos los entrenamientos de IA por ahora. Los listos siempre están aquí.',
    limitGuest: 'Regístrate gratis para más entrenamientos de IA. Los listos siempre están aquí.',
    fallback: 'No pudimos armar uno ahora. Prueba uno listo, o inténtalo de nuevo.',
    moves: (n: number) => (n === 1 ? '1 ejercicio' : `${formatNumber(n)} ejercicios`),
    rounds: (n: number) => (n === 1 ? '' : `${formatNumber(n)} rondas`),
    andMore: (n: number) => `y ${formatNumber(n)} más`,
    start: 'Empezarlo',
    open: 'Ideas de entrenamiento',
    openHint: 'Listos o hechos para ti',
    back: 'Atrás',
  },
  workoutPlay: {
    moveOf: (n: number, total: number) => `Ejercicio ${formatNumber(n)} de ${formatNumber(total)}`,
    roundOf: (n: number, total: number) => `Ronda ${formatNumber(n)} de ${formatNumber(total)}`,
    upNext: (name: string) => `Sigue: ${name}`,
    next: 'Siguiente ejercicio',
    finish: 'Terminar el entrenamiento',
    back: 'Ejercicio anterior',
    close: 'Cerrar',
    pause: 'Pausar',
    resume: 'Seguir',
    timeUp: '¡Listo! Buen trabajo.',
    cheers: ['Tú puedes.', '¡Fuerte!', 'Cuida esa postura.', 'Respira y dale.'],
    halfway: '¡Ya vas a la mitad!',
    lastMove: 'El último.',
    doneTitle: '¡Entrenamiento listo!',
    doneLine: (minutes: number, moves: number) => `${formatNumber(minutes)} min, ${formatNumber(moves)} ejercicios. Eso cuenta.`,
    logIt: 'Registrarlo como Power Up',
    dayPoints: 'Tu puntaje del día acaba de recibir sus puntos de movimiento.',
    elapsed: (text: string) => `Tiempo ${text}`,
  },
  shopping: {
    title: 'Lista de compras',
    subtitle: 'Todo para los platos que quieres cocinar, pasillo por pasillo.',
    status: (toGet: number, inCart: number) =>
      toGet === 0
        ? `Los ${formatNumber(inCart)} en el carrito`
        : `${formatNumber(toGet)} por conseguir${inCart > 0 ? `, ${formatNumber(inCart)} en el carrito` : ''}`,
    aisles: {
      produce: 'Frutas y verduras',
      protein: 'Carne, pescado y tofu',
      dairy: 'Lácteos y huevos',
      grains: 'Pan y granos',
      frozen: 'Congelados',
      pantry: 'Despensa',
      other: 'Todo lo demás',
    },
    forDish: (dish: string) => `Para ${dish}`,
    addLabel: 'Agregar un artículo',
    addPlaceholder: 'Agrega tu propio artículo',
    add: 'Agregar',
    remove: (item: string) => `Quitar ${item}`,
    inCart: 'En el carrito',
    allShopped: '¡Todo comprado! Hora de cocinar.',
    allShoppedDetail: 'Vacía el carrito y luego cocina algo genial.',
    clearCart: (n: number) => (n === 1 ? 'Quitar 1 del carrito' : `Quitar ${formatNumber(n)} del carrito`),
    fromCookbook: 'Agregar de tu recetario',
    addDinner: 'Agregar la cena de hoy',
    share: 'Compartir la lista',
    empty: 'Todavía no hay nada. Agrega los ingredientes de una receta desde tu recetario o el Modo chef, o escribe los tuyos arriba.',
    emptyDinner: (dish: string, n: number) => `Todavía no hay nada. Hoy la cena es ${dish}, con ${n === 1 ? '1 cosa' : `${formatNumber(n)} cosas`} por comprar.`,
    back: 'Atrás',
    open: 'Lista de compras',
    openDetail: (toGet: number) =>
      toGet === 0 ? 'Ingredientes para tus recetas' : toGet === 1 ? '1 por conseguir' : `${formatNumber(toGet)} por conseguir`,
    addRecipe: 'Agregar los ingredientes a mi lista',
    added: (n: number) => (n === 0 ? 'Ya está en tu lista' : n === 1 ? 'Agregamos 1 a tu lista' : `Agregamos ${formatNumber(n)} a tu lista`),
    addMissing: (n: number) => (n === 1 ? 'Agregar a mi lista el 1 que no tienes' : `Agregar a mi lista los ${formatNumber(n)} que no tienes`),
    addAll: 'Agregar todos a mi lista de compras',
    openList: 'Abrir la lista',
  },
};
